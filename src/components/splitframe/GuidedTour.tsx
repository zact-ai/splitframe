import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CaseId } from "@/lib/cases";

type Step =
  | "welcome"
  | "prediction"
  | "baseline"
  | "next-route"
  | "patch"
  | "audit"
  | "lens"
  | "sources"
  | "case-picker"
  | "first-failure"
  | "table"
  | "fit-only"
  | "done";

type TargetStep = Exclude<Step, "welcome" | "done">;

const steps: Record<TargetStep, { target: string; title: string; body: string }> = {
  prediction: {
    target: "prediction",
    title: "Make a prediction",
    body: "Choose either answer. The press will show whether removing a pass changes the retained order.",
  },
  baseline: {
    target: "lever",
    title: "Run the two-pass route",
    body: "Pull the lever until the baseline output reaches packing. Watch C and F leave at the separate filter.",
  },
  "next-route": {
    target: "next-route",
    title: "Switch to one pass",
    body: "Click this route button to feed the same eight strips through the patch.",
  },
  patch: {
    target: "lever",
    title: "Run the one-pass route",
    body: "Pull the lever until packing. C and F leave during the map pass, without a second traversal.",
  },
  audit: {
    target: "audit",
    title: "Check the result",
    body: "Both routes retained A, B, D, E, G, H. Click Audit measurement to leave the illustration and inspect Halo’s recorded clocks.",
  },
  lens: {
    target: "lens",
    title: "Move the clock lens",
    body: "Drag, tap, or use the arrow keys on this lens to see when the patch finishes before the baseline.",
  },
  sources: {
    target: "sources",
    title: "Open the source record",
    body: "Click Inspect JSON. The measurements and checks on this page come from that file.",
  },
  "case-picker": {
    target: "case-picker",
    title: "Try the stress test",
    body: "Open the case picker and choose Synthetic stress test. Its data is fabricated to test failed and missing results.",
  },
  "first-failure": {
    target: "first-failure",
    title: "Find the rejected point",
    body: "Click Inspect first failure. The 4K point looks faster, but its loss_mean check failed.",
  },
  table: {
    target: "table",
    title: "Open every point",
    body: "Click Table to compare all six synthetic sweep points together.",
  },
  "fit-only": {
    target: "fit-only",
    title: "Inspect the 16K row",
    body: "Click the 16K row. It fits only on the patch, so it is a capacity result with no speedup.",
  },
};

const order = Object.keys(steps) as TargetStep[];
const nextOnClick: Partial<Record<TargetStep, Step>> = {
  prediction: "baseline",
  "next-route": "patch",
  audit: "lens",
  sources: "case-picker",
  "first-failure": "table",
  table: "fit-only",
  "fit-only": "done",
};

type Rectangle = { left: number; top: number; width: number; height: number };

