import { parseResult, type HaloResult } from "./halo";

// Recent results saved in this browser only (raw file text, re-parsed on load so the synthetic marker survives).
export type HistoryEntry = { id: number; name: string; result: HaloResult; at: Date; text: string | null };
const KEY = "splitframe.recent.v1";
const MAX = 12;
const MAX_BYTES = 1_500_000;

export function loadSaved(): HistoryEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((e: { id?: unknown; name?: unknown; at?: unknown; text?: unknown }) => {
      if (typeof e.name !== "string" || typeof e.text !== "string") return [];
      const p = parseResult(e.text);
      if (!p.ok) return [];
      return [{ id: Number(e.id) || Date.now(), name: e.name, at: new Date(String(e.at)), text: e.text, result: p.result }];
    });
  } catch { return []; }
}

export function save(entries: HistoryEntry[]) {
  try {
    const keep = entries.filter((e) => e.text !== null && e.text.length <= MAX_BYTES).slice(0, MAX)
      .map((e) => ({ id: e.id, name: e.name, at: e.at.toISOString(), text: e.text }));
    localStorage.setItem(KEY, JSON.stringify(keep));
  } catch { /* storage full or blocked: history stays for this tab only */ }
}

export function clearSaved() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
