import type { Point } from "@/lib/halo";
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

export function Inspector({ p, unit }: { p: Point; unit: string }) {
  const s = pointStatus(p);
  const fails = failedChecks(p);
  const peakDelta = p.basePeak !== null && p.headPeak !== null ? p.headPeak - p.basePeak : null;
  return (
    <section aria-labelledby="inspector-title" className="border-t-[3px] border-accent bg-card px-5 py-5">
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Pinned point · {p.key}</p>
      <h3 id="inspector-title" className="mt-1 font-serif text-3xl font-light">{p.point}</h3>
      <div className="mt-2"><StatusTag status={s} /></div>

      {fails.length > 0 && (
        <div className="mt-4 border-l-2 border-accent pl-3 text-sm" role="note">
          <p className="font-semibold text-accent">This point cannot support a speedup claim.</p>
          {fails.map((c) => (
            <div key={c.name} className="mt-1">
              <p>{explainCheck(c)}</p>
              {c.messages.map((m, i) => (
                <p key={i} className="mt-1 font-mono text-xs text-muted-foreground">{m}</p>
              ))}
            </div>
          ))}
        </div>
      )}
      {(s === "head-only" || s === "no-fit" || s === "base-only") && (
        <p className="mt-4 border-l-2 border-foreground pl-3 text-sm">{fitText(p)}. {s === "head-only" && "This is a capacity result: there is no measured baseline speed, so no speedup applies."}</p>
      )}

      <dl className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 border-t border-rule pt-4 font-mono text-sm">
        <dt className="flex items-center gap-2 font-sans text-muted-foreground"><Mark side="base" /> Baseline rate</dt>
        <dd className="text-right">{n(p.baseRate)} <span className="text-xs text-muted-foreground">{unit}</span></dd>
        <dt className="flex items-center gap-2 font-sans text-muted-foreground"><Mark side="head" /> Patch rate</dt>
        <dd className="text-right">{n(p.headRate)} <span className="text-xs text-muted-foreground">{unit}</span></dd>
        <dt className="font-sans text-muted-foreground">Halo speedup</dt>
        <dd className="text-right">{p.speedup === null ? <span className="text-muted-foreground">none recorded</span> : `${p.speedup.toFixed(2)}×`}</dd>
        <dt className="font-sans text-muted-foreground">Within noise</dt>
        <dd className="text-right">{p.withinNoise === null ? <span className="text-muted-foreground">unavailable</span> : p.withinNoise ? "yes" : "no"}{p.noiseMargin !== null && ` (±${(p.noiseMargin * 100).toFixed(1)}%)`}</dd>
        <dt className="font-sans text-muted-foreground">Peak memory, baseline</dt>
        <dd className="text-right">{n(p.basePeak, 0, " GiB")}</dd>
        <dt className="font-sans text-muted-foreground">Peak memory, patch</dt>
        <dd className="text-right">{n(p.headPeak, 0, " GiB")}{peakDelta !== null && <span className={peakDelta < 0 ? "" : "text-accent"}> ({peakDelta > 0 ? "+" : ""}{peakDelta})</span>}</dd>
        <dt className="font-sans text-muted-foreground">Repeats, baseline</dt>
        <dd className="text-right text-xs">{p.baseRepeats?.join(" · ") ?? <span className="text-muted-foreground">unavailable</span>}</dd>
        <dt className="font-sans text-muted-foreground">Repeats, patch</dt>
        <dd className="text-right text-xs">{p.headRepeats?.join(" · ") ?? <span className="text-muted-foreground">unavailable</span>}</dd>
      </dl>
      {p.withinNoise && p.baseRate !== null && p.headRate !== null && p.baseRate !== p.headRate && (
        <p className="mt-3 text-xs text-muted-foreground">Raw medians differ, but the gap is inside Halo’s noise margin, so Halo records {p.speedup?.toFixed(2)}×.</p>
      )}

      <h4 className="mt-5 text-xs uppercase tracking-[0.18em] text-muted-foreground">Checks</h4>
      {p.checks === null ? (
        <p className="mt-1 text-sm text-muted-foreground">No checks recorded for this point.</p>
      ) : (
        <ul className="mt-1 divide-y divide-rule text-sm">
          {p.checks.map((c) => (
            <li key={c.name} className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="font-mono">{c.name}</span>
              <span className={c.pass ? "" : "font-semibold text-accent"}>{c.pass ? "✓ pass" : "✕ fail"}</span>
            </li>
          ))}
        </ul>
      )}
      {p.fitProblems.length > 0 && (
        <ul className="mt-3 text-xs text-muted-foreground">{p.fitProblems.map((f, i) => <li key={i}>{f}</li>)}</ul>
      )}
    </section>
  );
}
