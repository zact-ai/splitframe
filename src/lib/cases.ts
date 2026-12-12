import gemma from "./gemma-result.json";
import qwen from "./qwen-result.json";
import example from "./example-result.json";
import gemmaFirst from "./gemma-first-result.json";
import gptOss from "./gpt-oss-result.json";
import mistral from "./mistral-result.json";
import nemotron from "./nemotron-result.json";
import inkling from "./inkling-result.json";
import museGlimmer from "./muse-glimmer-result.json";
import { parseResult } from "./halo";

export const caseIds = [
  "gemma",
  "qwen",
  "example",
  "gemma-first",
  "gpt-oss",
  "mistral",
  "nemotron",
  "inkling",
  "muse-glimmer",
] as const;
export type CaseId = (typeof caseIds)[number];
export const caseLabels: Record<CaseId, string> = {
  gemma: "Gemma confirmation / opt-gemma",
  qwen: "Qwen / opt-hf",
  example: "Synthetic / Stress-test",
  "gemma-first": "Gemma first run / opt-gemma",
  "gpt-oss": "GPT-OSS 20B / opt-gpt-oss",
  mistral: "Mistral Small 4 / opt-mistral",
  nemotron: "Nemotron 3.5 Lightning / opt-nemotron",
  inkling: "Inkling 2 Small / opt-inkling",
  "muse-glimmer": "Muse Glimmer 30B / opt-meta",
};
export function loadCase(id: CaseId) {
  const source = {
    gemma,
    qwen,
    example,
    "gemma-first": gemmaFirst,
    "gpt-oss": gptOss,
    mistral,
    nemotron,
    inkling,
    "muse-glimmer": museGlimmer,
  }[id];
  const text = JSON.stringify(source, null, 2);
  const parsed = parseResult(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return { result: parsed.result, text, name: `${id === "example" ? "example" : id}-result.json` };
}

/** Negative history IDs are reserved for bundled cases, never inferred from upload names. */
export function caseForHistoryId(id: number): CaseId | null {
  return caseIds.find((_, i) => id === -i - 1) ?? null;
}

/** Presentation metadata only; all numerical evidence is interpreted by halo.ts. */
export const realCaseIds = [
  "gemma",
  "gemma-first",
  "qwen",
  "gpt-oss",
  "mistral",
  "nemotron",
  "inkling",
  "muse-glimmer",
] as const;
export const caseTracks: Record<CaseId, string> = {
  gemma: "opt-gemma",
  "gemma-first": "opt-gemma",
  qwen: "opt-hf",
  "gpt-oss": "opt-gpt-oss",
  mistral: "opt-mistral",
  nemotron: "opt-nemotron",
  inkling: "opt-inkling",
  "muse-glimmer": "opt-meta",
  example: "synthetic",
};
export function caseAnchor(id: CaseId) {
  return id === "gemma-first" ? "opt-gemma-first" : caseTracks[id];
}
