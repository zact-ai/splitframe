import type { Check, Point } from "@/lib/halo";
import { explainCheck, failedChecks, pointStatus } from "@/lib/halo";
import { Mark, StatusTag } from "./marks";
import { fitText } from "./Plot";

const n = (v: number | null, d = 0, suffix = "") =>
  v === null ? <span className="text-muted-foreground">unavailable</span> : `${v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}${suffix}`;

export function summary(p: Point, unit: string): string {
  const s = pointStatus(p);
  const rates = `baseline ${p.baseRate ?? "unavailable"}, patch ${p.headRate ?? "unavailable"} ${unit}`;
  if (s === "check-failed") {
    const c = failedChecks(p).map((x) => x.name).join(", ");
    return `${p.point}: ${rates}. Failed ${c}; this speed cannot count.`;
  }
  if (s === "head-only") return `${p.point}: fits only on the patch at ${p.headRate ?? "unavailable"} ${unit}. Capacity result, no baseline speedup.`;
  if (s === "no-fit") return `${p.point}: did not fit on either side.`;
  if (s === "base-only") return `${p.point}: the patch did not fit. Regression in capacity.`;
  if (s === "noise") return `${p.point}: ${rates}. Within noise, Halo records ${p.speedup?.toFixed(2)}×.`;
  return `${p.point}: ${rates}. Speedup ${p.speedup?.toFixed(2) ?? "unavailable"}×.`;
}

function CheckNumbers({ c }: { c: Check }) {
  const get = (k: string) => c.numbers.find((x) => x.key === k)?.value;
  const b = get("base_mean"), h = get("head_mean"), a = get("allowed");
  if (b === undefined || h === undefined || a === undefined) return null;
  const d = Math.abs(h - b);
  return (
    <div className="mt-2 grid grid-cols-3 gap-px bg-accent/30 tabular-nums tabular-nums">
      <div className="rounded-lg bg-background/50 px-2.5 py-2"><p className="font-sans text-[11px] uppercase tracking-wider text-muted-foreground">Loss b → p</p><p className="text-sm">{b} → <b>{h}</b></p></div>
      <div className="rounded-lg bg-background/50 px-2.5 py-2"><p className="font-sans text-[11px] uppercase tracking-wider text-muted-foreground">Difference</p><p className="text-sm font-semibold text-accent">{d.toFixed(3)}</p></div>
      <div className="rounded-lg bg-background/50 px-2.5 py-2"><p className="font-sans text-[11px] uppercase tracking-wider text-muted-foreground">Allowed</p><p className="text-sm">≤ {a}</p></div>
    </div>
  );
}

