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
    const b = { ...r, points: [...r.points.slice(1), { ...r.points[0]!, key: "999x1", point: "extra" }] };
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
  it("1K keeps Halo's within-noise semantics", () => expect(pointVerdict(at("1024x1"))).toMatch(/1\.00×.*within timing noise/));
  it("labels points by sequence length", () => expect(r.points.map(pointLabel)).toEqual(["1K", "2K", "4K", "8K", "16K", "32K"]));
});
