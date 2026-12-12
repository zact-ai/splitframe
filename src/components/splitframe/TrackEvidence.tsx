import { Link } from "@tanstack/react-router";
import { caseAnchor, caseLabels, caseTracks, loadCase, type CaseId } from "@/lib/cases";
import { preparationTimings } from "@/lib/halo";

/** An individually linkable, JSON-derived source section for each recorded comparison. */
export function TrackEvidence({ id }: { id: CaseId }) {
  const r = loadCase(id).result;
  const p = r.points[0];
  if (!p) return null;
  const clocks = preparationTimings(p);
  const primary = id === "gemma";
  return (
    <section id={caseAnchor(id)} className="article-section" aria-label={caseLabels[id]}>
      <p className="text-xs uppercase tracking-wider text-signal">
        {caseTracks[id]} ·{" "}
        {primary
          ? "Primary evidence"
          : id === "gemma-first"
            ? "Separate first official run"
            : "Prepared separate branch · not handed in"}
      </p>
      <h3 className="mt-3 text-2xl font-medium">
        <a href={`#${caseAnchor(id)}`}>{caseLabels[id]}</a>
      </h3>
      <p>
        {primary
          ? "Independent confirmation; this is the primary Gemma claim."
          : id === "gemma-first"
            ? "First official five-repeat Gemma comparison, distinct from the independent confirmation. Do not merge these runs."
            : "This branch uses the same frozen patch and its own official five-repeat evidence. It remains unpublished and has not been publicly handed in."}
      </p>
      <dl className="mt-5 grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm tabular-nums sm:grid-cols-[10rem_minmax(0,1fr)]">
        {(
          [
            ["Baseline rows/s", p.baseRate],
            ["Patch rows/s", p.headRate],
            ["Recorded speedup", p.speedup === null ? "Unavailable" : `${p.speedup}×`],
            [
              "Rate gain",
              p.speedup === null ? "Unavailable" : `+${((p.speedup - 1) * 100).toFixed(6)}%`,
            ],
            [
              "Noise margin",
              p.noiseMargin === null
                ? "Unavailable"
                : `${(p.noiseMargin * 100).toFixed(6)}% · ${p.withinNoise === false ? "outside noise" : "inspect recorded noise"}`,
            ],
            [
              "Preparation clock",
              `${clocks.base ?? "Unavailable"} → ${clocks.patch ?? "Unavailable"} s`,
            ],
            [
              "Whole launch",
              `${p.baseLaunchSeconds ?? "Unavailable"} → ${p.headLaunchSeconds ?? "Unavailable"} s`,
            ],
            ["Row", r.row],
            ["Model", r.modelId],
            ["Model revision", r.modelRevision],
            ["Baseline commit", r.baseCommit],
            ["Recorded patch", r.headCommit],
            ["Config", r.config],
            ["Repeats per side", r.repeats],
            ["Pinned CPUs", r.cpusPinned.join(", ")],
            [
              "Dataset revision",
              r.datasetRevision ?? "Not recorded in this JSON; see shared FineWeb Edu source below",
            ],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words [overflow-wrap:anywhere]">{value ?? "Not recorded"}</dd>
          </div>
        ))}
        {r.dataHashes.map((h) => (
          <div key={h.key} className="contents">
            <dt className="break-words text-muted-foreground">{h.key}</dt>
            <dd className="break-all">{h.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm">
        Recorded checks:{" "}
        {p.checks?.map((c) => `${c.name} ${c.pass ? "passed" : "failed"}`).join(" · ")}. Row
        verdict: {r.verdict.pass ? "passed" : "failed"}.
      </p>
      <h4 className="mt-6 font-medium">Reproduce this row</h4>
      <p className="text-sm">
        From this track’s candidate checkout, use the public Halo 1.3.0 image on an RTX 6000 PRO
        host. Compare against the recorded baseline; preserve the model revision above.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-lg bg-surface-2 p-4 text-xs leading-relaxed">{`HALO_TEXT_TOKENIZE_BATCHED=1 python scripts/benchmarks/reference/compare.py measure ${r.row}\n\nHALO_TEXT_TOKENIZE_BATCHED=1 python scripts/benchmarks/reference/compare.py run ${r.row} --base ${r.baseCommit} --repeats 5`}</pre>
      <h4 className="mt-6 font-medium">Limits for this track</h4>
      <p className="text-sm">
        This result measures packed raw-text offline CPU preparation with this model’s tokenizer,
        not model training or inference. No model weights, training steps or GPU-memory saving were
        measured. Benchmark-rate gain is not the percentage reduction in whole-launch time.{" "}
        {id === "gemma" || id === "gemma-first"
          ? "Gemma’s two H200 comparisons stayed within timing noise; no H200 gain is claimed."
          : "No H200 comparison was recorded for this model, and no H200 result is claimed."}{" "}
        No unmeasured workload is claimed.
      </p>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-signal">
        <Link to="/" search={{ run: id }}>
          Inspect in Splitframe
        </Link>
        <a href={`/${id}-result.json`} download>
          Download JSON
        </a>
        <a href={`/${id}-result.json`} target="_blank" rel="noreferrer">
          Inspect source JSON ↗
        </a>
        {r.modelId && (
          <a
            href={`https://huggingface.co/${r.modelId}/tree/${r.modelRevision}`}
            target="_blank"
            rel="noreferrer"
          >
            Pinned tokenizer ↗
          </a>
        )}
        <a
          href={`https://github.com/whitecircle/halo/blob/${r.baseCommit}/scripts/benchmarks/reference/rows.yaml`}
          target="_blank"
          rel="noreferrer"
        >
          Reference row ↗
        </a>
        <a href={`#${caseAnchor(id)}`}>Permalink</a>
      </div>
    </section>
  );
}
