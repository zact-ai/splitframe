import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { caseLabels, caseTracks, loadCase, type CaseId } from "@/lib/cases";
import type { HaloResult } from "@/lib/halo";

const DOCUMENTS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const REJECTED = new Set(["C", "F"]);
const RETAINED = DOCUMENTS.filter((id) => !REJECTED.has(id));

const STAGES = {
  baseline: [
    {
      short: "Source",
      title: "The corpus is ready",
      description:
        "Eight fixed document strips illustrate the mechanism. The real workload contains 100,000 source documents; this drawing carries no benchmark timing.",
    },
    {
      short: "Tokenize",
      title: "Pass 1 tokenizes every document",
      description:
        "Every strip travels through the map pass. The rejected strips are still carried into the next corpus-wide filter.",
    },
    {
      short: "Filter",
      title: "Pass 2 traverses the corpus again",
      description:
        "A separate rejection filter removes C and F. The other six strips keep their original order.",
    },
    {
      short: "Packed output",
      title: "The retained documents reach packing",
      description:
        "Packing receives A, B, D, E, G, H in that order. The separate filter required a second traversal.",
    },
  ],
  patch: [
    {
      short: "Source",
      title: "The same corpus is ready",
      description:
        "Start with the same eight illustrative strips. Nothing about their order or contents changes at intake.",
    },
    {
      short: "Tokenize + reject",
      title: "One batched map does both jobs",
      description:
        "Tokenization and rejection happen in the same map pass. C and F leave here, so no separate corpus-wide filter follows.",
    },
    {
      short: "Packed output",
      title: "The patched route reaches packing",
      description:
        "Inspect the retained strips, then compare this output with the baseline route you already ran.",
    },
  ],
} as const;

type Path = keyof typeof STAGES;
type Prediction = "same" | "changed";

function gainText(result: HaloResult) {
  const gain = result.points[0]?.speedup ?? result.verdict.gain;
  return gain === null ? "Unavailable" : `+${((gain - 1) * 100).toFixed(2)}%`;
}

function DocumentStrip({
  id,
  index,
  rejected = false,
  muted = false,
}: {
  id: string;
  index: number;
  rejected?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`doc-strip ${rejected ? "is-rejected" : ""} ${muted ? "is-muted" : ""}`}
      style={{ "--doc-delay": `${index * 32}ms` } as CSSProperties}
      data-document={id}
      data-rejected={rejected ? "true" : "false"}
      aria-hidden="true"
    >
      <span className="doc-id">{id}</span>
      <span className="doc-lines">
        <i />
        <i />
        <i />
      </span>
      {rejected && <X className="ml-auto size-3.5 text-accent" />}
    </div>
  );
}

function DocumentLane({
  label,
  detail,
  active,
  complete,
  path,
  step,
  output = false,
  rejectable = false,
}: {
  label: string;
  detail: string;
  active: boolean;
  complete: boolean;
  path: Path;
  step: number;
  output?: boolean;
  rejectable?: boolean;
}) {
  const documents = output ? RETAINED : DOCUMENTS;
  const rejectionHere = rejectable && active && (path === "patch" || step >= 2);
  return (
    <div className={`mechanism-lane ${active ? "is-active" : ""} ${output ? "is-output" : ""}`}>
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">{label}</p>
        <p className="text-[11px] text-muted-foreground">{detail}</p>
      </div>
      <div className="doc-stream" key={`${path}-${step}-${label}`} aria-hidden="true">
        {documents.map((id, index) => (
          <DocumentStrip
            key={id}
            id={id}
            index={index}
            rejected={rejectionHere && REJECTED.has(id)}
            muted={!active && !complete}
          />
        ))}
      </div>
      {output && !complete && (
        <p className="mt-2 text-xs text-muted-foreground">
          Complete this route to inspect its output.
        </p>
      )}
    </div>
  );
}

