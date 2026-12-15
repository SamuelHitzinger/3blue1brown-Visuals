# Heat renderer proof — silent smoke

2026-10-06. Author check only; no quality certification.

## Actual artifacts

- `scene.py`: `HeatFilm`, complete 19-beat implementation; `HeatMechanism`, focused central prototype using the same methods.
- `media/videos/scene/480p15/HeatFilm.mp4`: latest full silent geometry smoke, 480p15, approximately 18.999 seconds. `HEAT_FAST=1` deliberately compresses each beat to one second.
- `full-render.log`: latest successful Manim run, 60 animation/wait operations.
- `central-final-smoke.jpg`: inspected latest frames near 4.35, 7.25, 7.85, 8.55, 8.95, 13.8 seconds.
- `transfer-mechanisms.jpg`: earlier smoke samples showing seam mismatch, slope, chord limit, stencil additivity, and radius comparison. Latest source retains these mechanisms and further refines the identity/spacing proof.
- `renderer-proof.json`: final tau=5; first ring segment actual and computed color both `#9F9EAE`; quality certification explicitly false.

The initial focused prototype rendered successfully but exposed leftover scene children. Recursive removal fixed those overlaps. Subsequent frame inspection found cramped triangle labels and a clipped mean label; positions were corrected. A mathematical-label parse error was fixed before the successful full smoke.

## What the latest source actually does

The opening uses a 3D camera on the physical ring, then settles into a planar coordinate view. Copied colored arc pieces unwrap into a line and become the graph's temperature samples. The same numerical field drives the ring and its live graph.

The central proof occupies the frame: moving secant; two edge fluxes; peak/valley/straight-slope comparison; shrinking spacing on a fixed parabola; symmetric unit-circle vectors with a labeled projection triangle; copied height segments stacked into their sum; chord-versus-arc comparison with an explicitly magnified view; finite-difference curvature at matched phase with retained n=1 comparison. The last views show mode decay, step refinement toward an exponential, the full heat generator, computed local stencil additivity, reconstruction, and the physical radius comparison.

Math SVG labels receive explicit color after import so copied terms preserve their semantic colors. Screen magnification is labeled where it differs from the physical coordinate scale.

## Timing contract and limitations

Production mode requires `EXPLANATION_TIMELINE`; missing narration timing is an error. The scene quantizes cumulative measured beat durations to video frames. For a matched `kokoro_phoneme_durations` cue, its principal action begins at that measured offset. Remaining sub-actions divide the available before/after intervals by authored weights. This is not comprehensive clause alignment.

Root reports replacement narration with user-selected am_michael, about 626.34 seconds. This author has not rendered or listened to that full-duration version. Disable `HEAT_FAST` before the root's production render. `HeatMechanism` is for an isolated silent proof review; it does not map directly to the full narration track.

Sparse frames do not verify transitions or playback pacing. Some formulas and closely spaced h labels need inspection at actual output resolution and duration. The identity's stacked-height step must be checked in motion; the sampled contact sheet is not proof of its perceptual success. Full listening review, independent novice reconstruction, and reference similarity remain pending.


## Timing regression repair (supersedes prior smoke state trajectories)

Subsequent integration caught two concrete bugs: timeline cue times are global and must subtract the beat start; prebuilt animation builders sharing one ValueTracker can acquire a later target before execution. All 45 action sites now construct their animations lazily inside the step callback. Earlier smoke images are therefore layout evidence only, not reliable evidence of the intended state sequence.

`check_scene_clock.py` executes the actual beat scheduler with a beat starting at 10 seconds and a cue at 13 seconds: it produces 3 seconds before and 5 after, as expected. It also verifies independently created tracker actions reach 0.125 and then 5. `clock-check.json` records passing results. The full smoke was rerendered after both fixes. `lazy-tracker-smoke.jpg` visibly confirms tau=0.125 at 18.6 seconds and tau=5 at 18.93, with the latter's ring nearly uniform. No production-duration or voice-quality conclusion follows from these targeted regression checks.