export function GuidedTour({
  step,
  setStep,
  caseId,
  onBegin,
  onClose,
}: {
  step: Step | null;
  setStep: (step: Step) => void;
  caseId: CaseId | null;
  onBegin: () => void;
  onClose: () => void;
}) {
  const [rect, setRect] = useState<Rectangle | null>(null);

  useEffect(() => {
    if (!step || step === "welcome" || step === "done") {
      setRect(null);
      return;
    }
    const target = steps[step].target;
    let scrolled = false;
    const update = () => {
      const element = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      if (!element || !element.getClientRects().length) {
        setRect(null);
        return;
      }
      if (!scrolled) {
        scrolled = true;
        const bounds = element.getBoundingClientRect();
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({
          top: window.scrollY + bounds.top - window.innerHeight * 0.29,
          behavior: reduced ? "instant" : "smooth",
        });
      }
      const bounds = element.getBoundingClientRect();
      setRect({
        left: bounds.left - 7,
        top: bounds.top - 7,
        width: bounds.width + 14,
        height: bounds.height + 14,
      });
    };
    const frame = requestAnimationFrame(update);
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-mode", "data-baseline-complete", "data-patch-complete"],
    });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [step]);

  useEffect(() => {
    if (step === "case-picker" && caseId === "example") setStep("first-failure");
  }, [caseId, setStep, step]);

  useEffect(() => {
    if (!step || step === "welcome" || step === "done") return;
    const target = steps[step].target;
    const advance = (event: Event) => {
      const hit = event.target instanceof Element && event.target.closest(`[data-tour="${target}"]`);
      if (!hit) return;
      if (step === "lens") {
        if (
          event.type === "pointerup" ||
          (event instanceof KeyboardEvent && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        ) {
          setStep("sources");
        }
        return;
      }
      const next = nextOnClick[step];
      if (event.type === "click" && next) setStep(next);
    };
    const checkProgress = () => {
      const mechanism = document.getElementById("mechanism");
      if (step === "baseline" && mechanism?.getAttribute("data-baseline-complete") === "true") {
        setStep("next-route");
      }
      if (step === "next-route" && mechanism?.getAttribute("data-mode") === "patch") {
        setStep("patch");
      }
      if (step === "patch" && mechanism?.getAttribute("data-patch-complete") === "true") {
        setStep("audit");
      }
    };
    document.addEventListener("click", advance, true);
    document.addEventListener("pointerup", advance, true);
    document.addEventListener("keydown", advance, true);
    const observer = new MutationObserver(checkProgress);
    const mechanism = document.getElementById("mechanism");
    if (mechanism) {
      observer.observe(mechanism, {
        attributes: true,
        attributeFilter: ["data-mode", "data-baseline-complete", "data-patch-complete"],
      });
    }
    checkProgress();
    return () => {
      document.removeEventListener("click", advance, true);
      document.removeEventListener("pointerup", advance, true);
      document.removeEventListener("keydown", advance, true);
      observer.disconnect();
    };
  }, [step, setStep]);

  if (!step) return null;
  const index = step === "welcome" ? 0 : step === "done" ? order.length : order.indexOf(step) + 1;
  const title = step === "welcome" ? "Your first impression" : step === "done" ? "You know the press" : steps[step].title;
  const body =
    step === "welcome"
      ? "Follow the highlighted controls to run the press, audit a real result, and spot a rejected synthetic point. The tour takes about a minute."
      : step === "done"
        ? "You’ve seen the mechanism, the measured clocks, the source file, a failed check, and a fit-only case. Explore the other tracks or open your own result."
        : steps[step].body;

  return (
    <>
      {rect && (
        <div
          className="guided-tour-spotlight"
          aria-hidden="true"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        />
      )}
      <aside className="guided-tour-card" role="region" aria-label="Guided tour" aria-live="polite">
        <div className="guided-tour-topline">
          <span>THE ONE-PASS PRESS / FIELD GUIDE</span>
          <Button variant="instrument" size="sm" onClick={onClose} aria-label="Close guided tour">
            <X className="size-4" />
          </Button>
        </div>
        {step !== "welcome" && step !== "done" && (
          <p className="guided-tour-count">STOP {String(index).padStart(2, "0")} / {String(order.length).padStart(2, "0")}</p>
        )}
        <h2>{title}</h2>
        <p className="guided-tour-copy">{body}</p>
        <div className="guided-tour-actions">
          {step === "welcome" ? (
            <Button variant="signal" onClick={onBegin}>Start tour <ArrowRight className="size-4" /></Button>
          ) : step === "done" ? (
            <Button variant="signal" onClick={onClose}>Explore on my own <ArrowRight className="size-4" /></Button>
          ) : (
            <span className="guided-tour-instruction">
              {step === "baseline" || step === "patch"
                ? "Keep pulling the highlighted lever"
                : step === "case-picker"
                  ? "Choose Synthetic stress test"
                  : step === "lens"
                    ? "Move the highlighted lens"
                    : "Click the highlighted control to continue"}
            </span>
          )}
          {step !== "welcome" && step !== "done" && (
            <Button variant="instrument" size="sm" onClick={onBegin} aria-label="Restart guided tour">
              <RotateCcw className="size-4" />
            </Button>
          )}
        </div>
      </aside>
    </>
  );
}

export type { Step as TourStep };
