# Scene-generation speed: round two

Date: 2026-10-10. Experimental worktree: `codex/scene-speed-benchmark`, based on `48118f2`.

All 21 round-two runs completed, producing 42 saved scenes. The timing prelude is the strongest candidate in this round: total runner time fell 20.22% initially and 18.42% in the repeat, with no clear material sampled teaching/style downgrade found in the reviewed outputs. This supports continued evaluation, not a universal losslessness or latency guarantee. No round-two candidate is activated in production by this work.

## Question and comparison boundary

Can scene generation become faster than the already optimized `validated-reference` completion protocol while retaining the full explanatory task and narration?

The comparison is against new `r2-control` runs, not the slower original text-completion baseline. Every run uses `gpt-6-astra`, `high` thinking, the same three frozen lesson/narration fixtures, two scenes per topic, and `validated-reference` completion. The model still receives validation feedback and selects its final validated candidate; none of these probes removes the final review turn. No speech is regenerated for a variant.

The topics are RNA transcription (50.532792 s), binary search (51.833083 s), and the derivative of x² (49.604000 s). Whole animations, local word timings, pauses, scene order, and original audio remain part of delivery. Runtime compilation, narration constraints and lesson-plan validation remain enabled. Scene two receives its own scene one's evaluated final frame, so generated geometry and the corresponding inherited state legitimately differ between variants.

## Four isolated probes

| Run prefix | Mechanism | Information retained | Experimental limitation |
|---|---|---|---|
| `r2-timing` | The host prepends one deterministic `__narration` constant with audio ID, end mode, duration and full-word-ID timing accessors. The model writes the explanatory scene and timing expressions without copying the timing table. | Every original word ID and timestamp remains in the input; host data comes from the unchanged narration packet. | Exact data assembly does not force a fresh model generation to choose identical geometry, reasoning or motion. |
| `r2-catalog` | The initial prompt contains essential reference sections and an index. A bounded `read_reference` tool returns exact requested sections, including the full guide if requested. | The full guide remains available verbatim; lookups never validate or finish a scene. | Availability is not the same as the model reading or applying every relevant section; extra lookups cost provider turns. |
| `r2-table` | A reversible column/row representation replaces repeated keys in word-timing records. | Full IDs, text, timestamps, character ranges and unknown additional fields survive round trips; absent fields remain distinct from null. Other packet fields are unchanged. | A smaller representation can still change model comprehension, reasoning and output length. |
| `r2-authorfirst` | Whole original guide chapters are reordered so scene authoring, persistence, morphing, interactions, audio and boundaries appear before host integration. | The complete guide is retained, with exact chapter text rather than a summary or shortened authoring-only guide. | Order changes the prompt and may affect generation; preserving text does not establish equivalent model output. |

The timing prelude is assembled from raw model source for validation, and the assembled source is saved for playback. It is not added again when compiling that saved source. Newer runs retain both `.model-output.js` and runnable `.js`; model-authored bytes and host-prelude bytes must be distinguished. The prelude has compile/frame-equivalence tests against literal timing data and rejects duplicate or unknown word IDs and invalid timing. These tests establish the helper's behavior, not universal equivalence of regenerated animations.

The word-table codec passed exact encode → JSON transport → decode equality for all six original reference scene packets. Those packets fell from 104,558 to 83,741 bytes before the 383-byte explanatory prompt addition per scene. This isolated input-size result is not a latency result.

## Measurement definitions

`runnerSeconds` is the sum of recorded `AgentRunMetrics.elapsedMs` for both scene-generation tasks in a lesson, including all their provider turns and runtime validation. It excludes the separate editorial and speech stages, which are frozen for this experiment. It differs slightly from whole-run wall time, which also includes surrounding file operations and host checks. Summed times across concurrently executed topics describe total generation work, not the elapsed time of the complete batch.

Output tokens are summed from every provider turn, including repairs and reasoning where reported by the provider. Reasoning tokens are a subset and must not be added again. Calls include reference lookups and validation/repair turns. Validation counts and milliseconds refer to checks recorded inside the runner; additional harness checks also execute but are not included in that counter. A failed validation is a repaired candidate, not automatically a failed lesson.

Missing measurements are unknown (`null`), not zero. Only completed two-scene lessons enter a complete comparison. Provider time and cached-input usage vary across runs; this is an exploratory, small-sample comparison rather than a controlled estimate of guaranteed latency.

## Completed timing results

Seconds below are summed from raw scene metrics before rounding. Positive reduction means faster than the same-batch control. Each row contains three completed lessons, with two scenes each.

