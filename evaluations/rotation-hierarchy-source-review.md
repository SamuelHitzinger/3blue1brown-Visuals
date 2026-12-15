# Rotation hierarchy study: independent source review

Reviewed on 2026-10-06. No material source, mathematical or timing defect found. This is source and CPU mesh evidence, not a native visual acceptance. The independent visual critic owns rendered composition and legibility review.

Candidate: `output/rotation-hierarchy-study-v1/source/scene.py`, SHA-256 `696a6da69b3e83c95aa9fd7b9a25e13e2474d2e27108198379e6d90bb96eed77`. Frozen baseline: `scene-baseline.py`, SHA-256 `b1ede838309029e908c603b66b25e45695d05c2fb3e4554cfa535ba3a0274a98`. The baseline still equals production. All eight frozen manifest entries were verified.

## Geometry and meaning

Both views apply the same display transform: multiply local world coordinates by 1.30, then translate to their respective matched origins. Both origins receive the same +0.30 camera-plane vertical shift. The fixed camera, Euler angles, width and long focal distance are unchanged. This preserves the common viewpoint and relative scale between trials.

Every body surface and both marker surfaces enter the scaled template list before either rotation is applied. The unchanged update uses `points @ matrix.T + origin`. Uniform scaling commutes with these rotations, so body identity, marker placement, handedness and lengths relative to each body remain correct. First and second arc positions multiply the same rotated points by 1.30. Radius endpoints meet the scaled gold marker endpoint; each world-label anchor scales by the same factor and remains camera-facing.

Axis shafts and highlights are constructed locally, then scaled as complete meshes. This matters because the tube helper caps arrowhead length at 0.16: merely rebuilding a longer axis would fail to scale its capped head. The candidate correctly scales the whole axis. The shorter arc arrow stays below that cap, so rebuilding its length and radius with factor 1.30 produces the same uniform mesh transform.

World-label glyphs remain at font size 22 and arc stroke width remains 3. These are explicitly retained presentation styles; their anchor/curve positions scale uniformly. The plan does not claim that every raster stroke or letter grows by 30%.

The compact header retains fixed axes and fixed viewpoint. Essential caption wording, trial-order labels and status meanings are preserved. Captions/status rows move and modestly shrink; their actual readability and clearance require the separate native review.

## Timing and numerical evidence

`model.py`, `film.json`, `build_timeline.py` and `check.py` are byte-identical to production; candidate and frozen timeline are byte-identical. AST comparison confirms the complete update function, time progression method and caption text mapping are unchanged. The contract check passes at exactly 60 seconds, with the original four turn intervals.

Independent script `.runtime/rotation-hierarchy-audit.py` verifies mesh vertices for six axis/highlight combinations, both arc arrows and both endpoint radii. Maximum uniform-scale error is 4.45e-16 world units. Actual surface vertices are compared; OpenGL's additional finite-difference normal probes are not mesh positions.

For 3,601 time samples per trial, uniform scale commutes with the actual orientation matrix and preserves the scaled radius to within 2.23e-16. The unchanged analytic model also passes its 101-angle checks: orthogonality, determinant +1, expected noncommuting final orientations, blue-marker radius and gold-tip invariance on the second axis. Exact gold endpoints remain represented as −y for x-then-y and +x for y-then-x, with common display scaling.

Evidence: `evaluations/rotation-hierarchy-source-evidence.json`. No production or author source was edited by this reviewer. Native focus/full-film decoding and visual review remain separate.
