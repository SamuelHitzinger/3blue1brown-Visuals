# Independent film review 1 — not ready for the requested similarity bar

## Verdict

**Fail the user's “extremely similar to 3Blue1Brown” completion bar.** This is a useful first geometric prototype with a substantially better mathematical script than an ordinary slideshow. It is not yet a high-quality finished explanation film. Three representational defects need correction; the hardest inference still relies heavily on text rather than a legible visual mechanism; narration, audiovisual synchronization, and actual spoken pacing remain untested.

This review is independent of scene/script authorship. The reviewer previously wrote a baseline pressure test and repaired production helpers, but did not author or edit the PCA film or narration. No product or film edits were made during this review.

## What was actually inspected

- **Accelerated silent smoke:** `.runtime/pca-smoke-v2/videos/scene/480p15/PCAFilm.mp4`, decoded duration 27.998 seconds, H.264 video stream only. One second per beat. Inspected temporal samples across 2.05–27.6 seconds; retained sequence sheets `evaluations/smoke-sequence-1.jpg` through `smoke-sequence-4.jpg`. These establish geometry/layout changes, not explanatory pacing.
- **Full estimated-timing silent draft:** `output/pca-silent/media/videos/scene/480p15/PCAFilm.mp4`, decoded duration **355.8 seconds**, video stream only. Its manifest estimates 160 words/minute plus pauses, giving 355.725 seconds. Inspected completed partial-render temporal samples at 147.2–208 seconds, then final-file samples at 254–350 seconds. Retained `draft-proof-1.jpg`, `draft-proof-2.jpg`, `draft-space-1.jpg`, and `draft-space-2.jpg`. This was the renderer's final file, before any possible copy to `output/pca-silent/film.mp4`.
- Read `examples/pca/film.json`, full current `examples/pca/scene.py`, `research/reference-analysis.md`, and `research/animation-source-study.md`.
- **Directly viewed reference screenshots:** 3Blue1Brown embedding sequence at 14:36, 15:01, 15:06, 15:12; ScienceClic at 06:31; Artem Kirsanov at 14:16; Ari Seff at 02:00. The reference study describes other frames, but those descriptions are secondary evidence for this reviewer.
- **Did not hear any audio. Did not watch continuous real-time playback.** Temporal frame sequences are stronger than an isolated contact sheet but cannot certify easing, perceptual smoothness, voice naturalness, fatigue, or audiovisual timing. No voice comparison score is justified.

The smoke is an older source version. Its hardcoded high-dimensional point `[1,2,-1,…]` and mismatched curved-example ruler have already been changed in the full silent draft. Those old defects are not counted as unresolved failures here.

## Correctness and representation blockers

### B1 — The displayed covariance sum ceases to equal the live covariance arrow

**Full draft:** approximately **155.8–160.6 s**, `average_map`. Inspect `draft-proof-1.jpg` at 155.9, 158.9, and 160.4 seconds.

The weighted head-to-tail chain is created once using the direction at −5°. During the final 35% of this beat, `u` turns toward 8° and `Cu` updates continuously, but the individual chain contributions do not. The purple arrow therefore stops being the sum of the visible contributions while the caption continues to say “each contribution ÷ 36 · add head to tail.” Numerically, the endpoint disagreement at the end is about **0.1905 scene units** for the actual constructed covariance.

This is not merely a stylistic preference: a quantitative construction and its claimed result disagree. The chain is small and difficult to distinguish amid the cloud, which can hide the error rather than excuse it.

**Required correction:** Update every contribution and cumulative endpoint from the live direction, or remove/fade the completed chain before turning. In either case, first show a legible correspondence between a few weighted sample arrows and the aggregate, then recover the whole-data average. Acceptance: sample start/middle/end during the turn and verify the chain endpoint equals `origin + C @ u` whenever the chain is presented as current.

### B2 — High-dimensional `u` is a different vector from the on-screen ruler still labeled `u`

**Full draft:** **304.8–317.6 s**, `hidden_features`. Inspect `draft-space-2.jpg` at 306, 311, and 316 seconds.

