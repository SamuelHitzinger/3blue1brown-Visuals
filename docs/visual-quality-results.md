# Visual quality evaluation — 2026-10-13

Status: local implementation and two integrated content-pipeline trials completed; final media checks recorded below. Further graph/reference/repeat trials were not launched before the requested wrap-up. Local branch `codex/visualization-quality`, based on main `90e8a8d`. No push authorized.

## Method

Every generation starts with a fresh request/UUID through the production lesson planner, editorial review, subtitle timing, every planned scene, compiler validation, author inspection/preview, mandatory native render/review and normal repairs. The runner does not seed a plan or scene or edit generated source. HTTP/storage/thumbnail delivery and encoded export are outside this content-pipeline boundary and are checked separately where noted.

Trials use gpt-6-astra/high through the existing subscription provider, host timing, validated-reference output, author previews, unchanged 50-round production recovery and a 35-minute experiment deadline. Source/runtime/prompt/input hashes are frozen. Effective task prompts, images, tool inputs/results and usage metrics are captured locally; final provider message bodies and injected tool schemas are not captured. Counts below are logical provider calls, not network retries; reasoning tokens are a subset of output tokens.

The user's `showcase.mp4` supplies the visual reference: the peptide section develops connected local coils, packs the same colored regions, then holds the compact whole. It establishes a quality direction, not evidence that the production pipeline previously generated that example. Source frames are reference evidence only, never output textures.

## Reproducing a trial

Install workspace dependencies and run `npm run build`. Use the existing authenticated agent setup and set `SCENE_PREVIEW_CHROMIUM` to the local Chromium executable. Freeze a new label once, then run the same command without `--freeze`:

```sh
bun --env-file backend/.env.local scripts/visual-quality-trial.ts --label my-eval --case polypeptide-packing --freeze
bun --env-file backend/.env.local scripts/visual-quality-trial.ts --label my-eval --case polypeptide-packing
```

Each execution creates a fresh UUID and complete content-pipeline attempt. The runner fixes model/settings described above and fails if captured source, runtime, inputs or Chromium change. `--dry-run` verifies an existing snapshot without inference. Repeat `--reference-image PATH` in the same order on freeze and execution for image probes; use a separate label/snapshot for different references. `--variant-dir DIRECTORY` permits only paired `guidance.md`/`story-review.md` planning replacements. Raw prompts, usage, generated source and native evidence remain under ignored `data/visual-quality-eval`; encoded and interactive checks are separate.

## Initial paired experiment

The planning-only candidate distinguishes visible multipart organization from local contact geometry and carries those requirements through existing plan fields. All other captured source/settings remained identical.

| Variant / case | Full delivery | Time | Calls | Input / output tokens | Observed result |
| --- | --- | ---: | ---: | ---: | --- |
| Baseline / enzyme | Yes, 39.467 s, 87 words | 747.6 s | 10 | 175,808 / 17,822 | Connected folded chain with a domain-formed cleft and spatial fit. Native approval alone omitted the seated hold. |
| Planning / enzyme | Yes, 36.934 s, 86 words | 679.9 s | 11 | 165,652 / 17,030 | More visible winding; a separate pocket plate weakens integration with the surrounding fold. No clear overall win. Dense blocked-contact proof is readable. |
| Baseline / peptide | No: second scene timed out | 2,103.7 s | 27 | 3,872,312 / 47,758 | Genuine persistent 3D packing; repaired connector collision. An unsupported planned toggle transition led to an inert-control repair. Only scene one delivered. |
| Planning / peptide | Yes, 79.167 s, 178 words | 1,348.8 s | 20 | 3,749,998 / 28,805 | Connected colored coils, pixel-identical handoff, spatial packing and two normal label repairs. Dense export revealed an additional moving-label overlap missed by native samples: readability needs revision. |

Run IDs, in the same order: `ad7947c5-205c-47c2-9b2b-8eb7cc5c5c6e`, `e3dbb956-d32a-464a-8753-b4070bb59fb4`, `3f17923a-52f0-4251-a564-03b9c735a45b`, `9c87c2d2-30f6-49ee-be57-48a691f5e276`. Full receipts and raw evidence remain under ignored `data/visual-quality-eval/runs`.

The peptide candidate's final native source is `af495d5f1a934c1a3393eb57217a61bf7841e97a2c403879ebb4875c4c0f4e54`. Its B label overlaps the rotation hint at absolute 39.500 s (local 2.433 s), between native samples. No generated source was manually fixed. The schematic is not proven contour-length preserving; source inspection found one connector about 4.5% shorter in its packed state despite a comment claiming conservation.

## Pipeline changes

