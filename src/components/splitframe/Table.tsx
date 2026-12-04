import type { HaloResult } from "@/lib/halo";
import { pointStatus } from "@/lib/halo";
import { StatusTag } from "./marks";

const f = (v: number | null, d = 0) => (v === null ? "unavailable" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));

export function DataTable({ result, unit, active, onPick }: { result: HaloResult; unit: string; active: number; onPick: (i: number) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse font-mono text-sm">
        <caption className="sr-only">Measured values per point. Select a row to inspect it.</caption>
        <thead>
          <tr className="border-b border-foreground text-left font-sans text-xs text-muted-foreground">
            <th className="py-2 pl-3 font-medium">Point</th>
            <th className="font-medium">Status</th>
            <th className="text-right font-medium">Baseline {unit}</th>
            <th className="text-right font-medium">Patch {unit}</th>
            <th className="text-right font-medium">Speedup</th>
            <th className="pr-3 text-right font-medium">Peak GiB b → p</th>
          </tr>
        </thead>
        <tbody>
          {result.points.map((p, i) => (
            <tr key={p.key} aria-selected={i === active} className={`border-b border-rule ${i === active ? "bg-card shadow-[inset_3px_0_0_var(--vermilion)]" : ""}`}>
              <td className="py-2 pl-3">
                <button type="button" onClick={() => onPick(i)} className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                  {p.key}
                </button>
              </td>
              <td><StatusTag status={pointStatus(p)} /></td>
              <td className="text-right">{f(p.baseRate)}</td>
              <td className="text-right">{f(p.headRate)}</td>
              <td className="text-right">{p.speedup === null ? "none" : `${p.speedup.toFixed(2)}×`}</td>
              <td className="pr-3 text-right">{f(p.basePeak)} → {f(p.headPeak)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