| Condition | RNA runner s | Binary runner s | Derivative runner s | Total runner s | Reduction vs control |
|---|---:|---:|---:|---:|---:|
| Initial control | 167.22 | 196.77 | 189.23 | 553.22 | — |
| Timing prelude | 154.85 | 105.54 | 180.99 | 441.38 | 20.22% |
| Catalog | 175.31 | 138.77 | 191.76 | 505.84 | 8.56% |
| Word table | 282.77 | 132.17 | 150.76 | 565.70 | −2.26% |
| Author-first | 194.03 | 183.83 | 130.01 | 507.87 | 8.20% |
| Repeat control | 203.67 | 264.11 | 155.17 | 622.94 | — |
| Repeat timing prelude | 176.10 | 177.43 | 154.68 | 508.21 | 18.42% |

The timing prelude saved 111.84 runner seconds initially and 114.74 seconds in the repeat batch. Pooling both observations per topic gives **949.59 s versus 1,176.16 s, a 19.26% reduction**. This is a pooled ratio, not a confidence interval or the average of topic percentages. There is only one repeat per condition/topic. Its direction is consistent at the batch level, but effect size varies materially by topic: derivative repeat is effectively tied (154.68 versus 155.17 s), while binary accounts for most of the savings in both batches.

The follow-up order was control → timing for RNA and derivative, and timing → control for binary, with overlap between topics. This partially balances order; it does not isolate provider load, cache state or all temporal effects. Initial candidates were generated after the initial controls.

Word-table encoding reduced input duplication but did not improve total generation time: the RNA run grew to 282.77 s despite no failed validation. Author-first was mixed: RNA slowed, binary modestly improved and derivative improved substantially. Its 8.20% total result has no repeat. Catalog's 8.56% timing reduction is not an acceptable winner because of the independent rendered-quality rejection.

## Token and validation detail

These totals include all provider turns and runner validations in each condition, including repaired candidates. Input and cache-read counts are presented separately as recorded, without claiming cache equivalence across conditions.

| Condition | Provider s | Calls | Input tokens | Cache-read tokens | Output tokens | Failed / all validations | Validation ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| Initial control | 552.90 | 14 | 102,330 | 200,192 | 25,878 | 2 / 14 | 212.50 |
| Timing prelude | 441.06 | 13 | 121,997 | 150,784 | 18,774 | 1 / 13 | 214.68 |
| Catalog | 505.51 | 24 | 106,356 | 251,136 | 21,762 | 1 / 13 | 218.61 |
| Word table | 565.34 | 13 | 97,251 | 172,672 | 25,298 | 0 / 13 | 269.14 |
| Author-first | 507.55 | 13 | 137,682 | 136,832 | 22,916 | 1 / 13 | 209.68 |
| Repeat control | 622.60 | 14 | 92,325 | 211,328 | 27,403 | 1 / 14 | 243.05 |
| Repeat timing prelude | 507.89 | 14 | 125,584 | 174,336 | 21,406 | 2 / 14 | 216.87 |

The initial timing candidate used 27.45% fewer output tokens than its control, but repairs and model reasoning also differed, so that reduction cannot all be attributed to copied timing literals. Its model-authored source totaled 29,716 bytes; the host added 14,142 bytes, yielding 43,858 runnable bytes. Initial control source totaled 37,658 bytes with no host prelude; separate `.model-output.js` files were not recorded for that earlier control. Comparing runnable byte counts alone would therefore misstate how much source the model wrote.

Catalog performed 11 reference lookups returning 81,141 text characters: RNA 3 / 22,008, binary 3 / 20,147, derivative 5 / 38,986. It increased total provider calls from 14 to 24. Lookups preserve access to the guide, but can spend turns retrieving it. The small measured validation cost—about 0.21–0.27 seconds for an entire three-topic condition—does not support removing validation as a meaningful speed optimization here.