- Preserve source images and document metadata through scene authoring and all review/repair paths. Existing production flow passed them only to planning.
- Replace dense inherited mesh arrays in model prompts with exact, read-only geometry references, retaining the canonical compiler state and every object's metadata. Prior approved source provides construction context, never overrides evaluated state. The original second-scene packets were about 1.2 MB each.
- Reserve some native samples for settled visual outcomes and an object-action interior, within the existing 12-frame budget. Sparse images still cannot prove continuous motion.
- Clarify discrete widget state versus authored animation. A toggle/select does not supply elapsed time since input or restart the timeline. Optional drag controls must use supported movement/attachment/connection dependencies; shared calculated values or coordinated deformation need a widget parameter. Explicitly requested gestures remain requirements.

## Media evidence and limits

The planning enzyme and peptide short proofs exported cold with unchanged sources/compiler and the default 200 ms execution limit. They contain 180 frames each at 1280×720/30 fps, silent video plus caption tracks. Independent review inspected all frames in ordered sheets and selected full-size frames. Peptide failed the dense readability check above; its full export is intentionally not presented as approved.

The baseline enzyme cold export failed with `SceneCompileError: interrupted`. An isolated three-call diagnostic under the same default limit failed cold and passed on two warm calls with identical compiled hashes. A subsequent unchanged-source export in the same warmed process produced a six-second 1280×720/30 fps docking proof. Sixty ordered samples and the full-size seated hold show readable docking into the connected fold; the rejected substrate lies outside this proof. Warm diagnostics do not establish cold-host reliability, and no production execution limit was raised.

Initial samples do not establish a universal quality gain. Integrated results and verification limits follow below.

## Verification before integrated trials

- Backend: 318 tests, 2,060 assertions passed; backend type checking passed.
- Animation library: 1,064 tests across 96 files passed; type checking passed.
- Frontend: 74 tests and production build passed. Repository build passed. Generated frontend/site files were restored after validation; they are outside this change.
- Evaluation harness: four tests / 22 assertions and standalone strict TypeScript checking passed.
- Linux deployment configuration, release-stream and image-cleanup tests passed under WSL: 10, 5 and 13 tests respectively. Native Windows attempts failed on POSIX path/permission/fcntl assumptions; no production changes were made for those platform differences.
- All three release scripts pass Bash syntax checking after read-only normalization to Linux checkout line endings. ShellCheck is unavailable in the local Ubuntu environment. Demo build also passed. Direct isolated Docker builds and the shipped native/render smoke scripts passed. HTTP/assets, simulated jobs/audio, nonroot/read-only operation, graceful restart, crash recovery, recreation, and persistence passed using the equivalent explicit PowerShell lifecycle sequence; scoped containers/networks were removed. Release-archive packaging and Linux host bind-mount ownership semantics were not exercised. WSL Docker integration is unavailable; the rejected socket-mounted helper was not used.
- Independent task reviews approved reference/evidence flow, bounded review sampling, geometry lookup and generator integration. Full-pipeline behavior is still being measured.

Integrated source is frozen at 2,482 captured files. Plain snapshot SHA-256: `06a4fd46795d244a9e0e71fe0856cae01ae8330f2b51968ed76a71541ee787b6`; source-image snapshot: `b37e974ca7fa6f7db4a0af5617571a080978d13adfef51e1305c2d1326e1cf7d`. Both use promoted production prompts, without variant substitution. The image probe receives ordered source frames at 51.5 and 56 seconds; their exact bytes and metadata are frozen separately.

## Integrated revision 1: failed interaction contracts

Both fresh runs were externally terminated after native and independent review confirmed that their approved optional drag dependencies exceeded the current API. These are failed/partial experiments, not successful full deliveries. Exact owned processes and Chromium descendants were stopped; original running snapshots and separate termination receipts were retained. Final audit found no frozen-source mismatches.

| Case / run | Delivered | Time before stop | Known calls / input / output | Finding |
| --- | --- | ---: | --- | --- |
| Peptide / `6ad572a9-1727-4a35-958e-b8f7f0b82633` | 1 of 2 scenes | 24m 41s | 22 / 501,839 / 36,373 | Genuine 3D packing and pixel-identical model handoff; packed B/C labels obscured. Independent C drag could disconnect the chain instead of driving coordinated motion. |
| Kinetics / `4f85c6d2-1ad0-4c1b-a844-3103c2b4c218` | 0 of 1 scenes | 24m 22s | 25 / 478,665 / 36,188 | Appropriate readable 2D rate graph. Drag probe did not drive rate/readouts. First repair changed comments only and was correctly rejected again. |

Each run has one interrupted task with unknown usage; recorded totals are lower bounds. Peptide scene-two author input was 52,413 bytes, with four successful exact inherited-geometry lookups. Earlier trials used roughly 1.2 MB packets; this is an observed reduction across different generated scenes, not a controlled same-packet speed benchmark.

Root cause: reactive bindings accept slider handles and scene time, not live drag coordinates. Built-in attachment/endpoint connections cannot express these nonlinear rate calculations or coordinated curved-chain deformation. The fresh revision changes only two prompt preference clauses so optional controls fit that boundary; it preserves explicit gestures, planned effects, and nonblocking editorial feasibility warnings. Existing label/path readability guidance is retained without additional prose.

