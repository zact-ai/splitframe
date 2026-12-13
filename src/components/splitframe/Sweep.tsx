import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { failedChecks, pointLabel, pointStatus, type HaloResult, type Point } from "@/lib/halo";

export type Band = "throughput" | "speedup" | "memory";

/** Short state shown under each column; uses Halo's recorded speedup only. */
export function chip(p: Point): { text: string; tone: "fail" | "cap" | "muted" | "good" | "plain" } {
  const s = pointStatus(p);
  const x = p.speedup === null ? "" : `${p.speedup.toFixed(2)}×`;
  if (s === "check-failed") return { text: x ? `${x} rejected` : "rejected", tone: "fail" };
  if (s === "head-only") return { text: "fits on patch only", tone: "cap" };
  if (s === "base-only") return { text: "patch does not fit", tone: "fail" };
  if (s === "no-fit") return { text: "no fit", tone: "muted" };
  if (s === "noise") return { text: `${x} within noise`, tone: "muted" };
  if (s === "faster") return { text: x, tone: "good" };
  if (s === "slower") return { text: `${x} slower`, tone: "plain" };
  return { text: "no speedup", tone: "muted" };
}

const TONE = { fail: "text-accent", cap: "text-signal", muted: "text-muted-foreground", good: "text-foreground", plain: "text-foreground/80" };

type Props = { result: HaloResult; active: number; band: Band; onPick: (i: number) => void; onFailure: (i: number) => void };

