# PCA bookends source audit and narrow glyph closure

Date: 2026-10-06. Opening and recap verdict below is **source-only**. The separate split-b repair section uses actual sampled native frames. No production edits, GPU work or ZIP build were performed.

## Findings

No material mathematical, state-continuity or cue mismatch found in the revised opening/recap or split-b source. Opening and recap pixel readability, motion and final assembled-film joins still need their separate native/final review.

## Opening: coordinate semantics and postcondition

Before centering, gold point 19 is shown relative to the visible NumberPlane origin `self.center`. The new source correctly computes `raw_gold = point(self.track) - self.center`, including the existing `[.62,.4]` cloud offset. Its displayed measurements should round to **(3.56, 2.23)**, not the later centered pair (2.94, 1.83). The horizontal foot keeps that same first measurement and sets the second to zero; its segment to the original point is the missing vertical displacement. Hollow alternative points share the same stored first coordinate. The panel explicitly calls this a one-number example, without presenting the horizontal axis as the PCA optimum.

The dataset initialization block is byte-identical to the frozen production master: same seed, whitening, 36-row order, prescribed 3D basis and gold index 19. No source data are modified. After the question beat, the temporary measurement/storage/ambiguity objects are removed, `cloud_alpha` is explicitly restored to 1, and the original compression panel, ruler and direction are added. The next beat enters with the original angle -25°, depth 0, offset 1, y-scale 1, and initially hidden projection/residual states. This matches the frozen master's downstream semantic state; it does not assert pixel-identical opening animation.

## Recap: planar covariance and postcondition

The return from the spatial chapter restores depth 0. The recap resets y-scale to 1 and uses `cov()` from those displayed planar coordinates, including `eigvalsh(cov()[:2,:2])` for its two eigenvalues. Independent recomputation gives:

- Largest planar eigenvalue: **1.8225000000**.
- Other planar eigenvalue: **0.2413402022**, correctly different from the full 3D second eigenvalue 0.3364.
- Fixed mean squared length: **2.0638402022**.
- Minimum one-coordinate squared reconstruction error: **0.2413402022**.

The optimum direction at 28° and its perpendicular are both eigenvectors of this planar covariance. Moving away from and back to the optimum changes retained variance and error by equal opposite amounts; the displayed total is constant. The stationarity segment returns to the optimum before presenting `v·Cu = 0`. The final comparison visits the perpendicular direction, then returns to the largest eigenvalue.

End-state numerical controls match the frozen master: original data unchanged, depth 0, y-scale 1, offset 0, angle at the optimum, cloud/projections visible, residual opacity .7, covariance visible and sideways component hidden. Additional final recap labels and changed panels are intentional presentation changes.

## Narration and timeline compatibility

All film narration strings equal the frozen master contract and `output/pca-v11/timeline.json`. Every beat's start and duration equals `output/pca-v10/timeline.json`; no speech regeneration or duration substitution is implied.

The three opening anchors, four recap anchors and seven small-turn anchors all match exactly, use measured `kokoro_phoneme_durations`, and are chronological. Opening: 0–12.474667 s; recap: 496.047–513.733667 s. The first action starts at its beat boundary under the existing beat scheduler; subsequent phases use the measured anchor boundaries. Source checks and hashes are in `.runtime/visual-quality/bookends-source-check.json`; reproduction: `.runtime/visual-quality/check_bookends.py`.

Reviewed scene SHA-256: `e0b3868ab56937c17357e57bdabb1ea2c858f7932997c59cc6bfa6ad1648ffb2`.

## Separate narrow glyph repair: actual sampled pixels

The source splits the terminal `=δb` into an `=δ` piece and a `b` piece, and sends `TransformFromCopy(b_label, dot_result[1])` to the b alone. This preserves the represented identity and leaves the approximation/equality chain mathematically unchanged. The current `central_proof` method matches the frozen glyph-focus source by AST comparison.

Independently checked the clip SHA-256 and decoded metadata: `output/pca-dot-motion-check/media/videos/pca_dot_focus/1080p60/PCADotFocus.mp4`, hash `c5594289bc4542b71470bcdf018e4d4926b7ceaaf1ea6e98f64dc1e19c05e41a`, 1920×1080, 60 fps, **3305 frames / 55.083333 s**.

Inspected full native frames at 32.10, 32.50, 33.15, 34.00 and 37.05 seconds. During the sampled transit, the copied object is a b glyph while the other equation pieces appear in place. At 33.15 and 34.00 seconds, the completed equation is clean and reads `Δa ≈ x·(δv₀) = δ(x·v₀) = δb`. At 37.05 seconds the old dot equation is removed and the coordinate rail/approximation annotation occupy their intended area, without the prior equation lingering.

**The split-b destination and cleanup defect is closed for this native focused render.** This is sampled temporal evidence, not a claim of continuous playback observation. The wrapper skips covariance construction and compresses preceding beats, so its numerical starting state is not the full film's; this result does not certify full mathematical state parity, final assembly, or the unreviewed bookend pixels.
