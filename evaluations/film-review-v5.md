# Independent actual-film review: PCA v5

Reviewed the assembled `output/pca-v5/film.mp4`: 499.7 seconds, H.264 video at 854×480, AAC audio present. This is the full narration-timed draft, not the accelerated smoke or earlier silent draft. Sources are frozen `scene-v5.py`, `film-contract-v5.json`, and `timeline.json`. Inspected 48 temporal samples across the film and four additional central endpoints. Evidence: `v5-central-a.jpg`, `v5-central-b.jpg`, `v5-central-c.jpg`, `v5-space.jpg`, `v5-highd.jpg`, `v5-early.jpg`, and `v5-proof-*.png`.

Limits: no continuous real-time playback and no audio hearing. User selected local audition B (`am_michael`); that establishes voice preference, not intelligibility, pronunciation, prosody, or full-film voice quality. Reviewer authored runtime timing helpers but did not author either scene or script.

## Decision

**Mathematical/visual correspondence is substantially improved. The film is still below the user's extreme reference-quality bar.** The next material improvement is action/reading timing and signed-aggregation legibility. Another broad mathematical rewrite is not indicated by this inspection.

## Prior material blockers visibly repaired

- **Exact versus approximate gain:** 201–220s distinguishes yellow exact coordinate, green approximate gain, and pink error. The displayed error ratio drops from 1.00 at 206s to 0.25 at 220s while delta halves. A unit-circle cue is present. Frozen source copies the approximate segment into the area construction.
- **Area order:** 234.8s shows two green strips and a pink corner with numerical areas. At 251s the strip is about one quarter of its original area and corner about one sixteenth after two halvings. The display expressly limits this to the first-order coordinate approximation and positive example.
- **Signs and genuine aggregate:** 259s positive contribution changes to a negative weighted arrow by 263s. All 36 actual contributions enter the source computation. The final mean arrow and covariance perpendicular component have equal visible lengths at 283.2s.
- **Optimal direction:** equal opposite turns produce visible scores 1.711 and 1.549 around baseline 1.638. By 304.9s the live covariance vector lies along the candidate and its perpendicular component has disappeared at the computed optimum.
- **3D and high dimensions:** actual view rotation, residual plane, second-axis score and changing 3D orientation appear at 373–411s. The specially preserved first axis is explicitly disclosed. The hidden coordinate changes the full dot product from 2.38 to 4.38 while the three-coordinate picture remains fixed, with its partial-view status labelled.

These findings establish rendered correspondence, not novice understanding.

## Remaining material issue 1: action completion consumes the reading interval

The scheduler gives an action the *entire* interval until the next cue. Correct cue starts therefore do not guarantee a useful explanation rhythm. Several important results finish immediately before replacement, instead of being available while their consequence is explained.

Concrete examples:

- The area transition runs roughly 220.59–232.05s. At 226s the copied lengths are still drifting; at 231.8s only the original square/edge construction is visible. The two rectangles and corner appear only when `build_area` returns. Thus most of the introductory area narration plays over an unfinished construction rather than its explanatory parts.
- The final average/projection identity builds from 279.94s until the 283.29s beat boundary. At 282s the equation is still visibly morphing. At 283.2s it is finally legible; the next composition replaces it about 0.09 seconds later. A learner cannot inspect the completed three-part identity and connect it to the two equal vertical lengths.
- “Halve it again” starts the second area refinement around 239.52s, but the action extends almost twelve seconds to the beat end. The mathematical result is simple; the hard aggregate interpretation receives much less completed-state reading time.

**Correction:** Separate action duration from cue interval. Finish short changes inside a bounded part of that interval, then hold the completed relation. Preserve accurate starts and narration length. Give the completed average/projection equality at least 2–3 seconds of stable display before transition; give each half-step a clearly observable endpoint. Review those endpoints from the actual render, not merely scheduler metadata.

## Remaining material issue 2: signed cancellation becomes tiny marks

At 272s the 36 divided contributions are about 1–18 pixels tall at the actual 480p output; many are practically dots. At 276s they are still moving into a tiny stack. The green/pink convention is present, but a learner cannot readily see which negative segment cancels which positive displacement or reconstruct why the final green length is the net result. The final label and formula do most of the teaching.

**Correction:** Use an enlarged intermediate aggregation view. Clearly show at least one substantial positive and negative term attached head to tail at a disclosed scale; retain their cancellation/result, then include the remaining true contributions without pretending the few examples are the whole dataset. End with two aligned equal-length components and the identity at a readable size. Small values may remain small; the view must make the central cancellation mechanism large enough to see. Higher resolution alone does not repair the composition.

## Reference comparison

Re-inspected the saved direct 3Blue1Brown embedding frames at 15:06 and 15:12 (`research/frames/3b1b-1506.jpg`, `3b1b-1512.jpg`; provenance in `reference-analysis.md`). Their important vectors and labels occupy much of the frame; by the comparison state, both source pairs, both difference arrows, and the color-matched equation are simultaneously legible. The source study documents copying related pieces and retaining comparison evidence. This is a concrete comparison of inspected visual relationships, not a claim to have heard or continuously watched that passage.

PCA v5 now uses that relationship-based design in its central passage, but its completed comparisons are too transient. Outside that passage it still relies heavily on the small cloud plus a fixed prose panel; 3D is relevant and real, but not yet the same visual density, composition control, or sustained visual reasoning as the reference. Do not describe it as exactly mimicking the reference or as independently certified high-quality narration.

## Heat status

Frozen `output/heat/scene-v1.py` initially still treated absolute cue timestamps as local beat offsets. Independently confirmed and reported; root had already stopped that render and routed the subtraction fix. Also pending was the author's audit of prebuilt animations targeting one tracker. Do not infer corrected-film behavior from that stale snapshot. Prior geometric/math corrections appeared in source, but the refreshed snapshot and actual heat film need review.