/** Connected baseline/patch graphic across the whole sweep, with a draggable focus lens. */
export function Sweep({ result, active, band, onPick, onFailure }: Props) {
  const pts = result.points;
  const n = Math.max(1, pts.length);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(900);
  const drag = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = w < 640 ? 230 : 290;
  const col = w / n;
  const cx = (i: number) => col * (i + 0.5);
  const rates = pts.flatMap((p) => [p.baseRate, p.headRate]).filter((v): v is number => v !== null);
  const peaks = pts.flatMap((p) => [p.basePeak, p.headPeak]).filter((v): v is number => v !== null);
  const rMax = Math.max(1, ...rates) * 1.08, rMin = Math.min(...rates, rMax) * 0.82;
  const pMax = Math.max(1, ...peaks) * 1.05;
  const tTop = 26, tBot = H * 0.56, mTop = H * 0.66, mBot = H - 6;
  const ry = (v: number) => tBot - ((v - rMin) / (rMax - rMin || 1)) * (tBot - tTop);
  const barH = (v: number) => (v / pMax) * (mBot - mTop);

  const path = (get: (p: Point) => number | null) => {
    let d = "", pen = false;
    pts.forEach((p, i) => {
      const v = get(p);
      if (v === null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${cx(i).toFixed(1)},${ry(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const at = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return active;
    return Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n)));
  };
  const down = (e: PointerEvent) => { drag.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); onPick(at(e.clientX)); };
  const move = (e: PointerEvent) => { if (drag.current) { const i = at(e.clientX); if (i !== active) onPick(i); } };
  const up = () => { drag.current = false; };
  const key = (e: KeyboardEvent) => {
    const k = e.key;
    const next = k === "ArrowRight" || k === "ArrowUp" ? active + 1 : k === "ArrowLeft" || k === "ArrowDown" ? active - 1 : k === "Home" ? 0 : k === "End" ? n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    onPick(Math.min(n - 1, Math.max(0, next)));
  };
  const dim = (b: Band) => (band === b || band === "speedup" ? 1 : 0.4);
  const cur = pts[active];

  return (
    <div className="select-none">
      <div ref={box} className="relative touch-pan-y" style={{ height: H }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-testid="sweep">
        {/* Focus lens: a soft raised column that glides to the active point. */}
        <div aria-hidden="true" className="lens absolute inset-y-0 rounded-[20px] transition-[left] duration-500 ease-(--ease-apple) motion-reduce:transition-none"
          style={{ left: `calc(${(active / n) * 100}% + 4px)`, width: `calc(${100 / n}% - 8px)` }} />
        <svg width={w} height={H} className="relative block overflow-visible" aria-hidden="true">
          <text x={2} y={12} className="fill-muted-foreground text-[11px]">Throughput</text>
          <text x={2} y={mTop - 8} className="fill-muted-foreground text-[11px]">Peak memory</text>
          <line x1={0} x2={w} y1={(tBot + mTop) / 2} y2={(tBot + mTop) / 2} stroke="var(--rule)" />
          <g opacity={dim("throughput")} className="transition-opacity duration-300">
            <path d={path((p) => p.baseRate)} fill="none" stroke="var(--ink)" strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="4 4" />
            <path d={path((p) => (failedChecks(p).length ? null : p.headRate))} fill="none" stroke="var(--signal)" strokeWidth={2} />
            {pts.map((p, i) => {
              const fail = failedChecks(p).length > 0;
              const on = i === active;
              const b = p.baseRate, h = p.headRate;
              return (
                <g key={p.key}>
                  {b !== null && h !== null && <line x1={cx(i)} x2={cx(i)} y1={ry(b)} y2={ry(h)} stroke={fail ? "var(--vermilion)" : "var(--signal)"} strokeWidth={on ? 3 : 2} strokeOpacity={on ? 0.9 : 0.45} />}
                  {b !== null && <circle cx={cx(i)} cy={ry(b)} r={on ? 6.5 : 5} fill="var(--paper)" stroke="var(--ink)" strokeOpacity={0.6} strokeWidth={1.75} />}
                  {h !== null && (fail ? (
                    <g>
                      <circle cx={cx(i)} cy={ry(h)} r={on ? 9 : 7} fill="var(--paper)" stroke="var(--vermilion)" strokeWidth={2} />
                      <path d={`M${cx(i) - 3.5},${ry(h) - 3.5}l7,7m0,-7l-7,7`} stroke="var(--vermilion)" strokeWidth={2} strokeLinecap="round" />
                    </g>
                  ) : <circle cx={cx(i)} cy={ry(h)} r={on ? 7.5 : 5.5} fill="var(--signal)" />)}
                  {b === null && h !== null && <text x={cx(i)} y={tBot - 2} textAnchor="middle" className="fill-muted-foreground text-[10px]">no baseline</text>}
                  {b === null && h === null && <text x={cx(i)} y={(tTop + tBot) / 2} textAnchor="middle" className="fill-muted-foreground text-[10px]">not measured</text>}
                </g>
              );
            })}
          </g>
          <g opacity={dim("memory")} className="transition-opacity duration-300">
            {pts.map((p, i) => {
              const bw = Math.min(16, col * 0.16);
              return (
                <g key={p.key}>
                  {p.basePeak !== null
                    ? <rect x={cx(i) - bw - 2} y={mBot - barH(p.basePeak)} width={bw} height={barH(p.basePeak)} rx={3} fill="none" stroke="var(--ink)" strokeOpacity={0.45} strokeWidth={1.25} />
                    : <line x1={cx(i) - bw - 2} x2={cx(i) - 2} y1={mBot} y2={mBot} stroke="var(--ink)" strokeOpacity={0.3} strokeDasharray="2 2" />}
                  {p.headPeak !== null
                    ? <rect x={cx(i) + 2} y={mBot - barH(p.headPeak)} width={bw} height={barH(p.headPeak)} rx={3} fill="var(--signal)" fillOpacity={i === active ? 0.9 : 0.5} className="transition-[fill-opacity] duration-300" />
                    : <line x1={cx(i) + 2} x2={cx(i) + bw + 2} y1={mBot} y2={mBot} stroke="var(--ink)" strokeOpacity={0.3} strokeDasharray="2 2" />}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {pts.map((p, i) => {
          const c = chip(p);
          const fail = failedChecks(p)[0];
          return (
            <div key={p.key} className="flex min-w-0 justify-center px-0.5 pt-2">
              {fail ? (
                <button type="button" onClick={() => onFailure(i)} className={`whitespace-nowrap rounded-full bg-accent/10 px-1.5 sm:px-2 py-0.5 text-[11px] font-medium tabular-nums ring-1 ring-accent/30 transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-ring ${TONE.fail}`}
                  aria-label={`${p.point}: ${c.text}, ${fail.name} failed. Show check`}>
                  <span className="line-through decoration-1">{p.speedup?.toFixed(2)}×</span> <span className="hidden sm:inline">✕ {fail.name}</span><span className="sm:hidden">✕</span>
                </button>
              ) : (
                <span className={`text-center text-[10px] leading-tight sm:text-[11px] font-medium tabular-nums ${TONE[c.tone]}`}>{c.text}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Scrubber: one stop per point; drag, click, touch or arrow keys move the lens. */}
      <div role="slider" tabIndex={0} aria-label="Sequence length" aria-valuemin={1} aria-valuemax={n} aria-valuenow={active + 1}
        aria-valuetext={cur ? `${pointLabel(cur)}, ${chip(cur).text}` : undefined}
        onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="group relative mt-4 h-14 cursor-grab touch-none rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing">
        <div className="absolute inset-x-[calc(100%/var(--n)/2)] top-1/2 h-1 -translate-y-1/2 rounded-full bg-foreground/10" style={{ "--n": n } as CSSProperties} />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-signal transition-[width] duration-500 ease-(--ease-apple) motion-reduce:transition-none"
          style={{ left: col / 2, width: col * active }} />
        <div className="grid h-full" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {pts.map((p, i) => (
            <div key={p.key} className="relative flex items-center justify-center">
              <span className={`relative z-10 rounded-full px-2.5 py-1 text-[13px] font-semibold tabular-nums transition-all duration-300 ease-(--ease-apple) motion-reduce:transition-none ${i === active ? "bg-signal text-signal-foreground shadow-[0_6px_18px_-6px_var(--signal)] scale-110" : "bg-background text-muted-foreground ring-1 ring-foreground/10 group-hover:text-foreground"}`}>
                {pointLabel(p)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-1 text-center text-[11px] text-muted-foreground/70">Drag, tap or use ← → to move the lens · hollow ring = baseline, filled = patch</p>
    </div>
  );
}
