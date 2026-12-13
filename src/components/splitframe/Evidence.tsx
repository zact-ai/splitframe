import { useEffect, useRef, useState } from "react";
import {
  explainCheck,
  pointLabel,
  pointStatus,
  pointVerdict,
  type Check,
  type HaloResult,
  type Point,
} from "@/lib/halo";
import { Button } from "@/components/ui/button";
import { fitText } from "./Plot";

/** Eases a number toward its new value; jumps immediately under reduced motion. */
function useTween(v: number | null, ms = 480) {
  const [d, setD] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    if (v === null) {
      from.current = null;
      setD(null);
      return;
    }
    const a = from.current;
    if (a === null || a === v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = v;
      setD(v);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const x = a + (v - a) * (1 - Math.pow(1 - k, 3));
      from.current = x;
      setD(x);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [v, ms]);
  return d;
}

function Num({ v, d = 0, final }: { v: number | null; d?: number; final: number | null }) {
  const t = useTween(v);
  if (t === null) return null;
  // Screen readers get the exact recorded value, not the in-flight tween.
  return (
    <>
      <span aria-hidden="true">
        {t.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}
      </span>
      <span className="sr-only">{final}</span>
    </>
  );
}

function Pair({
  label,
  unit,
  b,
  h,
  d = 0,
  lowerBetter,
  bFit,
  hFit,
}: {
  label: string;
  unit: string;
  b: number | null;
  h: number | null;
  d?: number;
  lowerBetter?: boolean;
  bFit: boolean;
  hFit: boolean;
}) {
  const delta = b !== null && h !== null && b !== 0 ? (h - b) / b : null;
  const good = delta !== null && (lowerBetter ? delta < 0 : delta > 0);
  const miss = (fit: boolean) => (
    <span className="text-base font-medium text-muted-foreground">
      {fit ? "unavailable" : "did not fit"}
    </span>
  );
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label} <span className="normal-case tracking-normal">· {unit}</span>
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2 rounded-full ring-[1.5px] ring-foreground/60" />
            Baseline
          </p>
          <p className="text-[28px] font-light leading-tight tabular-nums">
            {b === null ? miss(bFit) : <Num v={b} d={d} final={b} />}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2 rounded-full bg-signal" />
            Patch
          </p>
          <p className="text-[28px] font-semibold leading-tight tabular-nums">
            {h === null ? miss(hFit) : <Num v={h} d={d} final={h} />}
          </p>
        </div>
      </div>
      {delta !== null && (
        <p className={`text-xs tabular-nums ${good ? "text-signal" : "text-muted-foreground"}`}>
          {delta > 0 ? "+" : ""}
          {(delta * 100).toFixed(1)}% raw median change
        </p>
      )}
    </div>
  );
}

