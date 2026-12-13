import { Link, createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearSaved, loadSaved, save, type HistoryEntry } from "@/lib/history";
import {
  caseAnchor,
  caseForHistoryId,
  caseIds,
  realCaseIds,
  caseLabels,
  loadCase,
  type CaseId,
} from "@/lib/cases";
import { CaseSelector } from "@/components/splitframe/CaseSelector";
import { MechanismStory } from "@/components/splitframe/MechanismStory";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/components/splitframe/Timeline";
import { Download, FileJson, Upload, ArrowUpRight, CircleHelp } from "lucide-react";
import {
  failedChecks,
  firstFailureIndex,
  headline,
  parseResult,
  verdictSentence,
  rateUnit,
  type HaloResult,
} from "@/lib/halo";
import { Logo } from "@/components/splitframe/marks";
import type { Mode } from "@/components/splitframe/Plot";
import { summary } from "@/components/splitframe/Inspector";
import { Sweep } from "@/components/splitframe/Sweep";
import { Evidence } from "@/components/splitframe/Evidence";
import { GuidedTour, type TourStep } from "@/components/splitframe/GuidedTour";
import { DataTable } from "@/components/splitframe/Table";
import { Compare } from "@/components/splitframe/Compare";
import { useSplitframeTools } from "@/hooks/use-splitframe-tools";