export function Inspector({ p, unit, index, total }: { p: Point; unit: string; index: number; total: number }) {
  const s = pointStatus(p);
  const fails = failedChecks(p);
  const peakDelta = p.basePeak !== null && p.headPeak !== null ? p.headPeak - p.basePeak : null;
  return (
    <section aria-labelledby="inspector-title" className="rounded-t-3xl rounded-b-2xl bg-surface-2/75 p-5 shadow-soft ring-1 ring-signal/15 backdrop-blur-md lg:rounded-2xl lg:p-6">
      <div key={p.key} className="motion-safe:animate-sf-in">
        <p className="flex items-baseline gap-2 tabular-nums text-[11px] text-muted-foreground">
          <span className="rounded-full bg-signal/15 px-2 py-0.5 text-signal">{String(index + 1).padStart(2, "0")}</span>
          <span>/ {String(total).padStart(2, "0")} · {p.key}</span>
        </p>
        <h2 id="inspector-title" className="mt-2 text-2xl font-semibold tracking-tight">{p.point}</h2>
        <div className="mt-0.5"><StatusTag status={s} /></div>

        <div className="mt-3 grid grid-cols-2 border-y border-foreground py-2 tabular-nums tabular-nums">
          <div>
            <p className="flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-wider text-muted-foreground"><Mark side="base" /> Baseline</p>
            <p className="text-3xl font-light">{p.baseFits ? n(p.baseRate) : <span className="text-sm italic text-muted-foreground">did not fit</span>}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-wider text-muted-foreground"><Mark side="head" /> Patch</p>
            <p className="text-3xl font-semibold">{p.headFits ? n(p.headRate) : <span className="text-sm italic font-normal text-muted-foreground">did not fit</span>}</p>
          </div>
          <p className="col-span-2 mt-1 font-sans text-xs text-muted-foreground">
            {unit} · Halo speedup{" "}
            <span className={`tabular-nums ${fails.length ? "text-accent line-through" : "text-foreground"}`}>{p.speedup === null ? "none — no baseline comparison" : `${p.speedup.toFixed(2)}×`}</span>
            {p.withinNoise !== null && ` · ${p.withinNoise ? "within" : "outside"} noise`}
            {p.noiseMargin !== null && ` ±${(p.noiseMargin * 100).toFixed(1)}%`}
          </p>
        </div>

        {fails.length > 0 && (
          <div className="mt-4 rounded-xl bg-accent/[0.08] px-4 py-3 text-sm ring-1 ring-accent/25" role="note">
            <p className="font-semibold text-accent">✕ Rejected — this speed cannot count.</p>
            {fails.map((c) => (
              <div key={c.name} className="mt-1.5">
                <p className="tabular-nums text-xs font-semibold">{c.name} failed</p>
                <CheckNumbers c={c} />
                <p className="mt-2 text-[13px] leading-snug">{explainCheck(c)}</p>
                {c.messages.map((m, i) => (
                  <p key={i} className="mt-1 tabular-nums text-[11px] text-muted-foreground">{m}</p>
                ))}
              </div>
            ))}
          </div>
        )}
        {(s === "head-only" || s === "no-fit" || s === "base-only") && (
          <p className="mt-4 rounded-xl bg-signal/[0.08] px-4 py-3 text-sm ring-1 ring-signal/25">
            {fitText(p)}.{s === "head-only" && " This is a capacity result: there is no measured baseline speed, so no speedup applies."}
          </p>
        )}
        {p.withinNoise && p.baseRate !== null && p.headRate !== null && p.baseRate !== p.headRate && (
          <p className="mt-3 text-xs text-muted-foreground">Raw medians differ, but the gap is inside Halo’s noise margin, so Halo records {p.speedup?.toFixed(2)}×.</p>
        )}

        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 tabular-nums text-xs tabular-nums">
          <dt className="font-sans text-muted-foreground">Peak GiB, baseline → patch</dt>
          <dd className="text-right">{n(p.basePeak)} → {n(p.headPeak)}{peakDelta !== null && <span className={peakDelta < 0 ? "" : "text-accent"}> ({peakDelta > 0 ? "+" : ""}{peakDelta})</span>}</dd>
          <dt className="font-sans text-muted-foreground">Repeats, baseline</dt>
          <dd className="text-right">{p.baseRepeats?.join(" · ") ?? <span className="text-muted-foreground">unavailable</span>}</dd>
          <dt className="font-sans text-muted-foreground">Repeats, patch</dt>
          <dd className="text-right">{p.headRepeats?.join(" · ") ?? <span className="text-muted-foreground">unavailable</span>}</dd>
        </dl>

        <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Checks</p>
        {p.checks === null ? (
          <p className="text-xs text-muted-foreground">No checks recorded for this point.</p>
        ) : (
          <ul className="flex flex-wrap gap-x-4 gap-y-0.5 tabular-nums text-xs">
            {p.checks.map((c) => (
              <li key={c.name} className={c.pass ? "" : "font-semibold text-accent"}>{c.pass ? "✓" : "✕"} {c.name}</li>
            ))}
          </ul>
        )}
        {p.fitProblems.length > 0 && (
          <ul className="mt-2 text-xs text-muted-foreground">{p.fitProblems.map((f, i) => <li key={i}>{f}</li>)}</ul>
        )}
      </div>
    </section>
  );
}