The text now correctly uses the tracked point's actual visible coordinates, approximately `[2.94,1.83,−0.01]`. It sets `u=[½,½,½,½,0,…]`, whose first three displayed components should be `[½,½,½]`. But the geometric ruler and arrow labeled `u` remain the preceding principal axis, `[cos 28°, sin 28°, 0]`. These are different directions. The arithmetic counter is correct for the new test vector; the persistent visual referent is not.

The “three-coordinate view” label makes this correspondence more important: it promises the visible quantities are a view of the same higher-dimensional objects. The point is linked, but its comparison direction is silently replaced only in the formula.

**Required correction:** Explicitly introduce a distinct test direction, with a distinct symbol and visibly matching three-coordinate projection, or update the existing ruler's geometry. Explain that the projected high-dimensional unit direction need not have unit length in the displayed three coordinates. Acceptance: numerical check of both `x` and direction mappings, plus a reviewer who can identify which arrow enters the changing dot product.

### B3 — Revealing a new feature silently assumes the first principal axis remains unchanged

**Full draft:** **253.25–266.32 s**, `second_axis`.

The script reveals a third measurement “on those same objects,” then keeps the old first direction and searches perpendicular to it. The constructed example indeed has this property: its prescribed leading eigenvector has zero third component, and the covariance construction preserves that eigenvector. In general, adding a third measured feature can change the leading eigenvector. The film never discloses that this is a specially chosen example.

A novice can reasonably infer an incorrect procedure: obtain PCA in two variables, add a third, retain the first axis without recomputing it. The code is correct for its hand-built data; the generalized lesson is not adequately qualified.

**Required correction:** State that the example was selected so the first axis remains unchanged, or visibly recompute the first direction in 3D before optimizing the second. Acceptance: challenge the workflow with a third feature strongly correlated with the first; the film's stated method must still be valid.

## Explanation and animation blockers

### B4 — The central first-order bridge is stated more clearly than it is shown

**Full draft:** **160.6–204.2 s**, `small_turn`, `square_change`, `sideways_sum`. Inspect `draft-proof-2.jpg`.

The script earns considerably more than the initial baseline: it names `a`, `b`, the square expansion, and the average product. That is real progress. But the key visual claim remains difficult to reconstruct from the animation:

- The old direction and its old projection are not retained while the new direction moves, so a viewer cannot compare old `a` with the added `δb` directly.
- The perpendicular direction is drawn at unit length, but the tiny tangent displacement `δv` is not separately represented.
- The expansion square has fixed dimensions, no `a`/`δb` side labels, and no visible construction from the tracked point's projected lengths. It appears as a small independent diagram in the right panel.
- The corner is indicated as tiny, but `δ` never visibly shrinks so that the quadratic corner becomes negligible relative to the linear strips.
- The jump from an average of products to `v·Cu` is a new text row. The earlier weighted arrows are gone; their components do not become this scalar product in an observable operation.

Consequently, a mathematically prepared viewer can follow the prose, but a dot-product-only novice can still repeat the conclusion without understanding why covariance supplies the turning direction. This is the original largest conceptual risk, reduced but unresolved.

**Required correction:** Build one enlarged, tracked before/after comparison. Keep the previous direction dimly visible; expose `δv`, `a`, `b`, and the changed projection; transform those lengths into labeled area terms; shrink the turn; then show the weighted-vector components aggregating into the sideways covariance component. Remove irrelevant cloud/residual clutter while this proof is being earned. A novice reconstruction test remains necessary afterward.

### B5 — Second-component selection is asserted without visible optimization evidence

**Full draft:** **253.25–278.65 s**, `second_axis` and `plane`. Inspect `draft-space-1.jpg` at 254, 261, 269, and 277 seconds.

There is a genuine spatial operation: a direction constrained perpendicular to the first and a plane spanning two directions. This is better than decorative 3D. However, the green direction rotates to the prescribed optimum without a remaining-variance readout, projected-coordinate comparison, or reconstruction-error comparison. The text says “maximize remaining spread,” but the picture does not establish why the selected plane is best. Small residuals appear after the selection; there is little visible comparison with an inferior plane.