## Integrated revision 2: completed content pipeline

Fresh peptide run `6a6fec60-8e81-4420-9ace-41ba104d3b2e` and kinetics run `190c022e-8830-434c-8855-1613c47ea489` started after the revised prompts and completed demo build were frozen. Plain snapshot: `506a7113c0ba857994616bdb7d2e0621490b3ca581471ee5a5685f1809a0f779`; reference snapshot: `f7de4ed3356168d92460c96f38516f704fac3f85a2c8f9662344b42128959148`. Each captures 2,527 files; final audits found zero mismatches and no active trial processes.

| Case | Full delivery | Time | Calls | Input / output tokens | Result |
| --- | --- | ---: | ---: | ---: | --- |
| Kinetics | 39.467 s, 84 words | 503.0 s | 9 | 166,321 / 13,332 | Correct 2D curve, calibrated occupancy strip, half-maximum correspondence; supported shared concentration slider. Native attempt 0 approved, no repair. |
| Peptide | 79.1 s, 175 words, 2 scenes | 1,029.3 s | 20 | 401,668 / 27,161 | Same connected 3D coils carried into genuine packing; both native attempt 0 approved, no repair. Entire scene boundary pixel-identical at 1280×720 and 960×720. |

All requested scene-count/duration/word/native-coverage targets passed. No task metrics are missing. Kinetics cache-read/reasoning tokens: 191,488 / 3,299; peptide: 803,968 / 9,503. Reasoning is included in output tokens. Both authors avoided the earlier validation-error loops. Peptide scene-two input was 50,438 bytes and used nine exact geometry lookups.

Independent native/source review passes dimensionality, explanation, sampled readability and continuity. Protein presentation remains modest: the final bundle is narrow and hides much of its rear helix. This is not evidence of general showcase-level complexity. The lower observed input volume and completed interaction contracts demonstrate the bounded pipeline improvements; different generated plans prevent attributing all timing/quality differences to one change.

Saddle transfer, full-pipeline reference-image forwarding probe, and fresh same-request repeat remain unrun. Reference forwarding is covered by focused tests, not a completed image-input generation trial. All new generation stopped at wrap-up. Current examples therefore support local review, not a broad quality guarantee.

Final prompt-dependent regression check: 3 tests / 4 assertions passed after the optional-control wording changes. Existing full backend, frontend and animation-library checks above remain applicable; no production source changed afterward.


## Reviewable demos and interaction evidence

The unchanged final sources exported at the default compiler limit: peptide packing at absolute 38–46 seconds (240 frames) and kinetics at 18–24 seconds (180 frames), both 1280×720/30 fps, silent, with embedded captions and SRT/VTT sidecars. Independent review inspected all ordered frames in both windows plus a full-size packing midpoint; no new continuity/readability defect was found. Peptide motion begins at 38.222 s, finishes at 45.333 s, and holds within the proof. These windows do not certify every frame of the full lessons.

Real browser checks used the existing production demo player and unchanged scene sources, without raised limits. Kinetics slider synchronized the graph marker, occupancy and numeric values while paused. Peptide packing values 0/0.5/1 moved all coils and connector endpoints coherently; manual and automatic repeated seeks reproduced exact frames/pixels. A geometry-hit-confirmed pointer drag changed the orbit camera. The initial unsuccessful edge-pixel orbit attempt is retained separately from the successful rerun.

Exact native PNGs and proof videos are copied under ignored `data/visual-quality-eval/demos`, with source/hash receipts. Raw browser evidence is under the corresponding run's `browser-evidence-verified` directory. No generated source was manually polished. The implementation and demonstrations remain on the local branch; nothing was pushed. Native and dense sampled evidence support a bounded improvement, while the modest final protein framing and unrun transfer/reference/repeat cases remain limits.


Full native exports also completed at unchanged limits: `demos/protein-full-79s.mp4` contains 2,373 frames / 79.1 s; `demos/kinetics-full-39s.mp4` contains 1,185 frames / 39.5 s (39.467 s source duration quantized to 30 fps). Both are silent H.264 at 1280×720 with embedded captions and SRT/VTT sidecars. MP4 SHA-256 values: protein `b1b6d1966713781c56153077c3d0311e10bff239b28e60d560638229510b0184`; kinetics `586bcfa9b144c7f4abc614939daa26bd7bac8a9518b2da327bf83c70856ae3a5`.

Both full MP4s decoded successfully. Independent review inspected ordered 1 fps progression across both films and every frame of the 35.1–36.1 s peptide handoff, in addition to the dense operation proofs. No new defect was observed; this is not an every-frame full-film audit. The final independent receipt is `data/visual-quality-eval/integrated-v2-final-independent-review.json`. All owned review browsers/servers were closed.
