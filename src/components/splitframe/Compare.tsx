import type { HaloResult, Point } from "@/lib/halo";
import { compareRuns, pointStatus } from "@/lib/halo";
import type { HistoryEntry } from "@/lib/history";
import { StatusTag } from "./marks";

function Cell({ p }: { p: Point | null }) {
  if (!p) return <span className="text-muted-foreground">not in this run</span>;
  return (
    <span className="flex flex-col">
      <StatusTag status={pointStatus(p)} />
      <span className="tabular-nums text-[13px]">{p.speedup === null ? "no speedup" : `${p.speedup.toFixed(2)}×`}</span>
    </span>
  );
}

export function Compare({ a, aName, others, bId, onPickB, onPick, activeKey }: {
  a: HaloResult; aName: string; others: HistoryEntry[]; bId: number | null;
  onPickB: (id: number) => void; onPick: (key: string) => void; activeKey: string | undefined;
}) {
  const b = others.find((e) => e.id === bId) ?? null;
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-[0_0_0_0.5px_var(--rule)] sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
        <span className="text-muted-foreground">Compare</span>
        <span className="font-medium">{aName}</span>
        <span className="text-muted-foreground">with</span>
        {others.length === 0 ? (
          <span className="text-muted-foreground">open a second result to compare</span>
        ) : (
          <select aria-label="Second run" value={bId ?? ""} onChange={(e) => onPickB(Number(e.target.value))}
            className="min-w-0 max-w-full rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] focus-visible:outline-2 focus-visible:outline-ring">
            <option value="" disabled>Choose a recent result</option>
            {others.map((e) => <option key={e.id} value={e.id}>{e.name}{e.result.synthetic ? " (synthetic)" : ""}</option>)}
          </select>
        )}
      </div>
      {b && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr><th className="py-2 pr-4 font-medium">Point</th><th className="py-2 pr-4 font-medium">This run</th><th className="py-2 pr-4 font-medium">{b.name}</th></tr>
            </thead>
            <tbody>
              {compareRuns(a, b.result).map((r) => (
                <tr key={r.key} onClick={() => r.a && onPick(r.key)} className={`border-t border-border ${r.a ? "cursor-pointer hover:bg-foreground/[0.04]" : ""} ${activeKey === r.key ? "bg-signal/10" : ""}`}>
                  <td className="py-2.5 pr-4"><span className="font-medium">{r.point}</span> <span className="text-xs text-muted-foreground">{r.key}</span></td>
                  <td className="py-2.5 pr-4"><Cell p={r.a} /></td>
                  <td className="py-2.5 pr-4"><Cell p={r.b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            Row verdicts: this run {a.verdict.pass ? "passed" : "failed"} · {b.name} {b.result.verdict.pass ? "passed" : "failed"}. Speedups are Halo's recorded values; a rejected point never counts.
          </p>
        </div>
      )}
    </div>
  );
}
