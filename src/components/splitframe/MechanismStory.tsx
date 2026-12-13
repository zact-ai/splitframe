import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { caseLabels, caseTracks, loadCase, type CaseId } from "@/lib/cases";
import type { HaloResult } from "@/lib/halo";

const DOCUMENTS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const REJECTED = new Set(["C", "F"]);
const RETAINED = DOCUMENTS.filter((id) => !REJECTED.has(id));
const ROTATIONS = [-5, 3, -2, 4, -3, 5, 2, -4];

const STAGES = {
  baseline: [
    {
      short: "Feed",
      title: "Load the source stack",
      description:
        "Eight fixed strips illustrate 100,000 real source documents. This drawing carries no benchmark timing.",
    },
    {
      short: "Map",
      title: "Pass 1 prints every document",
      description:
        "Every strip travels through the tokenization map. Rejected strips still continue to the separate corpus-wide filter.",
    },
    {
      short: "Filter",
      title: "Pass 2 crosses the corpus again",
      description:
        "The separate rejection stamp removes C and F. The other six strips keep their original order.",
    },
    {
      short: "Output",
      title: "The retained documents reach packing",
      description:
        "Packing receives A, B, D, E, G, H in that order. The separate filter required a second traversal.",
    },
  ],
  patch: [
    {
      short: "Feed",
      title: "Load the same source stack",
      description:
        "Start with the same eight illustrative strips. Nothing about their order or contents changes at intake.",
    },
    {
      short: "Map + reject",
      title: "One impression does both jobs",
      description:
        "Batched tokenization and rejection happen together. C and F leave here, so the second pass is lifted away.",
    },
    {
      short: "Output",
      title: "The one-pass route reaches packing",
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
  let x = 3 + (index % 4) * 11.5;
  let y = 10 + Math.floor(index / 4) * 24;
  let mobileX = 2 + (index % 4) * 24;
  let mobileY = 8 + Math.floor(index / 4) * 22;
  let opacity = 1;
  let position = "intake";

  if (step > 0 && !output) {
    position = rejected ? "rejected" : "transit";
    x = 2.5 + index * 12;
    y = 43 + (index % 2) * 3;
    mobileX = 3 + (index % 4) * 24;
    mobileY = 38 + Math.floor(index / 4) * 21 + (index % 2) * 2;
  }
  if (rejected) {
    x = index === 2 ? 42 : 55;
    y = 79;
    mobileX = index === 2 ? 28 : 53;
    mobileY = 80;
    opacity = 0.5;
  }
  if (output) {
    position = "output";
    x = 24 + retainedIndex * 12;
    y = 70 + (retainedIndex % 2) * 2;
    mobileX = 3 + (retainedIndex % 3) * 31;
    mobileY = 66 + Math.floor(retainedIndex / 3) * 18;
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
      "--doc-rotate": `${output ? (ROTATIONS[index] ?? 0) * 0.35 : (ROTATIONS[index] ?? 0)}deg`,
      "--doc-delay": `${index * 22}ms`,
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
      className={`press-document press-document-${id.toLowerCase()} ${current.rejected ? "is-rejected" : ""}`}
      style={current.style}
      data-testid={`paper-document-${id}`}
      data-document={id}
      data-position={current.position}
      data-rejected={current.rejected ? "true" : "false"}
      aria-hidden="true"
    >
      <span className="press-document-fold" />
      <span className="press-document-id">{id}</span>
      <span className="press-document-lines">
        <i />
        <i />
        <i />
      </span>
      <span className="press-document-register">{String(index + 1).padStart(2, "0")}</span>
      {current.rejected && <X className="press-document-rejected" />}
    </div>
  );
}

function PressMachine({ path, step }: { path: Path; step: number }) {
  const last = path === "baseline" ? 3 : 2;
  const progress = (step / last) * 100;
  const rejecting = (path === "patch" && step === 1) || (path === "baseline" && step === 2);
  return (
    <>
      <svg
        className="press-machine"
        viewBox="0 0 800 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="press-route-shadow"
          d="M 34 190 C 170 88, 322 274, 472 164 S 682 120, 770 244"
        />
        <path
          className="press-route"
          pathLength={100}
          d="M 34 190 C 170 88, 322 274, 472 164 S 682 120, 770 244"
          style={{ strokeDashoffset: 100 - progress }}
        />
        <path
          className={`press-second-route ${path === "patch" ? "is-removed" : ""}`}
          d="M 92 278 C 264 334, 528 326, 716 268"
        />
        <g className="press-feed-tray">
          <path d="M18 112 H166 L150 262 H34 Z" />
          <path d="M29 262 H157 L174 282 H14 Z" />
        </g>
        <g className="press-output-tray">
          <path d="M586 216 H778 L766 292 H600 Z" />
          <path d="M580 292 H780 L764 310 H596 Z" />
        </g>
        <g className="press-body">
          <path d="M202 62 Q202 38 226 38 H574 Q598 38 598 62 V254 Q598 278 574 278 H226 Q202 278 202 254 Z" />
          <rect x="224" y="60" width="352" height="38" rx="19" className="press-top-beam" />
          <rect x="236" y="116" width="328" height="120" rx="28" className="press-window" />
          <path d="M222 252 H578" className="press-body-seam" />
          <circle cx="246" cy="79" r="5" className="press-bolt" />
          <circle cx="554" cy="79" r="5" className="press-bolt" />
        </g>
        <g
          className="press-roller press-roller-left"
          style={{ "--roller-turn": `${step * 120}deg` } as CSSProperties}
        >
          <circle cx="344" cy="176" r="45" />
          <circle cx="344" cy="176" r="31" className="press-roller-core" />
          <path d="M344 134 V218 M302 176 H386 M314 146 L374 206 M374 146 L314 206" />
          <circle cx="344" cy="176" r="8" className="press-roller-pin" />
        </g>
        <g
          className="press-roller press-roller-right"
          style={{ "--roller-turn": `${step * -120}deg` } as CSSProperties}
        >
          <circle cx="462" cy="176" r="45" />
          <circle cx="462" cy="176" r="31" className="press-roller-core" />
          <path d="M462 134 V218 M420 176 H504 M432 146 L492 206 M492 146 L432 206" />
          <circle cx="462" cy="176" r="8" className="press-roller-pin" />
        </g>
        <g
          className="press-machine-lever"
          style={{ "--machine-lever-turn": step > 0 ? "13deg" : "-9deg" } as CSSProperties}
        >
          <path d="M584 116 L650 54" />
          <circle cx="654" cy="50" r="17" className="press-lever-knob" />
          <circle cx="584" cy="116" r="11" className="press-lever-joint" />
        </g>
        <g className="press-reject-bin">
          <path d="M326 292 H484 L468 342 H342 Z" />
          <path d="M354 306 H456" />
        </g>
      </svg>
      {rejecting && (
        <div key={`${path}-${step}`} className="press-reject-stamp" aria-hidden="true">
          <span>C + F</span>
          REJECTED
        </div>
      )}
    </>
  );
}

function PaperCurrent({ path, step }: { path: Path; step: number }) {
  const last = path === "baseline" ? 3 : 2;
  const progress = (step / last) * 100;
  return (
    <div
      className="press-paper-stage"
      data-testid="paper-current"
      data-progress={progress}
      data-reject-event={
        (path === "patch" && step === 1) || (path === "baseline" && step === 2) ? "true" : "false"
      }
    >
      <PressMachine path={path} step={step} />
      <p className="press-stage-label press-stage-source">Feed · 8 fixed strips</p>
      <p className="press-stage-label press-stage-output">
        {step === last ? "Packed · A B D E G H" : "Packed output · waiting"}
      </p>
      <p className="press-bin-label" aria-hidden="true">
        Rejected strips
      </p>
      {DOCUMENTS.map((id, index) => (
        <DocumentStrip key={id} id={id} index={index} path={path} step={step} />
      ))}
    </div>
  );
}

/** A fixed illustrative print-room metaphor. It never derives or invents benchmark measurements. */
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
    <div className="entry-story one-pass-press">
      <section
        id="mechanism"
        aria-labelledby="mechanism-title"
        className="press-exhibit mt-3 scroll-mt-20 sm:mt-4"
        data-testid="mechanism"
        data-mode={path}
        data-step={step}
        data-prediction={prediction ?? "none"}
        data-baseline-complete={completed.baseline}
        data-patch-complete={completed.patch}
      >
        <div className="press-intro min-w-0">
          <div className="press-brandline">
            <span className="press-brand-mark" aria-hidden="true">
              OP
            </span>
            <p>The One-Pass Press</p>
            <span>Print room · 01</span>
          </div>
          <h1 id="story-title" className="press-title mt-3">
            100,000 documents.
            <span>One pass, not two.</span>
          </h1>
          <p className="press-deck mt-3">
            Halo’s CPU preparation now tokenizes and rejects in one map pass. Make a prediction,
            then run both routes through the press.
          </p>

          <div className="results-ticket mt-4" aria-label="Official results ticket">
            <div className="results-ticket-heading">
              <span>Official measurement</span>
              <span>Five repeats / source JSON</span>
            </div>
            <div className="results-ticket-body">
              <div>
                <p className="results-ticket-label">
                  {isFirst
                    ? "Submitted Gemma · first official run"
                    : isConfirmation
                      ? "Independent Gemma confirmation"
                      : `${caseLabels[caseId].split(" / ")[0]} · ${caseTracks[caseId]}`}
                </p>
                <p className="results-ticket-gain">{gainText(result)}</p>
                <p className="results-ticket-unit">input rows/s · outside timing noise</p>
              </div>
              <p className="results-ticket-confirmation">
                {isFirst
                  ? `Independent confirmation ${gainText(confirmation)}`
                  : isConfirmation
                    ? `Submitted first run ${gainText(first)}`
                    : `Gemma first ${gainText(first)} · confirmation ${gainText(confirmation)}`}
                <span>
                  {isFirst || isConfirmation
                    ? "Separate run. Same ordered packed output."
                    : "Public separate track. Gemma remains primary."}
                </span>
              </p>
            </div>
          </div>

          <div className="press-prediction mt-4">
            <p className="press-control-kicker">Your prediction · before the rollers turn</p>
            <h2 id="mechanism-title" className="mt-1">
              Does removing a pass change the retained order?
            </h2>
            <div
              className="mt-2.5 flex flex-wrap gap-2"
              role="group"
              aria-label="Predict retained order"
              data-tour="prediction"
            >
              <Button
                type="button"
                variant="instrument"
                aria-label="The order changes"
                aria-pressed={prediction === "changed"}
                onClick={() => setPrediction("changed")}
                className="press-choice rounded-full"
              >
                It changes
              </Button>
              <Button
                type="button"
                variant="signal"
                aria-label="The order stays the same"
                aria-pressed={prediction === "same"}
                onClick={() => setPrediction("same")}
                className="press-choice rounded-full"
              >
                It stays put <ArrowRight />
              </Button>
            </div>
            <p className="sr-only" aria-live="polite">
              {prediction
                ? `Prediction recorded: the order ${prediction === "same" ? "stays the same" : "changes"}. Run the baseline route.`
                : "Choose a prediction to unlock the preparation routes."}
            </p>
          </div>

          <ol
            className="press-progress mt-3"
            aria-label="Challenge progress"
            data-testid="challenge-progress"
          >
            {[
              ["predict", "1 Predict"],
              ["baseline", "2 Two-pass"],
              ["patch", "3 One-pass"],
            ].map(([id, label]) => (
              <li
                key={id}
                aria-current={phase === id ? "step" : undefined}
                className={
                  phase === id
                    ? "is-current"
                    : phase === "done" ||
                        (id === "predict" && unlocked) ||
                        (id === "baseline" && completed.baseline)
                      ? "is-complete"
                      : ""
                }
              >
                {label}
                {(id === "predict" && unlocked) ||
                (id === "baseline" && completed.baseline) ||
                (id === "patch" && completed.patch) ? (
                  <Check aria-hidden="true" />
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        <div className="press-room min-w-0" data-testid="one-pass-press">
          <div className="press-room-header">
            <div>
              <p className="press-room-name">The preparation press</p>
              <p className="press-illustrative">Illustrative mechanism — not benchmark timing</p>
            </div>
            <Button asChild variant="instrument" size="sm" className="press-audit rounded-full">
              <a href="#evidence" onClick={onAudit} data-tour="audit">
                Audit measurement <ArrowDown />
              </a>
            </Button>
          </div>

          <div className="press-passes" aria-label="Corpus traversals">
            <div className={`press-pass ${step >= 1 ? "is-active" : ""}`}>
              <span>Pass 01</span>
              <p>{path === "baseline" ? "Tokenization map" : "Batched map + reject"}</p>
              <i aria-hidden="true">INKED</i>
            </div>
            <div
              className={`press-pass press-pass-second ${path === "patch" ? "is-removed" : step >= 2 ? "is-active" : ""}`}
              data-second-pass={path === "patch" ? "removed" : "present"}
            >
              <span>Pass 02</span>
              <p>{path === "patch" ? "Second traversal removed" : "Separate rejection filter"}</p>
              <i aria-hidden="true">
                {path === "patch" ? "LIFTED AWAY" : step >= 2 ? "INKED" : "WAITING"}
              </i>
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

          <div className="press-caption">
            <span className="press-caption-pin" aria-hidden="true" />
            <p>
              <strong>{stage.title}.</strong> {stage.description}
            </p>
          </div>

          <div className="press-playback">
            <div className="press-playback-top">
              <div className="press-route-switch" role="group" aria-label="Preparation path">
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
                  >
                    {value === "baseline" ? "Two-pass" : "One-pass"}
                  </Button>
                ))}
              </div>
              <p className="press-step-count">
                Impression {step + 1}/{stages.length}
              </p>
            </div>

            <label htmlFor="mechanism-step" className="sr-only">
              Step through the preparation path
            </label>
            <input
              id="mechanism-step"
              className="mechanism-range press-range mt-1.5 w-full"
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
            <ol className="press-stage-buttons" aria-label="Mechanism stages">
              {stages.map((item, index) => (
                <li key={item.short}>
                  <button
                    type="button"
                    aria-current={step === index ? "step" : undefined}
                    disabled={!unlocked}
                    onClick={() => move(index)}
                  >
                    {item.short}
                  </button>
                </li>
              ))}
            </ol>

            <div className="press-control-dock">
              <div className="press-small-controls">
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
                <Button type="button" variant="instrument" size="sm" onClick={resetChallenge}>
                  <RotateCcw /> {challengeComplete ? "Replay challenge" : "Reset"}
                </Button>
              </div>
              <Button
                type="button"
                variant="signal"
                aria-label="Next step"
                data-tour="lever"
                onClick={() => move(step + 1)}
                disabled={!unlocked || routeComplete}
                className="press-lever-button"
              >
                <span className="press-lever-icon" aria-hidden="true">
                  <i />
                </span>
                {unlocked ? "Pull lever" : "Predict to unlock"}
                <ArrowRight />
              </Button>
              {routeComplete && !completed[otherPath] && (
                <Button
                  type="button"
                  variant="signal"
                  onClick={() => changePath(otherPath)}
                  data-tour="next-route"
                  className="press-next-route"
                >
                  Run {otherPath} route <ArrowRight />
                </Button>
              )}
            </div>
          </div>

          {challengeComplete && prediction && (
            <div
              data-testid="prediction-result"
              data-correct={prediction === "same"}
              className="press-order-ticket motion-safe:animate-sf-in"
            >
              <div className="press-order-stamp" aria-hidden="true">
                ORDER
                <br />
                MATCHES
              </div>
              <div>
                <p>
                  {prediction === "same" ? "Prediction confirmed" : "The order is the surprise"}
                </p>
                <h3>A · B · D · E · G · H</h3>
                <p>Same documents. Same order. One less traversal.</p>
              </div>
              <Button type="button" variant="instrument" size="sm" onClick={resetChallenge}>
                <RotateCcw /> Replay with a new prediction
              </Button>
            </div>
          )}

          {challengeComplete && point && (
            <div
              data-testid="measured-reveal"
              className="press-measured-ticket motion-safe:animate-sf-in"
            >
              <div>
                <p>Measured separately · official source JSON</p>
                <p className="press-measured-values">
                  {point.baseRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })} →{" "}
                  {point.headRate?.toLocaleString("en-US", { maximumFractionDigits: 1 })}{" "}
                  <span>input rows/s</span>
                </p>
                <p className="press-measured-source">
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
