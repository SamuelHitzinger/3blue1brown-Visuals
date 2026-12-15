# Independent full PCA OpenGL draft review — 2026-10-06

Reviewed the actual unskipped normal-clock draft at `output/pca-gl-full-draft/videos/scene/480p15/PCAFilm.mp4`, plus the frozen `scene.py`, `spatial_meshes.py` and `timeline.json` in that output folder. No production edits by this reviewer. Audio is excluded at the user's direction.

## Evidence and scope

Independently decoded **854×480, 7,723 frames, approximately 15 fps, 514.864 seconds**. SHA256: `a65abbd37ca8a79251bf05c991472bf92a6ac5be325665fac8a49fd8557cfc92`. The frozen narration timeline ends at 513.732 seconds, about 1.13 seconds earlier than the encoded film. Therefore beat windows from the manifest are approximate; timestamps below refer to actual extracted video positions. The discrepancy should be resolved before exact synchronization claims. It is not an audio-quality finding.

Inspected **153 temporal samples**: three per each of the 29 beats, plus 66 tighter samples around covariance construction, central-proof transitions, signed-number changes, and spatial/planar handoffs. Native draft-frame inspections included 154.70, 181.94, 214.42, 230.20 and 294.24 seconds. Samples and metadata are under `.runtime/pca-full-critic/`. These are still sequences and source-assisted timing checks, not continuous playback. Draft resolution is adequate to identify gross overlaps and mechanisms; it cannot certify native 1080p graphics, smooth motion, or small spatial residual legibility.

## Decision

**The complete OpenGL port now renders through the formerly failing central proof and both spatial handoffs. The proof sequence is coherent in the inspected samples. One actual formula overlap and a substantial avoidable visual pause remain.** This is not a whole-film production-quality pass. The separate high-dimensional/tie revisions are already tracked in `pca-spatial-integration-review.md` and are not duplicated here.

### P2: exact-coordinate label overlaps its numeric value

At **219, 222, 225, 228, 230.20, 233 and 234.5 seconds**, the `aδ =` label collides with the leading digit of the exact-coordinate readout (`3.413` or `3.316`). The overlap is visible in the native 854×480 frame, not introduced by the contact sheet. This is in the passage contrasting an exact coordinate with a first-order approximation, so it harms the intended comparison. The frozen source independently centers the label at x=3.5 and the number at x=4.4; that separation is insufficient. Give the label and number a layout relationship with an explicit gap and re-render this passage. The nearby δ, gap and gap-ratio rows are readable in these samples.

### P2 for the requested animation quality: the eigenvector/eigenvalue explanation has a roughly 30-second visual plateau

From approximately **320–350 seconds**, the cloud, ruler, aligned covariance arrow and score remain effectively unchanged across the inspected frames. At the beat boundary only the finished right-hand prose panel changes. This is corroborated by source: `central_proof` ends at the optimum, then the `eigenvector` beat calls `turn(self.opt)` again, producing no meaningful turn; `eigenvalue` is entirely a wait.

The transcript is doing important new work during that interval: identifying parallelism, calling the relation a stretch, defining λ, and connecting `V(u)=u·Cu` to `λ` through unit length. Those claims merit one visible construction: compare the unit arrow to its covariance image, show the stretch, and progressively connect the corresponding equation pieces to the variance score. The current screen asks the viewer to learn that connection from speech and prose after a much more active geometric proof. This is the highest-impact pacing improvement outside the already assigned high-dimensional passage. Merely rotating the camera would not address it.

### Secondary emphasis issue: the small positive weight is hard to see

At **150–155 seconds**, the label “small weight: 0.60” is readable, but the corresponding arrow is a tiny purple mark almost coincident with the common origin/ruler while the large weighted arrow dominates. The actual data and common scale are honest. The new large-vector construction is still a substantial improvement over the earlier small-cloud version, so this is not a reason to revert it or inflate that contribution. A clear pointer to the small contribution, a briefly isolated comparison, or a disclosed close-up would make the narrated contrast visible. Verify at native production resolution before classifying this as a hard delivery defect.

