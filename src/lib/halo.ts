// Parser and interpretation rules for Halo reference-benchmark result.json files.
export type Check = {
  name: string;
  pass: boolean;
  messages: string[];
  numbers: { key: string; value: number }[];
  details: string;
};

export type Launch = {
  rate: number | null;
  clockSeconds: number | null;
  launchSeconds: number | null;
};

export type Point = {
  point: string;
  key: string;
  baseFits: boolean;
  headFits: boolean;
  fitProblems: string[];
  baseRate: number | null;
  headRate: number | null;
  baseRepeats: number[] | null;
  headRepeats: number[] | null;
  speedup: number | null;
  withinNoise: boolean | null;
  noiseMargin: number | null;
  basePeak: number | null;
  headPeak: number | null;
  checks: Check[] | null;
  baseLaunchSeconds: number | null;
  headLaunchSeconds: number | null;
  baseLaunches: Launch[];
  headLaunches: Launch[];
};

export type Verdict = {
  gain: number | null;
  pass: boolean;
  failed: string[];
  pointsMeasured: number | null;
  pointsOutsideNoise: number | null;
  pointsFitOnHeadOnly: string[];
};

export type HaloResult = {
  synthetic: boolean;
  syntheticLabel: string | null;
  syntheticDescription: string | null;
  row: string;
  method: string | null;
  unit: string | null;
  modelId: string | null;
  modelRevision: string | null;
  cpusPinned: number[];
  config: string | null;
  dataHashes: { key: string; value: string }[];
  datasetRevision: string | null;
  baseCommit: string | null;
  headCommit: string | null;
  repeats: number | null;
  gpuName: string | null;
  worldSize: number | null;
  pointsComplete: boolean | null;
  pointsMissing: string[];
  points: Point[];
  verdict: Verdict;
};

export type ParseOutcome = { ok: true; result: HaloResult } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : JSON.stringify(x))) : [];
const nums = (v: unknown): number[] | null =>
  Array.isArray(v) && v.every((x) => typeof x === "number") ? (v as number[]) : null;

function parseCheck(name: string, v: unknown): Check | string {
  if (!isObj(v) || typeof v["pass"] !== "boolean") return `check "${name}" has no boolean "pass"`;
  const messages: string[] = [];
  const numbers: { key: string; value: number }[] = [];
  for (const [k, val] of Object.entries(v)) {
    if (k === "pass") continue;
    if (Array.isArray(val)) messages.push(...strs(val));
    else if (typeof val === "string") messages.push(val);
    else if (typeof val === "number") numbers.push({ key: k, value: val });
  }
  return { name, pass: v["pass"], messages, numbers, details: JSON.stringify(v, null, 2) };
}

function parseLaunches(value: unknown): Launch[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: unknown) =>
    isObj(v)
      ? [
          {
            rate: num(v["input_rows_per_second"]),
            clockSeconds: num(v["total_s"]),
            launchSeconds: num(v["launch_seconds"]),
          },
        ]
      : [],
  );
}

