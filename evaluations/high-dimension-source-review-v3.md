# High-dimensional and tied-axis revision: source review

Date: 2026-10-06. **Source-only review; actual v3 pixels have not been inspected in this review.** Scope: the spatial/high-dimensional section of `examples/pca/scene.py`, corresponding `film.json` beats, and compatibility with `output/pca-v9/timeline.json`.

## Findings

No material mathematical or cue-compatibility defect found in the reviewed revision. No production code was edited. This result does not certify label readability, placement, moving-scene continuity or the final artistic bar.

## Numerical and implementation checks

- **Point identity:** the spatial chapter copies the same 36-row `self.data`, retains its order and uses the same tracked index 19. Its sphere representations and projection/ghost representations refer to those same rows; this is semantic identity, not a claim that the earlier 2D Dot and later sphere are the same Python object. Gold remains at its original 3D coordinates while its distinct projection and actual residual are shown.
- **True projection/residual:** the two retained eigenvectors form `P = e1 e1ᵀ + e2 e2ᵀ`; `feet = data @ P` and `residual = data - feet`. Independent recomputation gives eigenvalues 1.8225, 0.3364 and 0.0324, mean squared residual 0.0324, and maximum retained-axis/residual dot product `4.12e-16`. Gold is `[2.9437970607, 1.8324764342, -0.0107753441]`; its foot is `[2.9807804650, 1.7629207669, 0.1060158656]`. Callout offsets move labels, not the residual endpoints.
- **Displayed 100-entry candidate:** four entries of 1/2 followed by 96 zeros have squared norm `4 × (1/2)² = 1`. The display explicitly introduces a new candidate; it does not mislabel that vector as the original principal direction.
- **Contributions and sum:** the three visible features contribute `[1.4718985303, 0.9162382171, -0.0053876721]`. The fourth contribution is initially zero, giving `2.3827490754`. Changing only feature four from 0 to 4 adds `4/2 = 2`, giving `4.3827490754`. The displayed two-decimal totals should therefore read 2.38 and 4.38. Rounded visible inputs `[2.94, 1.83, -0.01]` also produce 2.38 at displayed precision. Remaining feature weights are zero, so unspecified hidden values do not invalidate this particular sum. The camera and first three gold coordinates do not change during the hidden-feature action.
- **Honest tie inset:** the inset uses 16 equally spaced points on a radius-0.55 circle. Relative to its own center, their mean is zero to numerical precision and covariance is `0.15125 I` (off-diagonal about `1.52e-18`). Every rotated unit direction therefore has equal variance, and its two rotating directions remain orthogonal. The inset is explicitly titled “SEPARATE EQUAL-SPREAD EXAMPLE”; the formula is conditional. The original three unequal eigenvalues are not represented as tied.

## Cue compatibility

All 16 source anchor strings across `second_axis`, `plane`, `thickness`, `high_dimensions` and `hidden_features` match the timeline exactly, use `kokoro_phoneme_durations`, and occur in chronological order. Film-contract narration equals the timeline narration for all five beats, so this revision does not silently use newly rewritten speech with old cues.

Relevant timeline starts: thickness 411.326458 s; high-dimensional introduction 426.368458 s; hidden-feature demonstration 443.184458 s. Within `hidden_features`, the four anchors occur at offsets 0.183667, 5.383667, 7.758667 and 13.028667 seconds. The beat implementation begins its first action at the beat boundary, then uses the subsequent measured anchors as action boundaries; it does not claim first-phoneme synchronization for the initial action. No stale-anchor fallback is triggered by these five beats. These are timing-data checks, not a listening assessment.

## Reproduction and limits

Run `.venv/Scripts/python.exe .runtime/visual-quality/check_high_dimension.py`. It independently recomputes the numerical quantities and reads anchor strings from the scene AST. Full numerical output, exact cues and SHA-256 hashes of the three reviewed inputs are saved in `.runtime/visual-quality/high-dimension-source-check.json`. The reviewed scene hash is `e88bcb293038fb7776f00efbca994cdc717d7f03be75cd7d56c4d531f910036f`.

The remaining review is visual: confirm that the separate tie inset is legible as separate, the signed contributions and total can be read in their allotted time, and the original point remains visibly unchanged during the hidden-feature update. Source correctness alone does not establish those outcomes.
