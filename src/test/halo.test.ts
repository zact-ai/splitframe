import { caseAnchor, realCaseIds } from "@/lib/cases";
import { describe, expect, it } from "vitest";
import example from "@/lib/example-result.json";
import { firstFailureIndex, headline, parseResult, pointStatus } from "@/lib/halo";

const parsed = parseResult(JSON.stringify(example));
if (!parsed.ok) throw new Error(parsed.error);
const r = parsed.result;

describe("Halo result interpretation", () => {
  it("marks the bundled example as synthetic", () => expect(r.synthetic).toBe(true));
  it("first failure is the 4K point with both rates", () => {
    const p = r.points[firstFailureIndex(r)]!;
    expect(p.key).toBe("4096x1");
    expect([p.baseRate, p.headRate]).toEqual([8200, 10400]);
    expect(pointStatus(p)).toBe("check-failed");
  });
  it("16K fits only on the patch with no speedup", () => {
    const p = r.points.find((x) => x.key === "16384x1")!;
    expect(pointStatus(p)).toBe("head-only");
    expect(p.speedup).toBeNull();
  });
  it("within-noise point keeps Halo's recorded 1.00x", () => {
    const p = r.points.find((x) => x.key === "1024x1")!;
    expect(pointStatus(p)).toBe("noise");
    expect(p.speedup).toBe(1);
  });
  it("a failed row never gets a success headline", () => {
    expect(headline(r).tone).toBe("fail");
  });
  it("a passing but partial row is labelled partial", () => {
    expect(headline({ ...r, verdict: { ...r.verdict, pass: true } }).text).toMatch(/partial/);
  });
  it("rejects invalid files", () => {
    expect(parseResult("{").ok).toBe(false);
    expect(parseResult('{"row":"x","points":[]}').ok).toBe(false);
  });
});

import { compareRuns, verdictSentence } from "@/lib/halo";
describe("verdict sentence and compare", () => {
  it("failed row sentence never claims a win and names the rejected 4K point", () => {
    const s = verdictSentence(r);
    expect(s).toMatch(/^The row failed/);
    expect(s).toMatch(/seq 4k, batch 1 at 1\.27×, was rejected for loss_mean/);
    expect(s).toMatch(/seq 16k, batch 1 now fits only on the patch/);
  });
  it("compare aligns points by key and keeps points only in the second run", () => {
    const b = {
      ...r,
      points: [...r.points.slice(1), { ...r.points[0]!, key: "999x1", point: "extra" }],
    };
    const rows = compareRuns(r, b);
    expect(rows.find((x) => x.key === "1024x1")!.b).toBeNull();
    expect(rows.at(-1)!.a).toBeNull();
  });
});

import { pointLabel, pointVerdict } from "@/lib/halo";
describe("point verdicts", () => {
  const at = (k: string) => r.points.find((p) => p.key === k)!;
  it("4K looks 1.27× but is rejected for loss_mean", () => {
    expect(pointVerdict(at("4096x1"))).toMatch(/Looks 1\.27× as fast, but loss_mean failed/);
  });
  it("16K fits on patch only and claims no speedup", () => {
    const v = pointVerdict(at("16384x1"));
    expect(v).toMatch(/Fits on patch only/);
    expect(v).not.toMatch(/\d\.\d\d×/);
  });
  it("1K keeps Halo's within-noise semantics", () =>
    expect(pointVerdict(at("1024x1"))).toMatch(/1\.00×.*within timing noise/));
  it("labels points by sequence length", () =>
    expect(r.points.map(pointLabel)).toEqual(["1K", "2K", "4K", "8K", "16K", "32K"]));
});