export function parseResult(text: string): ParseOutcome {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (!isObj(data)) return { ok: false, error: "Expected a JSON object at the top level." };
  const row = str(data["row"]);
  if (!row)
    return {
      ok: false,
      error: 'Missing the "row" field, so this does not look like a Halo result.',
    };
  if (!Array.isArray(data["points"])) return { ok: false, error: 'Missing the "points" list.' };
  const v = data["verdict"];
  if (!isObj(v) || typeof v["pass"] !== "boolean")
    return { ok: false, error: 'Missing "verdict.pass", so the row outcome is unknown.' };

  const points: Point[] = [];
  for (const [i, p] of (data["points"] as unknown[]).entries()) {
    if (!isObj(p)) return { ok: false, error: `Point ${i + 1} is not an object.` };
    const point = str(p["point"]);
    const key = str(p["key"]);
    const baseFits = bool(p["base_fits"]);
    const headFits = bool(p["head_fits"]);
    if (!point || !key || baseFits === null || headFits === null)
      return {
        ok: false,
        error: `Point ${i + 1} needs "point", "key", "base_fits" and "head_fits".`,
      };
    let checks: Check[] | null = null;
    if (isObj(p["checks"])) {
      checks = [];
      for (const [name, c] of Object.entries(p["checks"])) {
        const parsed = parseCheck(name, c);
        if (typeof parsed === "string") return { ok: false, error: `Point "${point}": ${parsed}.` };
        checks.push(parsed);
      }
    }
    points.push({
      point,
      key,
      baseFits,
      headFits,
      fitProblems: strs(p["fit_problems"]),
      baseRate: num(p["base_rate"]),
      headRate: num(p["head_rate"]),
      baseRepeats: nums(p["base_repeats"]),
      headRepeats: nums(p["head_repeats"]),
      speedup: num(p["speedup"]),
      withinNoise: bool(p["within_noise"]),
      noiseMargin: num(p["noise_margin"]),
      basePeak: num(p["base_peak_allocated_gib"]),
      headPeak: num(p["head_peak_allocated_gib"]),
      checks,
      baseLaunchSeconds: num(p["base_launch_seconds"]),
      headLaunchSeconds: num(p["head_launch_seconds"]),
      baseLaunches: parseLaunches(p["base_launches"]),
      headLaunches: parseLaunches(p["head_launches"]),
    });
  }
  const meta = isObj(data["_splitframe"]) ? data["_splitframe"] : null;
  const model = isObj(data["model"]) ? data["model"] : null;
  return {
    ok: true,
    result: {
      synthetic: meta?.["synthetic"] === true,
      syntheticLabel: meta ? str(meta["label"]) : null,
      syntheticDescription: meta ? str(meta["description"]) : null,
      row,
      method: str(data["method"]),
      unit: str(data["unit"]),
      modelId: model ? str(model["id"]) : null,
      modelRevision: model ? str(model["revision"]) : null,
      cpusPinned: nums(data["cpus_pinned"]) ?? [],
      config: str(data["config"]),
      datasetRevision: isObj(data["dataset"]) ? str(data["dataset"]["revision"]) : null,
      dataHashes: isObj(data["data_sha256"])
        ? Object.entries(data["data_sha256"]).flatMap(([key, value]) =>
            typeof value === "string" ? [{ key, value }] : [],
          )
        : [],
      baseCommit: str(data["base_commit"]),
      headCommit: str(data["head_commit"]),
      repeats: num(data["repeats"]),
      gpuName: str(data["gpu_name"]),
      worldSize: num(data["world_size"]),
      pointsComplete: bool(data["points_complete"]),
      pointsMissing: strs(data["points_missing"]),
      points,
      verdict: {
        gain: num(v["gain"]),
        pass: v["pass"],
        failed: strs(v["failed"]),
        pointsMeasured: num(v["points_measured"]),
        pointsOutsideNoise: num(v["points_outside_noise"]),
        pointsFitOnHeadOnly: strs(v["points_fit_on_head_only"]),
      },
    },
  };
}

export function rateUnit(r: HaloResult): string {
  const u = r.unit ?? "";
  if (u === "seconds") return "syncs/s";
  if (u === "rows") return "rows/s";
  if (u === "text-tokens" || u === "text_tokens") return "text-tokens/s";
  if (u === "samples") return "samples/s/GPU";
  if (u === "tokens") return "tokens/s/GPU";
  return u ? `${u}/s` : "units/s";
}

export type Status =
  | "check-failed"
  | "head-only"
  | "base-only"
  | "no-fit"
  | "noise"
  | "faster"
  | "slower"
  | "unmeasured";

export const failedChecks = (p: Point): Check[] => (p.checks ?? []).filter((c) => !c.pass);

export function pointStatus(p: Point): Status {
  if (!p.baseFits && !p.headFits) return "no-fit";
  if (!p.baseFits) return "head-only";
  if (!p.headFits) return "base-only";
  if (failedChecks(p).length > 0) return "check-failed";
  if (p.speedup === null) return "unmeasured";
  if (p.withinNoise === true) return "noise";
  return p.speedup >= 1 ? "faster" : "slower";
}

/** Index of the first point with a failed check, falling back to names in verdict.failed. */
export function firstFailureIndex(r: HaloResult): number {
  const i = r.points.findIndex((p) => failedChecks(p).length > 0);
  if (i >= 0) return i;
  return r.points.findIndex((p) => r.verdict.failed.some((f) => f.startsWith(p.point)));
}

export function headline(r: HaloResult): { tone: "fail" | "pass"; text: string } {
  const partial = r.pointsComplete === false;
  if (!r.verdict.pass) {
    return { tone: "fail", text: partial ? "Row failed · partial sweep" : "Row failed" };
  }
  return { tone: "pass", text: partial ? "Checks passed · partial sweep" : "Row passed" };
}

/** Plain-language explanation of a failed check. */
export function explainCheck(c: Check): string {
  const get = (k: string) => c.numbers.find((n) => n.key === k)?.value;
  const b = get("base_mean");
  const h = get("head_mean");
  const a = get("allowed");
  if (c.name === "loss_mean" && b !== undefined && h !== undefined && a !== undefined) {
    return `Mean training loss moved from ${b} to ${h}, a difference of ${Math.abs(h - b).toFixed(3)}. Halo accepts at most ${a}, so the patched run did not train the same way and its speed cannot count.`;
  }
  return `The ${c.name} check failed, so this point's speed cannot count toward a gain.`;
}

