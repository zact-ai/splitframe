# Splitframe

Splitframe is an interactive evidence viewer for [Halo](https://github.com/whitecircle/halo) benchmark results. It was built in [Lovable](https://lovable.dev) for a Gemma Optimization entry and presents the same frozen data-preparation patch tested on six other official model rows. The site reads result JSON in the browser; visitor files are not uploaded.

## What the evidence says

The patch batches raw-text tokenization and removes a separate corpus-wide filter pass. Each result below compares the unchanged patch (`830fd196`) with the same Halo base (`f08583f6`) on an official CPU data-processing row. Runs used 16 pinned CPU workers on an RTX 6000 PRO host class. The preparation clocks do not include GPU model computation. Every listed comparison used five repeats per side, cleared its recorded timing-noise margin, and passed the input, ordered packed-batch digest, cold-launch, and whole-launch checks.

| Optimization track | Model row | Baseline → patch (input rows/s) | Gain | Noise margin | Evidence |
| --- | --- | ---: | ---: | ---: | --- |
| `opt-gemma` | Gemma 4 26B A4B | 3,297.7 → 4,018.6 | +21.86% | 3.43% | [First result](public/gemma-first-result.json), [independent confirmation](public/gemma-result.json) |
| `opt-hf` | Qwen3 4B | 3,693.6 → 4,629.2 | +25.33% | 2.25% | [Result](public/qwen-result.json) |
| `opt-gpt-oss` | GPT-OSS 20B | 4,015.3 → 5,078.7 | +26.49% | 2.79% | [Result](public/gpt-oss-result.json) |
| `opt-mistral` | Mistral Small 4 | 4,371.0 → 5,578.2 | +27.62% | 1.28% | [Result](public/mistral-result.json) |
| `opt-nemotron` | Nemotron 3.5 Lightning | 4,363.0 → 5,512.4 | +26.34% | 2.36% | [Result](public/nemotron-result.json) |
| `opt-inkling` | Inkling 2 Small | 3,981.1 → 5,050.0 | +26.85% | 4.82% | [Result](public/inkling-result.json) |
| `opt-meta` | Muse Glimmer 30B | 4,021.1 → 4,985.0 | +23.97% | 3.62% | [Result](public/muse-glimmer-result.json) |

These are separate optimization entries, each with its own Halo branch and manifest. The viewer is the Best use of Lovable component of the Gemma entry. This repository contains the viewer and its source evidence JSON; the model patch and submissions belong in the [public Halo fork](https://github.com/jefftrojan/halo).

## Explore the viewer

Choose a real model case to inspect the aligned preparation clocks, repeats, verdict, checks, revisions, and reproduction command. The `/writeup` route provides stable sections for each track. The [bundled stress test](public/example-result.json) is explicitly **synthetic** UI data: its 4K point has a failed `loss_mean` check, while its 16K point fits only on the patch and has no comparable speedup. It is never a benchmark claim.

The viewer also accepts a local Halo `result.json`. Its parser, verdict rules, and tests live in [`src/lib/halo.ts`](src/lib/halo.ts) and [`src/test/halo.test.ts`](src/test/halo.test.ts). Imported files stay in the browser. Lovable built the viewer; Halo’s reference kit produced the measured results.

## Run locally

```bash
bun install
bun run dev
bun test
```

[Open the public demo](https://halo-memory-proof.lovable.app) and [read the writeup](https://halo-memory-proof.lovable.app/writeup). [Competition rules](https://github.com/whitecircle/halo/blob/competition/README.md) · [Reference benchmark protocol](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/agent-docs/optimization/reference-benchmarks.md)
