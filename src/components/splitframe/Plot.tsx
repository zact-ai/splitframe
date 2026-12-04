import type { HaloResult, Point } from "@/lib/halo";
import { failedChecks, pointStatus } from "@/lib/halo";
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
    const ext = Math.max(0.1, ...vs.map((v) => Math.abs(v - 1))) * 1.3;
    return [1 - ext, 1 + ext];
  }
  if (mode === "memory") return [0, Math.max(1, ...vs) * 1.1];
  if (vs.length === 0) return [0, 1];
  const lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || hi) * 0.16;
  return [Math.max(0, lo - pad), hi + pad];
}

export function fitText(p: Point): string {
  if (!p.baseFits && !p.headFits) return "Did not fit on baseline or patch";
  if (!p.baseFits) return "Fits only on patch · baseline did not fit";
  if (!p.headFits) return "Patch did not fit · baseline only";
  return "Not recorded for this point";
}

export function valueText(p: Point, mode: Mode, unit: string): string {
  const { base, head } = values(p, mode);
  if (mode === "speedup") {
    if (head === null) return p.baseFits !== p.headFits ? "no speedup · capacity only" : "no speedup";
    return `${head.toFixed(2)}×${p.withinNoise ? " (within noise)" : ""}`;
  }
  const u = mode === "memory" ? "GiB" : unit;
  const b = base === null ? "—" : fmt(base);
  const h = head === null ? "—" : fmt(head);
  return `${b} → ${h} ${u}`;
}

