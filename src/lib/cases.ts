import gemma from "./gemma-result.json";
import qwen from "./qwen-result.json";
import example from "./example-result.json";
import { parseResult } from "./halo";

export const caseIds = ["gemma", "qwen", "example"] as const;
export type CaseId = (typeof caseIds)[number];
export function loadCase(id: CaseId) {
  const source = id === "gemma" ? gemma : id === "qwen" ? qwen : example;
  const text = JSON.stringify(source, null, 2);
  const parsed = parseResult(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return { result: parsed.result, text, name: `${id === "example" ? "example" : id}-result.json` };
}

/** Negative history IDs are reserved for bundled cases, never inferred from upload names. */
export function caseForHistoryId(id: number): CaseId | null {
  return caseIds.find((_, i) => id === -i - 1) ?? null;
}
