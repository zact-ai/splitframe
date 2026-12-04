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
  const [step, setStep] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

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
    setMode(s.mode);
    pick(s.target);
  };

  const accept = (r: HaloResult, name: string) => {
    setResult(r);
    setFileName(name);
    setError(null);
    setHover(null);
    setStep(null);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null)) setMode("throughput");
    pick(Math.max(0, firstFailureIndex(r)), r);
  };

  const readFile = async (file: File) => {
    const parsed = parseResult(await file.text());
    if (parsed.ok) accept(parsed.result, file.name);
    else setError(`${file.name} could not be opened: ${parsed.error} The previous result is still shown.`);
  };

  const modeName = (m: Mode) => (m === "throughput" ? "Throughput" : m === "speedup" ? "Halo speedup" : "Peak memory");
  const cur = step === null ? null : steps[step];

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
      <header className="mx-auto max-w-[1400px] px-4 pt-5 sm:px-8">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo className="size-7 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-[0.2em] uppercase">Splitframe</p>
              <p className="truncate text-xs text-muted-foreground">{result.modelId ?? "model unavailable"} · {result.row}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => accept(loadExample(), "example-result.json")} aria-label="Restore example" className="rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
              <span className="sm:hidden">Example</span><span className="hidden sm:inline">Restore example</span>
            </button>
            <button type="button" onClick={() => inputRef.current?.click()} className="rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background shadow-[0_8px_30px_-8px_color-mix(in_oklab,var(--signal)_60%,transparent)] transition-transform hover:-translate-y-px motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Open result
            </button>
            <input ref={inputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Open result file" tabIndex={-1}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          {result.synthetic && (
            <span data-testid="synthetic-label" title={result.syntheticDescription ?? undefined} className="inline-flex items-center gap-2 rounded-full bg-foreground/[0.06] px-3 py-1 text-muted-foreground ring-1 ring-foreground/10">
              <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
              {result.syntheticLabel ?? "Synthetic data"} — synthetic UI data
            </span>
          )}
          <span className={`font-semibold ${head.tone === "fail" ? "text-accent" : "text-signal"}`}>{head.tone === "fail" ? "Row failed" : head.text}</span>
          {result.pointsComplete === false && <span className="text-muted-foreground">Partial sweep · {result.pointsMissing.length} points missing</span>}
          <span className="text-muted-foreground">Reported gain {result.verdict.gain === null ? "unavailable" : `${result.verdict.gain.toFixed(2)}×`}{!result.verdict.pass && " · void while the row fails"}</span>
          <span className="min-w-0 break-all text-muted-foreground/80">{result.baseCommit ?? "?"} → {result.headCommit ?? "?"} · {fileName}</span>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-8">
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-accent/10 px-4 py-3 text-sm ring-1 ring-accent/30">{error}</p>
        )}

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-label="Evidence plot" className="stage-atmosphere min-w-0 self-start rounded-3xl p-3 pt-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3 sm:px-3">
              <div role="group" aria-label="Plot axis" className="flex rounded-full bg-background/60 p-1 text-sm ring-1 ring-foreground/10">
                {modes.map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setAnnounce(`Axis: ${modeName(m)}. Selection kept.`); }}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring sm:px-4 ${mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
                    {modeName(m)}
                  </button>
                ))}
              </div>
              <p className="hidden text-xs text-muted-foreground md:block">Drag across rows or use ↑ ↓ to scrub</p>
            </div>
            <Plot result={result} mode={mode} unit={unit} active={active} hover={hover} onPick={(i) => { pick(i); }} onHover={setHover} />
          </section>

          <aside className="min-w-0" aria-label="Selected point">
            <div className="flex flex-col gap-4 lg:sticky lg:top-5">
              {steps.length > 0 && (
                <nav aria-label="Guided path" className="rounded-2xl bg-surface/70 p-4 ring-1 ring-foreground/[0.06]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Guided path · {steps.length} steps</p>
                  <ol className="mt-2 grid grid-cols-3 gap-1.5">
                    {steps.map((s, k) => (
                      <li key={s.title}>
                        <button type="button" aria-current={step === k ? "step" : undefined} onClick={() => goStep(k)}
                          className={`h-full w-full rounded-xl px-2 py-2 text-left text-xs leading-tight transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring ${step === k ? "bg-signal/15 text-foreground ring-1 ring-signal/40" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}`}>
                          <span className="block tabular-nums text-signal">{k + 1}</span>{s.title}
                        </button>
                      </li>
                    ))}
                  </ol>
                  {cur ? (
                    <div key={step} className="mt-3 motion-safe:animate-sf-in">
                      <p className="text-sm leading-relaxed">{cur.text}</p>
                      <div className="mt-2 flex gap-3 text-xs">
                        {step !== null && step < steps.length - 1 ? (
                          <button type="button" onClick={() => goStep(step + 1)} className="font-semibold text-signal hover:underline focus-visible:outline-2 focus-visible:outline-ring">Next: {steps[step + 1]?.title} →</button>
                        ) : (
                          <button type="button" onClick={() => setStep(null)} className="text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">End path</button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => goStep(0)} className="mt-3 text-sm font-semibold text-signal hover:underline focus-visible:outline-2 focus-visible:outline-ring">Would you accept the fastest-looking point? Start →</button>
                  )}
                </nav>
              )}
              {current ? <Inspector p={current} unit={unit} index={active} total={result.points.length} /> : <p className="text-sm text-muted-foreground">This file has no points.</p>}
            </div>
          </aside>
        </div>
        <p className="sr-only" aria-live="polite">{announce}</p>

        <details className="group mt-10 rounded-2xl bg-surface/60 px-4 ring-1 ring-foreground/[0.06] sm:px-6">
          <summary className="cursor-pointer list-none py-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <span className="mr-2 inline-block text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>Numeric table
          </summary>
          <div className="pb-4"><DataTable result={result} unit={unit} active={active} onPick={pick} /></div>
        </details>

        <section className="mt-8 grid gap-10 px-1 pt-6 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold">How Halo measures</h2>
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
          <div>
            <h2 className="text-xl font-semibold">Provenance</h2>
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