export const Route = createFileRoute("/")({
  validateSearch: (search): { run?: string; point?: string; mode?: string; view?: string } => {
    const values: { run?: string; point?: string; mode?: string; view?: string } = {};
    for (const key of ["run", "point", "mode", "view"] as const) {
      const value = search[key];
      if (typeof value === "string") values[key] = value;
    }
    return values;
  },
  head: () => ({
    meta: [
      { title: "Splitframe — Real Halo preparation evidence" },
      {
        name: "description",
        content:
          "Follow 100,000 source documents through one corpus pass, then audit the submitted Gemma +21.86% result, its independent +21.28% confirmation, and six other real model tracks.",
      },
      { property: "og:title", content: "Splitframe — Real Halo preparation evidence" },
      {
        property: "og:description",
        content:
          "An interactive one-pass preparation story leads into exact Halo clocks, ordered-output checks and source JSON. Gemma remains primary.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const LINKS = {
  repo: "https://github.com/whitecircle/halo",
  docs: "https://whitecircle.com/halo/docs",
  protocol:
    "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/agent-docs/optimization/reference-benchmarks.md",
  judging:
    "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/judging.py",
  writer:
    "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/compare.py",
  config:
    "https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/configs/preparation-fineweb-edu.yaml",
  guide:
    "https://whitecircle.notion.site/Halo-Competition-Participant-Guide-426c3dbe979081339184c8e3efef870d",
  rules: "https://whitecircle.notion.site/Optimization-426c3dbe9790812b871cfa762a2b283e",
  lovable: "https://whitecircle.notion.site/Lovable-426c3dbe979081609a08fcd8065e75e4",
};

function Index() {
  const initialSearch = useRef(Route.useSearch());
  const [ready, setReady] = useState(false);
  const initialCase = loadCase("gemma-first");
  const initial = initialCase.result;
  const [result, setResult] = useState<HaloResult>(initial);
  const [fileName, setFileName] = useState("gemma-first-result.json");
  const [builtIn, setBuiltIn] = useState<CaseId | null>("gemma-first");
  const [rawText, setRawText] = useState(initialCase.text);
  const [showJson, setShowJson] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(() => Math.max(0, firstFailureIndex(initial)));
  const [mode, setMode] = useState<Mode>("throughput");
  const [view, setView] = useState<"sweep" | "table" | "compare">("sweep");
  const [compareId, setCompareId] = useState<number | null>(null);
  const [openCheck, setOpenCheck] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const builtInEntries = (): HistoryEntry[] =>
    caseIds.map((id, i) => {
      const c = loadCase(id);
      return { id: -i - 1, name: c.name, result: c.result, at: new Date(0), text: null };
    });
  const [history, setHistory] = useState<HistoryEntry[]>(builtInEntries);
  const [recentOpen, setRecentOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [tourStep, setTourStep] = useState<TourStep | null>(null);
  const [tourResetKey, setTourResetKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);

  const unit = rateUnit(result);
  const hasMemory = result.points.some((p) => p.basePeak !== null || p.headPeak !== null);
  const head = headline(result);
  const current = result.points[Math.min(active, result.points.length - 1)];
  const modes = ["throughput", "speedup", ...(hasMemory ? (["memory"] as const) : [])] as Mode[];
  const storyCase: Exclude<CaseId, "example"> | null =
    builtIn && builtIn !== "example" && result.method === "data-processing" ? builtIn : null;

  useEffect(() => {
    const saved = loadSaved();
    loaded.current = true;
    // Shareable link: ?run=example&point=4096x1&view=sweep opens straight on that point.
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view"),
      k = q.get("point"),
      m = q.get("mode");
    if (m === "throughput" || m === "speedup" || m === "memory") setMode(m);
    if (v === "sweep" || v === "table" || v === "compare") setView(v);
    const run = initialSearch.current.run ?? q.get("run");
    const id = caseIds.find((id) => id === run);
    if (id) {
      const c = loadCase(id);
      setResult(c.result);
      setFileName(c.name);
      setRawText(c.text);
      setBuiltIn(id);
      const i = c.result.points.findIndex((p) => p.key === k);
      setActive(i >= 0 ? i : Math.max(0, firstFailureIndex(c.result)));
    }
    if (saved.length)
      setHistory((h) => [...saved, ...h.filter((e) => !saved.some((s) => s.name === e.name))]);
    setReady(true);
  }, []);
  useEffect(() => {
    if (loaded.current) save(history);
  }, [history]);
  useEffect(() => {
    if (ready && !window.localStorage.getItem("splitframe-tour-seen-v1")) {
      setTourStep("welcome");
    }
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams();
    if (builtIn) q.set("run", builtIn);
    q.set("mode", mode);
    if (current) q.set("point", current.key);
    q.set("view", view);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${q.toString()}${window.location.hash}`,
    );
  });
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const pick = useCallback(
    (i: number, r: HaloResult = result) => {
      setActive(i);
      setOpenCheck(null);
      const p = r.points[i];
      if (p)
        setAnnounce(
          `Selected ${String(i + 1)} of ${String(r.points.length)}. ${summary(p, rateUnit(r))}`,
        );
    },
    [result],
  );

  const showFailure = (i: number) => {
    const p = result.points[i];
    pick(i);
    setView("sweep");
    const c = p ? failedChecks(p)[0] : undefined;
    if (c) setOpenCheck(c.name);
  };

  const accept = (r: HaloResult, name: string, record = true, text: string | null = null) => {
    if (record)
      setHistory((h) =>
        [
          { id: Date.now(), name, result: r, at: new Date(), text },
          ...h.filter((e) => e.name !== name),
        ].slice(0, 12),
      );
    setRecentOpen(false);
    setBuiltIn(null);
    setRawText(text ?? JSON.stringify(r, null, 2));
    setShowJson(false);
    setResult(r);
    setFileName(name);
    setError(null);
    if (mode === "memory" && !r.points.some((p) => p.basePeak !== null || p.headPeak !== null))
      setMode("throughput");
    pick(Math.max(0, firstFailureIndex(r)), r);
  };

  const chooseCase = (id: CaseId) => {
    const c = loadCase(id);
    accept(c.result, c.name, false, c.text);
    setBuiltIn(id);
    setView("sweep");
  };
  const beginTour = () => {
    window.localStorage.setItem("splitframe-tour-seen-v1", "1");
    chooseCase("gemma-first");
    setTourResetKey((key) => key + 1);
    setShowJson(false);
    setTourStep("prediction");
  };
  const closeTour = () => {
    window.localStorage.setItem("splitframe-tour-seen-v1", "1");
    setTourStep(null);
  };
  const readFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseResult(text);
      if (parsed.ok) accept(parsed.result, file.name, true, text);
      else
        setError(
          `${file.name} could not be opened: ${parsed.error} The previous result is still shown.`,
        );
    } catch {
      setError(`${file.name} could not be read. The previous result is still shown.`);
    }
  };
  const downloadCurrent = () => {
    const url = URL.createObjectURL(new Blob([rawText], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  useSplitframeTools({
    result,
    fileName,
    active,
    modes,
    synthetic: result.synthetic,
    pick: (i) => pick(i),
    changeMode: (m) => {
      setView("sweep");
      setMode(m);
    },
  });
  const ff = firstFailureIndex(result);

  return (
    <div
      className="min-h-screen overflow-x-clip"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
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
        <div className="mx-auto grid h-14 max-w-[1400px] grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="instrument"
              type="button"
              onClick={() => {
                setRecentOpen(false);
                window.scrollTo({ top: 0 });
              }}
              aria-label="Splitframe, back to top"
              className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Logo className="size-6 shrink-0" />
              <span className="text-[15px] font-semibold tracking-tight">Splitframe</span>
            </Button>
          </div>
          <nav
            aria-label="Sections"
            className={`hidden items-center gap-1 text-[13px] text-muted-foreground lg:flex`}
          >
            {storyCase && (
              <a
                href="#mechanism"
                className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                How it works
              </a>
            )}
            {(
              [
                ["Evidence", "#evidence"],
                ["Sources", "#provenance"],
              ] as const
            ).map(([t, h]) => (
              <a
                key={h}
                href={h}
                className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {t}
              </a>
            ))}
            <Link to="/writeup" className="px-3 py-1.5 hover:text-foreground">
              Method / Writeup
            </Link>
          </nav>
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <Button
              variant="instrument"
              type="button"
              onClick={() => setTourStep("welcome")}
              aria-label="Start guided tour"
              className="guided-tour-launch rounded-full px-2 py-1.5 text-[13px] text-muted-foreground hover:text-foreground"
            >
              <CircleHelp className="size-4" />
              <span className="hidden sm:inline">Guide</span>
            </Button>
            <div className="relative">
              <Button
                variant="instrument"
                type="button"
                aria-expanded={recentOpen}
                aria-haspopup="true"
                onClick={() => setRecentOpen((o) => !o)}
                className="rounded-full px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                Recent <span className="tabular-nums text-foreground/50">{history.length}</span>
              </Button>
              {recentOpen && (
                <div
                  className="material fixed inset-x-3 top-16 z-50 rounded-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 p-1.5 motion-safe:animate-sf-in"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setRecentOpen(false);
                  }}
                >
                  <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">
                    Recent results
                  </p>
                  <ul>
                    {history.map((e) => (
                      <li key={e.id}>
                        <Button
                          variant="instrument"
                          type="button"
                          onClick={() => {
                            const id = caseForHistoryId(e.id);
                            if (id) chooseCase(id);
                            else accept(e.result, e.name, false, e.text);
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] transition-colors hover:bg-foreground/[0.08] focus-visible:outline-2 focus-visible:outline-ring ${e.name === fileName ? "bg-signal/15" : ""}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{e.name}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {e.result.row}
                              {e.result.synthetic ? " · synthetic" : ""} ·{" "}
                              {e.result.verdict.pass ? "passed" : "failed"}
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                            {e.id < 0
                              ? "Built-in"
                              : e.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-1 text-[11px] text-muted-foreground/70">
                    <span>Saved in this browser only.</span>
                    <Button
                      variant="instrument"
                      type="button"
                      onClick={() => {
                        clearSaved();
                        setHistory(builtInEntries());
                      }}
                      className="rounded-md px-1.5 py-0.5 text-signal hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Clear history
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <Button
              variant="instrument"
              type="button"
              onClick={() => chooseCase("example")}
              aria-label="Restore example"
              className="hidden rounded-full sm:inline-block px-3 py-1.5 text-[13px] text-signal transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Stress-test
            </Button>
            <Button
              variant="signal"
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-full bg-signal px-4 py-1.5 text-[13px] font-medium text-signal-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Upload className="size-3.5" /> Open result
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label="Open result file"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void readFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </header>

      {result.synthetic && (
        <div
          data-testid="synthetic-label"
          role="note"
          className="border-b border-signal/20 bg-signal/[0.08]"
        >
          <p className="mx-auto flex max-w-[1400px] items-center gap-2 px-4 py-2 text-[13px] sm:px-8">
            <span className="size-1.5 shrink-0 rounded-full bg-signal" aria-hidden="true" />
            <span>
              <b className="font-semibold">Illustrative example</b> — fabricated UI test data; no
              hardware ran this experiment.
            </span>
          </p>
        </div>
      )}

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-8">
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-accent/10 px-4 py-3 text-sm ring-1 ring-accent/30"
          >
            {error}
          </p>
        )}

        <div className="mt-3 flex flex-nowrap items-center justify-between gap-2 sm:mt-4">
          <div data-tour="case-picker">
            <CaseSelector value={builtIn} onChange={chooseCase} />
          </div>
          <Link
            to="/writeup"
            hash={builtIn === "example" ? "limits" : builtIn ? caseAnchor(builtIn) : "evidence"}
            className="flex items-center gap-1 text-xs text-muted-foreground"
          >
            {builtIn === "example" ? "Read example limits" : "Read this track"}{" "}
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
        {storyCase ? (
          <MechanismStory
            key={`${storyCase}-${tourResetKey}`}
            caseId={storyCase}
            result={result}
            onAudit={() => setView("sweep")}
          />
        ) : (
          result.method === "data-processing" && (
            <div className="mt-3 sm:mt-6">
              <p className="text-xs text-signal">HALO / CPU DATA PREPARATION / LOCAL FILE</p>
              <h1 className="mt-2 break-words text-3xl font-medium sm:text-4xl">
                {result.modelId?.split("/").at(-1) ?? result.row}
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                Packed raw-text preparation · {result.cpusPinned.length || "Unrecorded"} pinned CPUs
              </p>
              <p className="mt-2 text-sm">
                {result.verdict.gain !== null && result.verdict.pass ? (
                  <>
                    <span className="font-medium text-signal">
                      +{((result.verdict.gain - 1) * 100).toFixed(2)}%
                    </span>{" "}
                    recorded benchmark-rate gain ·{" "}
                    {current?.withinNoise === false
                      ? "outside timing noise"
                      : "inspect timing noise"}
                  </>
                ) : (
                  "Inspect Halo’s recorded verdict below"
                )}
              </p>
            </div>
          )
        )}
        <div
          className={`evidence-transition grid grid-cols-[minmax(0,1fr)] items-end gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto] ${storyCase ? "mt-8" : "mt-5"}`}
        >
          <div className="min-w-0">
            {storyCase && (
              <div className="mb-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-signal">
                  Print room / 02 · Official measurement · {caseLabels[storyCase]}
                </p>
                <h2 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">
                  Inspect the finished impression.
                </h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  The press above is illustrative. These clocks come from Halo’s recorded JSON;
                  inspect every check and source file. Packed raw-text preparation ·{" "}
                  {result.cpusPinned.length || "Unrecorded"} pinned CPUs · RTX 6000 PRO host class
                  (Hugging Face Jobs)
                </p>
              </div>
            )}
            <p className="hidden truncate text-[13px] text-muted-foreground sm:block">
              <span className="font-medium text-foreground/80">{result.row}</span> ·{" "}
              {result.modelId ?? "model unavailable"} · {result.baseCommit ?? "?"} →{" "}
              {result.headCommit ?? "?"} · {fileName}
            </p>
            <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                data-testid="row-verdict"
                className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${head.tone === "fail" ? "bg-accent/15 text-accent" : "bg-signal/15 text-signal"}`}
              >
                {head.text}
              </span>
              {result.pointsComplete === false && (
                <span className="text-[13px] text-muted-foreground">
                  {result.pointsMissing.length} sweep points missing
                </span>
              )}
              <span className="text-[13px] text-muted-foreground">
                Reported row gain{" "}
                {result.verdict.gain === null ? (
                  "unavailable"
                ) : (
                  <span className={!result.verdict.pass ? "line-through" : ""}>
                    {result.verdict.gain.toFixed(2)}×
                  </span>
                )}
                {!result.verdict.pass && " · void while the row fails"}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ff >= 0 && (
              <Button
                variant="instrument"
                type="button"
                onClick={() => showFailure(ff)}
                data-tour="first-failure"
                className="rounded-full bg-accent/10 px-3 py-1.5 text-[13px] font-medium text-accent ring-1 ring-accent/25 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Inspect first failure
              </Button>
            )}
            <div role="group" aria-label="View" className="segmented flex rounded-[10px] p-0.5">
              {(["sweep", "table", "compare"] as const).map((v) => (
                <Button
                  variant="instrument"
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  data-tour={v === "table" ? "table" : undefined}
                  onClick={() => {
                    setView(v);
                    setAnnounce(`${v} view. Selection kept.`);
                  }}
                  className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-[13px] font-medium transition-all duration-300 ease-(--ease-apple) motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring ${view === v ? "bg-foreground/[0.14] text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {v === "sweep" ? "Sweep" : v === "table" ? "Table" : "Compare"}
                </Button>
              ))}
            </div>
            <Button
              variant="instrument"
              type="button"
              onClick={() => void share()}
              className="rounded-full px-3 py-1.5 text-[13px] font-medium text-signal hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {copied ? "Link copied" : "Copy link"}
            </Button>
          </div>
        </div>

        <section
          id="evidence"
          aria-label="Evidence"
          className="evidence-workbench grid scroll-mt-20 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_22rem]"
        >
          <div className="min-w-0">
            {view === "sweep" ? (
              result.method === "data-processing" && current ? (
                <Timeline key={`${fileName}-${current.key}`} p={current} />
              ) : result.points.length ? (
                <Sweep
                  result={result}
                  active={active}
                  band={mode}
                  onPick={pick}
                  onFailure={showFailure}
                />
              ) : (
                <p className="text-sm text-muted-foreground">This file has no points.</p>
              )
            ) : view === "table" ? (
              <DataTable result={result} unit={unit} active={active} onPick={pick} />
            ) : (
              <Compare
                a={result}
                aName={fileName}
                others={history.filter((e) => e.name !== fileName)}
                bId={compareId}
                onPickB={setCompareId}
                activeKey={current?.key}
                onPick={(k) => {
                  const i = result.points.findIndex((p) => p.key === k);
                  if (i >= 0) pick(i);
                }}
              />
            )}
            {result.method === "data-processing" && result.points.length > 1 && (
              <select
                aria-label="Preparation point"
                value={active}
                onChange={(e) => pick(Number(e.target.value))}
                className="max-w-full bg-surface-2 p-2"
              >
                {result.points.map((p, i) => (
                  <option key={p.key} value={i}>
                    {p.point}
                  </option>
                ))}
              </select>
            )}
          </div>
          <aside aria-label="Selected point" className="min-w-0">
            {current ? (
              <div key={`${fileName}-${current.key}`} className="motion-safe:animate-sf-in">
                <Evidence
                  result={result}
                  p={current}
                  unit={unit}
                  openCheck={openCheck}
                  setOpenCheck={setOpenCheck}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">This file has no points.</p>
            )}
          </aside>
        </section>
        <p
          data-testid="verdict-sentence"
          className="mt-5 max-w-3xl text-[15px] leading-relaxed text-foreground/85"
        >
          {verdictSentence(result)}
        </p>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>

        <section id="provenance" className="archive-card mt-12 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="archive-kicker">Print room / 03 · Source archive</p>
              <h2 className="archive-title">Every impression has a record.</h2>
              <p className="archive-deck">
                Source JSON, revisions and judging code are here for a direct audit.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="instrument"
                size="sm"
                aria-expanded={showJson}
                data-tour="sources"
                onClick={() => setShowJson((s) => !s)}
              >
                <FileJson />
                {showJson ? "Close JSON" : "Inspect JSON"}
              </Button>
              <Button variant="instrument" size="sm" onClick={downloadCurrent}>
                <Download />
                Download current JSON
              </Button>
            </div>
          </div>
          {showJson && (
            <pre
              className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface-2 p-4 text-xs"
              data-testid="raw-json"
            >
              {rawText}
            </pre>
          )}
          <dl className="archive-ledger mt-6">
            {(
              [
                ["Model revision", result.modelRevision],
                ["Baseline commit", result.baseCommit],
                ["Recorded patch commit", result.headCommit],
                ["Repeats per side", result.repeats?.toString()],
                ["Pinned CPU IDs", result.cpusPinned.length ? result.cpusPinned.join(", ") : null],
                ["Config", result.config],
                ["Dataset revision", result.datasetRevision ?? "Not recorded in this JSON"],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="archive-row">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all">{value ?? "Not recorded"}</dd>
              </div>
            ))}
            {result.dataHashes.map((h) => (
              <div key={h.key} className="archive-row">
                <dt className="text-muted-foreground">{h.key}</dt>
                <dd className="break-all">{h.value}</dd>
              </div>
            ))}
          </dl>
          <p className="archive-swipe-hint">Swipe the source drawer to browse every record →</p>
          <div className="archive-links mt-7" role="group" aria-label="Source links" tabIndex={0}>
            {(
              [
                ...realCaseIds.map(
                  (id) => [caseLabels[id] + " JSON", `/${id}-result.json`] as const,
                ),
                ["Synthetic stress test JSON", "/example-result.json"],
                ["Benchmark protocol", LINKS.protocol],
                ["Judging code", LINKS.judging],
                ["Result writer", LINKS.writer],
                ["Preparation config", LINKS.config],
                ["Halo repository", LINKS.repo],
              ] as const
            ).map(([label, url]) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="archive-link"
              >
                {label} ↗
              </a>
            ))}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            Halo measures and judges the comparison. Splitframe reads the evidence locally; no
            visitor file is uploaded.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Team lead: @jefftrojan ·{" "}
            <Link to="/writeup" className="underline underline-offset-4">
              Method / Evidence / Reproduce / Limits / Platforms used
            </Link>
          </p>
        </section>
      </main>
      <GuidedTour
        step={tourStep}
        setStep={setTourStep}
        caseId={builtIn}
        onBegin={beginTour}
        onClose={closeTour}
      />
    </div>
  );
}
