# PCA eigenvector/eigenvalue focus — independent visual review

## Evidence and scope

Reviewed `output/pca-eigen-focus/film.mp4`, SHA256 `af74d08d007c3a79eff52e0b3fc88beaf551e450d8311cf16194080c467174e0`. Independent PyAV inspection confirms 1920×1080, 60 fps, 2,426 frames, 40.433333 s. Saved focus clock agrees: eigenvector 10–26.8 s; eigenvalue 26.8–40.433333 s. The deliberately fast 0–10 s prelude is excluded from pacing judgment. No audio evaluation.

Inspected 33 timestamp samples across the measured passage, all as contact sheets, with native 14, 34, and 39 s examined separately. Samples and metadata: `.runtime/pca-eigen-critic/`. Also read the frozen scene and sentence anchors in `input-timeline.json`. This is source-backed sampled-sequence evidence, not continuous playback or whole-film approval.

## Findings

1. **Material: three slow equation crossfades make the substitution unreadable in transit.** At 34.0, 36.0, and 38.0 s, the old and new full equations overlap with different centered extents. The `V(u)` prefix itself visibly doubles and shifts while the right-hand expressions interleave. Each change receives about 1.8 s, so this is an appreciable part of the exact causal step the viewer should read. Native 34 s confirms it is not contact-sheet downsampling. Preserve the shared prefix and change the relevant expression cleanly, or perform a short sequential removal/reveal followed by a readable hold. Recheck the actual encoded transitions.

2. **Material: comparison-arrow labels collide.** At 21.6–40.3 s the purple comparison arrowhead intersects `Cu`, and `||u||=1` crowds that same arrowhead. Native 39 s confirms. Root independently identified this before this report and is revising it; the reviewed film still contains the defect. Moving labels needs encoded-frame verification, including the growth interval and emphasis pulses.

## What improved

The former roughly 30 s static prose passage is replaced by useful operations. At 10–15 s the two neighboring ruler directions produce lower scores while the remembered best stays visible. At 15–17 s the small perpendicular covariance arrow closes as the direction returns to the optimum. At 18–22 s a copied unit arrow becomes the parallel longer covariance arrow; this is a visible stretch with the original unit reference retained. The final scalar 1.8225 matches the remembered best variance. At 27–40 s attention and equations follow the eigenvalue argument rather than introducing a new unrelated diagram.

The comparison uses the same angle and a common source scale (`1.4*u` versus `1.4*Cu`), so the length ratio has mathematical meaning. No unnecessary camera move is needed here. Native endpoint equations are large and readable apart from the callout collision. The sample sequence preserves the cloud and gold selected point while changing the ruler/derived arrows.

## Decision

The mechanism and normal-clock progression materially address the previous stationary-passage finding. The two visible typography/transition defects remain open pending a fresh encoded focus. This is not a general animation/reference-parity pass and does not validate the skipped prelude or whole-film integration.

## V2 encoded follow-up

Reviewed copied `output/pca-eigen-focus-v2/film.mp4` via its completed renderer output, SHA256 `73523cf5dc49cc52f80a434352bf48267434b6f0794c24dcccf02f6590b21a6d`. Same verified 2,426 frames, 1920×1080 at 60 fps, 40.433333 seconds. Thirty samples cover comparison growth and the equation substitutions, with 0.1-second subdivisions around their actual replacement times. All contact sheets inspected; native 20.5 and 36 seconds inspected. Evidence: `.runtime/pca-eigen-critic/v2/metadata.json`.

The equation-crossfade defect is closed in the encoded sample sequence. The `V(u)=` prefix stays in place; only the right-hand side briefly fades out then appears without simultaneous old/new glyphs. Each readable expression then holds. The final `Cu` label and norm label are separated from the completed arrowhead, including sampled emphasis states.

**One motion-path collision remains:** at 20.5 seconds the translating/stretching copy passes directly through `||u||=1`, even though the final layout is clean. Native pixels confirm the diagonal shaft crosses both norm bars and the equality. Delay/reveal the norm after the copy settles, briefly hide it during the copy, or place it outside the swept region. This is a narrow transient defect, not a failure of the mathematical stretch mechanism. Recheck that short encoded interval before closing the focus.

## Final motion-path closure

Reviewed the actual short native render `output/pca-eigen-motion-check/videos/pca_eigen_focus/1080p60/PCAEigenFocus.mp4`, SHA256 `d9e3e827a4e7d88d386bf1f2009838a967485159fba524a78593e605bf80e6c0`. Independent decode confirms 364 frames, 60 fps, 1920×1080, 6.066667 seconds. This render isolates the stretch interval rather than re-rendering the whole focus. Sampled every 0.25 seconds through 5.75 seconds (24 timestamps); all contact sheets viewed, plus native 2.25 and 4 seconds. Evidence: `.runtime/pca-final-closures/eigen/`.

The norm annotation is absent while the copied arrow translates/stretches, then appears after the arrow is settled (visible by 3.75–4 seconds). The moving shaft cannot cross the removed annotation; the final norm/Cu spacing remains clean. Source confirms the sequential grow, copy/stretch, then norm reveal. This closes the outstanding motion-path collision in the tested interval. Together with the v2 equation evidence, there are no remaining supported blockers from this focused review. Whole-film native integration, continuous playback, and reference-wide quality remain separate checks.
