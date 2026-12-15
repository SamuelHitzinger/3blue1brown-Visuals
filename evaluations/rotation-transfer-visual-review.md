# Rotation transfer — independent source and native-proof review

Reviewed 2026-10-06. Production read-only; audio excluded. The full film is not yet reviewed.

## Source/planning assessment

Read the original 78-second draft's `production-notes.md`, contract, authored timeline, scene and model. The package-consumer evidence is correctly limited: packaged guidance and helpers were used, and the author did not claim direct creator playback. Successful matrices/contract validation do not constitute visual delivery evidence.

The beginner argument is appropriate: identical asymmetric objects, fixed parallel world axes and the same camera establish a fair comparison. The persistent gold tip makes the first landing recognizable; lying on the next axis explains why that tip stays fixed during the second operation. Different final tips constitute a concrete counterexample. The scope avoids claiming every pair of rotations differs, and no unexplained matrix notation is imposed on the learner.

Two material planning recommendations were sent to root: shorten the original 48–78-second largely static ending, and expose the second quarter-turn with an active-axis cue plus a non-axis arm's sweep. The revised source is now 60 seconds and includes active axes and a blue-arm sweep. The ending's revised pace still requires actual full-film evidence. The left second-turn mechanism is evaluated below.

## Proof identity and evidence

Reviewed `output/rotation-transfer-draft/proof/film.mp4`, independently computed SHA-256 `cb2b2afb55596340a46d573e8615cdc08d81e9dccf7766f22de9b0856da47d37`. Complete independent decode: 1080 frames, 1920×1080, 60 fps, 18.0 seconds, zero audio streams, all successive PTS intervals regular. This proof represents **full-film seconds 14–32**, not the entire 60-second explanation.

Inspected 33 independent timestamps spanning the first turn, landing, second turn and hold; all four contact sheets viewed. Native 1080 frames viewed at local 0, 4 and 14 seconds. A subsequent three-frame investigation inspected frames 239/240/241 around the caption finding; two add new timestamps, for **35 distinct inspected frames** in total. Exact manifest: `.runtime/rotation-critic/proof-v2/metadata.json`; additional `caption-boundary.jpg` and native frame PNGs in the same directory. These are ordered encoded samples, not continuous playback.

## Supported visual observations

The bracket has visible shaded faces and unequal arms. Its motion is actual orientation change within fixed axes; the right unchanged object is a useful reference while the left turns. The composition leaves clear space between the trials, axis labels and captions. Objects are smaller than the full coordinate triads, but the distinct arms and gold endpoint remain legible at native 1080. No need for a camera move or additional decorative geometry was established.

Local 2–7 seconds (full 16–21) show the x axis highlighted and the gold endpoint carried from the upright z position to the negative y direction. The first-turn path is a clean thin curve, without the earlier author-reported filled wedge. Local 7–11 seconds then preserve that landing long enough to associate it with the y axis.

Local 11–16 seconds (full 25–30) show the y axis highlighted. The blue arm changes from the initial crosswise direction through oblique positions toward the lower direction while the gold endpoint remains at the same negative-y position. Native local 14 seconds shows both the fixed gold tip and the moving blue arm, with a clean thin blue sweep. This is actual visible evidence that the object is rotating even though the emphasized tip is invariant. It closes the source-only concern for the **left trial**. The right trial and both final orientations still need full-film inspection.

The gold arc arrowheads are very small and low-contrast compared with the main axis arrowheads at native local 0. The path itself is visible, and subsequent endpoint motion clarifies direction, so this is a bounded legibility recommendation rather than a broken geometric mechanism. A modest head-size/opacity increase would better support the caption “in the arrow's direction” before movement starts. It does not justify resizing the entire scene or reopening depth design.

## Required narrow correction: proof-clock caption flash

**Local 4.000 seconds / full 18.000 seconds / frame 240:** the final explanation caption appears over “First: turn around x.” Native `0240.png` shows the collision. Adjacent frames 239 and 241 are clean, establishing a one-frame flash in the encoded proof.

Frozen `source-snapshot/scene.py` line 197 includes a terminal-caption condition comparing source time `t` with local `timeline['duration']`. With source start 14 and duration 18, this condition becomes true in the middle of the proof at source time 18. Remove the redundant special case or compare using the same absolute time basis, `source_start + duration`. This is proof-specific; the 60-second full film with source start zero would not hit that comparison mid-film. Still, correct the predicate before carrying the source forward.

The author and root received the exact frame and source diagnosis. Fresh encoded evidence must close the narrow flash; the reviewed proof cannot be called artifact-free. No production changes were made by this reviewer.

## Decision and limits

The left-trial teaching mechanism, second-turn evidence, object identity and composition are sufficiently clear to carry forward. One isolated proof-clock caption defect requires correction. Aside from that finding, no material geometry or instructional obstacle to a full native render was established. A corrected source/proof handoff is pending; this review does not certify a future file automatically.

