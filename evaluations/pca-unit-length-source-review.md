# Unit-length study: independent source review

Reviewer: the rotation-transfer author, who did not author this PCA study. Scope is source, mathematics and timing provenance. No production or study source was edited by this reviewer. Actual native pixels belong to the independent visual critic's later review.

## Inputs and identity

Read `output/pca-unit-study-v1/PLAN.md`, the staged scene and its `scene-baseline.py`, film/timeline, focus runner and CPU check. The initial reviewed candidate was SHA256 `6b31bafc8fe49df7b0a0227bdbb27c7f4733c32c953ef8c8723c4b14bda5b816`. A narrow numeric-label correction produced final reviewed source SHA256 `12e6fba80bac141dc2dbade0a117c698e0d71e7522984c1e1e4cbd8a3f018bf6`.

The frozen baseline is SHA256 `f65a3737e2f7037901c90dc3370645cb983b3337e36021a9acecdb2fcb29c907`. The study deliberately precedes the separately promoted eigenaxis comparison. AST inspection found only `construct` and the added `unit_length_counterexample` method changed. The construct change replaces the old unit-direction turns with one helper call. This review does not establish that separately developed changes have already been integrated.

## Findings and closure

One narrow issue was raised: exact equals signs attached to rounded decimal values would show `x·u=3.217` and `x·(2u)=6.435` next to an exact doubling identity, although twice the displayed first decimal is 6.434. The actual values are approximately 3.217280362049166 and 6.434560724098333. The author changed the two numeric expressions to approximation signs and retained exact equality in `x·(2u)=2(x·u)`. Source inspection confirms the correction. No remaining material source/math finding blocks the native focus render.

A provisional read occurred before the author finished cue augmentation. At that intermediate point, full-sentence anchors did not match the short cue. The final frozen timeline contains all three requested full-sentence cues with the existing measured timing basis; the provisional concern is closed and is not a finding against the final source.

## Independent checks

- Independently reconstructed the deterministic 36-point dataset and selected index 19 from the source formulas. At the target 10-degree unit direction, the selected centered vector is approximately `(2.943797061, 1.832476434, 0)`, the dot product is 3.217280362049166 and the doubled-arrow dot product is 6.434560724098333. All 36 dot products double exactly within floating-point precision. The direction norm is one.
- The real `u()` continues to derive only from `self.angle`, and real projection feet continue to use `(x·u)u`. The hypothetical green arrow is a separate mobject, translated before stretching; neither it nor its endpoint drives the real feet. No `(x·2u)2u` reconstruction is introduced.
- The selected x arrow, point-adjacent x label and “same centered point x” scope text appear before the raw dot-product value. The film already assumes vectors and dot products. This is a coherent first visible definition for the new comparison; native review must still verify the association and collision-free placement.
- The actual unit circle, gold direction arrow, point cloud and feet remain present. The original comparison arrow is a geometric copy used only as the source of `TransformFromCopy`. The hypothetical copy and every added label are removed before the next beat. Only the initial settling action changes `self.angle`; the final source assertion checks the same 10-degree outgoing state as the baseline. The subsequent signed-coordinate construction is unchanged.
- Independently compared every beat's ID, narration, start, duration, end and phrase records with `output/pca-v12/timeline.json`: all match exactly. Only unit-direction visual/cue metadata changes. Its window remains 50.474667–64.19 seconds, duration 13.715333333333332 seconds.
- Each new cue's phrase and timing basis matches an existing phrase record. Global cue times 50.608334, 56.233334 and 61.283334 equal beat start plus the inherited local phrase starts within microsecond rounding. End times likewise match. No newly measured speech or audio generation is claimed.
- The scheduler consumes measured phase boundaries and caps construction at 2.8, 2.2 and 1.0 seconds, leaving completed-state holds. The hypothetical translation and stretch are sequential, and the name `2u` appears after the stretch completes. The focus includes neighboring centering and signed-coordinate beats; its expected count is 2823 native 60-fps frames. That expected count still needs encoded verification.

## Decision and remaining evidence

The corrected source is suitable for a focused native render. This is a bounded source/math/timing pass, not approval of unseen pixels or a assembled master. Native critique must verify first-symbol association, actual/hypothetical arrow distinction, legibility of the completed numeric comparison, removal of hypothetical objects at the handoff, and unchanged visible real projection during the stretch. Audio remains deferred, and no voice or audiovisual pacing judgment is made.
