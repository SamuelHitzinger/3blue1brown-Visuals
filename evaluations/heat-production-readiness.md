# Heat lecture-note transfer: production readiness

Read-only reconciliation, 2026-10-06. No source changes, audio work, or rendering. Existing media was decoded on CPU to verify its metadata. PCA's current 4K render was left undisturbed.

## Decision

The heat film is ready for a **silent production-resolution validation render**, subject to a short real 60 fps clock check before committing to the full job. No material mathematical or visual redesign is justified by the reviewed evidence. The material shifted-sine pacing defect and the later typography/separator defect are already closed. The remaining required evidence is a full high-resolution encode of the current source, inspected through transitions and at normal speed.

This is a bounded lecture-note transfer example, not proof of reliable generation for arbitrary notes. The input is the project's original deliberately incomplete `examples/heat/notes.md`, not an externally supplied real lecture. Its N3 explicitly omits the frequency-squared bridge; the film fills that gap and solves the finite profile specified in N4.

## What is already closed

| Finding or requirement | Current evidence | Readiness consequence |
| --- | --- | --- |
| Shifted-sine setup took almost 18 seconds; completed stacked comparison survived only about a quarter second | `heat-film-review-1.md` identified this in v1. `v2-timing-revision.md` and actual `output/heat-v2/renderer-proof.json` record setup complete at 223.467 s, projection complete at 240.867 s, stacks complete at 245.000 s and held for 7.533 s. `global-craft-review-v6-v2.md` independently observes completed stacks at 245, 247, 250 and 252.3 s and closes the defect. | Preserve the four measured anchors and caps. Do not redo this pacing repair. |
| Unequal mathematical body sizes made simple symbols dwarf fractions | Current `HeatFilm.equation()` scales all terms from the same x-body reference, then applies a whole-row width limit. `heat-typography-review.md` inspected real 1080p mechanism and local-balance endpoints and found clear formula bands and margins. | Preserve the common scale. Full-film typography integration still needs inspection. |
| Substitution δ=nh/R could run into the following limit as an ambiguous equality chain | The current source includes an explicit semicolon. The typography review's separator follow-up independently closed it in an actual 1080p endpoint. | No further separator fix needed. |
| Broken local secant/spacing, periodic seam, missing geometric identity, operator scaling, stale ring state | The first actual film review reports moving/shrinking secants, a shrinking stencil on a fixed curve, a 1.5-cycle seam counterexample, symmetric triangle and height stacking, chord/arc limit, truthful frequency-squared comparison, scaled operator, all-row stencil additivity, and matching ring/graph evolution. | These mechanisms are implemented and sampled. Do not treat old planning language as current defects. |
| Global/local cue confusion and prematurely built shared tracker targets | Current scheduler subtracts beat start from global cue time; action callbacks build animations lazily. Existing focused clock regression verifies the 3 s / 5 s split and independent τ=0.125 then τ=5 targets. | Preserve these repairs. The clock test is a simulated scheduler test, not a substitute for encoded-frame verification. |

The independent global craft review found no new material heat mathematical or central-legibility blocker. It explicitly classified the dim average-label background rectangle as cosmetic. Early ring exchange arrows are less prominent than the linked graph, and some formulas arrive complete before being unpacked. Those are optional emphasis improvements, not grounds for a broad rewrite before the missing production/playback evidence.

## Notes, source and audit reconciliation

The notes require uniform insulated ring assumptions, periodic temperature and slope, conserved average, the missing n² derivation, the exact finite profile `20 + 6 cos θ + 2 sin 4θ`, and predictions at τ=1/8 and long time. The audit maps these to explicit beats. The gap-repair chain is local slope → flux balance → second difference → shifted-sine geometry → chord/arc limit → spatial n²/R² factor → exponential decay. Superposition is demonstrated with the same numerical stencil on two components and their sum. Arbitrary-profile Fourier completeness and coefficient recovery are explicitly outside scope.

The opening statements in `explanation-audit.md`, `render-check.md`, and the film contract's status field are stale: they still describe a smoke-only or production-review-pending stage. Later actual-film and global reviews supersede them. Their reasoning/coverage ledger remains useful, but they should not be quoted as current render status.

Current `examples/heat/scene.py` SHA256: `4e7a41f5fd2df3367469d2ab97dffb3da60428d9caf0da259c9012a549076a05`.

Compared with frozen `output/heat-v2/scene-v2.py` (`7a5b7cf8b102047658dbc211d1e33b3f9ebe37629f2cac5ce1a301b0f71c5ab3`), only two source changes remain to integrate in a full film: common equation body scale and the separator. There is no intervening mechanism or timing rewrite to re-audit from scratch. Current film contract validation passes and every narration string matches the existing timeline.

