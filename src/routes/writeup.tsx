import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { caseLabels, loadCase, type CaseId } from "@/lib/cases";
import { preparationTimings } from "@/lib/halo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/writeup")({
  head: () => ({
    meta: [
      { title: "Splitframe — One map pass for packed-text preparation" },
      {
        name: "description",
        content:
          "Method, measured Gemma, Qwen and GPT-OSS evidence, reproduction and limits of the Halo CPU preparation optimization.",
      },
      { property: "og:title", content: "Splitframe — One map pass for packed-text preparation" },
      {
        property: "og:description",
        content:
          "Real Halo preparation evidence: ordered output preserved, benchmark clocks distinguished from whole-launch time.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Writeup,
});
const repo = "https://github.com/whitecircle/halo";
const base = "f08583f65e4bb927f0f3d61d6d16daaa01ef7824";
function Writeup() {
  const gemma = loadCase("gemma").result;
  const qwen = loadCase("qwen").result;
  const gemmaFirst = loadCase("gemma-first").result;
  const gptOss = loadCase("gpt-oss").result;
  const realCases: CaseId[] = ["gemma", "gemma-first", "qwen", "gpt-oss"];
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link to="/" className="flex items-center gap-2 text-sm font-medium">
            <ArrowLeft className="size-4" />
            Splitframe / Evidence
          </Link>
          <nav className="flex gap-4 text-xs text-muted-foreground" aria-label="Article sections">
            {["Method", "Evidence", "Reproduce", "Limits"].map((s) => (
              <a key={s} href={`#${s.toLowerCase()}`}>
                {s}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-16 sm:px-10">
        <div className="py-10 sm:py-14">
          <p className="text-xs text-signal">GEMMA OPTIMIZATION · DATA-PROCESSING</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-medium leading-tight sm:text-5xl">
            One map pass for packed-text preparation
          </h1>
          <p className="mt-5 text-sm text-muted-foreground">
            Team lead:{" "}
            <a href="https://github.com/jefftrojan" className="text-foreground">
              @jefftrojan
            </a>
          </p>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed">
            Halo prepared the same ordered batches faster by combining batched raw-text tokenization
            and rejection in one map pass. This is CPU data preparation, not GPU training.
          </p>
        </div>
        <section id="method" className="article-section">
          <h2 className="text-2xl font-medium">01 / Method</h2>
          <p>
            The original packed-text path used Dataset.map to tokenize documents, then a separate
            corpus-wide filter to remove rejected rows before BFD packing. The opt-in
            HALO_TEXT_TOKENIZE_BATCHED=1 path sends up to 128 documents through one tokenizer call
            and drops rejected rows from that same map output. Both paths share EOS and truncation
            logic.
          </p>
          <div className="my-6 grid gap-4 text-sm">
            <div className="border-l-2 border-foreground/30 pl-4">
              <span className="text-muted-foreground">Baseline</span>
              <p>Source → tokenize map → rejection filter → BFD packing</p>
            </div>
            <div className="border-l-2 border-signal pl-4">
              <span className="text-signal">Patch</span>
              <p>Source → batched tokenize-and-reject map → BFD packing</p>
            </div>
          </div>
          <p>
            The pinned FineWeb Edu sample-10BT input contains 100,000 source rows. Preparation used
            16 pinned CPU workers and BFD maximum length 4,096. Each launch used a fresh data root;
            Halo alternated baseline and patch, discarded a cold warm-up per side, and measured five
            repeats per side on RTX 6000 PRO hosts.
          </p>
          <p className="text-muted-foreground">
            A matched RTX launch log records approximately 20.5 s tokenization + 4.3 s filtering to
            the baseline, versus 19.5 s for the combined map and no separate filter. These are stage
            timings from the launch log, not preparation-rate measurements from result.json. The
            repeated comparisons establish the judged gain.
          </p>
        </section>
        <section id="evidence" className="article-section">
          <h2 className="text-2xl font-medium">02 / Evidence</h2>
          <p>
            This page’s primary claim is opt-gemma, supported by the independent Gemma confirmation.
            Qwen also has its own prepared opt-hf submission branch, using the same frozen patch and
            its own five-repeat evidence. The Qwen submission remains unpublished and has not been
            handed in; its result is not a Gemma score. GPT-OSS 20B also has a prepared separate
            opt-gpt-oss branch and its own five-repeat evidence; it has not been submitted. These
            additional cases are available in this unpublished viewer, not claimed as public
            submissions. Each file records passing inputs, ordered packed-batch digests, cold
            launches and whole-launch checks. Halo compares ordered input_ids and seq_lengths.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[570px] text-left text-sm tabular-nums">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-3">Case</th>
                  <th>Input rows/s</th>
                  <th>Judged gain</th>
                  <th>Noise</th>
                  <th>Whole launch</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: "opt-gemma · Gemma confirmation", r: gemma },
                  { name: "opt-gemma · Gemma first official run", r: gemmaFirst },
                  { name: "opt-hf · Qwen five-repeat evidence", r: qwen },
                  { name: "opt-gpt-oss · GPT-OSS 20B five-repeat evidence", r: gptOss },
                ].map(({ name, r }) => {
                  const p = r.points[0];
                  if (!p) return null;
                  return (
                    <tr key={name} className="border-t border-border">
                      <th className="py-4 pr-3 font-medium">{name}</th>
                      <td>
                        {p.baseRate?.toFixed(1)} → {p.headRate?.toFixed(1)}
                      </td>
                      <td className="text-signal">
                        {p.speedup?.toFixed(4)}× (+
                        {p.speedup === null ? "—" : ((p.speedup - 1) * 100).toFixed(2)}%)
                      </td>
                      <td>{p.noiseMargin === null ? "—" : (p.noiseMargin * 100).toFixed(2)}%</td>
                      <td>
                        {p.baseLaunchSeconds?.toFixed(1)} → {p.headLaunchSeconds?.toFixed(1)} s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p>
            Rows/s is the rate during Halo’s preparation benchmark clock, not training-token
            throughput. For Gemma, recorded median preparation clocks are{" "}
            {gemma.points[0] ? preparationTimings(gemma.points[0]).base?.toFixed(3) : "—"} →{" "}
            {gemma.points[0] ? preparationTimings(gemma.points[0]).patch?.toFixed(3) : "—"} s; whole
            launches including startup and exit are 46.7 → 41.6 s. The +21.28% benchmark-rate gain
            is not a +21.28% reduction in whole-launch time.
          </p>
          <p className="text-muted-foreground">
            Gemma’s first-run opt-gemma manifest uses a separate five-repeat comparison: 3,297.7 →
            4,018.6 input rows/s, 1.2186× (+21.86%), outside 3.43% noise, with whole launches of
            46.7 → 41.4 s. The independent confirmation shown in the viewer is a different run:
            +21.28%, with whole launches of 46.7 → 41.6 s. These runs support the same optimization
            but must not be merged.
          </p>
          <div className="mt-5 grid gap-3 text-sm" aria-label="Submission manifests">
            <p>
              <strong>opt-gemma / Gemma manifest:</strong> first-run evidence (+21.86%); independent
              confirmation (+21.28%) is the primary evidence on this page.
            </p>
            <p>
              <strong>opt-hf / Qwen manifest:</strong> separate prepared submission branch, same
              frozen patch, its own five-repeat result (+25.33%); unpublished and not handed in.
            </p>
            <p className="text-muted-foreground">
              Submission manifests remain separate and have no public links yet. Both Gemma runs,
              Qwen and GPT-OSS results can be inspected in the viewer and downloaded below.
            </p>
          </div>
          <p className="text-sm">
            <strong>opt-gpt-oss / GPT-OSS manifest:</strong> separate prepared branch, same frozen
            patch, its own five-repeat evidence; not yet submitted.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {realCases.map((id) => (
              <Button key={id} asChild variant="instrument">
                <a href={`/${id}-result.json`} download>
                  <Download />
                  {caseLabels[id]} JSON
                </a>
              </Button>
            ))}
          </div>
        </section>
        <section id="reproduce" className="article-section">
          <h2 className="text-2xl font-medium">03 / Reproduce</h2>
          <p>
            Use the public Halo 1.3.0 image on an RTX 6000 PRO node from the candidate checkout. The
            baseline ignores the new opt-in variable; the same command can run on both sides. The
            Clean-checkout reproduction produced matching packed-batch digests without a private
            input or HF token.
          </p>
          <pre className="mt-5 overflow-x-auto rounded-md bg-surface-2 p-4 text-xs leading-relaxed">{`HALO_TEXT_TOKENIZE_BATCHED=1 python scripts/benchmarks/reference/compare.py measure gemma4-26b-a4b-data-processing-cpu16\n\nHALO_TEXT_TOKENIZE_BATCHED=1 python scripts/benchmarks/reference/compare.py run gemma4-26b-a4b-data-processing-cpu16 --base ${base} --repeats 5`}</pre>
          <p>
            For Qwen, use qwen3-4b-data-processing-cpu16; for GPT-OSS, use
            gpt-oss-20b-data-processing-cpu16. Each belongs to its own entry. Recorded source
            commits are preserved below; they are not silently replaced by the current candidate
            commit.
          </p>
          {realCases.map((id) => {
            const r = loadCase(id).result;
            return (
              <dl
                key={id}
                className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs"
              >
                <dt className="text-muted-foreground">Evidence case</dt>
                <dd>{caseLabels[id]}</dd>
                <dt className="text-muted-foreground">Model</dt>
                <dd className="break-all">{r.modelId}</dd>
                <dt className="text-muted-foreground">Revision</dt>
                <dd className="break-all">{r.modelRevision}</dd>
                <dt className="text-muted-foreground">Base commit</dt>
                <dd className="break-all">{r.baseCommit}</dd>
                <dt className="text-muted-foreground">Recorded patch</dt>
                <dd className="break-all">{r.headCommit}</dd>
                {r.dataHashes.map((h) => (
                  <div key={h.key} className="contents">
                    <dt className="text-muted-foreground">{h.key}</dt>
                    <dd className="break-all">{h.value}</dd>
                  </div>
                ))}
              </dl>
            );
          })}
          <p className="text-sm text-muted-foreground">
            FineWeb Edu uses revision 87f09149ef4734204d70ed1d046ddc9ca3f2b8f9, linked in Sources
            below. The result files record source hashes rather than a dataset revision. Measured
            implementation code last changed at 610d6705; the unchanged frozen candidate is
            830fd196. The Gemma confirmation records 6395c87f; the first official Gemma run records
            610d6705. Qwen and GPT-OSS each record 830fd196. Exact full commits and model revisions
            above come from each result JSON.
          </p>
        </section>
        <section id="limits" className="article-section">
          <h2 className="text-2xl font-medium">04 / Limits</h2>
          <p>
            This opt-in change applies only to packed raw-text offline preparation, not chat, VLM or
            unpacked text. No model weights or training steps were loaded or measured. The RTX GPU
            supplied the host class; the measured work ran on CPU. There is no measured GPU-memory
            saving.
          </p>
          <p>
            Two H200 comparisons preserved output but remained within timing noise: no H200 gain is
            claimed. An earlier Gemma SFT loss experiment was slower and is not part of this
            candidate. Exploratory two-repeat variants do not establish scored gains. No H200 or
            exploratory preview result contributes to the RTX claims above.
          </p>
          <p>
            Splitframe interprets supplied evidence; it does not rerun or independently certify
            hardware benchmarks. Visitor files stay in the browser. The synthetic stress-test is
            fabricated UI data and is never included in the real results.
          </p>
        </section>
        <section className="article-section">
          <h2 className="text-2xl font-medium">Platforms used</h2>
          <p>
            <strong>Halo reference kit</strong> defined, measured and judged the comparisons.{" "}
            <strong>Hugging Face Jobs RTX 6000 PRO</strong> ran correctness tests, reproduction and
            interleaved benchmark launches. <strong>Lovable</strong> built Splitframe, the
            browser-local evidence viewer; it did not produce the performance numbers. OpenAI Codex
            assisted implementation, tests, orchestration and this writeup. No Hugging Face Space is
            claimed.
          </p>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            {[
              ["Halo repository", repo],
              [
                "Benchmark protocol",
                `${repo}/blob/${base}/agent-docs/optimization/reference-benchmarks.md`,
              ],
              ["Judging code", `${repo}/blob/${base}/scripts/benchmarks/reference/judging.py`],
              ["Reference rows", `${repo}/blob/${base}/scripts/benchmarks/reference/rows.yaml`],
              [
                "FineWeb Edu · ODC-BY",
                "https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu/tree/87f09149ef4734204d70ed1d046ddc9ca3f2b8f9",
              ],
              [
                "Gemma tokenizer · Apache-2.0",
                `https://huggingface.co/google/gemma-4-26B-A4B-it/tree/${gemma.modelRevision}`,
              ],
              [
                "GPT-OSS tokenizer",
                `https://huggingface.co/openai/gpt-oss-20b/tree/${gptOss.modelRevision}`,
              ],
              [
                "Qwen tokenizer",
                `https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/tree/${qwen.modelRevision}`,
              ],
            ].map(([label, url]) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 underline decoration-border underline-offset-4"
              >
                {label}
                <ExternalLink className="size-3" />
              </a>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