## What is convincingly working in this complete draft

- **Covariance receives its own frame.** The known gold point moves into the enlarged ruler-aligned construction at 140.8–142.5 seconds. The original vector, its coordinate and its longer weighted image remain recognizable. Negative weighting retains the opposite source and reverses its weighted contribution toward the same resultant direction. The six equal groups are explicitly shown at 174 seconds before a sum and a mean are identified; the 181.94-second native frame has a readable all-36-points formula and scale note.
- **The central proof has a causal chain.** The fixed a/b decomposition, small-angle direction change, dot product, magnified coordinate rail, area strips/corner and signed aggregate follow one another with their relevant comparisons retained. At 214.42 seconds the coordinate-change equation is separate from the geometry. The old equation is absent from the 219–234.5-second rail scene and 237–262-second area scene, closing the earlier stale-formula defect in this actual full port.
- **The signed-number repair survives rendering.** At 274 seconds the sample contribution is +4.454; at 276/278 seconds it is −1.053 with the corresponding downward component. No malformed glyph interpolation or crash occurs in this passage. The positive/negative totals at 280–283 seconds and matched net bar/covariance component at 290–302 seconds support the same aggregate rather than an unrelated substitute.
- **The maximizing argument is shown before the terminology.** The positive and negative trial turns have distinct scores at 304–314 seconds, and the improvement toward the elongated direction appears at 318 seconds. The later wrong-axis comparison visibly has smaller retained variance, so alignment alone is not silently equated with maximality.
- **Spatial entry and exit preserve the recognizable objects.** Samples at 376.5–382 seconds keep the selected gold point and cloud while the view gains depth. At 466–469 seconds the same spatial cloud returns to the two-measurement view before scaling. No stale planar panel or central-proof object survives into the spatial world in these samples. Shaded spheres become flat dots again at the return; that is a visible style handoff, but their positions and gold identity remain consistent.
- **The limit example and recap are cleanly distinguished.** The curved structure is explicitly labeled a new example rather than silently replacing the original dataset. At 498 seconds the film returns to the original cloud and objective. No stray curve, residual panel or high-dimensional numeric row is left behind.

## Whole-film cohesion and pacing

The same palette, selected gold object, coordinate ruler and covariance arrow establish continuity despite changing between the introductory panel layout, enlarged proofs and spatial chapter. The strongest passages use the full image for the operation being taught; the larger covariance construction and central proof now belong visually with the accepted spatial direction. The three-dimensional chapter does not feel mathematically pasted onto a different dataset in the inspected transitions.

The film still alternates between active reasoning and finished explanatory screens. The opening **0–12.5 seconds** is a static cloud plus a prose list, and the final **approximately 498–514.9 seconds** is a static recap. A short final hold is useful, and neither interval is a rendering defect. But the opening could begin the actual compression problem on the selected object, and the recap could point through the already established error/variance/covariance relations as they are named. These are lower priority than the 30-second eigenvector/eigenvalue plateau because that plateau introduces essential new reasoning rather than orienting or summarizing.

The area and aggregate passages have some long completed-state holds, but they give the viewer real side-by-side comparisons to inspect. They should not be shortened merely to increase motion. The appropriate standard is whether a changing visual teaches the next claim or a held comparison helps inspect the current one.

## Remaining verification

Close the exact-coordinate overlap in actual pixels; review the targeted animation revisions at their normal clock; then render and inspect the unskipped film at delivery resolution. The complete draft removes the prior unknown about whether the whole port can render, but it does not inherit a native-resolution pass from the short spatial focus. Continuous-motion smoothness and reference-wide production parity are not established by this review. Audio is not evaluated and is not an obstacle to continuing the authorized visual work.

## Whole draft v2 — narrow regression follow-up

