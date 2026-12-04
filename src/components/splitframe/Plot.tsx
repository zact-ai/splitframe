import type { HaloResult, Point } from "@/lib/halo";
import { pointStatus } from "@/lib/halo";
import { Mark, StatusTag } from "./marks";

export type Mode = "throughput" | "speedup" | "memory";

const fmt = (v: number, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function niceTicks(lo: number, hi: number, n = 5) {
  const raw = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(+t.toFixed(6));
  return out;
}

function values(p: Point, mode: Mode): { base: number | null; head: number | null } {
  if (mode === "throughput") return { base: p.baseRate, head: p.headRate };
  if (mode === "memory") return { base: p.basePeak, head: p.headPeak };
  // Speedup: baseline is fixed at 1.00; patch sits at Halo's recorded speedup.
  return p.speedup === null ? { base: null, head: null } : { base: 1, head: p.speedup };
}

function domain(r: HaloResult, mode: Mode): [number, number] {
  const vs = r.points.flatMap((p) => Object.values(values(p, mode))).filter((v): v is number => v !== null);
  if (mode === "speedup") {
    const ext = Math.max(0.1, ...vs.map((v) => Math.abs(v - 1))) * 1.25;
    return [1 - ext, 1 + ext];
  }
  if (mode === "memory") return [0, Math.max(1, ...vs) * 1.08];
  if (vs.length === 0) return [0, 1];
  const lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || hi) * 0.12;
  return [Math.max(0, lo - pad), hi + pad];
}

export function fitText(p: Point): string {
  if (!p.baseFits && !p.headFits) return "Did not fit on baseline or patch";
  if (!p.baseFits) return "Fits only on patch · no baseline to compare";
  if (!p.headFits) return "Patch did not fit · baseline only";
  return "Not recorded for this point";
}

export function valueText(p: Point, mode: Mode, unit: string): string {
  const { base, head } = values(p, mode);
  if (mode === "speedup") {
    if (head === null) return "—";
    return `${head.toFixed(2)}×${p.withinNoise ? " (within noise)" : ""}`;
  }
  const u = mode === "memory" ? "GiB" : unit;
  const b = base === null ? "unavailable" : fmt(base);
  const h = head === null ? "unavailable" : fmt(head);
  return `${b} → ${h} ${u}`;
}

type Props = {
  result: HaloResult;
  mode: Mode;
  unit: string;
  active: number;
  hover: number | null;
  onPick: (i: number) => void;
  onHover: (i: number | null) => void;
};

export function Plot({ result, mode, unit, active, hover, onPick, onHover }: Props) {
  const [lo, hi] = domain(result, mode);
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = niceTicks(lo, hi);
  const axisLabel =
    mode === "throughput"
      ? `Throughput, ${unit} · higher is better →`
      : mode === "memory"
        ? "← lower is better · Peak allocated memory, GiB per GPU"
        : "Speedup recorded by Halo, relative to baseline at 1.00×";
  const move = (d: number) => onPick(Math.min(result.points.length - 1, Math.max(0, active + d)));

  return (
    <div>
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)_13rem]">
        <div />
        <div className="relative h-9 border-b border-foreground">
          {ticks.map((t) => (
            <span key={t} className="absolute bottom-1 -translate-x-1/2 font-mono text-[11px] text-muted-foreground" style={{ left: `${x(t)}%` }}>
              {mode === "speedup" ? `${t.toFixed(2)}×` : fmt(t)}
            </span>
          ))}
        </div>
        <div className="hidden sm:block" />
      </div>
      <div
        role="listbox"
        tabIndex={0}
        aria-label={`Benchmark points, ${axisLabel}. Use arrow keys to move between rows.`}
        aria-activedescendant={`row-${active}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); move(1); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
          else if (e.key === "Home") { e.preventDefault(); onPick(0); }
          else if (e.key === "End") { e.preventDefault(); onPick(result.points.length - 1); }
        }}
        onMouseLeave={() => onHover(null)}
        className="relative outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {result.points.map((p, i) => {
          const { base, head } = values(p, mode);
          const status = pointStatus(p);
          const isActive = i === active;
          const measured = base !== null || head !== null;
          return (
            <div
              key={p.key}
              id={`row-${i}`}
              role="option"
              aria-selected={isActive}
              onClick={() => onPick(i)}
              onMouseEnter={() => onHover(i)}
              className={`grid cursor-pointer grid-cols-[5.5rem_minmax(0,1fr)] border-b border-rule py-3 sm:grid-cols-[8rem_minmax(0,1fr)_13rem] ${
                isActive ? "bg-card shadow-[inset_3px_0_0_var(--vermilion)]" : hover === i ? "bg-card/60" : ""
              }`}
            >
              <div className="min-w-0 pl-3 pr-2">
                <div className="font-mono text-sm">{p.key}</div>
                <StatusTag status={status} />
              </div>
              <div className="graph-paper relative h-11 min-w-0">
                {mode === "speedup" && (
                  <div className="absolute inset-y-0 border-l border-dashed border-foreground/60" style={{ left: `${x(1)}%` }} aria-hidden="true" />
                )}
                {isActive && (
                  <div className="absolute inset-x-0 top-1/2 border-t border-accent/40" aria-hidden="true" />
                )}
                {measured ? (
                  <>
                    {base !== null && head !== null && (
                      <div
                        className="absolute top-1/2 h-px bg-foreground transition-all duration-300 motion-reduce:transition-none"
                        style={{ left: `${Math.min(x(base), x(head))}%`, width: `${Math.abs(x(head) - x(base))}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </>
                ) : (
                  <p className="absolute inset-0 flex items-center px-3 text-xs italic text-muted-foreground">
                    {fitText(p)}
                  </p>
                )}
                {base !== null && <MarkPos left={x(base)} side="base" />}
                {head !== null && <MarkPos left={x(head)} side="head" />}
              </div>
              <div className="col-start-2 min-w-0 pt-1 font-mono text-xs sm:col-start-auto sm:pl-4 sm:pt-3">
                {measured ? valueText(p, mode, unit) : <span className="text-muted-foreground">no measurement</span>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span>{axisLabel}</span>
        <span className="inline-flex items-center gap-1"><Mark side="base" /> Baseline</span>
        <span className="inline-flex items-center gap-1"><Mark side="head" /> Patch</span>
      </p>
    </div>
  );
}

function MarkPos({ left, side }: { left: number; side: "base" | "head" }) {
  return (
    <span
      className={`absolute top-1/2 -translate-x-1/2 transition-[left] duration-300 motion-reduce:transition-none ${
        side === "base" ? "-translate-y-[calc(50%+7px)]" : "translate-y-[calc(-50%+7px)]"
      }`}
      style={{ left: `${left}%` }}
      aria-hidden="true"
    >
      <Mark side={side} className="block" />
    </span>
  );
}
