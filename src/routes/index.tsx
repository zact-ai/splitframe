import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import example from "@/lib/example-result.json";
import { failedChecks, firstFailureIndex, headline, parseResult, pointStatus, rateUnit, type HaloResult } from "@/lib/halo";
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
  const initial = loadExample();
  const [result, setResult] = useState<HaloResult>(initial);
  const [fileName, setFileName] = useState("example-result.json");
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(() => Math.max(0, firstFailureIndex(initial)));
  const [hover, setHover] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("throughput");
  const [task, setTask] = useState<0 | 1 | 2>(0);
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const unit = rateUnit(result);
  const hasMemory = result.points.some((p) => p.basePeak !== null || p.headPeak !== null);
  const head = headline(result);
  const current = result.points[Math.min(active, result.points.length - 1)];
  const modes = ["throughput", "speedup", ...(hasMemory ? ["memory"] as const : [])] as Mode[];

  // Guided judge task: the point with the highest recorded speedup, then the first capacity-only point.
  const fastest = result.points.reduce((best, p, i) => (p.speedup !== null && (best < 0 || p.speedup > (result.points[best]?.speedup ?? 0)) ? i : best), -1);
  const capacity = result.points.findIndex((p) => pointStatus(p) === "head-only");
  const fastP = result.points[fastest];
  const fastFails = fastP ? failedChecks(fastP) : [];

  const pick = useCallback((i: number, r: HaloResult = result) => {
    setActive(i);
    const p = r.points[i];
    if (p) setAnnounce(`Selected ${String(i + 1)} of ${String(r.points.length)}. ${summary(p, rateUnit(r))}`);
  }, [result]);

  const accept = (r: HaloResult, name: string) => {
    setResult(r);
    setFileName(name);
    setError(null);
    setHover(null);
    setTask(0);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null)) setMode("throughput");
    pick(Math.max(0, firstFailureIndex(r)), r);
  };

  const readFile = async (file: File) => {
    const parsed = parseResult(await file.text());
    if (parsed.ok) accept(parsed.result, file.name);
    else setError(`${file.name} could not be opened: ${parsed.error} The previous result is still shown.`);
  };

  const modeName = (m: Mode) => (m === "throughput" ? "Throughput" : m === "speedup" ? "Halo speedup" : "Peak GiB");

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
        <div className="pointer-events-none fixed inset-3 z-50 flex items-center justify-center border-2 border-dashed border-accent bg-background/85">
          <p className="font-serif text-3xl">Drop a Halo result.json</p>
        </div>
      )}
      <header className="border-b border-foreground">
        <div className="mx-auto max-w-[1400px] px-4 py-2 sm:px-8">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
              <span className="flex shrink-0 items-center gap-2">
                <Logo className="size-6" />
                <span className="text-xs font-semibold uppercase tracking-[0.22em]">Splitframe</span>
              </span>
              <span className="hidden min-w-0 truncate font-mono text-xs md:inline">
                {result.modelId ?? "model unavailable"} <span className="text-muted-foreground">· {result.row} · {result.method ?? "—"}</span>
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => accept(loadExample(), "example-result.json")} aria-label="Restore example" className="px-2 py-1.5 text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                <span className="sm:hidden">Example</span><span className="hidden sm:inline">Restore example</span>
              </button>
              <button type="button" onClick={() => inputRef.current?.click()} className="bg-foreground px-3 py-1.5 text-xs font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Open result
              </button>
              <input ref={inputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Open result file" tabIndex={-1}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-1.5 font-mono text-[11px]">
            {result.synthetic && (
              <span data-testid="synthetic-label" title={result.syntheticDescription ?? undefined} className="bg-accent px-1.5 py-0.5 font-sans font-semibold uppercase tracking-[0.14em] text-accent-foreground">
                {result.syntheticLabel ?? "Synthetic data"} · not real measurements
              </span>
            )}
            {result.pointsComplete === false && (
              <span className="border border-foreground px-1.5 py-px font-sans font-semibold uppercase tracking-[0.14em]">Partial sweep · {result.pointsMissing.length} missing</span>
            )}
            <span className={`font-sans font-semibold ${head.tone === "fail" ? "text-accent" : ""}`}>{head.tone === "fail" ? "✕ Row failed" : `✓ ${head.text}`}</span>
            <span className="text-muted-foreground">
              gain {result.verdict.gain === null ? "unavailable" : `${result.verdict.gain.toFixed(2)}×`}{!result.verdict.pass && " (void)"}
            </span>
            <span className="min-w-0 break-all text-muted-foreground"><span className="md:hidden">{result.modelId} · </span>{result.baseCommit ?? "?"} → {result.headCommit ?? "?"} · {fileName}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-8">
        {error && (
          <p role="alert" className="mt-3 border-l-[3px] border-accent bg-card px-4 py-2 text-sm">{error}</p>
        )}

        <div className="mt-3 grid gap-x-0 gap-y-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
          <div className="min-w-0 lg:border-r lg:border-foreground lg:pr-5">
            <div className="grid grid-cols-1 items-center gap-3 border-b border-rule pb-3 sm:flex sm:flex-wrap sm:justify-between">
              <div className="min-w-0 text-sm" aria-live="off">
                {fastest >= 0 && task === 0 && (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span><span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Judge task · </span><span className="font-serif text-lg italic">Would you accept the fastest-looking point?</span></span>
                    <button type="button" onClick={() => { pick(fastest); setTask(1); }} className="border border-accent px-3 py-1 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                      Inspect evidence →
                    </button>
                  </p>
                )}
                {fastP && task === 1 && (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-2 motion-safe:animate-sf-in">
                    <span>
                      <b className="font-mono">{fastP.key}</b> looks {fastP.speedup?.toFixed(2)}× faster{fastFails.length > 0
                        ? <>, but Halo <b className="text-accent">rejected it: {fastFails.map((c) => c.name).join(", ")} failed</b>. Not acceptable.</>
                        : <> and its checks pass.</>}
                    </span>
                    {capacity >= 0 && (
                      <button type="button" onClick={() => { pick(capacity); setTask(2); }} className="border border-foreground px-3 py-1 text-xs font-semibold hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        Next: capacity-only at {result.points[capacity]?.key.replace(/x1$/, "")} →
                      </button>
                    )}
                  </p>
                )}
                {task === 2 && capacity >= 0 && (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-2 motion-safe:animate-sf-in">
                    <span><b className="font-mono">{result.points[capacity]?.key}</b> fits only on the patch: a capacity result with no baseline, so no speedup.</span>
                    <button type="button" onClick={() => { pick(fastest); setTask(0); }} className="px-2 py-1 text-xs underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
                      Back to {fastP?.key.replace(/x1$/, "")}
                    </button>
                  </p>
                )}
              </div>
              <div role="group" aria-label="Plot axis" className="flex shrink-0 border border-foreground bg-card p-0.5 text-xs">
                {modes.map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setAnnounce(`Axis: ${modeName(m)}. Selection kept.`); }}
                    className={`px-2.5 py-1.5 font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring sm:px-3 ${mode === m ? "bg-foreground text-background shadow-[inset_0_2px_0_oklch(0_0_0/35%)]" : "hover:bg-muted"}`}>
                    {modeName(m)}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2">
              <Plot result={result} mode={mode} unit={unit} active={active} hover={hover} onPick={pick} onHover={setHover} />
            </div>
          </div>
          <div className="min-w-0 lg:pl-5">
            <div className="lg:sticky lg:top-3">
              {current ? <Inspector p={current} unit={unit} index={active} total={result.points.length} /> : <p className="text-sm text-muted-foreground">This file has no points.</p>}
            </div>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{announce}</p>

        <details className="group mt-10 border-t border-foreground">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
            <span className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span> Numeric table
          </summary>
          <DataTable result={result} unit={unit} active={active} onPick={pick} />
        </details>

        <section className="mt-8 grid gap-10 border-t border-rule pt-6 md:grid-cols-2">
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
