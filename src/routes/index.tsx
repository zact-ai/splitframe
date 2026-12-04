import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import example from "@/lib/example-result.json";
import { firstFailureIndex, headline, parseResult, rateUnit, type HaloResult } from "@/lib/halo";
import { Logo } from "@/components/splitframe/marks";
import { Plot, type Mode } from "@/components/splitframe/Plot";
import { Inspector, summary } from "@/components/splitframe/Inspector";
import { DataTable } from "@/components/splitframe/Table";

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
  const [result, setResult] = useState<HaloResult>(loadExample);
  const [fileName, setFileName] = useState("example-result.json");
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("throughput");
  const [view, setView] = useState<"plot" | "table">("plot");
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const unit = rateUnit(result);
  const hasMemory = result.points.some((p) => p.basePeak !== null || p.headPeak !== null);
  const head = headline(result);
  const failIdx = firstFailureIndex(result);
  const current = result.points[Math.min(active, result.points.length - 1)];

  const pick = useCallback((i: number, r: HaloResult = result) => {
    setActive(i);
    const p = r.points[i];
    if (p) setAnnounce(`Selected. ${summary(p, rateUnit(r))}`);
  }, [result]);

  const accept = (r: HaloResult, name: string) => {
    setResult(r);
    setFileName(name);
    setError(null);
    setHover(null);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null)) setMode("throughput");
    pick(0, r);
  };

  const readFile = async (file: File) => {
    const parsed = parseResult(await file.text());
    if (parsed.ok) accept(parsed.result, file.name);
    else setError(`${file.name} could not be opened: ${parsed.error} The previous result is still shown.`);
  };

  return (
    <div
      className="min-h-screen"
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
        <div className="pointer-events-none fixed inset-3 z-50 flex items-center justify-center border-2 border-dashed border-accent bg-background/85">
          <p className="font-serif text-3xl">Drop a Halo result.json</p>
        </div>
      )}
      <header className="border-b border-foreground">
        <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 sm:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <Logo className="size-8 shrink-0" />
            <span className="truncate text-sm font-semibold tracking-[0.12em] uppercase sm:tracking-[0.2em]">Splitframe</span>
            <span className="hidden truncate text-xs text-muted-foreground md:inline">Halo benchmark evidence viewer</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => accept(loadExample(), "example-result.json")} aria-label="Restore example" className="px-2 py-2 text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring sm:px-3">
              <span className="sm:hidden">Example</span><span className="hidden sm:inline">Restore example</span>
            </button>
            <button type="button" onClick={() => inputRef.current?.click()} className="bg-foreground px-4 py-2 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Open result
            </button>
            <input ref={inputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Open result file" tabIndex={-1}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-10">
        {error && (
          <p role="alert" className="mt-4 border-l-[3px] border-accent bg-card px-4 py-3 text-sm">{error}</p>
        )}
        {result.synthetic && (
          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 border border-accent px-4 py-2 text-sm" data-testid="synthetic-label">
            <span className="font-semibold uppercase tracking-[0.15em] text-accent">{result.syntheticLabel ?? "Synthetic data"}</span>
            <span>{result.syntheticDescription ?? "This file is marked as synthetic. Its values are not real measurements."}</span>
          </p>
        )}

        <section className="mt-10 grid gap-6 border-b border-rule pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <p className="font-mono text-xs text-muted-foreground">{result.row} · {result.method ?? "method unavailable"} · {fileName}</p>
            <h1 className="mt-2 break-words font-serif text-4xl font-light leading-tight sm:text-6xl">{result.modelId ?? "Model unavailable"}</h1>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className={`text-xl font-semibold ${head.tone === "fail" ? "text-accent" : ""}`}>{head.tone === "fail" ? "✕ " : "✓ "}{head.text}</span>
              <span className="text-sm text-muted-foreground">
                {result.verdict.failed.length > 0 && <>Failed: {result.verdict.failed.join("; ")}. </>}
                {result.pointsComplete === false && <>{result.pointsMissing.length} points missing. </>}
                Reported gain {result.verdict.gain === null ? "unavailable" : `${result.verdict.gain.toFixed(2)}×`}{!result.verdict.pass && " — not valid while the row fails"}.
              </span>
            </p>
          </div>
          <button type="button" disabled={failIdx < 0} onClick={() => { setView((v) => v); pick(failIdx); document.getElementById("inspector-title")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }}
            className="justify-self-start border border-accent px-4 py-2 text-sm font-medium text-accent hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:border-rule disabled:text-muted-foreground disabled:hover:bg-transparent">
            {failIdx < 0 ? "No failed points" : "Inspect first failure"}
          </button>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Plot axis" className="flex border border-foreground text-sm">
            {(["throughput", "speedup", ...(hasMemory ? ["memory"] as const : [])] as Mode[]).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={`px-3 py-1.5 focus-visible:outline-2 focus-visible:outline-ring ${mode === m ? "bg-foreground text-background" : ""}`}>
                {m === "throughput" ? "Throughput" : m === "speedup" ? "Speedup" : "Peak memory"}
              </button>
            ))}
          </div>
          <div role="group" aria-label="View" className="flex text-sm">
            {(["plot", "table"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`px-3 py-1.5 underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring ${view === v ? "font-semibold underline decoration-accent decoration-2" : "text-muted-foreground"}`}>
                {v === "plot" ? "Plot" : "Table"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0">
            {view === "plot" ? (
              <Plot result={result} mode={mode} unit={unit} active={active} hover={hover} onPick={pick} onHover={setHover} />
            ) : (
              <DataTable result={result} unit={unit} active={active} onPick={pick} />
            )}
          </div>
          <div className="min-w-0">
            {current ? <Inspector p={current} unit={unit} /> : <p className="text-sm text-muted-foreground">This file has no points.</p>}
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{announce}</p>

        <section className="mt-16 grid gap-10 border-t border-foreground pt-8 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-2xl font-light">How Halo measures</h2>
            <p className="mt-3 max-w-prose text-sm leading-relaxed">
              Halo runs the baseline and patched commits on the same workloads and writes the comparison; Splitframe only reads that evidence file, locally in your browser.
            </p>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
              Each point fixes a sequence length and batch size. Halo repeats each launch to estimate noise, records a speedup only when both sides fit, and a point whose training-loss check fails cannot count toward a gain.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
              {([["Benchmark protocol", LINKS.protocol], ["Judging code", LINKS.judging], ["Result writer", LINKS.writer], ["Gemma workload config", LINKS.config], ["Halo repository", LINKS.repo], ["Halo docs", LINKS.docs], ["Participant guide", LINKS.guide], ["Optimization rules", LINKS.rules], ["Lovable partner guide", LINKS.lovable]] as const).map(([t, h]) => (
                <li key={t}><a href={h} target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-4 hover:decoration-accent">{t} ↗</a></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-light">Provenance</h2>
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
                  <dd className="break-words font-mono">{v ?? <span className="text-muted-foreground">unavailable</span>}</dd>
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
