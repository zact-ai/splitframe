import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { clearSaved, loadSaved, save, type HistoryEntry } from "@/lib/history";
import example from "@/lib/example-result.json";
import { failedChecks, firstFailureIndex, headline, parseResult, verdictSentence, pointStatus, rateUnit, type HaloResult } from "@/lib/halo";
import { Logo } from "@/components/splitframe/marks";
import { Plot, type Mode } from "@/components/splitframe/Plot";
import { Inspector, summary } from "@/components/splitframe/Inspector";
import { DataTable } from "@/components/splitframe/Table";
import { Home } from "@/components/splitframe/Home";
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
  const [hover, setHover] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("throughput");
  const [view, setView] = useState<"chart" | "table" | "compare">("chart");
  const [compareId, setCompareId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  // Results opened in this tab only (newest first); nothing is stored beyond the tab.
  const exampleEntry = (): HistoryEntry => ({ id: 0, name: "example-result.json", result: initial, at: new Date(), text: null });
  const [history, setHistory] = useState<HistoryEntry[]>(() => [exampleEntry()]);
  const loaded = useRef(false);
  useEffect(() => {
    const saved = loadSaved();
    loaded.current = true;
    // Shareable link: ?run=example&point=4096x1&mode=throughput&view=chart opens straight on that point.
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode"), v = q.get("view"), k = q.get("point");
    if (m === "throughput" || m === "speedup" || m === "memory") setMode(m);
    if (v === "chart" || v === "table" || v === "compare") setView(v);
    if (q.get("run") === "example") {
      setHome(false);
      const i = initial.points.findIndex((p) => p.key === k);
      if (i >= 0) setActive(i);
    }
    if (saved.length) setHistory((h) => [...saved, ...h.filter((e) => !saved.some((s) => s.name === e.name))]);
  }, []);
  useEffect(() => { if (loaded.current) save(history); }, [history]);
  useEffect(() => {
    if (home) { window.history.replaceState(null, "", window.location.pathname + window.location.hash); return; }
    const q = new URLSearchParams();
    if (result.synthetic) q.set("run", "example");
    if (current) q.set("point", current.key);
    q.set("mode", mode); q.set("view", view);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}${window.location.hash}`);
  });
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setCopied(false); }
  };
  const [recentOpen, setRecentOpen] = useState(false);
  const [home, setHome] = useState(true);
  const [step, setStep] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [lens, setLens] = useState<{ top: number; height: number }>({ top: 0, height: 0 });

  const unit = rateUnit(result);
  const hasMemory = result.points.some((p) => p.basePeak !== null || p.headPeak !== null);
  const head = headline(result);
  const current = result.points[Math.min(active, result.points.length - 1)];
  const modes = ["throughput", "speedup", ...(hasMemory ? ["memory"] as const : [])] as Mode[];

  // Guided path uses Halo's recorded speedup and statuses only; nothing is recomputed from medians.
  const fastest = result.points.reduce((best, p, i) => (p.speedup !== null && (best < 0 || p.speedup > (result.points[best]?.speedup ?? 0)) ? i : best), -1);
  const capacity = result.points.findIndex((p) => pointStatus(p) === "head-only");
  const fastP = result.points[fastest];
  const fastFails = fastP ? failedChecks(fastP) : [];
  const capP = result.points[capacity];
  const steps = [
    fastP && { title: "The apparent gain", target: fastest, mode: "speedup" as Mode,
      text: `${fastP.point} carries Halo's highest recorded speedup, ${fastP.speedup?.toFixed(2)}×. On the plot alone it looks like the win.` },
    fastP && { title: "The failed check", target: fastest, mode: "throughput" as Mode,
      text: fastFails.length > 0
        ? `Halo rejected it: ${fastFails.map((c) => c.name).join(", ")} failed. Training no longer matched the baseline, so this speed cannot count.`
        : "Its checks pass, so this speedup stands." },
    capP && { title: "The capacity edge", target: capacity, mode: "throughput" as Mode,
      text: `${capP.point} fits only on the patch. There is no baseline speed, so no speedup applies — this is a capacity result.` },
  ].filter((s): s is { title: string; target: number; mode: Mode; text: string } => Boolean(s));

  const pick = useCallback((i: number, r: HaloResult = result) => {
    setActive(i);
    const p = r.points[i];
    if (p) setAnnounce(`Selected ${String(i + 1)} of ${String(r.points.length)}. ${summary(p, rateUnit(r))}`);
  }, [result]);

  const goStep = (k: number) => {
    const s = steps[k];
    if (!s) return;
    setStep(k);
    setView("chart");
    setMode(s.mode);
    pick(s.target);
  };

  const accept = (r: HaloResult, name: string, record = true, text: string | null = null) => {
    if (record) setHistory((h) => [{ id: Date.now(), name, result: r, at: new Date(), text }, ...h.filter((e) => e.name !== name)].slice(0, 12));
    setRecentOpen(false);
    setHome(false);
    setResult(r);
    setFileName(name);
    setError(null);
    setHover(null);
    setStep(null);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null)) setMode("throughput");
    pick(Math.max(0, firstFailureIndex(r)), r);
  };

  const readFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseResult(text);
    if (parsed.ok) accept(parsed.result, file.name, true, text);
    else setError(`${file.name} could not be opened: ${parsed.error} The previous result is still shown.`);
  };

  useSplitframeTools({ result, fileName, active, modes, synthetic: result.synthetic, pick: (i) => pick(i), changeMode: (m) => { setStep(null); setMode(m); } });

  const modeName = (m: Mode) => (m === "throughput" ? "Throughput" : m === "speedup" ? "Halo speedup" : "Peak memory");
  const cur = step === null ? null : steps[step];
  // Lens floats beside the active row: lifted a little above it, with the connector meeting the row centre.
  const lensTop = Math.max(0, lens.top - 72);
  const lensLink = lens.top + lens.height / 2 - lensTop;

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
            <button type="button" onClick={() => { setHome(true); setRecentOpen(false); }} aria-label="Splitframe home" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
              <Logo className="size-6 shrink-0" />
              <span className="text-[15px] font-semibold tracking-tight">Splitframe</span>
            </button>
          </div>
          <nav aria-label="Sections" className={`${home ? "invisible" : ""} hidden items-center gap-1 text-[13px] text-muted-foreground md:flex`}>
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
      {home ? (
        <Home history={history} error={error} onOpen={() => inputRef.current?.click()} onExample={() => accept(loadExample(), "example-result.json")} onRecent={(e) => accept(e.result, e.name, false)} />
      ) : (<>
      <div className="mx-auto max-w-[1400px] px-4 pt-10 sm:px-8 sm:pt-14">
        <p className="text-[13px] font-medium text-muted-foreground">{result.row}</p>
        <h1 className="mt-1 text-balance font-serif text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.025em] sm:text-[3.5rem]">{result.modelId ?? "Model unavailable"}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          {result.synthetic && (
            <span data-testid="synthetic-label" title={result.syntheticDescription ?? undefined} className="inline-flex items-center gap-2 rounded-full segmented px-3 py-1 font-medium text-foreground/85">
              <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
              {result.syntheticLabel ?? "Synthetic data"} — synthetic UI data
            </span>
          )}
          <span className={`font-semibold ${head.tone === "fail" ? "text-accent" : "text-signal"}`}>{head.tone === "fail" ? "Row failed" : head.text}</span>
          {result.pointsComplete === false && <span className="text-muted-foreground">Partial sweep · {result.pointsMissing.length} points missing</span>}
          <span className="text-muted-foreground">Reported gain {result.verdict.gain === null ? "unavailable" : `${result.verdict.gain.toFixed(2)}×`}{!result.verdict.pass && " · void while the row fails"}</span>
          <button type="button" onClick={() => void share()} className="rounded-full segmented px-3 py-1 font-medium text-signal transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
            {copied ? "Link copied" : "Copy link to this point"}
          </button>
          <span className="min-w-0 break-all text-muted-foreground/80">{result.baseCommit ?? "?"} → {result.headCommit ?? "?"} · {fileName}</span>
        </div>
        <p data-testid="verdict-sentence" className={`mt-5 max-w-3xl border-l-2 pl-4 text-[15px] leading-relaxed ${head.tone === "fail" ? "border-accent" : "border-signal"}`}>
          {verdictSentence(result)}
          {!result.synthetic && <span className="mt-1 block text-xs text-muted-foreground">Links to your own files open the intro; the recipient opens the same file to see it.</span>}
        </p>
      </div>

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-8">
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-accent/10 px-4 py-3 text-sm ring-1 ring-accent/30">{error}</p>
        )}

        <section id="evidence" aria-label="Evidence stage" className="relative mt-10 scroll-mt-20">
          <div className="stage-field pointer-events-none absolute -top-24 bottom-0 left-1/2 w-screen -translate-x-1/2" aria-hidden="true" />
          <div className="relative">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="View" className="segmented flex rounded-[10px] p-0.5">
                {(["chart", "table", "compare"] as const).map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); if (v === "table") setLens({ top: 0, height: 0 }); setAnnounce(`${v} view. Selection kept.`); }}
                    className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-medium transition-all duration-300 ease-(--ease-apple) motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring sm:px-4 ${view === v ? "bg-foreground/[0.18] text-foreground shadow-[0_1px_3px_oklch(0_0_0/25%)]" : "text-muted-foreground hover:text-foreground"}`}>
                    {v === "chart" ? "Chart" : v === "table" ? "Table" : "Compare"}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="Plot axis" className={`segmented rounded-[10px] p-0.5 ${view === "chart" ? "flex" : "hidden"}`}>
                {modes.map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setAnnounce(`Axis: ${modeName(m)}. Selection kept.`); }}
                    className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-medium transition-all duration-300 ease-(--ease-apple) motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring sm:px-5 ${mode === m ? "bg-foreground/[0.18] text-foreground shadow-[0_1px_3px_oklch(0_0_0/25%)]" : "text-muted-foreground hover:text-foreground"}`}>
                    {modeName(m)}
                  </button>
                ))}
              </div>
              </div>
              {steps.length > 0 && (
                <nav aria-label="Guided path" className="w-full min-w-0 sm:w-auto sm:max-w-xl sm:flex-1">
                  <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
                    <span className="absolute left-[1.1rem] right-[1.1rem] top-[0.55rem] h-px bg-foreground/15" aria-hidden="true" />
                    <span className="absolute left-[1.1rem] top-[0.55rem] h-px bg-signal transition-[width] duration-500 motion-reduce:transition-none" aria-hidden="true"
                      style={{ width: step === null ? 0 : `calc(${(step / Math.max(1, steps.length - 1)) * 100}% - ${(step / Math.max(1, steps.length - 1)) * 2.2}rem)` }} />
                    {steps.map((s, k) => (
                      <li key={s.title} className="relative">
                        <button type="button" aria-current={step === k ? "step" : undefined} onClick={() => goStep(k)}
                          className="group/step flex flex-col items-start gap-1.5 rounded-md pr-2 text-left text-xs focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                          <span className={`ml-3 block size-2.5 rounded-full ring-4 ring-background transition-colors duration-300 motion-reduce:transition-none ${step !== null && k <= step ? "bg-signal" : "bg-foreground/30 group-hover/step:bg-foreground/60"}`} />
                          <span className={`leading-tight ${step === k ? "text-foreground" : "text-muted-foreground group-hover/step:text-foreground"}`}>
                            <span className="tabular-nums text-signal">{k + 1}</span> {s.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
            </div>
            <div className="mt-5 min-h-[3rem] max-w-3xl" aria-live="off">
              {cur ? (
                <p key={step} className="text-xl font-medium leading-snug tracking-tight text-foreground/90 motion-safe:animate-sf-in sm:text-2xl">
                  {cur.text}{" "}
                  {step !== null && step < steps.length - 1 ? (
                    <button type="button" onClick={() => goStep(step + 1)} className="whitespace-nowrap text-base font-semibold text-signal hover:underline focus-visible:outline-2 focus-visible:outline-ring">Next: {steps[step + 1]?.title} →</button>
                  ) : (
                    <button type="button" onClick={() => setStep(null)} className="text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">End path</button>
                  )}
                </p>
              ) : steps.length > 0 ? (
                <p className="text-xl font-medium leading-snug tracking-tight text-foreground/90 sm:text-2xl">
                  Would you accept the fastest-looking point?{" "}
                  <button type="button" onClick={() => goStep(0)} className="whitespace-nowrap text-base font-semibold text-signal hover:underline focus-visible:outline-2 focus-visible:outline-ring">Walk the evidence →</button>
                </p>
              ) : null}
            </div>

            <div className="mt-4 grid gap-y-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-x-14">
              <div className="min-w-0">
                {view === "chart" ? (<>
                <Plot result={result} mode={mode} unit={unit} active={active} hover={hover} onPick={pick} onHover={setHover} onLocate={setLens} />
                <p className="mt-2 hidden px-4 text-xs text-muted-foreground/70 md:block">Drag across rows or use ↑ ↓ to scrub</p>
                </>) : view === "table" ? <DataTable result={result} unit={unit} active={active} onPick={pick} />
                  : <Compare a={result} aName={fileName} others={history.filter((e) => e.name !== fileName)} bId={compareId} onPickB={setCompareId} activeKey={current?.key}
                      onPick={(k) => { const i = result.points.findIndex((p) => p.key === k); if (i >= 0) pick(i); }} />}
              </div>
              <aside aria-label="Selected point" className={`relative min-w-0 ${view === "chart" ? "lg:min-h-[48rem]" : ""}`}>
                <div
                  className="relative lg:absolute lg:inset-x-0 lg:top-(--lens-top) lg:transition-[top] lg:duration-500 lg:ease-(--ease-apple) lg:motion-reduce:transition-none"
                  style={{ "--lens-top": `${lensTop}px` } as CSSProperties}
                >
                  <span className={`absolute -left-14 hidden h-px ${view === "chart" ? "lg:block" : ""} w-14 bg-linear-to-r from-signal/0 to-signal/70`} style={{ top: lensLink }} aria-hidden="true" />
                  <span className={`absolute -left-[3.6rem] hidden size-2 ${view === "chart" ? "lg:block" : ""} -translate-y-1/2 rounded-full bg-signal ring-4 ring-signal/20`} style={{ top: lensLink }} aria-hidden="true" />
                  {current ? <Inspector p={current} unit={unit} index={active} total={result.points.length} /> : <p className="text-sm text-muted-foreground">This file has no points.</p>}
                </div>
              </aside>
            </div>
          </div>
        </section>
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
      </>)}
    </div>
  );
}
