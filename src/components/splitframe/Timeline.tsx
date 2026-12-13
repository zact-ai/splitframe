import { useState } from "react";
import { ArrowRight, Check, GripVertical, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { preparationTimings, pointVerdict, type Point } from "@/lib/halo";

const number = (n: number | null, digits = 1) =>
  n === null
    ? "unavailable"
    : n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Aligned clocks share an actual seconds scale; scrubbing inspects time, not an invented measurement. */
export function Timeline({ p }: { p: Point }) {
  const [lens, setLens] = useState(50);
  const [repeat, setRepeat] = useState<number | null>(null);
  const medians = preparationTimings(p);
  const baseLaunch = repeat === null ? undefined : p.baseLaunches[repeat];
  const patchLaunch = repeat === null ? undefined : p.headLaunches[repeat];
  const base = repeat === null ? medians.base : (baseLaunch?.clockSeconds ?? null);
  const patch = repeat === null ? medians.patch : (patchLaunch?.clockSeconds ?? null);
  const baseRate = repeat === null ? p.baseRate : (baseLaunch?.rate ?? null);
  const patchRate = repeat === null ? p.headRate : (patchLaunch?.rate ?? null);
  const max = Math.max(base ?? 0, patch ?? 0, 1);
  const gap = base !== null && patch !== null ? base - patch : null;
  const patchFinish = patch === null ? null : (patch / max) * 100;
  const time = (max * lens) / 100;
  const checked = p.checks?.length ? p.checks.every((c) => c.pass) : false;
  return (
    <div className="timeline-instrument min-w-0 py-3 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">
            MEASURED IMPRESSION / ALIGNED PREPARATION CLOCKS
          </p>
          <h2 className="mt-2 text-2xl font-medium sm:text-4xl">Same input. Earlier finish.</h2>
        </div>
        <ScanLine className="hidden size-5 text-signal sm:block" aria-hidden="true" />
      </div>
      <div className="mt-4 grid grid-cols-2 sm:mt-6 gap-5 tabular-nums">
        <div>
          <p className="text-xs text-muted-foreground">Baseline · input rows/s</p>
          <p className="mt-1 text-4xl font-light sm:text-5xl">{number(baseRate)}</p>
        </div>
        <div>
          <p className="text-xs text-signal">Patch · input rows/s</p>
          <p className="mt-1 text-4xl font-medium text-signal sm:text-5xl">{number(patchRate)}</p>
        </div>
      </div>
      <p className="mt-5 text-xs text-signal">
        Drag the handle across both clocks to discover when the patch finishes.
      </p>
      <div
        className="relative mt-7 pb-3 touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-4"
        data-testid="timelines"
        data-tour="lens"
        role="slider"
        tabIndex={0}
        aria-label="Benchmark time lens"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={lens}
        aria-valuetext={`${number(time)} seconds; baseline ${base !== null && time >= base ? "finished" : "preparing"}, patch ${patch !== null && time >= patch ? "finished" : "preparing"}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const bounds = e.currentTarget.getBoundingClientRect();
          setLens(Math.max(0, Math.min(100, ((e.clientX - bounds.left) / bounds.width) * 100)));
          e.currentTarget.focus();
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const bounds = e.currentTarget.getBoundingClientRect();
          setLens(Math.max(0, Math.min(100, ((e.clientX - bounds.left) / bounds.width) * 100)));
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onKeyDown={(e) => {
          const delta =
            e.key === "ArrowRight" || e.key === "ArrowUp"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowDown"
                ? -1
                : 0;
          if (delta || e.key === "Home" || e.key === "End") {
            e.preventDefault();
            setLens((v) =>
              e.key === "Home" ? 0 : e.key === "End" ? 100 : Math.max(0, Math.min(100, v + delta)),
            );
          }
        }}
      >
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-px bg-signal/60"
          style={{ left: `${lens}%` }}
        >
          <span
            className="absolute top-7 bottom-8 -translate-x-1/2 w-9 rounded-full border border-signal/50 bg-signal/10 flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="rounded-full bg-background p-1 text-signal shadow-sm">
              <GripVertical className="size-4" />
            </span>
          </span>
          <span
            className={`absolute -top-5 whitespace-nowrap rounded bg-background px-1 text-xs tabular-nums text-signal ${lens < 10 ? "" : lens > 90 ? "-translate-x-full" : "-translate-x-1/2"}`}
          >
            {number(time)} s
          </span>
        </div>
        {[
          { name: "Baseline", seconds: base, signal: false },
          { name: "Patch", seconds: patch, signal: true },
        ].map((side) => (
          <div key={side.name} className="relative mb-3 sm:mb-4">
            <div className="mb-2 flex justify-between text-xs">
              <span className={side.signal ? "text-signal" : "text-muted-foreground"}>
                {side.name}
              </span>
              <span className="tabular-nums">{number(side.seconds, 3)} s</span>
            </div>
            <div className="relative h-20 bg-foreground/[0.035] sm:h-28">
              {side.signal && gap !== null && gap > 0 && patchFinish !== null && (
                <div
                  aria-hidden="true"
                  className="completion-gap absolute inset-y-0 border-y border-signal/25"
                  style={{ left: `${patchFinish}%`, width: `${(gap / max) * 100}%` }}
                />
              )}
              <div
                className={`absolute inset-y-0 left-0 transition-[width] duration-500 motion-reduce:transition-none ${side.signal ? "timeline-patch" : "timeline-base"}`}
                style={{ width: `${((side.seconds ?? 0) / max) * 100}%` }}
              />
              <span className="absolute inset-y-0 left-3 flex items-center gap-1 text-sm">
                {side.seconds === null ? (
                  "Clock unavailable"
                ) : time >= side.seconds ? (
                  <>
                    <Check className="size-3" />
                    Finished
                  </>
                ) : (
                  "Preparation"
                )}
              </span>
              {side.seconds !== null && (
                <span
                  className="absolute inset-y-0 w-px bg-foreground/40"
                  style={{ left: `calc(${(side.seconds / max) * 100}% - 1px)` }}
                />
              )}
            </div>
          </div>
        ))}
        <div className="flex justify-between text-[10px] tabular-nums text-muted-foreground">
          <span>0 s · aligned start</span>
          <span>{number(max)} s</span>
        </div>
        {gap !== null && gap > 0 && patchFinish !== null && (
          <div
            data-testid="completion-gap"
            className="mt-4 flex items-baseline justify-end gap-2 text-signal"
          >
            <span className="text-2xl font-medium tabular-nums sm:text-3xl">
              {number(gap, 3)} s
            </span>
            <span className="text-xs">
              completion gap · {repeat === null ? "median" : `R${repeat + 1}`} clock
            </span>
          </div>
        )}
      </div>
      <div
        className="mt-2 flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Measured repeat"
      >
        <Button
          variant="instrument"
          size="sm"
          aria-pressed={repeat === null}
          onClick={() => setRepeat(null)}
        >
          Median
        </Button>
        {p.baseLaunches.slice(0, p.headLaunches.length).map((_, i) => (
          <Button
            key={i}
            variant="instrument"
            size="sm"
            aria-pressed={repeat === i}
            onClick={() => setRepeat(i)}
          >
            R{i + 1}
          </Button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
        <span className="flex items-center gap-2">
          <ArrowRight className="size-4 text-signal" />
          {medians.saved === null
            ? "Preparation clock unavailable"
            : `${number(medians.saved, 3)} s saved on the median preparation clock`}
        </span>
        <span className={checked ? "text-signal" : "text-accent"}>
          {checked ? "Ordered output preserved" : "Inspect recorded checks"}
        </span>
      </div>
      <p className="sr-only">{pointVerdict(p)}</p>
    </div>
  );
}