**Required correction:** Reuse the earlier objective, now attached to second-coordinate variance or plane reconstruction error. Show at least two constrained orientations, preserve enough previous-state evidence to compare them, and visibly select the better plane. Camera movement should make normal distances and the perpendicular constraint easy to inspect, not merely announce a 3D section.

### B6 — The visual grammar remains close to a fixed lecture dashboard

Across most of the film, a small left point cloud persists while the right panel is removed and replaced with a heading plus three or four text lines. Persistence is useful, but keeping the same cloud in place is not itself visual continuity of reasoning. During the difficult derivation, the meaningful arrows and contribution chain occupy a tiny part of the frame while the explanation lives in static text rows.

The directly observed 3Blue1Brown comparison frames at **15:01 → 15:12** devote the frame to large labeled vectors, retain color correspondence between equation pieces and vectors, and hold both analogy pairs together for comparison. In the PCA draft, equation text remains uniformly light and is repeatedly replaced wholesale. Geometry and algebra do not share enough visible pieces. The resemblance is mostly background/palette, vectors, and a mathematical topic; it does not yet match the reference's teaching through large, traceable transformations.

**Required correction:** Recompose around the current perceptual question. Zoom into one weighted example when teaching weighting; enlarge the sum when teaching covariance; move equation pieces from their geometric counterparts; retain prior states dimly when comparing. Restore the overall cloud after the inference is clear. This is not a demand for more cuts, more 3D, or constant motion; it is a demand that the necessary operation receive the visual attention.

## Pacing, completeness, and cohesion

- **Mathematical coverage is promising:** centering, unit constraint, signed projection, squared-error equivalence, covariance operation, a small-turn derivation, the wrong eigenvector, the largest eigenvalue, a second component, higher-dimensional limits, feature scaling, and a curved counterexample all appear. The draft is far more complete than a formula-first explanation.
- **Some completeness is verbal rather than demonstrated:** linearity of the covariance operation is not explicitly established, though the operational formula is given; equal-eigenvalue freedom is mentioned without an example; the second-direction optimization is asserted; the special 3D construction is hidden. Not every aside needs a full proof, but the main causal bridges do.
- **Runtime is about 5:56**, exceeding the original baseline pressure-test's 3–5 minute brief. That can be a good tradeoff if it prevents rushing; it should be intentional. Cutting the extra minute before validating novice comprehension would be counterproductive.
- **Current temporal allocation is still estimated:** 160 words/minute for every beat plus pauses cannot establish natural delivery or inference time. The code's `beat()` function divides each beat into fixed weighted actions; it does not use phrase-level cue times from the timeline. Even a later accurately measured whole-beat duration does not automatically align the important utterances with actions.
- **Positive continuity:** the same cloud, tracked gold point, and principal direction persist through much of the argument. Projection positions and score are computed from actual coordinates. The latest curved example is explicitly labeled as new and has a matching reconstruction line. The high-dimensional warning explicitly rejects a literal visualization of all dimensions. These should be preserved.
- **Reference comparison scope:** ScienceClic's viewed frame makes volumetric depth visually unmistakable; Artem's frame ties abstract axes to a rat and direction dial. The PCA prototype has no concrete interpretation of its measurements after the opening sentence. A concrete anchor could help, but this reviewer does not infer from single frames that every reference sequence has such an anchor or that it is mandatory for all PCA explanations.

## Required next review evidence

1. Rerender after B1–B3 correctness corrections. Verify actual rendered geometry, not source comments alone.
2. Rework and review a 45–70-second central mechanism sequence addressing B4/B6 before polishing the whole film. Ask a fresh dot-product-only reviewer to explain the sideways covariance inference.
3. Show objective comparison during the second-axis search (B5).
4. Produce approved narration and phrase-aligned animation; have a listening-capable independent reviewer evaluate pronunciation, stress, breathing/pauses, clause joins, pace changes, and deictic alignment. Silent video cannot pass this gate.
5. Compare the revised moving mechanism sequence against an actually watched reference mechanism clip, with audio where relevant. This review's frame-based comparison is sufficient to identify current failures, not to certify eventual parity.

**No similarity percentage is assigned.** The evidence supports a failure of the requested finished-quality bar, and supports several specific improvements. It does not support invented perceptual scores or a claim that reference-level quality is nearly achieved.
