import { useLayoutEffect, useRef, useState } from "react";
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
  onLocate?: (loc: { top: number; height: number }) => void;
};

export function Plot({ result, mode, unit, active, hover, onPick, onHover, onLocate }: Props) {
  const [lo, hi] = domain(result, mode);
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = niceTicks(lo, hi);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [loc, setLoc] = useState<{ top: number; height: number } | null>(null);
  const scrubbing = useRef(false);
  const axisLabel =
    mode === "throughput"
      ? `Throughput, ${unit} · higher is better`
      : mode === "memory"
        ? "Peak allocated memory, GiB per GPU · lower is better"
        : "Speedup recorded by Halo · baseline fixed at 1.00×";
  const move = (d: number) => onPick(Math.min(result.points.length - 1, Math.max(0, active + d)));

  // The locator glides to the active row; measured so it tracks any row height.
  useLayoutEffect(() => {
    const el = rows.current[active];
    if (!el) return;
    setLoc({ top: el.offsetTop, height: el.offsetHeight });
    // Report the row position relative to the Plot root so a parent can attach the evidence lens.
    onLocate?.({ top: el.offsetTop + (el.parentElement?.offsetTop ?? 0), height: el.offsetHeight });
  }, [active, mode, result, onLocate]);

  const rowAt = (y: number) => rows.current.findIndex((el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return y >= r.top && y < r.bottom;
  });

  const cols = "grid grid-cols-[5.25rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)_11rem]";

  return (
    <div className="relative min-w-0">
      <div className={cols}>
        <div />
        <div className="relative mx-4 h-7">
          {ticks.map((t) => (
            <span key={t} className="absolute bottom-1.5 -translate-x-1/2 text-[11px] tabular-nums text-muted-foreground" style={{ left: `${x(t)}%` }}>
              {label(t, mode)}
            </span>
          ))}
        </div>
      </div>
      <div
        role="listbox"
        tabIndex={0}
        aria-label={`Benchmark points, ${axisLabel}. Use arrow keys, or drag vertically, to move between rows.`}
        aria-activedescendant={`row-${active}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); move(1); }
          else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
          else if (e.key === "Home") { e.preventDefault(); onPick(0); }
          else if (e.key === "End") { e.preventDefault(); onPick(result.points.length - 1); }
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return; // touch keeps native scrolling; tap selects via click
          scrubbing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const i = rowAt(e.clientY);
          if (i >= 0) onPick(i);
        }}
        onPointerMove={(e) => {
          const i = rowAt(e.clientY);
          if (scrubbing.current && i >= 0 && i !== active) onPick(i);
          else onHover(i >= 0 ? i : null);
        }}
        onPointerUp={() => { scrubbing.current = false; }}
        onPointerLeave={() => onHover(null)}
        className="relative cursor-ns-resize select-none rounded-2xl outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {/* vertical gridlines shared by every row */}
        <div className={`pointer-events-none absolute inset-0 ${cols}`} aria-hidden="true">
          <div />
          <div className="relative mx-4">
            {ticks.map((t) => <span key={t} className="absolute inset-y-0 border-l border-rule" style={{ left: `${x(t)}%` }} />)}
            {mode === "speedup" && <span className="absolute inset-y-0 border-l border-dashed border-foreground/35" style={{ left: `${x(1)}%` }} />}
          </div>
        </div>
        {loc && (
          <div
            className="pointer-events-none absolute inset-x-0 rounded-xl bg-signal/[0.07] shadow-[0_0_0_1px_color-mix(in_oklab,var(--signal)_35%,transparent),0_10px_40px_-10px_color-mix(in_oklab,var(--signal)_35%,transparent)] transition-[top,height] duration-300 ease-out motion-reduce:transition-none"
            style={{ top: loc.top, height: loc.height }}
            aria-hidden="true"
          />
        )}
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
              ref={(el) => { rows.current[i] = el; }}
              id={`row-${i}`}
              role="option"
              aria-selected={isActive}
              aria-label={`${p.point}. ${valueText(p, mode, unit)}. ${suspect ? `Rejected: ${failName} failed.` : ""}`}
              onClick={() => onPick(i)}
              className={`relative ${cols} rounded-xl transition-opacity duration-300 motion-reduce:transition-none ${
                isActive || hover === i ? "opacity-100" : "opacity-75"
              }`}
            >
              <div className="min-w-0 py-3 pl-4 pr-1">
                <div className="flex items-baseline gap-2">
                  <span className={`text-[11px] tabular-nums ${isActive ? "text-signal" : "text-muted-foreground"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-base font-semibold tabular-nums">{p.key.replace(/x1$/, "")}</span>
                </div>
                <StatusTag status={status} />
              </div>
              <div className="relative mx-4 h-16 min-w-0">
                {base !== null && head !== null && (
                  <div
                    className={`absolute top-1/2 h-0 border-t-2 transition-all duration-500 ease-out motion-reduce:transition-none ${suspect ? "border-dotted border-accent/60" : "border-foreground/45"}`}
                    style={{ left: `${Math.min(x(base), x(head))}%`, width: `${Math.abs(x(head) - x(base))}%` }}
                    aria-hidden="true"
                  />
                )}
                {!measured && (
                  <p className="absolute inset-0 flex items-center text-sm text-muted-foreground">
                    {mode === "speedup" && p.baseFits !== p.headFits ? `${fitText(p)} · no speedup` : fitText(p)}
                  </p>
                )}
                {base !== null && <MarkPos left={x(base)} side="base" text={label(base, mode)} towardLeft={baseLeftOfHead} />}
                {head !== null && <MarkPos left={x(head)} side="head" text={label(head, mode)} towardLeft={!baseLeftOfHead} suspect={suspect} />}
                {missingBase && <Ghost side="base" text="baseline did not fit" />}
                {missingHead && <Ghost side="head" text="patch did not fit" />}
              </div>
              <div className="col-start-2 min-w-0 px-4 pb-3 text-sm tabular-nums sm:col-start-auto sm:self-center sm:pb-0">
                {measured ? (
                  <>
                    <span className={suspect ? "text-muted-foreground" : ""}>{valueText(p, mode, unit)}</span>
                    {suspect && <span className="mt-0.5 block text-xs font-medium text-accent">Rejected · {failName} failed</span>}
                  </>
                ) : (
                  <span className="text-muted-foreground">{mode === "speedup" && p.baseFits !== p.headFits ? "no speedup" : "no measurement"}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 px-4 text-xs text-muted-foreground">
        <span>{axisLabel}</span>
        <span className="inline-flex items-center gap-1.5"><Mark side="base" /> Baseline</span>
        <span className="inline-flex items-center gap-1.5"><Mark side="head" /> Patch</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-full border-2 border-accent/70 bg-foreground/40" /> Rejected by a check</span>
      </p>
    </div>
  );
}

function MarkPos({ left, side, text, towardLeft, suspect = false }: { left: number; side: "base" | "head"; text: string; towardLeft: boolean; suspect?: boolean }) {
  // Labels sit beside their mark, flipped inward near the plot edges so they never overflow.
  const flip = towardLeft ? left < 16 : left > 84;
  const toLeft = flip ? !towardLeft : towardLeft;
  const lane = side === "base" ? "top-[30%]" : "top-[70%]";
  return (
    <span
      className={`absolute ${lane} -translate-x-1/2 -translate-y-1/2 transition-[left] duration-500 ease-out motion-reduce:transition-none`}
      style={{ left: `${left}%` }}
      aria-hidden="true"
    >
      {suspect ? (
        <span className="block size-3 rounded-full border-2 border-accent/80 bg-foreground/40" />
      ) : (
        <Mark side={side} className="block" />
      )}
      <span
        className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-xs tabular-nums ${side === "head" ? "font-semibold" : "text-muted-foreground"} ${
          suspect ? "text-muted-foreground" : ""
        } ${toLeft ? "right-full mr-2" : "left-full ml-2"}`}
      >
        {text}
      </span>
    </span>
  );
}

function Ghost({ side, text }: { side: "base" | "head"; text: string }) {
  const lane = side === "base" ? "top-[30%]" : "top-[70%]";
  return (
    <span className={`absolute left-0 ${lane} flex -translate-y-1/2 items-center gap-2`} aria-hidden="true">
      <span className="block size-3 rounded-full border border-dashed border-foreground/50" />
      <span className="whitespace-nowrap text-xs italic text-muted-foreground">{text}</span>
    </span>
  );
}