The 60-second film will still require sampled integration checks of the untouched introduction, reversed right trial, side-by-side outcomes and shortened ending. This local result is not a whole-film pacing verdict, continuous-motion certification, independent proof of all mathematical conventions, or creator-level similarity claim. The package demonstrably enabled an original topic-specific scene draft, but a successful fresh-consumer delivery remains contingent on the corrected final rendered artifact and its review.


## Proof v3 — narrow closure and full-render recommendation

Independently reviewed `output/rotation-transfer-draft/proof-v3/film.mp4`, SHA-256 `6809ad128cbce1aa40d96dbb19ca23d1ba4c45ebdec9f48f965b0c3c1239d483`. Complete decode again confirms 1080 frames / 18.0 s, 1920×1080 at 60 fps, zero audio streams and regular PTS. Inspected 10 independently extracted frames: 0, 60, 239, 240, 241, 300, 660, 840, 960 and 1079. Both sheets and native frame 0 were viewed. Evidence: `.runtime/rotation-critic/proof-v3/metadata.json` and adjacent images.

Frames 239/240/241 now consistently show only the first-turn caption. The premature final-caption flash is **closed in the encoded proof**. Native frame 0 also shows clearly recognizable gold direction arrowheads at both arc endpoints; the earlier weak-head recommendation is addressed. The later samples preserve the blue-arm sweep, fixed gold endpoint and clean result hold, without a new sampled regression.

**The corrected proof is accepted for proceeding to the full 60-second native render.** No additional proof revision is requested. This recommendation concerns the demonstrated left-trial mechanism and the repaired proof; the introduction, reversed right trial, final comparison and shortened ending still require actual full-film integration review. No broader similarity or continuous-playback pass is implied.


## Full 60-second film — independent integration review

Reviewed actual delivery `output/rotation-transfer-draft/visual/film.mp4`, independently computed SHA-256 `a8d54026d4a1f82ac515836d6e33822c7cfb8935530ffd9a01b5926f3ddf6239`. Complete independent decode: **3600 frames / 60.0 seconds**, 1920×1080 at 60 fps, zero audio streams, every PTS interval regular. Inspected **54 independently extracted timestamps** covering the introduction, accepted left mechanism, dense right-turn samples and final comparison. Adjacent frames bracket the 34/39/43/48/53-second transitions. All six contact sheets and native 45/55-second frames were viewed. Exact evidence: `.runtime/rotation-critic/full-v1/metadata.json` and adjacent PNGs/sheets.

At 0–12 seconds the same bracket and gold endpoint establish matched starts and fixed axes. The 12-second paths and readable direction heads prepare the operations. The opening holds geometry for orientation and caption reading; it is not a continuously active mechanism. The accepted left-trial state and repaired caption at full 18 seconds remain clean in this file.

At 34–39 seconds the right y axis is highlighted and the gold tip moves from +z to +x. The left completed object stays visible. At 39–43 seconds the right landing is held and explicitly named. During 43–48 seconds the right x axis becomes active while the blue arm visibly swings from downward through oblique poses to the other side. The gold tip remains at +x. Native 45 seconds exposes that moving-arm/fixed-tip distinction clearly. No filled arc wedge, unintended camera movement, caption collision or state reset appears in these samples.

At 48–60 seconds both complete objects, axis labels and gold tips remain visible from matched views, with explicit `TIP ON −y` and `TIP ON +x` labels. Native 55 seconds shows the different white-arm orientations as well as the markers. The final caption attributes the difference to the first turn changing the starting pose for the second, and limits the result to these fixed axes. This is an earned visual counterexample: the viewer has seen both identical starts and each ordered operation before the outcomes are compared.

The final comparison now occupies 12 seconds rather than the original 30. It provides five seconds to compare outcomes and seven for the final causal/scope statement. This closes the earlier excessive-ending recommendation for the bounded study; it does not certify subjective end-to-end engagement. The whole film remains a restrained, caption-led demonstration with substantial reading/orientation holds. Its merit is a traceable spatial mechanism, not constant motion or claimed imitation of a creator's complete style.

**Documentation correction only:** the author correctly notes that optional gold radius tubes at 48 seconds are inside the opaque white arms. I do not observe a separate highlighted radius in the delivered endpoint views. The visible arms, tips and fixed axes already establish the comparison, so no additional geometry or rerender is warranted. Update the contract/notes to describe these visible referents; do not claim the hidden radius as delivered evidence. This discrepancy does not undermine the visible counterexample.

**Decision: the full film passes this bounded sampled integration and teaching-clarity review. No material visual revision is requested.** The fresh-consumer exercise has produced an original, genuinely spatial, inspectable explanation with the critical local repairs integrated. This does not establish broad creator-level parity, general package reliability over arbitrary topics, every-frame correctness, continuous normal-speed smoothness or audio quality. No continuous playback is claimed. The documentation wording correction remains separate from the accepted pixels.