const label = (v: number, mode: Mode) => (mode === "speedup" ? `${v.toFixed(2)}×` : fmt(v));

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
        : "Speedup recorded by Halo · baseline fixed at 1.00×";
  const move = (d: number) => onPick(Math.min(result.points.length - 1, Math.max(0, active + d)));
  const cols = "grid grid-cols-[4.75rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)_10.5rem]";

  return (
    <div className="min-w-0">
      <div className={cols}>
        <div className="pb-1 pl-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground self-end">Point</div>
        <div className="relative mx-3 h-7 border-b border-foreground">
          {ticks.map((t) => (
            <span key={t} className="absolute bottom-1 -translate-x-1/2 font-mono text-[10px] tabular-nums text-muted-foreground" style={{ left: `${x(t)}%` }}>
              {label(t, mode)}
            </span>
          ))}
        </div>
        <div className="hidden self-end pb-1 pl-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:block">
          {mode === "speedup" ? "Halo records" : "Baseline → patch"}
        </div>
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
        className="group/list relative outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {result.points.map((p, i) => {
          const { base, head } = values(p, mode);
          const status = pointStatus(p);
          const isActive = i === active;
          const suspect = status === "check-failed";
          const failName = failedChecks(p).map((c) => c.name).join(", ");
          const missingBase = base === null && head !== null && !p.baseFits;
          const missingHead = head === null && base !== null && !p.headFits;
          const measured = base !== null || head !== null;
          const baseLeftOfHead = base !== null && head !== null ? base <= head : true;
          return (
            <div
              key={p.key}
              id={`row-${i}`}
              role="option"
              aria-selected={isActive}
              aria-label={`${p.point}. ${valueText(p, mode, unit)}. ${suspect ? `Rejected: ${failName} failed.` : ""}`}
              onClick={() => onPick(i)}
              onMouseEnter={() => onHover(i)}
              className={`relative ${cols} cursor-pointer border-b border-rule transition-colors duration-150 motion-reduce:transition-none ${
                isActive ? "bg-card" : hover === i ? "bg-card/70" : ""
              }`}
            >
              {isActive && <span className="absolute inset-y-0 left-0 w-1 bg-accent" aria-hidden="true" />}
              {isActive && (
                <span className="absolute -right-[1.35rem] top-1/2 hidden h-px w-[1.35rem] bg-accent lg:block" aria-hidden="true" />
              )}
              <div className="min-w-0 py-2.5 pl-3 pr-1">
                <div className="flex items-baseline gap-1.5">
                  <span className={`font-mono text-[10px] tabular-nums ${isActive ? "bg-accent px-1 text-accent-foreground" : "text-muted-foreground"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-sm font-medium">{p.key.replace(/x1$/, "")}</span>
                </div>
                <StatusTag status={status} />
              </div>
              <div className={`relative mx-3 h-16 min-w-0 ${suspect ? "hatch-suspect" : "graph-paper"}`}>
                {mode === "speedup" && (
                  <div className="absolute inset-y-0 border-l border-dashed border-foreground/50" style={{ left: `${x(1)}%` }} aria-hidden="true" />
                )}
                {base !== null && head !== null && (
                  <div
                    className={`absolute top-1/2 h-0 border-t transition-all duration-300 motion-reduce:transition-none ${suspect ? "border-dashed border-accent" : "border-foreground"}`}
                    style={{ left: `${Math.min(x(base), x(head))}%`, width: `${Math.abs(x(head) - x(base))}%` }}
                    aria-hidden="true"
                  />
                )}
                {!measured && (
                  <p className="absolute inset-0 flex items-center px-2 text-xs italic text-muted-foreground">
                    {mode === "speedup" && p.baseFits !== p.headFits ? `${fitText(p)} · no speedup` : fitText(p)}
                  </p>
                )}
                {base !== null && <MarkPos left={x(base)} side="base" text={label(base, mode)} towardLeft={baseLeftOfHead} />}
                {head !== null && <MarkPos left={x(head)} side="head" text={label(head, mode)} towardLeft={!baseLeftOfHead} ring={suspect} />}
                {missingBase && <Ghost side="base" text="baseline did not fit" />}
                {missingHead && <Ghost side="head" text="patch did not fit" />}
                {suspect && (
                  <span className="absolute right-1 top-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">✕ rejected</span>
                )}
              </div>
              <div className="col-start-2 min-w-0 px-3 pb-2 font-mono text-xs tabular-nums sm:col-start-auto sm:self-center sm:pb-0">
                {measured ? (
                  <>
                    <span>{valueText(p, mode, unit)}</span>
                    {suspect && <span className="block text-[10px] text-accent">{failName} failed</span>}
                  </>
                ) : (
                  <span className="text-muted-foreground">{mode === "speedup" && p.baseFits !== p.headFits ? "no speedup" : "no measurement"}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 px-3 text-xs text-muted-foreground">
        <span>{axisLabel}</span>
        <span className="inline-flex items-center gap-1"><Mark side="base" /> Baseline</span>
        <span className="inline-flex items-center gap-1"><Mark side="head" /> Patch</span>
        <span className="inline-flex items-center gap-1"><span className="hatch-suspect inline-block size-3 border border-accent" /> Rejected by a check</span>
      </p>
    </div>
  );
}

function MarkPos({ left, side, text, towardLeft, ring = false }: { left: number; side: "base" | "head"; text: string; towardLeft: boolean; ring?: boolean }) {
  // Labels sit beside their mark, flipped inward near the plot edges so they never overflow.
  const flip = towardLeft ? left < 16 : left > 84;
  const toLeft = flip ? !towardLeft : towardLeft;
  const lane = side === "base" ? "top-[30%]" : "top-[70%]";
  return (
    <span
      className={`absolute ${lane} -translate-x-1/2 -translate-y-1/2 transition-[left] duration-300 motion-reduce:transition-none`}
      style={{ left: `${left}%` }}
      aria-hidden="true"
    >
      <span className={`block ${ring ? "rounded-full outline-2 outline-offset-1 outline-accent" : ""}`}>
        <Mark side={side} className="block" />
      </span>
      <span
        className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-[11px] tabular-nums ${side === "head" ? "font-semibold" : ""} ${
          toLeft ? "right-full mr-1.5" : "left-full ml-1.5"
        }`}
      >
        {text}
      </span>
    </span>
  );
}

function Ghost({ side, text }: { side: "base" | "head"; text: string }) {
  const lane = side === "base" ? "top-[30%]" : "top-[70%]";
  return (
    <span className={`absolute left-1 ${lane} flex -translate-y-1/2 items-center gap-1.5`} aria-hidden="true">
      <span className="block size-3 border border-dashed border-foreground/60" />
      <span className="whitespace-nowrap text-[11px] italic text-muted-foreground">{text}</span>
    </span>
  );
}
