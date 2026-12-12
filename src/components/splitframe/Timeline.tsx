import { useState } from "react";
import { ArrowRight, Check, ScanLine } from "lucide-react";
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
  const time = (max * lens) / 100;
  const checked = p.checks?.length ? p.checks.every((c) => c.pass) : false;
  return (
    <div className="timeline-instrument min-w-0 py-3 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">ALIGNED PREPARATION CLOCKS</p>
          <h2 className="mt-2 text-2xl font-medium">Same input. Earlier finish.</h2>
        </div>
        <ScanLine className="size-5 text-signal" aria-hidden="true" />
      </div>
      <div className="mt-4 grid grid-cols-2 sm:mt-6 gap-5 tabular-nums">
        <div>
          <p className="text-xs text-muted-foreground">Baseline · input rows/s</p>
          <p className="mt-1 text-3xl font-light sm:text-4xl">{number(baseRate)}</p>
        </div>
        <div>
          <p className="text-xs text-signal">Patch · input rows/s</p>
          <p className="mt-1 text-3xl font-medium text-signal sm:text-4xl">{number(patchRate)}</p>
        </div>
      </div>
      <div className="relative mt-4 pb-3 sm:mt-8" data-testid="timelines">
        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-px bg-signal/60"
          style={{ left: `${lens}%` }}
        >
          <span className="absolute -top-5 -translate-x-1/2 whitespace-nowrap rounded bg-background px-1 text-[10px] tabular-nums text-signal">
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
            <div className="relative h-10 bg-foreground sm:h-14/[0.035]">
              <div
                className={`absolute inset-y-0 left-0 transition-[width] duration-500 motion-reduce:transition-none ${side.signal ? "timeline-patch" : "timeline-base"}`}
                style={{ width: `${((side.seconds ?? 0) / max) * 100}%` }}
              />
              <span className="absolute inset-y-0 left-3 flex items-center gap-1 text-xs">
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
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={lens}
          onChange={(e) => setLens(Number(e.target.value))}
          aria-label="Benchmark time lens"
          aria-valuetext={`${number(time)} seconds; baseline ${base !== null && time >= base ? "finished" : "preparing"}, patch ${patch !== null && time >= patch ? "finished" : "preparing"}`}
          className="time-scrubber mt-4 w-full"
        />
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