import gemma from "@/lib/gemma-result.json";
import qwen from "@/lib/qwen-result.json";
import { preparationTimings, rateUnit } from "@/lib/halo";
import { caseForHistoryId, loadCase } from "@/lib/cases";
describe("Real CPU preparation evidence", () => {
  it("Gemma confirmation preserves exact source rates and the +21.28% recorded gain", () => {
    const { result } = loadCase("gemma");
    const p = result.points[0];
    if (!p) throw new Error("Missing Gemma point");
    expect(p.baseRate).toBe(3282.0243526206964);
    expect(p.headRate).toBe(3980.416351550372);
    expect(((p.speedup ?? 0) - 1) * 100).toBeCloseTo(21.27930581538828, 10);
    expect(p.withinNoise).toBe(false);
    expect(p.noiseMargin).toBe(0.02233417482703843);
    expect(result.verdict.pass).toBe(true);
    expect(p.checks?.map((c) => [c.name, c.pass])).toEqual([
      ["inputs", true],
      ["batch_digests", true],
      ["cold_launches", true],
      ["whole_launch", true],
    ]);
    expect(result.synthetic).toBe(false);
    expect(result.cpusPinned).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(rateUnit(result)).toBe("rows/s");
    expect(p.basePeak).toBeNull();
    expect(p.headPeak).toBeNull();
  });
  it("Qwen remains a separate supporting case with +25.33% and ordered-output checks", () => {
    const { result } = loadCase("qwen");
    const p = result.points[0];
    if (!p) throw new Error("Missing Qwen point");
    expect(result.row).toBe("qwen3-4b-data-processing-cpu16");
    expect(p.baseRate).toBe(3693.5805569919476);
    expect(p.headRate).toBe(4629.200999907416);
    expect(((p.speedup ?? 0) - 1) * 100).toBeCloseTo(25.3309878714934, 10);
    expect(p.withinNoise).toBe(false);
    expect(p.checks?.every((c) => c.pass)).toBe(true);
    expect(p.checks?.find((c) => c.name === "inputs")?.details).toContain("seq_lengths");
  });
  it("keeps benchmark clocks distinct from whole launches and retains every repeat", () => {
    const p = loadCase("gemma").result.points[0];
    if (!p) throw new Error("Missing Gemma point");
    expect(preparationTimings(p)).toEqual({ base: 30.469, patch: 25.123, saved: 30.469 - 25.123 });
    expect([p.baseLaunchSeconds, p.headLaunchSeconds]).toEqual([46.7, 41.6]);
    expect(p.baseLaunches).toHaveLength(5);
    expect(p.headLaunches).toHaveLength(5);
  });
  it("retains JSON-recorded model revisions and commits rather than substituting candidate provenance", () => {
    const g = loadCase("gemma").result;
    const q = loadCase("qwen").result;
    expect(g.headCommit).toBe("6395c87f05a1afce1576f8bfe94d0be7df4b1b5f");
    expect(q.headCommit).toBe("830fd196533bf7fa056016a16bf76f84ffa4550f");
    expect(g.modelRevision).toBe(gemma.model.revision);
    expect(q.modelRevision).toBe(qwen.model.revision);
    expect(g.datasetRevision).toBeNull();
    expect(g.dataHashes.find((h) => h.key === "text_sha256")?.value).toBe(
      "387c4828c71b4461d730216b73216f3bd748445a3dada02bd49e5a1d554933c5",
    );
  });
});

describe("Bundled recent case identity", () => {
  it("reopens Gemma, Qwen and synthetic by reserved identity without classifying visitor uploads", () => {
    expect(caseForHistoryId(-1)).toBe("gemma");
    expect(caseForHistoryId(-2)).toBe("qwen");
    expect(caseForHistoryId(-3)).toBe("example");
    expect(caseForHistoryId(1765538100000)).toBeNull();
  });
});

describe("Additional official evidence", () => {
  it("keeps the first Gemma opt-gemma run separate from confirmation", () => {
    const r = loadCase("gemma-first").result;
    const p = r.points[0]!;
    expect(p.baseRate).toBe(3297.717979158422);
    expect(p.headRate).toBe(4018.6465198521137);
    expect(p.speedup).toBe(1.218614370679955);
    expect(p.noiseMargin).toBe(0.03426369900142979);
    expect(p.withinNoise).toBe(false);
    expect([p.baseLaunchSeconds, p.headLaunchSeconds]).toEqual([46.7, 41.4]);
    expect(r.headCommit).toBe("610d6705ee5f8b14a00096b2dfc84ce600a54069");
    expect(r.modelRevision).toBe("4d7ae4984b7db7de8f8457170b3f1a419ee76d52");
    expect(r.repeats).toBe(5);
    expect(r.verdict.pass).toBe(true);
    expect(p.checks?.every((c) => c.pass)).toBe(true);
    expect(r.synthetic).toBe(false);
  });
  it("preserves GPT-OSS exact rates, outside-noise gain and passing checks", () => {
    const r = loadCase("gpt-oss").result;
    const p = r.points[0]!;
    expect(r.modelId).toBe("openai/gpt-oss-20b");
    expect(r.modelRevision).toBe("6cee5e81ee83917806bbde320786a8fb61efebee");
    expect(p.baseRate).toBe(4015.2579803252356);
    expect(p.headRate).toBe(5078.720162519045);
    expect(p.speedup).toBe(1.2648552564753681);
    expect(p.noiseMargin).toBe(0.027854620499191414);
    expect(p.withinNoise).toBe(false);
    expect(r.verdict.pass).toBe(true);
    expect(p.checks?.map((c) => [c.name, c.pass])).toEqual([
      ["inputs", true],
      ["batch_digests", true],
      ["cold_launches", true],
      ["whole_launch", true],
    ]);
    expect(p.baseLaunches).toHaveLength(5);
    expect(p.headLaunches).toHaveLength(5);
    expect([p.baseLaunchSeconds, p.headLaunchSeconds]).toEqual([40, 34.8]);
    expect(r.headCommit).toBe("830fd196533bf7fa056016a16bf76f84ffa4550f");
    expect(r.synthetic).toBe(false);
  });
  it("appends new history identities without changing earlier cases", () => {
    expect(caseForHistoryId(-4)).toBe("gemma-first");
    expect(caseForHistoryId(-5)).toBe("gpt-oss");
    expect(loadCase("gemma-first").name).toBe("gemma-first-result.json");
    expect(loadCase("gpt-oss").name).toBe("gpt-oss-result.json");
  });
});

