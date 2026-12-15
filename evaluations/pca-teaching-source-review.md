# PCA teaching repairs — independent source and numerical review

2026-10-06. No PCA production edits and no GPU rendering. This is a source/numerical review, not approval of the new pixels or final assembly.

## Verdict

The revised source closes the two material explanatory omissions from `pca-explanation-completeness-review.md`: it explicitly restricts the search to a shared straight line through the mean, and it derives the variance/covariance identity before the eigenvalue argument. It also constructs squared-coordinate variance and carries the one-point error tradeoff into an all-36-point mean. No material mathematical, identity, scale, or timing-provenance defect was found in the reviewed implementation.

Pixel layout, object morphs, legibility and completed-state holds still require the separate focused-video review. In particular, the author reports a sum-limit/mean-bar proximity concern in the new variance pixels; this source audit does not close that concern.

## Frozen scope and reproducibility

Reviewed `output/pca-teaching-focus-v1/scene.py`, SHA-256 `27e0bd35115534646cda5f75613ad60cb88608ffb64654d8f88bbbc358a765e9`, and current/frozen film SHA-256 `3234476abc8968e329d4d3e541791c9949672426bacc9ef88d2dca6b440ed910`. Root's `output/pca-v12/timeline.json` and `.runtime/build_pca_visual_v12.py` were inspected independently.

The working scene subsequently changed to `e1d5cabf74e876024667cda5ef66f6e868e7b3b3c8e901e5092f695e87b6cb68`. A direct diff shows only the unrelated existing small-turn rail glyph repair: replace `TransformFromCopy(dot_equation[3],approx_note)` with `FadeIn(approx_note)`, keeping the same duration. The reviewed teaching methods and initialization remain identical. This report does not certify that separate repair's pixels.

Reproduction: `.venv/Scripts/python.exe .runtime/visual-quality/pca-teaching-audit/check.py`, with root on PYTHONPATH. Detailed measurements and independent scheduler-gate result are in `.runtime/visual-quality/pca-teaching-audit/independent-check.json`. The check executes only the exact frozen data initialization AST, numerical calculations and `_square_mean_objects` object construction; no renderer is instantiated. The source equality field is false because of the disclosed rail edit, not because the checked teaching logic changed.

## Data identity and signed-square construction

The scene retains the same seed, antipodal 36-row dataset, whitening and prescribed basis. Gold index is 19; its antipodal partner is index 1. The planar points have mean zero to numerical precision. At the 5-degree direction used by spread, their coordinates are ±3.0923058688, so both squared coordinates are 9.5623555861. The two illustrative squares use the same side scale, .46 times absolute coordinate, and therefore the same area scale. The negative example's area is positive for the stated mathematical reason, not through a sign error.

`variance_construction` distinguishes two illustrative observations from the full calculation. It then constructs 36 signed-coordinate markers and 36 squared-contribution columns, divides every contribution by 36, and assembles all 36 horizontal pieces. The declared three-times mean scale is separate from the common column scale. Numerically, at 5 degrees:

- Mean retained square: 1.5811030454.
- Horizontal mean-bar length: 4.7433091362 = 3 × that mean.
- Mean signed coordinate: approximately zero.

All 36 column heights and all 36 mean-piece widths were independently checked against their represented numbers. Tiny zero/near-zero contributions use a 1e-6 scene-unit minimum rectangle extent for object validity; the resulting total-width discrepancy in tested cases is below 1e-5 scene units and is not used as numerical evidence.

The source-dot copy retains the selected object's visible identity during isolation. The opposite marker is placed at the true antipodal point before joining the example. The all-point handoff is explicit rather than replacing the dataset with the two-example average.

## Single-point to mean error tradeoff

`error_scope_bridge` starts with the same gold point's fixed squared norm and a two-part retained/error bar. Its first turns use actual squared projection and the complementary residual square. The aggregate phase computes every point's retained square and true residual square, presents one paired column per observation, and adds 36 divided retained pieces plus 36 divided error pieces.

The subsequent live mean bar uses the true mean retained square and the complementary mean residual, while the direction turns from optimum to optimum plus 20 degrees and back. The fixed total is 2.0638402022 throughout. At 28 degrees the pair is 1.8225000000 + .2413402022; at 48 degrees it is 1.6375394395 + .4263007627. Source restores the original objects and ends at the optimum before the covariance-question sequence. The one-point gauge is not silently treated as the whole-cloud average.

## New covariance-to-variance bridge

The bridge is placed after `average_map`, before `small_turn`. The preceding covariance construction sets u to 8 degrees; it does not start at an eigenvector. Independent values:

- `mean(a_i²)` = 1.6375394395.
- `u·Cu` = 1.6375394395.
- Perpendicular `v·Cu` = .5081749635, substantially nonzero.
- Gold-point `a_i` = 3.1701796578 and `a_i²` = 10.0500390628.

For every one of the 36 observations, `u·(a_i x_i)=a_i²`. The mean of the weighted vectors equals the actual covariance product. The illustrative weighted-arrow view uses local coordinates `(a_i²,a_i b_i)` and scale .4; its displayed horizontal component is the true parallel projection. That local orientation is explicitly labelled ruler-aligned.

The 36 averaged pieces use scale 3, and the averaged covariance arrow uses scale 3 in the same ruler-aligned basis. Its horizontal endpoint and the sum-bar endpoint both equal `-4.8 + 3*1.6375394395`. Thus the equal-length comparison has a real shared scale. The source then holds `V(u)=mean(a_i²)=u·mean(a_i x_i)=u·Cu`. It is a general identity established away from stationarity; the later eigenvalue substitution can legitimately recall it.

