import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MechanismStory } from "@/components/splitframe/MechanismStory";
import { loadCase } from "@/lib/cases";

function renderStory() {
  const onAudit = vi.fn();
  const loaded = loadCase("gemma-first");
  render(<MechanismStory caseId="gemma-first" result={loaded.result} onAudit={onAudit} />);
  return onAudit;
}

function finishBaselineWithKeyboard() {
  const slider = screen.getByRole("slider", { name: "Step through the preparation path" });
  fireEvent.keyDown(slider, { key: "End" });
  fireEvent.click(screen.getByRole("button", { name: "Run patch route" }));
  fireEvent.keyDown(slider, { key: "End" });
}

describe("participatory illustrative preparation challenge", () => {
  it("requires a prediction and both routes before revealing the answer and measurement", () => {
    renderStory();
    const mechanism = screen.getByTestId("mechanism");
    const output = screen.getByTestId("mechanism-output");
    const next = screen.getByRole("button", { name: "Next step" });
    expect(next).toBeDisabled();
    expect(mechanism).toHaveAttribute("data-prediction", "none");
    expect(output).toHaveAttribute("data-state", "waiting");

    fireEvent.click(screen.getByRole("button", { name: "The order stays the same" }));
    expect(next).toBeEnabled();
    expect(screen.getByTestId("paper-document-A")).toHaveAttribute("data-position", "intake");
    fireEvent.click(next);
    expect(mechanism).toHaveAttribute("data-step", "1");
    expect(screen.getByTestId("paper-document-A")).toHaveAttribute("data-position", "transit");
    fireEvent.click(next);
    fireEvent.click(next);
    expect(output).toHaveAttribute("data-order", "A,B,D,E,G,H");
    expect(screen.getByTestId("paper-document-A")).toHaveAttribute("data-position", "output");
    expect(mechanism).toHaveAttribute("data-baseline-complete", "true");
    expect(mechanism).toHaveAttribute("data-patch-complete", "false");
    expect(screen.queryByTestId("prediction-result")).not.toBeInTheDocument();
    expect(screen.queryByTestId("measured-reveal")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Run patch route" }));
    expect(mechanism).toHaveAttribute("data-mode", "patch");
    expect(mechanism).toHaveAttribute("data-step", "0");
    const slider = screen.getByRole("slider", { name: "Step through the preparation path" });
    expect(slider).toHaveAttribute("max", "2");
    fireEvent.keyDown(slider, { key: "End" });

    expect(mechanism).toHaveAttribute("data-patch-complete", "true");
    expect(screen.getByTestId("prediction-result")).toHaveAttribute("data-correct", "true");
    expect(screen.getByTestId("measured-reveal")).toBeVisible();
    expect(screen.getByTestId("measured-reveal")).toHaveTextContent("3,297.7");
    expect(screen.getByTestId("measured-reveal")).toHaveTextContent("4,018.6");
  });

  it("explains the retained order when the visitor predicted a change", () => {
    renderStory();
    fireEvent.click(screen.getByRole("button", { name: "The order changes" }));
    finishBaselineWithKeyboard();

    const reveal = screen.getByTestId("prediction-result");
    expect(reveal).toHaveAttribute("data-correct", "false");
    expect(screen.getByTestId("mechanism-output")).toHaveAttribute("data-order", "A,B,D,E,G,H");
    expect(screen.getByTestId("mechanism")).toHaveAttribute("data-patch-complete", "true");
  });

  it("replays from a locked prediction without changing evidence or auditing automatically", () => {
    const onAudit = renderStory();
    fireEvent.click(screen.getByRole("button", { name: "The order stays the same" }));
    const mechanism = screen.getByTestId("mechanism");
    const slider = screen.getByRole("slider", { name: "Step through the preparation path" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(mechanism).toHaveAttribute("data-step", "1");
    finishBaselineWithKeyboard();
    expect(screen.getByTestId("measured-reveal")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Replay with a new prediction" }));
    expect(mechanism).toHaveAttribute("data-step", "0");
    expect(mechanism).toHaveAttribute("data-mode", "baseline");
    expect(mechanism).toHaveAttribute("data-prediction", "none");
    expect(mechanism).toHaveAttribute("data-baseline-complete", "false");
    expect(mechanism).toHaveAttribute("data-patch-complete", "false");
    expect(screen.getByRole("button", { name: "Next step" })).toBeDisabled();
    expect(screen.getByTestId("mechanism-output")).toHaveAttribute("data-state", "waiting");
    expect(screen.queryByTestId("measured-reveal")).not.toBeInTheDocument();
    expect(onAudit).not.toHaveBeenCalled();
  });
});