describe("Three additional official model tracks", () => {
  const cases = [
    {
      id: "mistral",
      base: 4371.011452050005,
      head: 5578.178167010655,
      gain: 1.2761756010486975,
      noise: 0.012820961063193139,
      revision: "a11f36bebf709121056b1dbcc943d1c6afbe494d",
      row: "mistral-small-4-data-processing-cpu16",
    },
    {
      id: "nemotron",
      base: 4363.001745200698,
      head: 5512.375282509233,
      gain: 1.2634364147511163,
      noise: 0.023639012400688924,
      revision: "a9904d24bcc1d289a1950fa9d2b978c47cf903b9",
      row: "nemotron-3.5-lightning-data-processing-cpu16",
    },
    {
      id: "inkling",
      base: 3981.050201043035,
      head: 5049.99495000505,
      gain: 1.2685082314917684,
      noise: 0.04818593027506364,
      revision: "885d78bfca61a7e9a498e33cfa7ad35850533b8c",
      row: "inkling2-small-data-processing-cpu16",
    },
  ] as const;
  for (const c of cases)
    it(`preserves ${c.id} official evidence`, () => {
      const r = loadCase(c.id).result;
      const p = r.points[0]!;
      expect([p.baseRate, p.headRate, p.speedup, p.noiseMargin]).toEqual([
        c.base,
        c.head,
        c.gain,
        c.noise,
      ]);
      expect(r.verdict.gain).toBe(c.gain);
      expect(r.verdict.pass).toBe(true);
      expect(p.withinNoise).toBe(false);
      expect(p.checks?.map((c) => [c.name, c.pass])).toEqual([
        ["inputs", true],
        ["batch_digests", true],
        ["cold_launches", true],
        ["whole_launch", true],
      ]);
      expect([p.baseLaunches.length, p.headLaunches.length, r.repeats]).toEqual([5, 5, 5]);
      expect(r.row).toBe(c.row);
      expect(r.modelRevision).toBe(c.revision);
      expect(r.headCommit).toBe("830fd196533bf7fa056016a16bf76f84ffa4550f");
      expect(r.baseCommit).toBe("f08583f65e4bb927f0f3d61d6d16daaa01ef7824");
      expect(r.synthetic).toBe(false);
      expect(r.cpusPinned).toHaveLength(16);
    });
  it("keeps existing identities and stable branch anchors", () => {
    expect([-1, -2, -3, -4, -5, -6, -7, -8, -9].map(caseForHistoryId)).toEqual([
      "gemma",
      "qwen",
      "example",
      "gemma-first",
      "gpt-oss",
      "mistral",
      "nemotron",
      "inkling",
      "muse-glimmer",
    ]);
    expect(realCaseIds.map(caseAnchor)).toEqual([
      "opt-gemma",
      "opt-gemma-first",
      "opt-hf",
      "opt-gpt-oss",
      "opt-mistral",
      "opt-nemotron",
      "opt-inkling",
      "opt-meta",
    ]);
  });
});

describe("Muse Glimmer official opt-meta evidence", () => {
  it("preserves the exact five-repeat result, revisions, row and passing checks", () => {
    const r = loadCase("muse-glimmer").result;
    const p = r.points[0]!;
    expect(r.modelId).toBe("meta-models/Muse-Glimmer-30B");
    expect(r.modelRevision).toBe("1297fd7dfeac4598948a5d15886968435c81c2b7");
    expect(r.row).toBe("muse-glimmer-30b-data-processing-cpu16");
    expect([p.baseRate, p.headRate, p.speedup, p.noiseMargin]).toEqual([
      4021.0704089428605, 4985.044865403789, 1.2397308075772684, 0.036204242648543154,
    ]);
    expect(r.verdict.gain).toBe(1.2397308075772684);
    expect(r.verdict.pass).toBe(true);
    expect(p.withinNoise).toBe(false);
    expect(p.checks?.map((c) => [c.name, c.pass])).toEqual([
      ["inputs", true],
      ["batch_digests", true],
      ["cold_launches", true],
      ["whole_launch", true],
    ]);
    expect([p.baseLaunches.length, p.headLaunches.length, r.repeats]).toEqual([5, 5, 5]);
    expect([p.baseLaunchSeconds, p.headLaunchSeconds]).toEqual([40.4, 35.8]);
    expect(preparationTimings(p)).toEqual({ base: 24.869, patch: 20.06, saved: 24.869 - 20.06 });
    expect(r.headCommit).toBe("830fd196533bf7fa056016a16bf76f84ffa4550f");
    expect(r.baseCommit).toBe("f08583f65e4bb927f0f3d61d6d16daaa01ef7824");
    expect(r.cpusPinned).toHaveLength(16);
    expect(r.synthetic).toBe(false);
  });
  it("appends opt-meta without changing earlier history identities", () => {
    expect(caseForHistoryId(-9)).toBe("muse-glimmer");
    expect(caseAnchor("muse-glimmer")).toBe("opt-meta");
    expect(loadCase("muse-glimmer").name).toBe("muse-glimmer-result.json");
  });
});
