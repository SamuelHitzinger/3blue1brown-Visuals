# PCA OpenGL spatial port: author evidence

Date: 2026-10-06. Visual-only work; no audio was generated or changed.

## Stable focused artifact

`output/pca-spatial-focus-v3/film.mp4` is the normal-clock spatial/high-dimensional passage inside a shortened context wrapper. The wrapper omits the covariance construction and central proof and shortens other context beats to one second. It is not the whole film.

- Native 1920×1080 at 60 fps; decoded 7,138 frames, exactly 118.966667 seconds.
- SHA-256: `69c99c0f29c1e5988d4b38f51b8ccd801269330c10fe5a935fade382b80a3556`.
- Its recorded renderer clock is also 118.966667 seconds: zero frame error.
- Frozen scene, mesh helper, focus wrapper, input timeline, actual focus timeline and media metadata accompany the video.

The same 36 observations, gold index 19 and eigenbasis are retained. The true signed gold residual is approximately -0.1409 along the third eigenvector; label offsets and camera framing do not modify that geometry. The side view looks near the second eigenvector, preserving the long first direction across the frame. It exposes the actual short residual instead of collapsing the cloud along its long axis.

Author native-frame inspection covered the unfilled perpendicular search circle, opaque material grid, selected projection, camera midpoint, side view, separate equal-spread inset, weighted hidden-feature terms and completed counterexample. The labels are camera-facing callouts with thin leaders; they are separated from the true thicker residual. The equal-spread inset is explicitly a separate dataset. Independent visual and numerical reviews live separately in this directory.

The high-dimensional section now reveals feature groups, a general dot-product rule, the four-half candidate's contributions, the hidden-coordinate change, its exact effect of two and the complete-coordinate expression at existing measured sentence cues. Narration strings and measured durations were retained.

## Compatibility and clock checks

The initial focused attempt failed before the spatial chapter because OpenGL tried to interpolate different digit path topologies. The sole direct `DecimalNumber.animate.set_value` site was replaced by scalar-driven `UpdateFromAlphaFunc`. A whole-scene fast OpenGL smoke subsequently completed all 85 animations (`output/pca-gl-whole-smoke`); its one-second beats are geometry smoke timing, not pacing evidence.

The initial normal-clock whole draft completed 128 animations but encoded 7,723 frames at 15 fps (514.866667 seconds), exceeding its 513.733667-second target. This is preserved as a failed timing baseline in `output/pca-gl-full-draft`. Installed OpenGL uses requested durations for its clock while the float-stop frame iterator can encode additional frames. The PCA scene now quantizes plays to integer frame durations and iterates integer frame indices. The revised native focus proves exact encoded agreement.

The revised whole normal-clock draft in `output/pca-gl-full-draft-v2/film.mp4` subsequently completed all 157 animations: **7,706 frames at 15 fps = 513.733333 seconds**, matching the measured 513.733667-second timeline to its nearest frame, with zero frame-count error. Its SHA-256 is `bd1505b22fb9bb62a27bf087fb129447ca9d348fdf91d313af471978bbef1311`. Frozen sources and metadata accompany it. It includes the progressive high-dimensional/tie sections, the width-aware exact-coordinate number layout, a cyan-to-purple small-weight comparison and the revised eigenvector/eigenvalue explanation. It is a low-resolution whole-film verification, not native delivery-quality evidence; the final small Cu-label offset adjustment occurred after its source freeze.

`GridPlane` now selects shaders per instance rather than changing a class-wide folder. A two-plane regression failed before the change and passes afterward. Its `pixel_scale` argument defaults to `EXPLANATION_RENDER_SCALE`, validates positive finite input and compensates only the pixel-dependent material grid; world-space tube radii remain unchanged. Six mesh/camera tests pass. The film contract validates structurally.

These checks do not establish continuous perceptual playback quality, narration quality, whole-film pacing or reference-level artistic parity. The independent critic's actual verdict governs the focused visual gate.

## Native follow-up details

The critic identified a too-small sum-limits formula in v3. Increasing its total body size exposed a collision with the feature row in the whole draft. The final correction reserves separate areas: dimension and unit norm above the world, covariance averaging below that heading, and a readable inline dot-product expansion below the feature row. `output/pca-endpoint-checks/PCAHighDEndpoint.png` and its 12-frame 1080p60 clip show this integrated endpoint after executing the actual prior scene state.

The small-weight comparison now shows the actual short cyan vector and its 0.60-scaled purple counterpart below the unit ruler, at the unchanged common coordinate scale. The translated free-vector pair is explicitly labeled another point. Its 581-frame native clip (9.683333 seconds) shows the actual 2.4-second construction and completed-state hold; SHA-256 `3a34d0fb530f59b5e5207124c166ff052f0f502315df38098053103f0734b07c`. This preserves smallness rather than inflating the vector to fit the picture. Source, wrapper, both endpoint clips and hashes are in `output/pca-endpoint-checks`.