## Exact existing clock and media

Use `output/heat-v2/timeline.json`, SHA256 `4dc9d25d529fb909262ad18580fa6847b67ce5bcaab5a52065309705d2936b5f`.

- Duration: **626.3365 seconds** (10 min 26.3365 s), 19 beats.
- Existing measured alignment: 22 matched cues, zero unmatched cues, no alignment warnings. Every beat also has recorded full-sentence phrase intervals; shifted-waves already uses four exact sentence anchors. No synthesis, phonemization, or timing promotion is required for the current source.
- At 60 fps, cumulative target is **37,580 frames**, 626.333333 s. This is 0.003167 s shorter than measured duration by ordinary frame quantization.
- At 15 fps, target is **9,395 frames**, 626.333333 s.

Actual `output/heat-v2/film.mp4` SHA256: `881b61f2683b06436d66caba2732a55f623aa98b292a00ff940b23e7264d25f2`. Independent complete video decode found **9,395 H.264 frames**, 854×480. First PTS is 0; final PTS is 626.266341 s. The average-rate rational is `1924096/128273` (approximately 15 fps), with one or more slightly shortened intervals: minimum 0.066341146 s, maximum 0.066666667 s. Report this as the actual old encode, not exact uniform 15 fps.

The **626.4 s container duration includes AAC audio** and is not an extra encoded video frame. The old render-report's duration difference is therefore not evidence of a one-frame geometry overrun. Its `visual_review: pending` field is stale relative to the subsequent independent reviews.

## Renderer and frame-clock risk

The verified production backend is **Cairo**, confirmed by the actual v2 render log (`cairo_renderer.py`) and its 72 animation/wait operations. `HeatFilm` is a `ThreeDScene`; the opening briefly tilts the physical ring and then returns to planar geometry. Its camera setup and move_camera calls are authored for this verified path. An OpenGL port would introduce compatibility work and is unnecessary for this mostly 2D film.

The beat scheduler already rounds cumulative targets, reads actual `renderer.time`, and fills remaining time with nonfrozen waits. Installed Manim 0.21.0 still generates playback samples with floating-stop `np.arange(0, run_time, 1/fps)`, which can produce an extra sample for some nominal integer-frame durations. **Cairo advances its clock when each frame is written**, so this is not the hidden OpenGL clock/encoded-count divergence repaired in PCA. The scheduler compensates at subsequent boundaries, and the old full video has the correct cumulative count. A last-action boundary can still differ by one frame; the 15 fps mock regression does not establish the new 60 fps encode.

Before a long render, use a disposable silent Cairo probe with repeated fractional/capped operations and holds at 60 fps, checking actual encoded frames against cumulative targets. If it exposes a mismatch, propose a narrow HeatFilm integer-frame progression override, preserving skipped-animation semantics, with a real 15/60 fps regression. **Do not preemptively port PCA's OpenGL-only override or refactor the renderer.** No frame-clock source patch is currently evidenced as necessary.

Also note that the heat `renderer-proof.json` field named `duration` is assigned `target_seconds`, not decoded duration. Keep it as requested-clock evidence; obtain actual clock and frame count separately.

## Silent high-resolution procedure

1. After the current PCA render releases resources, create a fresh output directory such as `output/heat-visual-master-v1`. Freeze current scene, film contract, notes, relevant studio helpers and dependency lockfile there; record hashes. Copy the existing timeline unchanged into that directory. This avoids overwriting old media or its renderer-proof file: the heat scene writes that proof beside the timeline.
2. Set `EXPLANATION_TIMELINE` to the copied timeline, output-local `EXPLANATION_MATH_CACHE` and `MPLCONFIGDIR`, and the known ffmpeg path. Unset `HEAT_FAST`. Set `PYTHONPATH` to the frozen helper root. Do not provide or process narration audio.
3. Run the real 60 fps clock probe. Then render the full **HeatFilm**, not HeatMechanism: `python -m manim render <frozen-scene.py> HeatFilm --renderer cairo --write_to_movie --disable_caching -qh --media_dir <fresh-media-dir>`. `-qh` is native 1920×1080 at 60 fps. For the same supersampled delivery standard as PCA, use `-qk` (3840×2160 at 60 fps), then Lanczos-downsample once to 1920×1080. Cairo's cost at 4K/60 has not been benchmarked here; do not infer runtime from the 480p draft.
4. Bypass the current `studio render` command for this visual-only job: it requires narration.wav, reads that audio, and muxes/normalizes it. The direct Manim scene has no add_sound call. Deliver the resulting silent video, or downsample with `-an -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -movflags +faststart`; no audio pass is needed.
5. Decode the complete native and delivery files. Require one video stream, no audio stream, the requested dimensions, 60 fps, 37,580 frames, and uniform 1/60 s PTS intervals. Preserve diagnostics if any assertion fails; do not hide timing differences with -shortest, padding, or speed changes.
6. Inspect the current equation scale in the whole film and densely sample meaningful transitions: ring→graph (0–26 s), local balance (106–222 s), the corrected sine stack (222–253 s), chord/arc and n² bridge (253–327 s), exponential refinement (365–414 s), stencil sum and its cleanup (444–514 s), and linked final prediction/radius comparison (514–626 s). Check clear reading holds and shared ring/graph state. Give the independent reviewer the final hash and exact media, not only the frozen source.
7. Check normal-speed visual playback and final resolution. This demonstrates the complete lecture-note-to-visual-film result within the declared finite-profile scope. Audio/narration evaluation remains explicitly deferred under the user's current instruction; do not let that deferred modality block the silent visual deliverable or describe it as completed.

