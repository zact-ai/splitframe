import type { HistoryEntry } from "@/lib/history";
import { Logo } from "./marks";

// Calm intro screen: what Splitframe is, open a file, try the example, or reopen a recent result.
export function Home({ history, error, onOpen, onExample, onRecent }: {
  history: HistoryEntry[]; error: string | null;
  onOpen: () => void; onExample: () => void; onRecent: (e: HistoryEntry) => void;
}) {
  const recent = history.filter((e) => e.text !== null);
  return (
    <main className="relative mx-auto max-w-[1100px] px-4 pb-24 sm:px-8">
      <div className="stage-field pointer-events-none absolute -top-24 left-1/2 h-[42rem] w-screen -translate-x-1/2" aria-hidden="true" />
      <section className="relative flex flex-col items-center pt-20 text-center sm:pt-32">
        <Logo className="size-14" />
        <h1 className="mt-8 max-w-3xl text-balance font-serif text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.03em] sm:text-[4.25rem]">
          Benchmark evidence, made legible.
        </h1>
        <p className="mt-5 max-w-xl text-balance text-lg text-muted-foreground sm:text-xl">
          Open a Halo result.json and see where a patch helped, where it regressed, and which measurements you can trust. Everything stays in your browser.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={onOpen} className="rounded-full bg-signal px-6 py-2.5 text-[15px] font-medium text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none">
            Open result
          </button>
          <button type="button" onClick={onExample} className="segmented rounded-full px-6 py-2.5 text-[15px] font-medium transition-colors hover:bg-foreground/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            View example
          </button>
        </div>
        <p className="mt-4 text-[13px] text-muted-foreground/80">or drop a file anywhere on this page · the example uses synthetic data</p>
        {error && <p role="alert" className="mt-6 max-w-xl rounded-xl bg-accent/10 px-4 py-3 text-sm ring-1 ring-accent/30">{error}</p>}
      </section>

      <section aria-labelledby="recent-title" className="relative mt-20">
        <h2 id="recent-title" className="text-[13px] font-medium text-muted-foreground">Recent</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-[15px] text-muted-foreground/80">Files you open are remembered here, on this device only.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => onRecent(e)} className="w-full rounded-2xl bg-surface px-5 py-4 text-left shadow-[0_0_0_0.5px_var(--rule)] transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="block truncate text-[15px] font-medium">{e.name}</span>
                  <span className="mt-1 block truncate text-[13px] text-muted-foreground">{e.result.row}</span>
                  <span className="mt-3 flex items-center justify-between text-[12px]">
                    <span className={e.result.verdict.pass ? "text-signal" : "text-accent"}>{e.result.verdict.pass ? "Row passed" : "Row failed"}{e.result.synthetic ? " · synthetic" : ""}</span>
                    <span className="tabular-nums text-muted-foreground">{e.at.toLocaleDateString([], { month: "short", day: "numeric" })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="relative mt-20 grid gap-10 border-t border-foreground/[0.08] pt-10 sm:grid-cols-3">
        {[
          ["Where it helped", "Baseline and patch rates side by side at each sequence length, with Halo's own recorded speedup."],
          ["Where it regressed", "Slower points, memory changes and workloads that fit on only one side are shown, never hidden."],
          ["What to trust", "Failed loss checks and timing noise are called out next to the numbers they invalidate."],
        ].map(([t, d]) => (
          <div key={t}>
            <h3 className="text-[17px] font-semibold tracking-tight">{t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
