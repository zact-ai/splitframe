import gemma from "./gemma-result.json";
import qwen from "./qwen-result.json";
import example from "./example-result.json";
import gemmaFirst from "./gemma-first-result.json";
import gptOss from "./gpt-oss-result.json";
import { parseResult } from "./halo";

export const caseIds = ["gemma", "qwen", "example", "gemma-first", "gpt-oss"] as const;
export type CaseId = (typeof caseIds)[number];
export const caseLabels: Record<CaseId, string> = {
  gemma: "Gemma confirmation / opt-gemma",
  qwen: "Qwen / opt-hf",
  example: "Synthetic / Stress-test",
  "gemma-first": "Gemma first run / opt-gemma",
  "gpt-oss": "GPT-OSS 20B / opt-gpt-oss",
};
export function loadCase(id: CaseId) {
  const source = { gemma, qwen, example, "gemma-first": gemmaFirst, "gpt-oss": gptOss }[id];
  const text = JSON.stringify(source, null, 2);
  const parsed = parseResult(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return { result: parsed.result, text, name: `${id === "example" ? "example" : id}-result.json` };
}

/** Negative history IDs are reserved for bundled cases, never inferred from upload names. */
export function caseForHistoryId(id: number): CaseId | null {
  return caseIds.find((_, i) => id === -i - 1) ?? null;
}
