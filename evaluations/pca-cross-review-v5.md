# Independent cross-review: PCA v5

Reviewer: reference_research, 2026-10-06. I authored the heat transfer example, not PCA. I did not edit PCA's script or scene.

**Verdict: revise. The inspected visual evidence does not support “extremely similar to 3Blue1Brown.”** The enlarged central proof is a substantial improvement over a fixed explanation panel, but its most important comparisons arrive late or remain too small. Narration naturalness is unable to assess.

## Evidence inspected and its limits

- Full encoded artifact `output/pca-v5/film.mp4`, approximately 499.61 seconds: decoded timestamped frames, not continuous playback or listening. Samples at 10, 80, 111, 160, 180, 189.8, 199, 205, 213, 219.5, 223, 236, 246, 251, 252, 261, 266, 270, 274, 280, 283, 292, 303, 310, 345, 376, 420, 443, 463, and 490 seconds. Retained in `pca-cross-full-central.jpg`, `pca-cross-full-average.jpg`, and `pca-cross-full-context.jpg`.
- `.runtime/pca-smoke-v5d/videos/scene/480p15/PCAFilm.mp4`: sparse central/context frames, retained in `pca-cross-smoke-v5.jpg`. Its one-second beats cannot establish pacing.
- `examples/pca/film.json`, `examples/pca/scene.py`, and `output/pca-v5/timeline.json`. Phrase times below come from model-generated phoneme metadata; I did not hear those phrases. Scene source corroborates action timing, but full audiovisual alignment still needs playback inspection.
- Reopened actual reference frames `research/frames/3b1b-1501.jpg` and `3b1b-1512.jpg`, from [3Blue1Brown's transformer introduction](https://www.youtube.com/watch?v=wjZofJX0v4M), 15:01 and 15:12. Used the previously inspected official transcript timings and [pinned animation source](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1164). The code revision postdates the video; it corroborates mechanisms, not the exact released edit.

Sparse frames can reveal scale, retained state, clutter, and objects missing during a scheduled clause. They do not prove smooth easing, prosody, or sustained viewer comprehension. No voice score or whole-film similarity certification is justified by this review.

## What materially improved

At 199–219.5 seconds, the frozen coordinate frame, tracked point, exact projection, approximate coordinate rail and numeric error all occupy useful space. The old coordinate remains recognizable while the ruler turns. This is explanatory geometry, not a decorative cloud.

At 236–251 seconds, two distinct green strips and the pink corner have legible identities. Copied colors connect the diagram to the assembled formula. The finite-rotation approximation is explicitly qualified. At 292 and 303 seconds, the positive and negative variance comparisons remain visible together. These are the right kinds of comparisons to retain.

The high-dimensional segment also avoids a common false claim: at 420 and 443 seconds the picture says it shows only three coordinates, and the full dot product changes while the visible geometry stays fixed. A new candidate direction is identified in the script. The dimensionality claim is computationally meaningful rather than just a rotating cloud.

## Priority revisions

### P1 — Finish the area construction before describing its pieces

The metadata places “the old square, two thin rectangles, and one tiny corner” in **223.95–231.83 s**. At 223 s the frame is nearly empty except for dim previous geometry and a traveling coordinate segment. In source, `build_area` spends its whole action interval transforming/fading the main square, then adds the strips and corner only after that action ends, at the next cue around **232.05 s**. Thus the named pieces are unavailable for most or all of their explanatory clause.

**Learner consequence:** the viewer hears a decomposition while waiting for its referents, then receives the completed decomposition as the next sentence begins.

**Revision:** complete the copy in a short bounded interval, hold the old square, then add each strip and corner by the relevant words. Allocate remaining time to inspecting those pieces. Do not turn all available speech time into a slow transform.

The reference's 15:01→15:12 sequence keeps the first vector pair while adding the second; the objects participating in the analogy remain available. Creator source lines 1185–1225 explicitly copy prior pieces and preserve their relation while the equation changes.

### P1 — The averaging proof still uses tiny evidence and a late comparison

At **270–274 s**, the 36 divided contributions are nearly point-sized on a low rail, with most of the frame empty. At **280 s**, the aggregate scalar is visible but the covariance-vector comparison is not yet present. The metadata's equivalence clause runs **273.74–279.79 s**; the final vector projection is introduced only with “That arrow is C u” at **279.94 s**. At 283 s the identity finally becomes readable, very near the beat end at 283.29 s.

**Learner consequence:** correct arithmetic exists in the implementation, but the viewer cannot readily follow signed accumulation or compare the two equal quantities while their equality is being explained.

**Revision:** magnify individual contributions with an explicit scale disclosure, demonstrate one positive and one negative contribution in the stack, then bring all 36 into the same operation. Put the scalar aggregate and covariance projection on comparable baselines before the equivalence sentence. Finish the formula assembly early and hold the equality.

At reference 15:12 both analogous vector pairs and their difference arrows are large and present together. The useful benchmark is simultaneous comparability, not matching the number of arrows or the color palette.

### P1 — Start the halving operation on its actual clause

`small_turn` begins its refinement at the cue for “The added distance is approximately delta times b,” **208.34 s**. “Halve the angle” begins at **212.24 s**. The 205→213→219.5 samples confirm that the angle is already shrinking during the approximation explanation.

**Revision:** separate the approximation comparison from the halving command. Hold the exact/approximate endpoints and their gap while naming them; start the halving at the later phrase. The final ratio of about one quarter is useful evidence, but it needs an identifiable before state and a short after hold.

### P1/P2 — Earn the delta-b gain explicitly for the declared audience

The script correctly labels the exact formula and its approximation. However, it says the added coordinate is approximately `delta*b` without explicitly connecting two facts: the unit direction changes by approximately `delta*v0`, and its dot product with the fixed point is therefore approximately `delta*(x·v0)=delta*b`. The small tangent labeled `delta v0` and the matching rail encourage this inference, but do not state or transform it.

**Learner consequence:** a viewer who knows dot products but has not previously linearized rotations may accept a numerical coincidence rather than reconstruct the central argument. Showing second-order error verifies the quality of an approximation once proposed; it does not by itself explain where the proposed product came from.

**Revision:** briefly connect the same small tangent vector to the perpendicular coordinate b, then copy those colored quantities into the product. One direct sentence using dot-product linearity would close the bridge without requiring a calculus detour. This is a teaching concern, not a claim that the formula is mathematically wrong.

## Artistic and cohesion priorities after those repairs

- **Give the measurements a concrete meaning.** The opening at 10 s presents anonymous points with “two measurements.” A single labeled object and two meaningful features would make the retained number, hidden-feature experiment and unit-scaling caveat easier to care about. The previously observed Artem Kirsanov 14:16→14:26 sequence retains a physical animal/direction dial beside the coordinate frame; that is a useful functional comparison, not a request to imitate its assets.
- **Use the full frame more consistently.** Outside the central proof, the left geometry/right bullet panel remains dominant at 80, 111, 180, 310, 345, 420 and 490 s. Some labels confirm genuine operations, but large portions of the frame remain reserved for prose. Promote the active relationship—right triangle, opposite eigenvector, plane residual—when it is the argument. Reference 15:01 uses two clear vectors, a subdued grid and a short equation; it does not need a permanent explanatory sidebar.
- **Make the 3D coordinate meaning readable.** At 376 s the camera reveals depth and a second-axis score, but no named physical third measurement appears. At 420 s the plane and out-of-plane residuals do useful work. Add light, stable axis/feature labels or an explicit introduction of what depth encodes, and retain them long enough to ground the camera move.
- **Do not confuse stillness with a defect.** A completed comparison deserves a hold. The problem here is long incomplete transitions followed by short completed comparisons, not a requirement that every pixel constantly move.

## Learner reconstruction

I can reconstruct the intended chain: projecting onto a unit ruler minimizes perpendicular squared error exactly when it maximizes average retained coordinate square; a small rotation changes a coordinate approximately by delta times its perpendicular coordinate; squaring gives two first-order strips; their average is the sideways component of the average weighted vector; a maximum has no improving sideways component, so the covariance result is parallel to the ruler; select the largest eigenvalue rather than any aligned direction.

The earliest central step I would still need to supply for the stated viewer is **why the small coordinate gain has the product delta*b**. The next perceptual failure is **seeing the signed averaging equivalence before the film has moved on**. Those are stronger priorities than additional color polish or decorative camera motion.

## Similarity judgment

The film now shares several useful craft mechanisms with the reference: persistent coordinate identities, large geometric proof objects, color-linked algebra, dim prior states, quantitative counterexamples, and explicit model limits. That is progress toward the requested standard.

It is not yet supported as extremely similar in explanation completeness, temporal design or visual cohesion. The narration modality is unassessed here. A revised central passage should be reviewed at normal speed with sound before any stronger conclusion.