function CheckRow({
  c,
  open,
  onToggle,
  result,
}: {
  c: Check;
  open: boolean;
  onToggle: () => void;
  result: HaloResult;
}) {
  const get = (k: string) => c.numbers.find((x) => x.key === k)?.value;
  const b = get("base_mean"),
    h = get("head_mean"),
    a = get("allowed");
  return (
    <li
      className={`rounded-2xl transition-colors ${c.pass ? "" : "bg-accent/[0.08] ring-1 ring-accent/25"}`}
    >
      <Button
        variant="instrument"
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left text-[13px] focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${c.pass ? "bg-foreground/10 text-foreground/70" : "bg-accent text-accent-foreground"}`}
          >
            {c.pass ? "✓" : "✕"}
          </span>
          <span className="truncate font-medium tabular-nums">{c.name}</span>
        </span>
        <span
          className={`shrink-0 text-xs ${c.pass ? "text-muted-foreground" : "font-semibold text-accent"}`}
        >
          {c.pass ? "passed" : "failed"} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </span>
      </Button>
      {open && (
        <div className="px-3 pb-3 text-[13px] leading-snug motion-safe:animate-sf-in">
          {b !== undefined && h !== undefined && a !== undefined && (
            <dl className="grid grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-xl bg-background/60 px-2.5 py-2">
                <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Loss b → p
                </dt>
                <dd>
                  {b} → <b>{h}</b>
                </dd>
              </div>
              <div className="rounded-xl bg-background/60 px-2.5 py-2">
                <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Difference
                </dt>
                <dd className={c.pass ? "" : "font-semibold text-accent"}>
                  {Math.abs(h - b).toFixed(3)}
                </dd>
              </div>
              <div className="rounded-xl bg-background/60 px-2.5 py-2">
                <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Allowed
                </dt>
                <dd>≤ {a}</dd>
              </div>
            </dl>
          )}
          {!c.pass && <p className="mt-2">{explainCheck(c)}</p>}
          <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-md bg-background/60 p-2 text-[11px]">
            {c.details}
          </pre>
          {c.messages.map((m, i) => (
            <p key={i} className="mt-1 text-xs text-muted-foreground">
              {m}
            </p>
          ))}
          {!c.pass && (
            <p className="mt-2 text-xs text-muted-foreground">
              Sweep points missing from this result:{" "}
              {result.pointsMissing.length ? result.pointsMissing.join(", ") : "none listed"}.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function Evidence({
  result,
  p,
  unit,
  openCheck,
  setOpenCheck,
}: {
  result: HaloResult;
  p: Point;
  unit: string;
  openCheck: string | null;
  setOpenCheck: (c: string | null) => void;
}) {
  const s = pointStatus(p);
  const fit = s === "head-only" || s === "no-fit" || s === "base-only";
  const tone =
    s === "check-failed" || s === "base-only" ? "fail" : s === "head-only" ? "cap" : "plain";
  return (
    <section aria-labelledby="evidence-title" className="evidence-inspector">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="evidence-title" className="text-[22px] font-semibold tracking-tight">
          <span className="text-signal">{pointLabel(p)}</span>
          {p.point !== pointLabel(p) && (
            <>
              {" "}
              <span className="text-[15px] font-normal text-muted-foreground">{p.point}</span>
            </>
          )}
        </h2>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{p.key}</span>
      </div>

      <p
        data-testid="point-verdict"
        className={`mt-3 rounded-2xl px-4 py-3 text-[15px] leading-snug ${tone === "fail" ? "bg-accent/10 text-foreground ring-1 ring-accent/30" : tone === "cap" ? "bg-signal/10 ring-1 ring-signal/30" : "bg-foreground/[0.05]"}`}
      >
        {pointVerdict(p)}
      </p>

      <div className="mt-5 grid gap-5">
        <Pair
          label="Throughput"
          unit={unit}
          d={result.method === "data-processing" ? 1 : 0}
          b={p.baseRate}
          h={p.headRate}
          bFit={p.baseFits}
          hFit={p.headFits}
        />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
          <span className="text-muted-foreground">Halo speedup</span>
          {p.speedup === null ? (
            <span className="font-semibold">none — no baseline comparison</span>
          ) : (
            <span
              className={`font-semibold tabular-nums ${s === "check-failed" ? "text-accent line-through" : ""}`}
            >
              {p.speedup.toFixed(result.method === "data-processing" ? 4 : 2)}×
            </span>
          )}
          {p.withinNoise !== null && (
            <span className="text-muted-foreground">
              {p.withinNoise ? "within" : "outside"} noise
              {p.noiseMargin !== null && ` (±${(p.noiseMargin * 100).toFixed(2)}%)`}
            </span>
          )}
        </div>
        {(p.basePeak !== null || p.headPeak !== null) && (
          <Pair
            label="Peak memory"
            unit="GiB / GPU"
            b={p.basePeak}
            h={p.headPeak}
            d={0}
            lowerBetter
            bFit={p.baseFits}
            hFit={p.headFits}
          />
        )}
        {(p.baseLaunchSeconds !== null || p.headLaunchSeconds !== null) && (
          <Pair
            label="Whole launch"
            unit="seconds"
            b={p.baseLaunchSeconds}
            h={p.headLaunchSeconds}
            d={1}
            lowerBetter
            bFit={p.baseFits}
            hFit={p.headFits}
          />
        )}
        {result.method === "data-processing" && (
          <p className="text-xs text-muted-foreground">
            Preparation only. No model weights, training steps or GPU-memory measurement.
          </p>
        )}
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Fit
        </p>
        <p className="mt-1 text-[13px]">
          {p.baseFits && p.headFits ? "Fits on baseline and patch" : fitText(p)}
          {p.fitProblems.length > 0 && ` — ${p.fitProblems.join("; ")}`}
        </p>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Checks
        </p>
        {p.checks && p.checks.length ? (
          <ul className="mt-1.5 grid gap-1.5">
            {p.checks.map((c) => (
              <CheckRow
                key={c.name}
                c={c}
                result={result}
                open={openCheck === c.name}
                onToggle={() => setOpenCheck(openCheck === c.name ? null : c.name)}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] text-muted-foreground">
            {fit ? "No checks ran — there is no pair of runs to compare." : "No checks recorded."}
          </p>
        )}
      </div>
    </section>
  );
}