## Bounded follow-ups only

No production-source patch is proposed before the clock probe and full-resolution inspection. A small documentation/status reconciliation is warranted after the actual render, so smoke-era status does not conflict with the newer evidence. If a new native collision or action/reading imbalance appears, fix that exact sequence and review its encoded transition; do not repeat already closed fixes or add decorative 3D motion.


## Actual 60 fps Cairo clock probe — completed

2026-10-06. The requested bounded runtime gate now **passes**. A full silent heat validation render can proceed with the current Cairo clock; no production clock patch or OpenGL port is supported by this evidence.

Probe: `.runtime/heat-clock-probe/clock_probe.py`, subclassing the unmodified frozen current `HeatFilm` from `heat_source.py`. The source is byte-identical to `examples/heat/scene.py`, SHA-256 `4e7a41f5fd2df3367469d2ab97dffb3da60428d9caf0da259c9012a549076a05`. The subclass replaces only `construct` with a moving-dot test and wraps `play` for logging; it does not change `beat`, `wait`, the frame progression, renderer, or clock arithmetic.

The six deliberately fractional beat durations are .837, .913, 1.123, .707, .631 and .789 seconds, totaling 5 seconds. Operations exercise weighted scheduling, a global cue offset, four explicit anchors, action caps, nested play durations split .31/.27/.42, and nonfrozen holds. Probe cue metadata is explicitly synthetic and exists solely to execute the scheduler branches; it is not real narration or measured-alignment evidence. No audio was generated or processed.

Actual command: `.venv/Scripts/python.exe -m manim --renderer cairo -qh --fps 60 --write_to_movie --disable_caching --media_dir .runtime/heat-clock-probe/media60 .runtime/heat-clock-probe/clock_probe.py HeatClockProbe`. `PYTHONPATH` includes the workspace and probe directory; `EXPLANATION_TIMELINE` points to the probe's `timeline.json`; `HEAT_FAST` is unset. Math/MPL cache paths are probe-local. Rendering exited 0.

| Beat endpoint | Rounded cumulative target | Actual renderer frame count |
|---|---:|---:|
| .837 s | 50 | 50 |
| 1.750 s | 105 | 105 |
| 2.873 s | 172 | 172 |
| 3.580 s | 215 | 215 |
| 4.211 s | 253 | 253 |
| 5.000 s | 300 | 300 |

The first nested action received 11 nominal frames but its three fractional plays wrote 12; later scheduling compensated from actual `renderer.time`. The capped four-anchor beat also recorded positive completed holds of 2, 9, 8 and 14 frames. Thus the probe actually exercised rounding and hold correction rather than merely choosing already-integral action times.

Full PyAV decode of `media60/videos/clock_probe/1080p60/HeatClockProbe.mp4`:

- 1920×1080, average rate 60/1, **300 reported and decoded frames**, duration **5.000000 seconds**.
- First PTS 0; last PTS 4.983333333333333. Every one of 299 adjacent intervals equals 1/60 second within 1e-9.
- Final actual `renderer.time` 4.999999999999988 seconds, ordinary floating-point error from 5.0, agreeing with the encoded 300 frames.
- No audio streams. Film SHA-256 `332b02eef789ad12b673c215278e15f72bb02594d2c795de462f6c6a1616cecf`.
- Detailed action/boundary evidence: `probe-60-state.json`; decoded evidence: `decode60.json`; log: `render60.log`.

No 15 fps fallback was needed because 60 fps passed. This short runtime check does not prove all timings in the full 626-second film or establish visual quality. The full silent encode must still be decoded against **37,580 frames**, 60 fps and uniform timestamps. Its mechanism/transition and normal-speed visual review remain separate requirements. No production source was modified by this probe.
