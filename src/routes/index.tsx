import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearSaved, loadSaved, save, type HistoryEntry } from "@/lib/history";
import example from "@/lib/example-result.json";
import { failedChecks, firstFailureIndex, headline, parseResult, verdictSentence, rateUnit, type HaloResult } from "@/lib/halo";
import { Logo } from "@/components/splitframe/marks";
import type { Mode } from "@/components/splitframe/Plot";
import { summary } from "@/components/splitframe/Inspector";
import { Sweep } from "@/components/splitframe/Sweep";
import { Evidence } from "@/components/splitframe/Evidence";
import { DataTable } from "@/components/splitframe/Table";
import { Compare } from "@/components/splitframe/Compare";
import { useSplitframeTools } from "@/hooks/use-splitframe-tools";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Splitframe — Halo benchmark evidence viewer" },
      { name: "description", content: "Open a Halo result.json and see where a patch helped, where it regressed, and which measurements hold." },
      { property: "og:title", content: "Splitframe — Halo benchmark evidence viewer" },
      { property: "og:description", content: "A linked plot and evidence inspector for White Circle Halo benchmark results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const EXAMPLE_TEXT = JSON.stringify(example);
function loadExample(): HaloResult {
  const r = parseResult(EXAMPLE_TEXT);
  if (!r.ok) throw new Error(r.error);
  return r.result;
}

const LINKS = {
  repo: "https://github.com/whitecircle/halo",
  docs: "https://whitecircle.com/halo/docs",
  protocol: "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/agent-docs/optimization/reference-benchmarks.md",
  judging: "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/judging.py",
  writer: "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/compare.py",
  config: "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/configs/gemma4-26b-a4b-sft-ep2.yaml",
  guide: "https://whitecircle.notion.site/Halo-Competition-Participant-Guide-426c3dbe979081339184c8e3efef870d",
  rules: "https://whitecircle.notion.site/Optimization-426c3dbe9790812b871cfa762a2b283e",
  lovable: "https://whitecircle.notion.site/Lovable-426c3dbe979081609a08fcd8065e75e4",
};

function Index() {
  const initial = loadExample();
  const [result, setResult] = useState<HaloResult>(initial);
  const [fileName, setFileName] = useState("example-result.json");
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(() => Math.max(0, firstFailureIndex(initial)));
  const [mode, setMode] = useState<Mode>("throughput");
  const [view, setView] = useState<"sweep" | "table" | "compare">("sweep");
  const [compareId, setCompareId] = useState<number | null>(null);
  const [openCheck, setOpenCheck] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const exampleEntry = (): HistoryEntry => ({ id: 0, name: "example-result.json", result: initial, at: new Date(), text: null });
  const [history, setHistory] = useState<HistoryEntry[]>(() => [exampleEntry()]);
  const [recentOpen, setRecentOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);

  const unit = rateUnit(result);
  const hasMemory = result.points.some((p) => p.basePeak !== null || p.headPeak !== null);
  const head = headline(result);
  const current = result.points[Math.min(active, result.points.length - 1)];
  const modes = ["throughput", "speedup", ...(hasMemory ? ["memory"] as const : [])] as Mode[];

  useEffect(() => {
    const saved = loadSaved();
    loaded.current = true;
    // Shareable link: ?run=example&point=4096x1&view=sweep opens straight on that point.
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view"), k = q.get("point"), m = q.get("mode");
    if (m === "throughput" || m === "speedup" || m === "memory") setMode(m);
    if (v === "sweep" || v === "table" || v === "compare") setView(v);
    if (q.get("run") === "example") {
      const i = initial.points.findIndex((p) => p.key === k);
      if (i >= 0) setActive(i);
    }
    if (saved.length) setHistory((h) => [...saved, ...h.filter((e) => !saved.some((s) => s.name === e.name))]);
  }, []);
  useEffect(() => { if (loaded.current) save(history); }, [history]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (result.synthetic) q.set("run", "example");
    if (current) q.set("point", current.key);
    q.set("view", view);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}${window.location.hash}`);
  });
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setCopied(false); }
  };

  const pick = useCallback((i: number, r: HaloResult = result) => {
    setActive(i);
    setOpenCheck(null);
    const p = r.points[i];
    if (p) setAnnounce(`Selected ${String(i + 1)} of ${String(r.points.length)}. ${summary(p, rateUnit(r))}`);
  }, [result]);

  const showFailure = (i: number) => {
    const p = result.points[i];
    pick(i);
    setView("sweep");
    const c = p ? failedChecks(p)[0] : undefined;
    if (c) setOpenCheck(c.name);
  };

  const accept = (r: HaloResult, name: string, record = true, text: string | null = null) => {
    if (record) setHistory((h) => [{ id: Date.now(), name, result: r, at: new Date(), text }, ...h.filter((e) => e.name !== name)].slice(0, 12));
    setRecentOpen(false);
    setResult(r);
    setFileName(name);
    setError(null);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null)) setMode("throughput");
    pick(Math.max(0, firstFailureIndex(r)), r);
  };

  const readFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseResult(text);
    if (parsed.ok) accept(parsed.result, file.name, true, text);
    else setError(`${file.name} could not be opened: ${parsed.error} The previous result is still shown.`);
  };

  useSplitframeTools({ result, fileName, active, modes, synthetic: result.synthetic, pick: (i) => pick(i), changeMode: (m) => { setView("sweep"); setMode(m); } });
  const ff = firstFailureIndex(result);

  return (
    <div
      className="min-h-screen overflow-x-clip"
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f) void readFile(f);
      }}
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-4 z-50 flex items-center justify-center rounded-3xl border-2 border-dashed border-signal bg-background/85">
          <p className="text-2xl font-light">Drop a Halo result.json</p>
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-foreground/[0.08] bg-background/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto grid h-14 max-w-[1400px] grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => { setRecentOpen(false); window.scrollTo({ top: 0 }); }} aria-label="Splitframe, back to top" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
              <Logo className="size-6 shrink-0" />
              <span className="text-[15px] font-semibold tracking-tight">Splitframe</span>
            </button>
          </div>
          <nav aria-label="Sections" className={`hidden items-center gap-1 text-[13px] text-muted-foreground md:flex`}>
            {([["Evidence", "#evidence"], ["How Halo measures", "#method"], ["Provenance", "#provenance"]] as const).map(([t, h]) => (
              <a key={h} href={h} className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">{t}</a>
            ))}
          </nav>
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <div className="relative">
              <button type="button" aria-expanded={recentOpen} aria-haspopup="true" onClick={() => setRecentOpen((o) => !o)}
                className="rounded-full px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                Recent <span className="tabular-nums text-foreground/50">{history.length}</span>
              </button>
              {recentOpen && (
                <div className="material fixed inset-x-3 top-16 z-50 rounded-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 p-1.5 motion-safe:animate-sf-in" onKeyDown={(e) => { if (e.key === "Escape") setRecentOpen(false); }}>
                  <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">Recent results</p>
                  <ul>
                    {history.map((e) => (
                      <li key={e.id}>
                        <button type="button" onClick={() => accept(e.result, e.name, false)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] transition-colors hover:bg-foreground/[0.08] focus-visible:outline-2 focus-visible:outline-ring ${e.name === fileName ? "bg-signal/15" : ""}`}>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{e.name}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">{e.result.row}{e.result.synthetic ? " · synthetic" : ""} · {e.result.verdict.pass ? "passed" : "failed"}</span>
                          </span>
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{e.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-1 text-[11px] text-muted-foreground/70">
                    <span>Saved in this browser only.</span>
                    <button type="button" onClick={() => { clearSaved(); setHistory([exampleEntry()]); }} className="rounded-md px-1.5 py-0.5 text-signal hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Clear history</button>
                  </div>
                </div>
              )}
            </div>
            <button type="button" onClick={() => accept(loadExample(), "example-result.json")} aria-label="Restore example" className="hidden rounded-full sm:inline-block px-3 py-1.5 text-[13px] text-signal transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
              Restore example
            </button>
            <button type="button" onClick={() => inputRef.current?.click()} className="rounded-full bg-signal px-4 py-1.5 text-[13px] font-medium text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Open result
            </button>
            <input ref={inputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Open result file" tabIndex={-1}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
          </div>
        </div>
      </header>

      {result.synthetic && (
        <div data-testid="synthetic-label" role="note" className="border-b border-signal/20 bg-signal/[0.08]">
          <p className="mx-auto flex max-w-[1400px] items-center gap-2 px-4 py-2 text-[13px] sm:px-8">
            <span className="size-1.5 shrink-0 rounded-full bg-signal" aria-hidden="true" />
            <span><b className="font-semibold">Illustrative example</b> — fabricated UI test data; no hardware ran this experiment.</span>
          </p>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-8">
        {error && <p role="alert" className="mt-4 rounded-xl bg-accent/10 px-4 py-3 text-sm ring-1 ring-accent/30">{error}</p>}

        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-end gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-muted-foreground"><span className="font-medium text-foreground/80">{result.row}</span> · {result.modelId ?? "model unavailable"} · {result.baseCommit ?? "?"} → {result.headCommit ?? "?"} · {fileName}</p>
            <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span data-testid="row-verdict" className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${head.tone === "fail" ? "bg-accent/15 text-accent" : "bg-signal/15 text-signal"}`}>{head.text}</span>
              {result.pointsComplete === false && <span className="text-[13px] text-muted-foreground">{result.pointsMissing.length} sweep points missing</span>}
              <span className="text-[13px] text-muted-foreground">Reported row gain {result.verdict.gain === null ? "unavailable" : <span className={!result.verdict.pass ? "line-through" : ""}>{result.verdict.gain.toFixed(2)}×</span>}{!result.verdict.pass && " · void while the row fails"}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ff >= 0 && <button type="button" onClick={() => showFailure(ff)} className="rounded-full bg-accent/10 px-3 py-1.5 text-[13px] font-medium text-accent ring-1 ring-accent/25 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-ring">Inspect first failure</button>}
            <div role="group" aria-label="View" className="segmented flex rounded-[10px] p-0.5">
              {(["sweep", "table", "compare"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setAnnounce(`${v} view. Selection kept.`); }}
                  className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-medium transition-all duration-300 ease-(--ease-apple) motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring ${view === v ? "bg-foreground/[0.14] text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {v === "sweep" ? "Sweep" : v === "table" ? "Table" : "Compare"}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void share()} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-signal hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">{copied ? "Link copied" : "Copy link"}</button>
          </div>
        </div>

        <section id="evidence" aria-label="Evidence" className="mt-4 grid scroll-mt-20 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_25rem]">
          <div className="surface-layer min-w-0 rounded-[28px] p-4 sm:p-6">
            {view === "sweep" ? (
              result.points.length ? <Sweep result={result} active={active} band={mode} onPick={pick} onFailure={showFailure} />
                : <p className="text-sm text-muted-foreground">This file has no points.</p>
            ) : view === "table" ? <DataTable result={result} unit={unit} active={active} onPick={pick} />
              : <Compare a={result} aName={fileName} others={history.filter((e) => e.name !== fileName)} bId={compareId} onPickB={setCompareId} activeKey={current?.key}
                  onPick={(k) => { const i = result.points.findIndex((p) => p.key === k); if (i >= 0) pick(i); }} />}
          </div>
          <aside aria-label="Selected point" className="min-w-0">
            {current ? <div key={current.key} className="motion-safe:animate-sf-in"><Evidence result={result} p={current} unit={unit} openCheck={openCheck} setOpenCheck={setOpenCheck} /></div>
              : <p className="text-sm text-muted-foreground">This file has no points.</p>}
          </aside>
        </section>
        <p data-testid="verdict-sentence" className="mt-5 max-w-3xl text-[15px] leading-relaxed text-foreground/85">{verdictSentence(result)}</p>
        <p className="sr-only" aria-live="polite">{announce}</p>

        <section className="mt-8 grid gap-10 px-1 pt-6 md:grid-cols-2">
          <div id="method" className="scroll-mt-20">
            <h2 className="font-serif text-2xl font-semibold tracking-tight">How Halo measures</h2>
            <p className="mt-3 max-w-prose text-sm leading-relaxed">
              Halo runs the baseline and patched commits on the same workloads and writes the comparison; Splitframe only reads that evidence file, locally in your browser.
            </p>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
              Each point fixes a sequence length and batch size. Halo repeats each launch to estimate noise, records a speedup only when both sides fit, and a point whose training-loss check fails cannot count toward a gain.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
              {([["Benchmark protocol", LINKS.protocol], ["Judging code", LINKS.judging], ["Result writer", LINKS.writer], ["Gemma workload config", LINKS.config], ["Halo repository", LINKS.repo], ["Halo docs", LINKS.docs], ["Participant guide", LINKS.guide], ["Optimization rules", LINKS.rules], ["Lovable partner guide", LINKS.lovable]] as const).map(([t, h]) => (
                <li key={t}><a href={h} target="_blank" rel="noreferrer" className="underline decoration-foreground/20 underline-offset-4 hover:decoration-signal">{t} ↗</a></li>
              ))}
            </ul>
          </div>
          <div id="provenance" className="scroll-mt-20">
            <h2 className="font-serif text-2xl font-semibold tracking-tight">Provenance</h2>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
              {([
                ["Baseline commit", result.baseCommit],
                ["Patch commit", result.headCommit],
                ["Repeats per side", result.repeats?.toString() ?? null],
                ["GPU", result.gpuName],
                ["World size", result.worldSize?.toString() ?? null],
                ["Rate unit", unit],
                ["Sweep", result.pointsComplete === null ? null : result.pointsComplete ? "complete" : `partial — missing ${result.pointsMissing.join(", ") || "unlisted points"}`],
              ] as const).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="break-words tabular-nums">{v ?? <span className="text-muted-foreground">unavailable</span>}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              <a href="/example-result.json" download className="underline underline-offset-4">Download the example file</a> to try re-importing it.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
