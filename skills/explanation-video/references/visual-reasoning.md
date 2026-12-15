# Visual reasoning and cinematography

## Start with an operation the viewer can interrogate

Build a concrete object and a question: which line loses least information; why a sum cancels; how a wave changes under a boundary. Let a parameter vary and show consequences before naming the abstract object. Attach numerical displays to actual computed state, not decorative counters.

For a moving local query, keep the surrounding field visible near the queried region, not only in distant decorative strips. Identify the active location and distinguish retained previous answers from its current result. A fixed readout coupled by matching coordinates/color can work as well as an attached one; choose by legibility. Before displaying a combined result, make each new contribution inspectable in its own geometry. Simultaneous colored faces and a detached quotient do not establish which measured endpoints earn each term. The rejected first local-query study documents these failures in `evaluations/divergence-local-query-visual-review.md`; passing arithmetic did not resolve them.

For each beat specify **state before → meaningful operation → observable consequence → claim earned**. A camera pan, fade or equation reveal is not alone a meaningful mathematical operation. Quiet inspection is useful after a result; perpetual motion can hurt comprehension.

## Maintain identity

Keep a stable color vocabulary for concepts, not arbitrary scene accents. Reuse object positions, coordinate systems and tracked example points through centering, projection, decomposition and generalization. When switching examples, explicitly show what changes and what stays invariant. Dense constructions benefit from one tracked item, then a deliberate transition to the aggregate.

Use Manim ValueTracker and updaters for continuous causal coupling. Interpolation should preserve mathematical constraints: unit vectors stay unit, residuals stay perpendicular, conserved totals remain conserved. Avoid Transform between unrelated curves if intermediate shapes imply false mathematics. Compute interpolated state and redraw its correct geometry instead.

Every copied length or area asserts identity. Before `TransformFromCopy`, check source and destination represent the same quantity: an exact finite change is not its first-order approximation. Give approximations their own object and label, then show convergence as the parameter shrinks. Equal numeric quantities should share a visual scale when aligned or compared; if magnification changes, label the scale change. At a spoken endpoint such as “the maximum,” verify the live parameter, dependent arrows and displayed score have already reached that state.

When a local approximation supports a whole-object claim, keep the selected part visibly owned by that whole. The reviewed divergence film's detached boundary patch was mathematically useful, but its cuts left captions to explain how it belonged to the global theorem. Actual sampled calculus reference states retain the whole graph while emphasizing one local strip; no zoom was observed. A retained whole surface or clearly linked detail is a subject-specific adaptation to test, not an automatically accepted layout. Identify any new region and point before using them, keep finite and limiting quantities distinct, and return to the same whole when stating the global result. See `research/calculus-local-context-study.md` and the updated `evaluations/divergence-craft-gap-review.md`.

## Space should carry an argument

| Situation | Useful representation | Required honesty |
|---|---|---|
| Planar relation | 2D geometry with legible quantities | No ornamental 3D requirement |
| Depth, plane, rotation, spatial field | True ThreeDScene, depth cues, moving camera when revealing occlusion | Keep labels fixed or intentionally oriented; explain camera vs object motion |
| High-dimensional vector | Linked coordinate rows, projections, slices, distributions | Label what is omitted; compute using all coordinates |
| Abstract state space | Explicit axes/encoding and linked physical system | Distinguish abstract coordinates from literal physical space |
| Algorithm | Persistent data state and evolving operation | Show invariants, decisions and counterexamples |

A 3D segment should teach a relation a flat view hides. A high-dimensional segment should reveal a concrete limitation of the screen view. Example: change a hidden feature while three displayed coordinates stay fixed, yet the full dot product changes.

## Earn difficult inferences

One successful numerical example demonstrates, but does not prove, a general claim. If the claim needs a local approximation, show the approximation and its limit. If a stationary point can be a minimum, show the counterexample before naming the optimum. Derivations may be visual, symbolic or mixed; preserve the reason, not merely the conclusion.

Use visual dwell in proportion to novelty. Introducing covariance, eigenvectors and optimization in one sentence is a warning even at a slow speaking rate. Split by conceptual dependency, preserving the same visual world across the split.

Do not stretch every transformation across its entire narration interval. In actual draft reviews, this made simple circles take 18 seconds to appear while a difficult completed identity survived less than a quarter-second. Separate **construction time** from **reading time**: finish the required state before the clause interprets it, then hold that state while the reasoning is spoken. Short bounded construction is often appropriate; a meaningful parameter sweep may need longer. Schedule internal phrase anchors for multistep proofs, not only one anchor per beat. Inspect the exact completion frame and the next scene change. A correct diagram that is legible only immediately before removal has not taught its result.

## Reviewable implementation

Render at the final aspect ratio from the start. Inspect text at actual delivery scale. Check projected labels, occlusion, clipping, dark contrast and tiny residuals. Test representative mathematical frames numerically. A contact sheet finds layout issues; temporal sequences reveal resets, jerky motion, misleading interpolation and narration mismatch.

Arrange changing numeric labels and retained results using their measured glyph bounds and an explicit gap, not only fixed center offsets. Check intermediate signed values, the widest number, and the coexistence of current and historical labels. Include arrow tips and temporary callouts in that envelope; stop leader lines outside glyph bounds instead of drawing through label centers. Screen bounds alone cannot detect two valid labels occupying the same space. Keep these layout checks separate from mathematical correspondence and native visual acceptance.

For a spatial callout, also check the projected geometry and the marked point itself. The first integrated divergence-query render passed text-to-text bounds but placed its point coordinates across cube edges and over the marker in both camera handoffs. Moving the callout below the cubes then collided with the caption band in a source probe. Reserve space against geometry, captions and other annotations together; recalculate the anchor and leader through the actual camera/world transition. An outside label still needs a clear connection to its referent. See `evaluations/divergence-query-integration-visual-review.md` for the observed failure and revision status.

When collisions recur, probe the actual authored scene phases with real glyphs and add/remove state. Capture temporary constructions together with retained results, hold boundaries, fades and interior parameter values. Treat a complete formula as intentional syntax while comparing independently placed annotations and their leader segments. The local-query audit caught a missed temporary-label/retained-result collision this way. Bounding envelopes are diagnostics, not pixel or pacing verdicts; keep native rendered review afterward. See `evaluations/divergence-local-query-source-review.md` for the reproducible scene-specific method and exclusions.

Create tracker animation builders when their step executes, especially when the same tracker appears in several queued actions. Prebuilding multiple `.animate` targets can produce stale or shared-target behavior. Assert the actual rendered endpoint after parameter changes. When retiring a construction, remove the original added objects or their family members; removing a newly assembled wrapper group alone may leave earlier scene members visible. Smoke-render transitions to detect these overlaps before full narration-length renders.
