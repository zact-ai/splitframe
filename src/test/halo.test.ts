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
