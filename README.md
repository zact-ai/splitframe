# Splitframe

## splitframe/HALO-CONTEXT.md

# Halo and Splitframe

Halo is White Circle’s open-source framework for training language and multimodal models. A researcher uses it to run training on GPUs. Our project investigates whether Halo can train Google’s Gemma model with less peak GPU memory while preserving what the model learns. Splitframe lets a visiting judge or a Halo developer inspect a benchmark comparison in their browser. [Halo repository](https://github.com/whitecircle/halo) · [Halo documentation](https://whitecircle.com/halo/docs)

We are entering Google DeepMind’s Gemma Optimization track (`opt-gemma`). The implementation under test is the training loss in Halo’s supervised fine-tuning path for `google/gemma-4-26B-A4B-it`. Benchmark row `gemma4-26b-a4b-sft-ep2` runs with expert parallelism across two GPUs. The proposed optimization reduces how many vocabulary scores must be kept in memory at once. The outcome remains an open experiment. Lovable’s contribution is the interactive evidence viewer for this same project. [Participant guide](https://whitecircle.notion.site/Halo-Competition-Participant-Guide-426c3dbe979081339184c8e3efef870d) · [Gemma optimization rules and scoring](https://whitecircle.notion.site/Optimization-426c3dbe9790812b871cfa762a2b283e#426c3dbe979081faa793d6cdf2dd1299) · [Partner Best-use rules](https://whitecircle.notion.site/Best-use-426c3dbe979081c89ab5fd38f590bbaf) · [Competition’s Lovable guide](https://whitecircle.notion.site/Lovable-426c3dbe979081609a08fcd8065e75e4)

## How to read the evidence

- **Baseline** is Halo at the recorded starting commit. **Patch** is the version being tested. A **point** fixes the workload, such as a 4,096-token sequence at batch size one. Compare the two sides at that same point.
- **Throughput** counts training tokens per second per GPU on our row. Higher is better. **Peak allocated memory** is measured per GPU in GiB. Lower is better. A change can improve one and regress the other.
- Halo uses repeated launches to estimate timing noise. Display the kit’s reported speedup, fit outcomes and checks. A loss check tests whether training stayed within Halo’s tolerance. A faster run can fail that check. A workload that fits only on the patched version is a capacity result. It has no measured baseline speed.
- In the bundled synthetic example, the 4K point is about 1.27× as fast and fails `loss_mean`. The 8K point is slower, 16K fits only on the patch, and the sweep is partial. The row verdict is failed. Mark the example visibly on initial load and re-import. A visitor’s uploaded file supplies its own values.

Use the code at the team’s reference commit for the benchmark format. [Gemma workload configuration](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/configs/gemma4-26b-a4b-sft-ep2.yaml) · [Benchmark protocol](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/agent-docs/optimization/reference-benchmarks.md) · [Result writer](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/compare.py) · [Judging code](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/judging.py)

For the preview, someone unfamiliar with Halo should be able to select the 4K row, see both rates and the failed loss check, and explain why this run cannot support a winning speedup claim. Keep source links available in a compact “How Halo measures” section.


## splitframe/LOVABLE-PROMPT.md

Build Splitframe, a working browser-based comparison tool for White Circle's Halo training benchmarks. A judge should be able to open a Halo result.json and answer three questions within 30 seconds. Where did this patch help? Where did it regress? Which of those measurements can I trust? The attached example-result.json is synthetic interface data. Keep that fact visible whenever the example is loaded.

Halo is White Circle’s open-source framework for training language and multimodal models on GPUs. Our team is investigating peak memory use during supervised fine-tuning of Google’s Gemma model inside Halo. Our competition entry is Gemma Optimization, with Best use of Lovable for this viewer. Halo runs and compares the workloads. Splitframe reads the resulting evidence file. Explain that distinction in one sentence in “How Halo measures”, where a visitor can also open the protocol and judging code. Use the supplied Halo project brief as the reference for terminology. [Halo repository](https://github.com/whitecircle/halo) · [Halo docs](https://whitecircle.com/halo/docs) · [Participant guide](https://whitecircle.notion.site/Halo-Competition-Participant-Guide-426c3dbe979081339184c8e3efef870d) · [Optimization rules](https://whitecircle.notion.site/Optimization-426c3dbe9790812b871cfa762a2b283e) · [Lovable partner guide](https://whitecircle.notion.site/Lovable-426c3dbe979081609a08fcd8065e75e4)

Our workload ID is gemma4-26b-a4b-sft-ep2. Each point compares a baseline Halo commit with the patched version at the same sequence length and batch size. One point can show a higher token rate while failing Halo’s training-loss check. “Inspect first failure” must select the synthetic 4K point, show both rates, and explain that its mean training loss fell outside the accepted range. The synthetic 16K point fits only on the patch and has no baseline speedup. Show the example label whenever the file has `_splitframe.synthetic === true`. Verify the implementation against these examples and report what the preview actually displays. [Benchmark protocol](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/agent-docs/optimization/reference-benchmarks.md) · [Judging code](https://github.com/whitecircle/halo/blob/f08583f65e4bb927f0f3d61d6d16daaa01ef7824/scripts/benchmarks/reference/judging.py)

Make the central interaction a linked plot and evidence inspector. Start with the example already open. Put “Open result” in the top bar, accessible by file picker and drag-and-drop. Read the file locally in the browser. On a desktop the plot and inspector sit side by side. On a phone, place the inspector directly below the plot. A visitor can start using it immediately without an account.

Give it the visual character of a scientific instrument in an independent design journal. Warm paper (#f4f2ec), near-black ink (#1a1c1b), a single vermilion accent (#bd412e). Use a large restrained serif for the model name, a legible sans for controls, and tabular numerals for measurements. Build the composition with aligned edges, generous margins, thin rules, and one expansive plot. Draw the logo as two offset registration marks. Use solid marks for the patch and hollow marks for the baseline. Let the measured differences create the visual drama. Omit the marketing hero, dashboard card grid, glowing effects, decorative badges and stock photography.

Design the plot like a specimen pinned to graph paper. Give each measured sequence length and batch size a labeled row. In Throughput mode, a thin rule joins the baseline and patch marks on a shared quantitative axis. In Speedup mode, the rows align to a clearly labeled 1.00× baseline and the patch mark moves according to Halo's recorded speedup. In Peak memory mode, show GiB and make clear that lower is better. Keep values readable when points coincide. If a side did not fit, show a written fit outcome in that row. Draw only measured points. The active row gets a strong locator across plot and inspector. Use a short transition when switching axes and honor reduced motion.

Make the interaction work without a mouse. Tab reaches the plot, arrow keys move between rows, and clicking or tapping a row pins its inspector. Hover may preview a point but must never overwrite a pinned selection. “Inspect first failure” should jump to the relevant row when one exists. Provide a numeric table view with the same selection. Show focus rings, textual status and distinct shapes in addition to color. Test at 375px, 1440px, 200% zoom, and with reduced motion.

Build against Halo's real JSON shape. Top-level fields include row, method, unit, model.id, base_commit, head_commit, repeats, gpu_name, points_complete, points_missing, points, and verdict. Each point has point, key, base_fits, head_fits, fit_problems and optional base_rate, head_rate, base_repeats, head_repeats, speedup, within_noise, base_peak_allocated_gib, head_peak_allocated_gib and checks. Each entry in checks has a boolean pass and may include diagnostics. The report's verdict has gain, pass, failed, points_measured, points_outside_noise and points_fit_on_head_only. Use explicit field types. Mark missing information as unavailable. Render uploaded strings as plain text.

Preserve the distinctions in the evidence. A faster point may fail its loss check. Display the measured rates alongside that failure and its diagnostic. Label a partial sweep as partial even when its measured checks pass. A newly fitting point has no comparable speedup. A point within noise uses Halo's recorded 1.00× speedup even if raw medians differ. A failed row must never receive a success headline. Allow exploration of all of these states. Use rows/s and text-tokens/s for preparation results, tokens/s/GPU or samples/s/GPU for training, and syncs/s for the seconds unit. Offer Peak memory only when the file supplies it.

Use the attached fixture for the initial experience. Include “Restore example”, inline errors for an invalid file, an accessible selected-point announcement, and a compact provenance section with both commits and repeat counts. For imports, preserve the previous valid run if parsing fails. Keep imported contents in memory in the tab. The example marker must survive re-importing the bundled example. No model calls or backend are needed. Deliver working interactions, mobile layout and a shareable Lovable preview.


## splitframe/example-result.json

{
  "_splitframe": {
    "synthetic": true,
    "label": "Illustrative example",
    "description": "All values are fabricated UI test data. No hardware ran this experiment."
  },
  "row": "gemma4-26b-a4b-sft-ep2",
  "method": "sft",
  "launcher": "torchrun",
  "unit": "tokens",
  "model": {
    "id": "google/gemma-4-26B-A4B-it"
  },
  "base_commit": "example-base",
  "head_commit": "example-patch",
  "repeats": 3,
  "gpu_name": "H200 (illustrative)",
  "world_size": 2,
  "points_complete": false,
  "points_missing": [
    "1024xmax",
    "2048xmax",
    "4096xmax",
    "8192xmax",
    "16384xmax",
    "32768xmax"
  ],
  "points_outside_row": [],
  "points": [
    {
      "point": "seq 1k, batch 1",
      "key": "1024x1",
      "base_fits": true,
      "head_fits": true,
      "fit_problems": [],
      "base_peak_allocated_gib": 90,
      "head_peak_allocated_gib": 87,
      "base_repeats": [
        7950,
        8000,
        8040
      ],
      "base_rate": 8000,
      "head_repeats": [
        7990,
        8030,
        8080
      ],
      "head_rate": 8030,
      "noise_margin": 0.022453300124533,
      "within_noise": true,
      "speedup": 1.0,
      "checks": {
        "batch_digests": {
          "pass": true,
          "problems": []
        },
        "finite_loss": {
          "pass": true,
          "problems": []
        },
        "loss_mean": {
          "pass": true,
          "base_mean": 1.62,
          "head_mean": 1.619,
          "allowed": 0.009,
          "outside": []
        }
      }
    },
    {
      "point": "seq 2k, batch 1",
      "key": "2048x1",
      "base_fits": true,
      "head_fits": true,
      "fit_problems": [],
      "base_peak_allocated_gib": 102,
      "head_peak_allocated_gib": 96,
      "base_repeats": [
        8180,
        8200,
        8220
      ],
      "base_rate": 8200,
      "head_repeats": [
        9060,
        9100,
        9120
      ],
      "head_rate": 9100,
      "noise_margin": 0.01,
      "within_noise": false,
      "speedup": 1.1097560975609757,
      "checks": {
        "batch_digests": {
          "pass": true,
          "problems": []
        },
        "finite_loss": {
          "pass": true,
          "problems": []
        },
        "loss_mean": {
          "pass": true,
          "base_mean": 1.62,
          "head_mean": 1.619,
          "allowed": 0.009,
          "outside": []
        }
      }
    },
    {
      "point": "seq 4k, batch 1",
      "key": "4096x1",
      "base_fits": true,
      "head_fits": true,
      "fit_problems": [],
      "base_peak_allocated_gib": 119,
      "head_peak_allocated_gib": 106,
      "base_repeats": [
        8150,
        8200,
        8230
      ],
      "base_rate": 8200,
      "head_repeats": [
        10370,
        10400,
        10420
      ],
      "head_rate": 10400,
      "noise_margin": 0.013086303939962476,
      "within_noise": false,
      "speedup": 1.2682926829268293,
      "checks": {
        "batch_digests": {
          "pass": true,
          "problems": []
        },
        "finite_loss": {
          "pass": true,
          "problems": []
        },
        "loss_mean": {
          "pass": false,
          "base_mean": 1.62,
          "head_mean": 1.648,
          "allowed": 0.009,
          "outside": [
            "Example: mean loss differs by 0.028, above the allowed 0.009."
          ]
        }
      }
    },
    {
      "point": "seq 8k, batch 1",
      "key": "8192x1",
      "base_fits": true,
      "head_fits": true,
      "fit_problems": [],
      "base_peak_allocated_gib": 129,
      "head_peak_allocated_gib": 122,
      "base_repeats": [
        8010,
        8040,
        8070
      ],
      "base_rate": 8040,
      "head_repeats": [
        7470,
        7500,
        7540
      ],
      "head_rate": 7500,
      "noise_margin": 0.01546268656716418,
      "within_noise": false,
      "speedup": 0.9328358208955224,
      "checks": {
        "batch_digests": {
          "pass": true,
          "problems": []
        },
        "finite_loss": {
          "pass": true,
          "problems": []
        },
        "loss_mean": {
          "pass": true,
          "base_mean": 1.62,
          "head_mean": 1.619,
          "allowed": 0.009,
          "outside": []
        }
      }
    },
    {
      "point": "seq 16k, batch 1",
      "key": "16384x1",
      "base_fits": false,
      "head_fits": true,
      "fit_problems": [],
      "base_peak_allocated_gib": null,
      "head_peak_allocated_gib": 130,
      "head_repeats": [
        7080,
        7100,
        7130
      ],
      "head_rate": 7100
    },
    {
      "point": "seq 32k, batch 1",
      "key": "32768x1",
      "base_fits": false,
      "head_fits": false,
      "fit_problems": [],
      "base_peak_allocated_gib": null,
      "head_peak_allocated_gib": null
    }
  ],
  "verdict": {
    "gain": 1.0704418017863433,
    "points_measured": 4,
    "points_outside_noise": 3,
    "points_fit_on_head_only": [
      "seq 16k, batch 1"
    ],
    "failed": [
      "seq 4k, batch 1: loss_mean"
    ],
    "pass": false
  }
}

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6f821280-848d-4be5-8c0c-3d365a58cd8c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
