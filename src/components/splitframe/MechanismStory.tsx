import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { caseLabels, caseTracks, loadCase, type CaseId } from "@/lib/cases";
import type { HaloResult } from "@/lib/halo";

const DOCUMENTS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const REJECTED = new Set(["C", "F"]);
const RETAINED = DOCUMENTS.filter((id) => !REJECTED.has(id));
const ROTATIONS = [-4, 2, -1, 3, -2, 4, 1, -3];

const STAGES = {
  baseline: [
    {
      short: "Source",
      title: "The corpus is ready",
      description:
        "Eight fixed strips illustrate 100,000 real source documents. This drawing carries no benchmark timing.",
    },
    {
      short: "Tokenize",
      title: "Pass 1 tokenizes every document",
      description:
        "Every strip travels through the map pass. Rejected strips still continue to the separate corpus-wide filter.",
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
        "Tokenization and rejection happen together. C and F leave here, so no separate corpus-wide filter follows.",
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

function documentPosition(id: string, index: number, path: Path, step: number) {
  const last = path === "baseline" ? 3 : 2;
  const retainedIndex = RETAINED.indexOf(id as (typeof RETAINED)[number]);
  const rejected = REJECTED.has(id) && step >= 1 && (path === "patch" || step >= 2);
  const output = step === last && !rejected;
  let x = 1.5 + index * 12.1;
  let y = 9 + (index % 2) * 3;
  let mobileX = 2 + (index % 4) * 24;
  let mobileY = 5 + Math.floor(index / 4) * 20;
  let opacity = 1;
  let position = "intake";

  if (step > 0 && !output) {
    position = rejected ? "rejected" : "transit";
    x = 2.5 + index * 12;
    y = 39 + (index % 3) * 3;
    mobileX = 3 + (index % 4) * 24;
    mobileY = 35 + Math.floor(index / 4) * 18 + (index % 2) * 2;
  }
  if (rejected) {
    x += index % 2 ? 5 : -4;
    y = 82;
    mobileY = 86;
    opacity = 0;
  }
  if (output) {
    position = "output";
    x = 4 + retainedIndex * 15.5;
    y = 62 + (retainedIndex % 2) * 2;
    mobileX = 3 + (retainedIndex % 3) * 31;
    mobileY = 61 + Math.floor(retainedIndex / 3) * 20;
  }

  return {
    position,
    rejected,
    style: {
      "--doc-x": `${x}%`,
      "--doc-y": `${y}%`,
      "--doc-mobile-x": `${mobileX}%`,
      "--doc-mobile-y": `${mobileY}%`,
      "--doc-opacity": opacity,
      "--doc-rotate": `${output ? (ROTATIONS[index] ?? 0) * 0.25 : (ROTATIONS[index] ?? 0)}deg`,
      "--doc-delay": `${index * 20}ms`,
    } as CSSProperties,
  };
}

function DocumentStrip({
  id,
  index,
  path,
  step,
}: {
  id: string;
  index: number;
  path: Path;
  step: number;
}) {
  const current = documentPosition(id, index, path, step);
  return (
    <div
      className={`doc-strip ${current.rejected ? "is-rejected" : ""}`}
      style={current.style}
      data-testid={`paper-document-${id}`}
      data-document={id}
      data-position={current.position}
      data-rejected={current.rejected ? "true" : "false"}
      aria-hidden="true"
    >
      <span className="doc-fold" />
      <span className="doc-id">{id}</span>
      <span className="doc-lines">
        <i />
        <i />
        <i />
      </span>
      <span className="doc-register">{String(index + 1).padStart(2, "0")}</span>
      {current.rejected && <X className="doc-rejected-mark" />}
    </div>
  );
}

function PaperCurrent({ path, step }: { path: Path; step: number }) {
  const last = path === "baseline" ? 3 : 2;
  const progress = (step / last) * 100;
  return (
    <div className="paper-stage" data-testid="paper-current" data-progress={progress}>
      <svg
        className="paper-current-lines"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="current-path current-path-primary"
          pathLength={100}
          d="M 1 18 C 22 2, 42 44, 64 42 S 84 62, 98 73"
          style={{ strokeDashoffset: 100 - progress }}
        />
        <path
          className={`current-path current-path-secondary ${path === "patch" ? "is-removed" : ""}`}
          pathLength={100}
          d="M 2 45 C 27 30, 50 82, 97 78"
          style={{
            strokeDashoffset: path === "baseline" ? 100 - Math.max(0, step - 1) * 50 : 100,
          }}
        />
      </svg>
      <p className="paper-stage-label paper-stage-source">Source · 8 fixed strips</p>
      <p className="paper-stage-label paper-stage-output">
        {step === last ? "Packed output · retained order" : "Packed output · waiting"}
      </p>
      {DOCUMENTS.map((id, index) => (
        <DocumentStrip key={id} id={id} index={index} path={path} step={step} />
      ))}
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
      <section
        id="mechanism"
        aria-labelledby="mechanism-title"
        className="story-exhibit mt-3 scroll-mt-20 sm:mt-5"
        data-testid="mechanism"
        data-mode={path}
        data-step={step}
        data-prediction={prediction ?? "none"}
        data-baseline-complete={completed.baseline}
        data-patch-complete={completed.patch}
      >
        <div className="story-console min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-signal">
            CPU packed raw-text preparation
          </p>
          <h1 id="story-title" className="story-title mt-2 font-medium tracking-[-0.055em]">
            100,000 <span className="block">documents.</span>
            <span className="block text-signal">One pass, not two.</span>
          </h1>
          <p className="story-deck mt-3 max-w-md text-[13px] leading-relaxed text-muted-foreground">
            Tokenization and rejection now share one map pass. Predict what that changes, then
            choreograph both routes yourself.
          </p>

          <div
            className="story-result mt-4 flex flex-wrap items-end gap-x-5 gap-y-2 border-y border-border py-3"
            aria-label="Recorded result"
          >
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {isFirst
                  ? "Submitted Gemma · first official run"
                  : isConfirmation
                    ? "Independent Gemma confirmation"
                    : `${caseLabels[caseId].split(" / ")[0]} · ${caseTracks[caseId]}`}
              </p>
              <p className="mt-0.5 text-[2.65rem] font-medium leading-none tracking-[-0.05em] text-signal">
                {gainText(result)}
              </p>
              <p className="mt-1 text-[11px] font-medium">input rows/s · outside timing noise</p>
            </div>
            <p className="max-w-48 pb-0.5 text-[11px] leading-relaxed text-muted-foreground">
              {isFirst
                ? `Independently confirmed ${gainText(confirmation)} in a separate five-repeat run.`
                : isConfirmation
                  ? `The submitted first run recorded ${gainText(first)}; this confirmation is separate.`
                  : "Submitted on its own Halo branch. Gemma remains the primary Splitframe entry."}
            </p>
          </div>

          <div className="prediction-prompt mt-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              30-second order challenge
            </p>
            <h2 id="mechanism-title" className="mt-1 text-xl font-medium tracking-tight">
              Will the retained order change?
            </h2>
            <div
              className="mt-2.5 flex flex-wrap gap-2"
              role="group"
              aria-label="Predict retained order"
            >
              <Button
                type="button"
                variant="instrument"
                aria-label="The order changes"
                aria-pressed={prediction === "changed"}
                onClick={() => setPrediction("changed")}
                className="rounded-full aria-pressed:bg-foreground/10 aria-pressed:text-foreground"
              >
                Changes
              </Button>
              <Button
                type="button"
                variant="signal"
                aria-label="The order stays the same"
                aria-pressed={prediction === "same"}
                onClick={() => setPrediction("same")}
                className="rounded-full"
              >
                Stays the same <ArrowRight />
              </Button>
            </div>
            <p className="sr-only" aria-live="polite">
              {prediction
                ? `Prediction recorded: the order ${prediction === "same" ? "stays the same" : "changes"}. Run the baseline route.`
                : "Choose a prediction to unlock the preparation routes."}
            </p>
          </div>

          <ol
            className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px]"
            aria-label="Challenge progress"
            data-testid="challenge-progress"
          >
            {[
              ["predict", "1 Predict"],
              ["baseline", "2 Baseline"],
              ["patch", "3 Patch"],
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
                  <Check className="ml-1 inline size-3 text-signal" aria-hidden="true" />
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        <div className="exhibit-canvas min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-[10px] font-semibold text-signal">
              Illustrative mechanism — not benchmark timing
            </p>
            <Button asChild variant="instrument" size="sm" className="rounded-full text-signal">
              <a href="#evidence" onClick={onAudit}>
                Audit measurement <ArrowDown />
              </a>
            </Button>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2" aria-label="Corpus traversals">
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

          <PaperCurrent path={path} step={step} />
          <div
            data-testid="mechanism-output"
            data-state={routeComplete ? "complete" : "waiting"}
            data-order={routeComplete ? RETAINED.join(",") : ""}
            className="sr-only"
          >
            {routeComplete ? `${path} output order A, B, D, E, G, H.` : "Output is not yet shown."}
          </div>
          <p className="sr-only" aria-live="polite">
            {path}. {stage.title}. {stage.description}
          </p>

          {!challengeComplete && (
            <div className="canvas-caption mt-1 flex items-start gap-3 border-t border-border/70 pt-2.5">
              <span className="mt-1 size-2 shrink-0 rounded-full bg-signal" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {stage.description}{" "}
                <span className="text-foreground">
                  {unlocked
                    ? "Use Next step—the paper current follows each state."
                    : "Predict to release the strips."}
                </span>
              </p>
            </div>
          )}

          <div className="story-playback mt-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="segmented flex w-fit rounded-xl p-0.5"
                role="group"
                aria-label="Preparation path"
              >
                {(["baseline", "patch"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant="instrument"
                    size="sm"
                    aria-label={value === "baseline" ? "Baseline" : "Patch"}
                    aria-pressed={path === value}
                    disabled={!unlocked}
                    onClick={() => changePath(value)}
                    className="rounded-lg px-3 capitalize"
                  >
                    {value}
                  </Button>
                ))}
              </div>
              <p className="text-[10px] tabular-nums text-muted-foreground">
                Step {step + 1}/{stages.length}
              </p>
            </div>
            <h3 className="mt-2 text-sm font-medium leading-snug">{stage.title}</h3>

            <label htmlFor="mechanism-step" className="sr-only">
              Step through the preparation path
            </label>
            <input
              id="mechanism-step"
              className="mechanism-range mt-1.5 w-full"
              type="range"
              min={0}
              max={stages.length - 1}
              step={1}
              value={step}
              disabled={!unlocked}
              aria-label="Step through the preparation path"
              aria-valuetext={`${path}, step ${step + 1} of ${stages.length}: ${stage.title}`}
              onChange={(event) => move(Number(event.target.value))}
              onKeyDown={onStepKey}
            />
            <ol className="flex flex-wrap gap-1" aria-label="Mechanism stages">
              {stages.map((item, index) => (
                <li key={item.short}>
                  <button
                    type="button"
                    aria-current={step === index ? "step" : undefined}
                    disabled={!unlocked}
                    onClick={() => move(index)}
                    className="rounded-full px-1.5 py-0.5 text-[10px] text-muted-foreground underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 aria-current:bg-signal/15 aria-current:text-signal"
                  >
                    {item.short}
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Button
                type="button"
                variant="instrument"
                size="sm"
                onClick={() => move(step - 1)}
                disabled={!unlocked || step === 0}
                aria-label="Previous mechanism step"
              >
                <ArrowLeft /> Back
              </Button>
              <Button
                type="button"
                variant="signal"
                size="sm"
                onClick={() => move(step + 1)}
                disabled={!unlocked || routeComplete}
              >
                Next step <ArrowRight />
              </Button>
              {routeComplete && !completed[otherPath] && (
                <Button
                  type="button"
                  variant="signal"
                  size="sm"
                  onClick={() => changePath(otherPath)}
                >
                  Run {otherPath} route <ArrowRight />
                </Button>
              )}
              <Button type="button" variant="instrument" size="sm" onClick={resetChallenge}>
                <RotateCcw /> {challengeComplete ? "Replay challenge" : "Reset"}
              </Button>
            </div>
          </div>

          {challengeComplete && prediction && (
            <div
              data-testid="prediction-result"
              data-correct={prediction === "same"}
              className="order-reveal mt-2 border-t border-signal/30 pt-3 motion-safe:animate-sf-in"
            >
              <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-signal">
                <Check className="size-3.5" />
                {prediction === "same" ? "Prediction confirmed" : "The order is the surprise"}
              </p>
              <h3 className="mt-1 text-xl font-medium leading-tight tracking-[-0.025em]">
                Same documents. Same order. One less traversal.
              </h3>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                You predicted {prediction === "same" ? "the same order" : "a change"}. Both routes
                retain A, B, D, E, G, H in that sequence.
              </p>
              <Button
                type="button"
                variant="instrument"
                size="sm"
                onClick={resetChallenge}
                className="mt-1.5 px-0"
              >
                <RotateCcw /> Replay with a new prediction
              </Button>
            </div>
          )}

          {challengeComplete && point && (
            <div
              data-testid="measured-reveal"
              className="measured-reveal mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-signal/30 pt-3 motion-safe:animate-sf-in"
            >
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-signal">
                  Measured separately · source JSON
                </p>
                <p className="mt-1 text-xl font-medium tabular-nums">
                  {point.baseRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })} →{" "}
                  {point.headRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })}{" "}
                  <span className="text-[11px] font-normal text-muted-foreground">
                    input rows/s
                  </span>
                </p>
                <p className="mt-0.5 text-[9px] text-muted-foreground">
                  {sourceName} · {result.repeats ?? "Unrecorded"} repeats per side · all recorded
                  checks passed
                </p>
              </div>
              <Button asChild variant="signal" size="sm" className="rounded-full">
                <a href="#evidence" onClick={onAudit}>
                  Audit the measurement <ArrowDown />
                </a>
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
