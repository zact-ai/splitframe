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

describe("illustrative preparation mechanism", () => {
  it("steps through two baseline traversals before producing the retained order", () => {
    renderStory();
    const mechanism = screen.getByTestId("mechanism");
    const output = screen.getByTestId("mechanism-output");
    expect(mechanism).toHaveAttribute("data-step", "0");
    expect(output).toHaveAttribute("data-state", "waiting");

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(mechanism).toHaveAttribute("data-step", "1");
    expect(output).toHaveAttribute("data-state", "waiting");
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(mechanism).toHaveAttribute("data-step", "2");
    expect(screen.queryByTestId("measured-reveal")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));

    expect(output).toHaveAttribute("data-state", "complete");
    expect(output).toHaveAttribute("data-order", "A,B,D,E,G,H");
    expect(screen.getByTestId("measured-reveal")).toBeVisible();
  });

  it("maps baseline filtering to the patch's combined pass and preserves output", () => {
    renderStory();
    const mechanism = screen.getByTestId("mechanism");
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: "Patch" }));

    expect(mechanism).toHaveAttribute("data-mode", "patch");
    expect(mechanism).toHaveAttribute("data-step", "1");
    const slider = screen.getByRole("slider", { name: "Step through the preparation path" });
    expect(slider).toHaveAttribute("max", "2");
    fireEvent.keyDown(slider, { key: "End" });
    expect(screen.getByTestId("mechanism-output")).toHaveAttribute("data-order", "A,B,D,E,G,H");
  });

  it("completes and resets with keyboard controls without changing the evidence", () => {
    const onAudit = renderStory();
    const mechanism = screen.getByTestId("mechanism");
    const slider = screen.getByRole("slider", { name: "Step through the preparation path" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(mechanism).toHaveAttribute("data-step", "1");
    fireEvent.keyDown(slider, { key: "End" });
    expect(mechanism).toHaveAttribute("data-step", "3");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(mechanism).toHaveAttribute("data-step", "0");
    expect(mechanism).toHaveAttribute("data-mode", "baseline");
    expect(screen.getByTestId("mechanism-output")).toHaveAttribute("data-state", "waiting");
    expect(onAudit).not.toHaveBeenCalled();
  });
});