Reviewed `output/pca-gl-full-draft-v2/film.mp4`, SHA256 `bd1505b22fb9bb62a27bf087fb129447ca9d348fdf91d313af471978bbef1311`. Independent inspection confirms 854×480 and 7,706 frames. Frame count at nominal 15 fps gives 513.733333 seconds; the container stream duration is 513.731055 seconds, a roughly 2.3 ms encoding-timebase difference. This closes the prior approximately 1.13-second frame-clock mismatch, within one frame.

38 timestamp samples, 145–469 seconds, are saved under `.runtime/pca-full-critic-v2/`; all contact sheets inspected, plus source-size 150 and 438-second frames. This follows changed weights/readout, eigen passage integration, generic-rule change, and spatial entry/return. It is not a second exhaustive whole-film pass or native delivery inspection.

- The width-aware `a_delta` readout is visibly separated at 217, 219, 222, 225, 228, 231, and 234 seconds. This closes the original overlap in the low-resolution full render; delivery-size checking remains sensible.
- The small-weight construction now dims the earlier long weighted vector and copies a cyan small source into its purple image. The source is still near the ruler/origin and difficult to distinguish at 480p (150–156 seconds). The common scale remains honest. Native inspection is still needed before judging delivery legibility; a code change alone does not close the earlier emphasis concern.
- The new eigen passage integrates without leaving its inset at 350 seconds, and the main spatial entry at 376–382 and return at 466–469 retain recognizable cloud/gold-point continuity without stray formulas. Its earlier label and equation-transition defects are covered in `pca-eigen-focus-review.md`; this render predates those fixes.
- **New material regression at 438–441 seconds:** enlarging the generic 100-dimensional rule corrected its tiny body text but pushed it into the coordinate row above. `u in R^100` crosses the same-object/visible-coordinate row, and the summation upper limit intrudes into it. Source-size 438 seconds is unambiguous despite the low resolution. A separate vertical layout adjustment is required, followed by native encoded-frame verification. The example-specific four-term progression and later complete-sum rule remain clean in the sampled 445–463-second images.

Decision: the coordinate-number overlap is narrowly closed and the added passage survives full-film integration. The new generic-rule collision and known eigen focus fixes still need actual fresh pixel checks. No broad delivery or continuous-motion pass is granted.

## Final native closures — high-dimensional layout and small weight

Independent native checks are recorded in `.runtime/pca-final-closures/metadata.json`. All three closure clips are 1920×1080 at 60 fps.

- The high-dimensional encoded endpoint (SHA256 `e857bacb7e5741e49d59a44c2657a81a7b84cb868a7307f24caac578d4593bc7`, 12 frames, 0.2 seconds) has readable formulas and clean separation from the coordinate row. Native 0.1-second frame and PNG inspected. This closes both the tiny-rule issue and the subsequent row collision at the tested endpoint; detailed closure is in the spatial integration review.
- The small-weight clip `output/pca-endpoint-checks/videos/pca_endpoint_checks/1080p60/PCASmallWeightEndpoint.mp4` (SHA256 `3a34d0fb530f59b5e5207124c166ff052f0f502315df38098053103f0734b07c`, 581 frames, 9.683333 seconds) was inspected at 11 timestamps through the actual 2.4-second comparison action and its hold, plus native 2.4 seconds and the endpoint PNG. The translated comparison below the ruler now has distinguishable cyan source and shorter purple image, no ruler occlusion, a visible common origin, and an explicit 'another point: a = 0.60' label. The earlier long image and numeric weight dim to yield emphasis. Frozen source confirms unchanged vector displacements/common scale. The little arrows remain small in the whole frame, but the previously hidden contribution is now visibly inspectable at native size. This narrowly closes the secondary emphasis concern; it does not claim enlargement, universal small-display legibility, or continuous playback.

These fixes support proceeding to the native production master. They do not grant a whole-film delivery pass before that master exists and is inspected.