| Run prefix | Topic | Output tokens | Calls | Failed / all validations | Validation ms |
|---|---|---:|---:|---:|---:|
| `r2-control` | RNA | 7,665 | 4 | 0 / 4 | 75.32 |
| `r2-control` | Binary | 9,091 | 5 | 1 / 5 | 71.68 |
| `r2-control` | Derivative | 9,122 | 5 | 1 / 5 | 65.50 |
| `r2-timing` | RNA | 6,165 | 4 | 0 / 4 | 79.44 |
| `r2-timing` | Binary | 4,252 | 4 | 0 / 4 | 62.35 |
| `r2-timing` | Derivative | 8,357 | 5 | 1 / 5 | 72.89 |
| `r2-catalog` | RNA | 7,208 | 7 | 0 / 4 | 79.60 |
| `r2-catalog` | Binary | 5,564 | 7 | 0 / 4 | 67.46 |
| `r2-catalog` | Derivative | 8,990 | 10 | 1 / 5 | 71.55 |
| `r2-table` | RNA | 12,639 | 5 | 0 / 5 | 88.45 |
| `r2-table` | Binary | 6,018 | 4 | 0 / 4 | 66.69 |
| `r2-table` | Derivative | 6,641 | 4 | 0 / 4 | 114.00 |
| `r2-authorfirst` | RNA | 8,144 | 4 | 0 / 4 | 79.33 |
| `r2-authorfirst` | Binary | 8,330 | 5 | 1 / 5 | 72.47 |
| `r2-authorfirst` | Derivative | 6,442 | 4 | 0 / 4 | 57.88 |
| `r2-control-repeat` | RNA | 8,481 | 4 | 0 / 4 | 82.91 |
| `r2-control-repeat` | Binary | 12,122 | 6 | 1 / 6 | 89.96 |
| `r2-control-repeat` | Derivative | 6,800 | 4 | 0 / 4 | 70.18 |
| `r2-timing-repeat` | RNA | 6,693 | 4 | 0 / 4 | 76.49 |
| `r2-timing-repeat` | Binary | 7,712 | 5 | 1 / 5 | 72.41 |
| `r2-timing-repeat` | Derivative | 7,001 | 5 | 1 / 5 | 67.96 |

## Visual and delivery evidence

The separate [independent visual review](scene-speed-round2-visual-review.md) compares actual CanvasRenderer contact sheets and selected native frames with the same-topic controls and the user's approved explanatory style. Its findings are independent of generation speed. Sampling is not continuous visual inspection, and successful playback is not proof of exact acoustic alignment.

- **Timing prelude:** no clear material sampled teaching/style downgrade was found in the initial three lessons. Dense derivative inspection showed a longer local formula transition than the control, resolving to a clean result while the contribution diagrams retained the argument. Keep the candidate eligible on this evidence; do not label the method universally lossless.
- **Catalog:** reject the generated candidate unchanged. Derivative normalization fractions persistently crowd/overlap at 30.2 s, 36.6 s and the 49.6 s final hold, obscuring the central division-by-h comparison. Mathematical source validity and access to the complete documentation do not cure this rendered readability defect.
- **Word table:** no clear material sampled teaching/composition downgrade was found, but derivative transition duration and some delivery checks remain unverified. Its timing result must separately justify adoption.
- **Author-first:** the follow-up image review found no clear material sampled teaching/composition downgrade. The derivative's bars approach fraction denominators but do not create catalog's adjacent-row collisions. It remains provisionally eligible within the review's sampling limits.

All six repeat contact sheets and selected native frames were subsequently reviewed. No clear material sampled teaching/composition downgrade was found. The dense paired derivative captures from 42.4–45.2 s at 0.2 s intervals show strongest formula overlap at 43.0–43.4 s, residual ghosting at 43.6 s and clean results by 43.8–44.0 s in both control and timing repeat. The timing candidate is not visibly longer or worse in this window, and its two x contributions remain readable. It remains eligible on that bounded evidence. Some other transitions remain sparsely sampled, including the binary repeat's intermediate N/2 state; the frozen plan does not require retaining a static N/2 row at the final hold.

The [round-two playback ledger](../data/scene-speed/round2-playback-checks.json) records ten full, normal-speed, audio-enabled WebGPU completions: all three initial controls, all six initial/repeat timing candidates, and author-first derivative. It records no new browser warnings/errors after 13:50 UTC. This document inspected that ledger; it does not turn the lead's playback checks into independent listening, frame-by-frame assessment or exact acoustic synchronization proof. No full-playback conclusion is asserted for the remaining author-first, catalog, table or repeat-control lessons.

## Input consistency and provenance

The report independently rechecked the saved lesson JSON hashes, narration-package JSON hashes and all six WAV hashes against `fixtures/*/frozen.json`. Every one of the 42 round-two `.input.json` scene records exactly matched its frozen narration scene, including audio metadata, utterances, words, sentences and pauses. The fixture hashes also match all round-two result records. Planning and generated inherited state are retained separately from narration; inherited frames are expected to differ when prior generated scenes differ.

| Topic | Frozen lesson SHA-256 | Frozen narration-package SHA-256 |
|---|---|---|
| RNA | `4a5f71680fe0e73447ae4638842a8104bc30305553c2e2339bca38f9ca9730e8` | `a6295aadaf2ef36f646e3d379126e3674beca5d924777828cd4d9eef66be0d0a` |
| Binary | `d8d412a0935baa28c0556471f8e40dbf43bd5c974e93570ca2a18ce57cc1957b` | `5b7fca58e8df3ed05764331f53934d931d765101caf306b84be6ee83a9f33ecb` |
| Derivative | `15b90160317d969bf92217ef75873432b9bade89ab7ae719337f9d9a7e6b0610` | `7d7285447b06277d278bc9e132f616ec7c37e29bb41d30b6748255153d2a6af1` |