/** A fixed illustrative teaching model. It never derives or invents benchmark measurements. */
export function MechanismStory({
  caseId,
  result,
  onAudit,
}: {
  caseId: Exclude<CaseId, "example">;
  result: HaloResult;
  onAudit: () => void;
}) {
  const [path, setPath] = useState<Path>("baseline");
  const [step, setStep] = useState(0);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [completed, setCompleted] = useState<Record<Path, boolean>>({
    baseline: false,
    patch: false,
  });
  const first = loadCase("gemma-first").result;
  const confirmation = loadCase("gemma").result;
  const point = result.points[0];
  const stages = STAGES[path];
  const stage = stages[Math.min(step, stages.length - 1)] ?? stages[0];
  const routeComplete = step === stages.length - 1;
  const challengeComplete = completed.baseline && completed.patch;
  const unlocked = prediction !== null;
  const otherPath: Path = path === "baseline" ? "patch" : "baseline";
  const isFirst = caseId === "gemma-first";
  const isConfirmation = caseId === "gemma";
  const sourceName = loadCase(caseId).name;

  const changePath = (next: Path) => {
    if (next === path || !unlocked) return;
    setPath(next);
    setStep(0);
  };

  const move = (next: number) => {
    if (!unlocked) return;
    const destination = Math.max(0, Math.min(stages.length - 1, next));
    setStep(destination);
    if (destination === stages.length - 1) {
      setCompleted((current) => ({ ...current, [path]: true }));
    }
  };

  const resetChallenge = () => {
    setPrediction(null);
    setCompleted({ baseline: false, patch: false });
    setPath("baseline");
    setStep(0);
  };

  const onStepKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowUp"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? -1
          : 0;
    if (delta || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      move(event.key === "Home" ? 0 : event.key === "End" ? stages.length - 1 : step + delta);
    }
  };

  const phase = !unlocked
    ? "predict"
    : !completed.baseline
      ? "baseline"
      : !completed.patch
        ? "patch"
        : "done";

  return (
    <div className="entry-story">
      <section aria-labelledby="story-title" className="pt-6 sm:pt-10">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)] lg:gap-12">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-signal">
              CPU packed raw-text preparation
            </p>
            <h1
              id="story-title"
              className="mt-4 max-w-5xl text-[clamp(2.55rem,6.2vw,5.9rem)] font-medium leading-[0.98] tracking-[-0.055em]"
            >
              100,000 documents.
              <span className="mt-1 block text-signal">One pass, not two.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              The patch tokenizes and rejects in the same map pass. Predict what that does to the
              documents that survive—then run both routes yourself.
            </p>
          </div>
          <div className="border-l-2 border-signal/60 pl-5 sm:pl-6" aria-label="Recorded result">
            <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
              {isFirst
                ? "Submitted Gemma · first official run"
                : isConfirmation
                  ? "Independent Gemma confirmation"
                  : `${caseLabels[caseId].split(" / ")[0]} · ${caseTracks[caseId]}`}
            </p>
            <p className="mt-2 text-5xl font-medium tracking-[-0.05em] text-signal sm:text-6xl">
              {gainText(result)}
            </p>
            <p className="mt-1 text-sm font-medium">input rows/s · outside timing noise</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {isFirst
                ? `Independently confirmed ${gainText(confirmation)} in a separate five-repeat run.`
                : isConfirmation
                  ? `The submitted first run recorded ${gainText(first)}; this confirmation is separate.`
                  : "Submitted on its own Halo branch. Gemma remains the primary Splitframe entry."}
            </p>
          </div>
        </div>
      </section>

      <section
        id="mechanism"
        aria-labelledby="mechanism-title"
        className="mt-8 scroll-mt-20 border-y border-border py-6 sm:mt-10 sm:py-8"
        data-testid="mechanism"
        data-mode={path}
        data-step={step}
        data-prediction={prediction ?? "none"}
        data-baseline-complete={completed.baseline}
        data-patch-complete={completed.patch}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              30-second order challenge
            </p>
            <h2
              id="mechanism-title"
              className="mt-1.5 text-2xl font-medium tracking-tight sm:text-3xl"
            >
              If one pass disappears, does the order change?
            </h2>
          </div>
          <Button asChild variant="instrument" className="rounded-full text-signal">
            <a href="#evidence" onClick={onAudit}>
              Audit the measurement <ArrowDown />
            </a>
          </Button>
        </div>
        <p className="mt-3 text-xs font-medium text-signal">
          Illustrative mechanism — not benchmark timing
        </p>

        <ol
          className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs"
          aria-label="Challenge progress"
          data-testid="challenge-progress"
        >
          {[
            ["predict", "1 · Predict"],
            ["baseline", "2 · Run baseline"],
            ["patch", "3 · Run patch"],
          ].map(([id, label]) => (
            <li
              key={id}
              aria-current={phase === id ? "step" : undefined}
              className={
                phase === id
                  ? "font-semibold text-signal"
                  : phase === "done" ||
                      (id === "predict" && unlocked) ||
                      (id === "baseline" && completed.baseline)
                    ? "text-foreground"
                    : "text-muted-foreground"
              }
            >
              {label}
              {(id === "predict" && unlocked) ||
              (id === "baseline" && completed.baseline) ||
              (id === "patch" && completed.patch) ? (
                <Check className="ml-1.5 inline size-3.5 text-signal" aria-hidden="true" />
              ) : null}
            </li>
          ))}
        </ol>

        <div className="prediction-prompt mt-5 rounded-2xl px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-semibold">Make your call before the strips move.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                The patch combines tokenization and rejection in one map pass. What happens to the
                retained document order?
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Predict retained order">
              <Button
                type="button"
                variant="instrument"
                aria-pressed={prediction === "changed"}
                onClick={() => setPrediction("changed")}
                className="rounded-full aria-pressed:border-signal/50 aria-pressed:bg-signal/12 aria-pressed:text-signal"
              >
                The order changes
              </Button>
              <Button
                type="button"
                variant="signal"
                aria-pressed={prediction === "same"}
                onClick={() => setPrediction("same")}
                className="rounded-full"
              >
                The order stays the same <ArrowRight />
              </Button>
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {prediction
              ? `Prediction recorded: the order ${prediction === "same" ? "stays the same" : "changes"}. Run the baseline route.`
              : "Choose a prediction to unlock the preparation routes."}
          </p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
          <div className="mechanism-canvas min-w-0 rounded-2xl px-3 py-4 sm:px-5 sm:py-5">
            <div className="grid grid-cols-2 gap-2" aria-label="Corpus traversals">
              <div className={`traversal ${step >= 1 ? "is-active" : ""}`}>
                <span>01</span>
                <p>{path === "baseline" ? "Tokenization map" : "Batched tokenize + reject"}</p>
              </div>
              <div
                className={`traversal ${path === "patch" ? "is-removed" : step >= 2 ? "is-active" : ""}`}
              >
                {path === "patch" ? <X /> : <span>02</span>}
                <p>{path === "patch" ? "No second traversal" : "Separate rejection filter"}</p>
              </div>
            </div>

            <div className="mt-5 grid gap-5">
              <DocumentLane
                label="Source documents"
                detail="Fixed illustrative set"
                active
                complete={routeComplete}
                path={path}
                step={step}
              />
              <DocumentLane
                label={
                  path === "baseline"
                    ? step >= 2
                      ? "Second corpus pass"
                      : "First corpus pass"
                    : "Combined map pass"
                }
                detail={
                  step === 0
                    ? "Waiting at source"
                    : path === "patch"
                      ? "Tokenize + reject together"
                      : step >= 2
                        ? "Rejected rows leave the stream"
                        : "All rows continue to the filter"
                }
                active={step >= 1}
                complete={routeComplete}
                path={path}
                step={step}
                rejectable
              />
              <DocumentLane
                label={`${path === "baseline" ? "Baseline" : "Patch"} packed output`}
                detail={routeComplete ? "A · B · D · E · G · H" : "Run this route to reveal output"}
                active={routeComplete}
                complete={routeComplete}
                path={path}
                step={step}
                output
              />
            </div>
            <div
              data-testid="mechanism-output"
              data-state={routeComplete ? "complete" : "waiting"}
              data-order={routeComplete ? RETAINED.join(",") : ""}
              className="sr-only"
            >
              {routeComplete
                ? `${path} output order A, B, D, E, G, H.`
                : "Output is not yet shown."}
            </div>
          </div>

          <div className="min-w-0 lg:border-l lg:border-border lg:pl-6">
            <div
              className="segmented mb-5 flex w-fit rounded-xl p-1"
              role="group"
              aria-label="Preparation path"
            >
              {(["baseline", "patch"] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  variant="instrument"
                  aria-label={value === "baseline" ? "Baseline" : "Patch"}
                  aria-pressed={path === value}
                  disabled={!unlocked}
                  onClick={() => changePath(value)}
                  className="rounded-lg px-4 capitalize"
                >
                  {value}
                </Button>
              ))}
            </div>
            <p className="text-xs tabular-nums text-muted-foreground">
              {path === "baseline" ? "Baseline" : "Patch"} · step {step + 1} of {stages.length}
            </p>
            <h3 className="mt-2 text-xl font-medium leading-snug">{stage.title}</h3>
            <p className="mt-3 min-h-20 text-sm leading-relaxed text-muted-foreground">
              {stage.description}
            </p>
            <p className="sr-only" aria-live="polite">
              {path}. {stage.title}. {stage.description}
            </p>

            <label htmlFor="mechanism-step" className="mt-5 block text-xs font-medium">
              Step through the preparation path
            </label>
            <input
              id="mechanism-step"
              className="mechanism-range mt-2 w-full"
              type="range"
              min={0}
              max={stages.length - 1}
              step={1}
              value={step}
              disabled={!unlocked}
              aria-valuetext={`${path}, step ${step + 1} of ${stages.length}: ${stage.title}`}
              onChange={(event) => move(Number(event.target.value))}
              onKeyDown={onStepKey}
            />
            <ol className="mt-2 flex flex-wrap gap-1.5" aria-label="Mechanism stages">
              {stages.map((item, index) => (
                <li key={item.short}>
                  <button
                    type="button"
                    aria-current={step === index ? "step" : undefined}
                    disabled={!unlocked}
                    onClick={() => move(index)}
                    className="rounded-full px-2 py-1 text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 aria-current:bg-signal/15 aria-current:text-signal"
                  >
                    {item.short}
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="instrument"
                onClick={() => move(step - 1)}
                disabled={!unlocked || step === 0}
                aria-label="Previous mechanism step"
              >
                <ArrowLeft /> Back
              </Button>
              <Button
                type="button"
                variant="signal"
                onClick={() => move(step + 1)}
                disabled={!unlocked || routeComplete}
              >
                Next step <ArrowRight />
              </Button>
              {routeComplete && !completed[otherPath] && (
                <Button type="button" variant="signal" onClick={() => changePath(otherPath)}>
                  Run {otherPath} route <ArrowRight />
                </Button>
              )}
              <Button type="button" variant="instrument" onClick={resetChallenge}>
                <RotateCcw /> {challengeComplete ? "Replay challenge" : "Reset challenge"}
              </Button>
            </div>
          </div>
        </div>

        {challengeComplete && prediction && (
          <div
            data-testid="prediction-result"
            data-correct={prediction === "same"}
            className="order-reveal mt-7 border-t border-signal/30 pt-6 motion-safe:animate-sf-in"
          >
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-signal">
              <Check className="size-4" />
              {prediction === "same" ? "Prediction confirmed" : "The order is the surprise"}
            </p>
            <h3 className="mt-3 text-[clamp(1.8rem,4vw,3.2rem)] font-medium leading-tight tracking-[-0.035em]">
              Same documents. Same order. One less traversal.
            </h3>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              You predicted the order would {prediction === "same" ? "stay the same" : "change"}.
              Both routes retain A, B, D, E, G, H in that sequence. The patch removes work around
              the retained rows, not their order.
            </p>
            <Button type="button" variant="instrument" onClick={resetChallenge} className="mt-4">
              <RotateCcw /> Replay with a new prediction
            </Button>
          </div>
        )}

        {challengeComplete && point && (
          <div
            data-testid="measured-reveal"
            className="measured-reveal mt-6 flex flex-wrap items-center justify-between gap-5 border-t border-signal/30 pt-5 motion-safe:animate-sf-in"
          >
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-signal">
                <Check className="size-4" /> Measured separately · source JSON
              </p>
              <p className="mt-2 text-2xl font-medium tabular-nums sm:text-3xl">
                {point.baseRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })} →{" "}
                {point.headRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })}{" "}
                <span className="text-base font-normal text-muted-foreground">input rows/s</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {sourceName} · {result.repeats ?? "Unrecorded"} repeats per side · all recorded
                checks passed
              </p>
            </div>
            <Button asChild variant="signal" size="lg" className="rounded-full">
              <a href="#evidence" onClick={onAudit}>
                Audit the measurement <ArrowDown />
              </a>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