/** One plain-English sentence summarising the row. Uses Halo's recorded verdict and statuses only. */
export function verdictSentence(r: HaloResult): string {
  const pts = r.points;
  const counted = pts.filter((p) => pointStatus(p) === "faster");
  const rejected = pts.filter((p) => pointStatus(p) === "check-failed" && p.speedup !== null);
  const capacity = pts.filter((p) => pointStatus(p) === "head-only");
  const slower = pts.filter((p) => pointStatus(p) === "slower");
  const parts: string[] = [];
  const top = [...rejected].sort((a, b) => (b.speedup ?? 0) - (a.speedup ?? 0))[0];
  if (top && top.speedup !== null)
    parts.push(
      `The fastest-looking point, ${top.point} at ${top.speedup.toFixed(2)}×, was rejected for ${failedChecks(
        top,
      )
        .map((c) => c.name)
        .join(", ")}`,
    );
  if (counted.length)
    parts.push(
      `${counted.length} point${counted.length > 1 ? "s" : ""} sped up with checks passing`,
    );
  if (slower.length) parts.push(`${slower.map((p) => p.point).join(", ")} got slower`);
  if (capacity.length)
    parts.push(
      `${capacity.map((p) => p.point).join(", ")} now fit${capacity.length > 1 ? "" : "s"} only on the patch, a capacity result with no speedup`,
    );
  const lead = r.verdict.pass
    ? r.pointsComplete === false
      ? "Checks passed on a partial sweep."
      : "The row passed."
    : "The row failed, so no speedup claim stands.";
  return parts.length ? `${lead} ${parts.join("; ")}.` : lead;
}

export type CompareRow = { key: string; point: string; a: Point | null; b: Point | null };
/** Align two runs by point key, keeping the first run's order and appending points only in the second. */
export function compareRuns(a: HaloResult, b: HaloResult): CompareRow[] {
  const rows: CompareRow[] = a.points.map((p) => ({
    key: p.key,
    point: p.point,
    a: p,
    b: b.points.find((q) => q.key === p.key) ?? null,
  }));
  for (const q of b.points)
    if (!rows.some((x) => x.key === q.key))
      rows.push({ key: q.key, point: q.point, a: null, b: q });
  return rows;
}

/** Short scrubber label from the point key, e.g. "4096x1" → "4K" (batch shown when not 1). */
export function pointLabel(p: Point): string {
  const m = /^(\d+)x(\w+)/.exec(p.key);
  if (!m) return p.point;
  const seq = Number(m[1]);
  const s = seq >= 1024 && seq % 1024 === 0 ? `${seq / 1024}K` : String(seq);
  return m[2] === "1" ? s : `${s}·b${m[2]}`;
}

/** One plain-English verdict for a single point, from Halo's recorded status and speedup only. */
export function pointVerdict(p: Point): string {
  const s = pointStatus(p);
  const x = p.speedup === null ? null : `${p.speedup.toFixed(2)}×`;
  switch (s) {
    case "check-failed":
      return `${x ? `Looks ${x} as fast, but ` : ""}${failedChecks(p)
        .map((c) => c.name)
        .join(", ")} failed, so Halo rejects this point and its speed cannot support a gain.`;
    case "head-only":
      return "Fits on patch only. The baseline did not fit, so there is no baseline rate and no speedup — this is a capacity result.";
    case "base-only":
      return "The patch no longer fits where the baseline did — a capacity regression with no speedup.";
    case "no-fit":
      return "Neither side fit, so nothing was measured here.";
    case "noise":
      return `Halo records ${x ?? "no speedup"}: the difference is within timing noise, so this is not a gain.`;
    case "faster":
      return `Halo records ${x} with every check passing.`;
    case "slower":
      return `Halo records ${x}: slower than the baseline, with checks passing.`;
    default:
      return "Halo recorded no speedup for this point.";
  }
}

/** Timeline lengths are recorded preparation clocks, never interpolated throughput. */
export function preparationTimings(p: Point) {
  const median = (values: (number | null)[]) => {
    const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const i = Math.floor(sorted.length / 2);
    const upper = sorted[i];
    if (upper === undefined) return null;
    return sorted.length % 2 ? upper : ((sorted[i - 1] ?? upper) + upper) / 2;
  };
  const base = median(p.baseLaunches.map((l) => l.clockSeconds));
  const patch = median(p.headLaunches.map((l) => l.clockSeconds));
  return { base, patch, saved: base !== null && patch !== null ? base - patch : null };
}
