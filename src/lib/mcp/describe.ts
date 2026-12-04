import { explainCheck, failedChecks, firstFailureIndex, headline, pointStatus, rateUnit, type HaloResult } from "../halo";

// JSON-shaped view of an interpreted Halo result, from the shared halo.ts rules.
export function describe(r: HaloResult) {
  const unit = rateUnit(r);
  const first = firstFailureIndex(r);
  return {
    row: r.row,
    synthetic: r.synthetic,
    unit,
    headline: headline(r).text,
    verdictPass: r.verdict?.pass ?? false,
    firstFailure: first >= 0 ? (r.points[first]?.key ?? null) : null,
    points: r.points.map((p) => ({
      key: p.key, point: p.point, status: pointStatus(p),
      baseRate: p.baseRate, headRate: p.headRate, speedup: p.speedup,
      basePeakGib: p.basePeak, headPeakGib: p.headPeak,
      failedChecks: failedChecks(p).map((c) => ({ name: c.name, detail: explainCheck(c) })),
    })),
  };
}
