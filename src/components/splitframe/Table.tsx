import type { HaloResult } from "@/lib/halo";
import { pointStatus } from "@/lib/halo";
import { StatusTag } from "./marks";

const f = (v: number | null, d = 0) => (v === null ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));

// Same selection as the chart: click a row or use ↑ ↓ while a row is focused.
export function DataTable({ result, unit, active, onPick }: { result: HaloResult; unit: string; active: number; onPick: (i: number) => void }) {
  const move = (i: number) => {
    const n = Math.max(0, Math.min(result.points.length - 1, i));
    onPick(n);
    document.getElementById(`sf-row-${String(n)}`)?.focus();
  };
  return (
    <div className="overflow-x-auto rounded-2xl bg-surface shadow-[0_0_0_0.5px_var(--rule)]">
      <table className="w-full min-w-[40rem] border-collapse tabular-nums text-[13px]">
        <caption className="sr-only">Measured values per point. Select a row to inspect it; dashes mean unavailable.</caption>
        <thead>
          <tr className="text-left text-[11px] font-medium text-muted-foreground">
            <th className="py-3 pl-5 font-medium">Point</th>
            <th className="font-medium">Status</th>
            <th className="text-right font-medium">Baseline</th>
            <th className="text-right font-medium">Patch</th>
            <th className="text-right font-medium">Speedup</th>
            <th className="pr-5 text-right font-medium">Peak GiB</th>
          </tr>
        </thead>
        <tbody>
          {result.points.map((p, i) => (
            <tr key={p.key} id={`sf-row-${String(i)}`} data-tour={p.key === "16384x1" ? "fit-only" : undefined} tabIndex={i === active ? 0 : -1} aria-selected={i === active}
              onClick={() => onPick(i)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); move(i + 1); }
                else if (e.key === "ArrowUp") { e.preventDefault(); move(i - 1); }
                else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(i); }
              }}
              className={`cursor-pointer border-t border-foreground/[0.06] transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${i === active ? "bg-signal/15" : "hover:bg-foreground/[0.04]"}`}>
              <td className="py-3 pl-5">
                <span className="font-medium">{p.point}</span>
                <span className="ml-2 text-muted-foreground">{p.key}</span>
              </td>
              <td><StatusTag status={pointStatus(p)} /></td>
              <td className="text-right">{f(p.baseRate)}</td>
              <td className="text-right font-medium">{f(p.headRate)}</td>
              <td className="text-right">{p.speedup === null ? "—" : `${p.speedup.toFixed(2)}×`}</td>
              <td className="pr-5 text-right text-muted-foreground">{f(p.basePeak)} → {f(p.headPeak)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-5 py-3 text-[11px] text-muted-foreground">Rates in {unit}. — means unavailable or not measured.</p>
    </div>
  );
}