Independent calculations also passed at 5, 28, 48 and 118 degrees, including the minor eigenaxis. No selected-example substitution, missing negative point, or three-point mean was found.

## Early scope and shared mean

The revised ruler narration now says “one shared straight line through the mean, minimizing average squared distance.” This explicitly bounds the demonstrated search and avoids claiming the best arbitrary one-number representation. The film chooses the through-mean family rather than pretending to prove optimization over all line offsets. A separate affine-offset proof is therefore no longer carrying an unstated conclusion.

The centering beat remembers `mu=(.62,.40)` once for all 36 objects, displays `x=p-mu`, and states `p-hat=mu+a u` for original measurements. The mean agrees with the existing raw offset relative to the visible grid origin. The line direction is also shared by the reconstruction model, not an additional per-object datum. No claim of independent coordinates or lossless compression is introduced.

## Silent timing and provenance

V12 has 30 beats, duration **553.965667 seconds**, and a rounded 60 fps target of **33,238 frames**. It is marked `visual_iteration_only=true` and `audio_work_deferred_by_user=true`; its narration status explicitly says changed/new text has no generated audio and the manifest cannot be used as speech alignment.

Four beats use authored visual timing: ruler (20 seconds), centering (18), error_tradeoff (25), and variance_covariance_bridge (20). Their cues are `authored_visual_timing`, their old phrase lists are cleared, and caption timing is an authored beat window. Error-tradeoff text is unchanged but its duration is authored; the builder correctly does not pretend this is the old measured duration.

The other 26 beats preserve unchanged source narration and durations. Every preserved cue's local offset and timing basis were independently matched to the old cue or measured phrase before shifting to the new global start. Spread's new three-phrase staging uses existing measured phrase records; the builder verifies those local boundaries rather than marking newly invented timings as measured. All beat windows are cumulative and contiguous, all cues are within their row and ordered, and usable audio references/provenance fields are removed from rows.

An independent direct scheduler check supplied identical authored cues with and without the visual-only flag. With the flag false, the scheduler used its fallback weighted 3-second/3-second split and warned; with it true, it used the authored 2-second/4-second split. Thus authored cues are not promoted into the measured set for ordinary production. This is scheduler-source behavior, not evidence of any speech alignment.

The 20-second new identity beat has caps 1.6, 2.4, 3.4, 2.0 and 1.0 seconds against 2/5/5/4/4-second windows, leaving planned completed-state holds. Actual encoded-frame timing and visibility remain the focus review's responsibility.

## Remaining acceptance boundary

The mathematical and provenance checks support proceeding to focused visual review and then a new full silent assembly. They do not establish whether the selected squares, 36-piece aggregation, formula bands, or final reading holds are legible in the new render. Keep the approved baseline separate until those actual-frame checks close. No voice, audio, continuous-playback, or reference-parity claim is made.

## V2 narrow delta check (2026-10-06)

Compared the frozen v1 and v2 sources. V2 scene SHA-256 is `3f074c2e4a6709376fd100b0188879733945e98d695ec275250f94021b95a9be`; film and timeline hashes remain unchanged. The only three source changes are the completed variance label becoming `V(u)=mean(a_i²)=value`, braces added to the bridge's `\\frac{1}{36}` numerator, and the unrelated rail annotation using `FadeIn` instead of `TransformFromCopy`. No data, arithmetic, geometry, scale, beat duration or cue changes occur in this delta.

The shorter variance label retains the previously constructed division by 36 and accurately names its result. Both corrected formula expressions were independently constructed with the real `studio.math_labels.math_label` helper at height 0.28 and a fresh review cache; construction exited 0 with finite positive widths (0.414762 and 2.387296 scene units). This closes the known MathText parsing failure for the braced fraction. The initial v1 numerical/object audit did not parse every label or instantiate the full scene and did not establish v1 render completion.

No additional mathematical or provenance defect found in v2. Actual formula spacing and rail pixels remain the separate focus review's responsibility.

## V3 narrow delta check

Frozen v3 scene SHA-256 is `04987f1a078e8777f6fa66f371644dafce43bc43e5380d34673f5b28ccd6e547`. Its exact diff from v2 changes only the module documentation/error message to describe the visual-only timing gate, and replaces the one-line gold-point fixed-total caption with a two-line caption at `[4.6,-3.3,0]`, font size 16. The same numerical value and scope are retained. No mathematical operation, data, cue or timing changed. No additional source finding; the caption's clearance still requires the separate v3 pixel check.

## V4 square-construction delta check

Frozen v4 scene SHA-256 is `f65a3737e2f7037901c90dc3370645cb983b3337e36021a9acecdb2fcb29c907`. Exact diff from v3 changes only selected-square construction: squares begin unfilled; a same-length shaft copies onto each bottom side, the outline is drawn, then the area fills and the squared-value labels appear. The negative example reverses shaft endpoint order so the copied side expresses magnitude while its original signed arrow stays visible. Both shaft length and square side remain `0.46*abs(a_i)`; all 36 data, square values, aggregate arithmetic, positions and beat/cue durations remain unchanged. The four internal fractions sum to one (.32+.20+.24+.24). This is a truthful length-to-area construction with no source-level regression found. Actual transition legibility and encoded timing remain the v4 render/critic boundary.