The initial `r2-control` and `r2-timing` results predate `implementationHash` recording. Their saved prompts, inputs, metrics and runnable source remain available, but those runs cannot be retroactively presented as having the same implementation fingerprint as later runs. Catalog/table record `e3e7eb4a283a845e498f7e92672196326eafc3de6d46231929d262837f0dfda9`; author-first and repeats record `f11a2b73ecb0e0d616c5737a9a4fe16a5b83d067cf0708a7e5d6ebe882ad2781`. The harness now refuses reuse when the implementation hash changes or is absent, requiring a fresh variant name. The hash covers the benchmark harness, runtime, timing prelude, catalog, codec, craft prompt and reference guide; it is not a fingerprint of every dependency or provider deployment.

Artifacts live under [the saved run directory](../data/scene-speed/runs/): `result.json`, `scene-N.metrics.json`, prompts, original inputs, transmitted inputs where recorded, model source where recorded, and runnable source. The [timing RNA run](../data/scene-speed/runs/r2-timing-rna/), [timing repeat RNA run](../data/scene-speed/runs/r2-timing-repeat-rna/), and [initial control RNA run](../data/scene-speed/runs/r2-control-rna/) illustrate the directory convention; binary and derivative use the corresponding topic suffixes. The [local replay gallery](http://127.0.0.1:5197/benchmark.html?run=r2-timing-rna) provides native run/scene controls and 0/10/25/50/75/90/100% samples using the actual saved renderer output and narration. It requires the local servers below. Screenshots are in `C:/Users/samue/Stuff/3yellow3white/data/scene-speed-frames/`, including dense derivative checks. No model source or credentials are reproduced in this report.

## Reproduction recipe

From the experiment repository root, use a fresh lowercase variant name for new generation. These commands preserve the same model/thinking configuration and frozen narration; choose each of `rna`, `binary`, and `derivative` in turn. The first command is the optimized control and the second is the timing candidate:

```sh
bun backend/bench/scene-speed.ts run r3-control gpt-6-astra validated-reference full rna standard
bun backend/bench/scene-speed.ts run r3-timing gpt-6-astra validated-reference full rna timing-prelude
```

The positional suffix is `REFERENCE_MODE TOPIC CODE_PROFILE`. The other isolated recipes are `catalog rna standard`, `full rna word-table`, and `author-first rna standard`, each with its own new variant name. Set `AGENT_THINKING=high` to match these results. Do not reuse an existing completed or incomplete variant directory for a changed implementation. The combined `timing-table` profile is supported by the harness but was not one of these four isolated round-two probes.

For replay only, start `bun backend/bench/scene-speed.ts serve` from the repository root (read-only assets on loopback port 8082). From `shared/animlib`, start `npm run dev -- --port 5197`, then open the gallery link above. `bun backend/bench/report.ts` regenerates the local summary JSON/CSV from saved metrics; it does not make model calls. The reported tables were computed from unrounded recorded metrics, so totals can differ slightly from a sum of already rounded summary cells.

## Verification and activation boundary

The full backend test log, `data/scene-speed/round2-backend-tests.log`, records **161 passed, 6 failed, 732 assertions across 18 files**. The six failures were previously identified baseline failures; the suite is not wholly green:

1. `the video pipeline preserves narration audio IDs and reuses completed script, speech and scenes`
2. `scene one streams before later TTS finishes and scene two receives its evaluated end-state`
3. `existing saved Markdown videos resume without a new planning call` — timed out after 5000 ms
4. `guidance production example is accepted by the actual parser`
5. `coalesces submissions and measures offsets from full audio including trailing silence`
6. `HTTP interfaces share one user, validate input and serve committed assets`

Backend strict typecheck and the explicit benchmark strict typecheck passed, as reported by the implementing agents. Focused coverage includes timing compilation/frame equivalence, frozen-accessor behavior, reversible word-table encoding and rejection of malformed metadata, exact reference-section retrieval, and completion-protocol preservation. These technical checks supplement the separate rendered-quality review.

A final focused run reported **54 passed, 0 failed, 296 assertions**. `git diff --check` also passed. This focused result does not erase the six failures in the separate full-suite log.

All round-two mechanisms remain experimental. This work does not activate them in production, change the production model, remove validation or alter narration. The timing prelude is the best supported follow-up candidate here because its batch-level speed reduction repeated and its inspected teaching/style evidence remained eligible. Author-first merits further controlled repeats; table lacks a total speed gain; catalog's saved derivative output fails the quality gate. The deterministic preservation guarantees apply to host data transformations, not to every future generated animation.
