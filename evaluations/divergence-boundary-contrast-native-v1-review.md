# Boundary contrast native-v1: independent encoded-image review

**Bounded verdict: supported.** The comparison-only revision closes the observed native-v2 held-state contrast failure at exactly 800 × 450. The smooth gold surface, dashed tangent boundary, and cyan staircase contour can now be distinguished simultaneously. The face-family weighting and head-to-tail construction remain visible. This accepts the isolated contrast improvement; it does not accept continuous pacing or establish creator-level similarity.

## Evidence and limits

- Inspected completed `output/divergence-boundary-contrast/native-v1/film.mp4`; independently verified SHA-256 `a83ab824d5e518149a9f429ec9e55459ca2f92e52197e4564679c7b4f68375bb`.
- Independently decoded all 2,520 video frames: 1920 × 1080, 60 fps, 42 seconds, no audio. This was a decoder check, **not continuous viewing**. Source time = clip time + 346 seconds.
- Extracted 78 states; personally inspected 36 distinct candidate states at exact 800 × 450 and four of those at native 1920 × 1080. Manifest records the exact inspected frame indices and image dimensions. Other extracted frames are available evidence, not claimed as personally viewed.
- Re-inspected two native-v2 comparison states at exact 800 × 450: source 356.25 and 361.75. Compared all 76 shared extracted native PNG pairs computationally: 47 pixel-identical, 29 changed. Two additional candidate samples had no matching prior saved PNG. Pixel equality supports preservation only at those sampled instants.
- Evidence: `output/fresh-craft-review/boundary-contrast-native-v1/manifest.json`; extraction script `output/fresh-craft-review/extract_boundary_contrast_v1.py`. Prior reviews and PNGs preserved. No protected full-film MP4 access, source edits, GPU render, or ACL changes.
- Applied `skills/explanation-video/references/review.md`: expected-player-size and phase-specific contrast checks, causal reconstruction, explicit modality limits. Reference-role basis remains the previously inspected saved primary reference pixels documented in `output/fresh-craft-review/reference-preparation.md`; no new reference playback or audio review occurred here.

## Bounded acceptance conditions

| Condition from the pre-render plan | Verdict | Encoded-image evidence |
|---|---|---|
| 1. Actual surface, tangent, and staircase distinguishable at player size | Supported | Held source 356.25, 356.9, 358.0, 358.9, 360.0, 361.75. Subdued gold fill retains the actual surface; dashed gray perimeter retains tangent identity; cyan stepped contour makes the approximation legible. This is a material gain over both native-v2 comparator images. |
| 2. Step identity survives refinement without restoring mesh clutter | Supported for held states | The coarse step profile reads at 356.25. The finer contour at 358 and 361.75 retains that identity; internal/rear edges remain subordinate. At native size the internal structure can still be inspected. The gold surface remains present rather than being erased to reveal the steps. Transition qualification below. |
| 3. Finite sum and tangent target remain comparable | Supported visually | Cyan and white arrows retain a common visible base, distinct arrowheads, scale label, and finite separation. The gap decreases across the 2 × 2, 4 × 4, and 8 × 8 held states. The clearer subdivision label avoids overloading n. This visual review does not independently rederive area-vector values or replace the existing mathematical audit. |
| 4. Family isolation, unit-normal/area distinction, weighted chain and resultant preserved | Supported | Source 352.25 isolates green x faces and their area total; 353.5 isolates violet y faces; 355.4 isolates gold z faces and its total. The three colored weighted components form the inset chain. Source 355.5, 355.6, 355.8, 355.983 show the resultant being constructed from that chain, rather than appearing without its cause. Native checks at 355.4 and 355.8 confirm the same relationships. |
| 5. Global context, captions, local relation and return preserved | Supported in sampled states | Source 346, 350, 366, 370, 374, 387.983 retain the complete boundary, q, local enlargement/shrink, return, and final theorem context. The first/last clip samples are pixel-identical to native-v2. This checks the pilot endpoints, not an uninspected splice into the protected full film. |

Under the original six-criterion hierarchy plan, criteria 1–5 are supported by sampled images, with criterion 2's specific held-state failure now closed. **Criterion 6 remains unverified:** dense frames, a complete decode, and exact timing cannot establish experienced cue order, reading time, motion continuity, or pacing.

## Phase and join observations

**Introduction and weighting, source 352.25–355.983:** selective fills still make the currently explained face family dominant. The comparison contour does not prematurely overwhelm that construction. The causal path is visible: selected family area → signed weighted component → joined components → cyan resultant. The chain is small at player size, but the revision has not removed it or hidden it behind stronger comparison geometry.

**Held comparison, source 356.25–361.75:** this is the substantive success. Native-v2 made the steps a faint interior lattice beneath gold fill. Here, the outer stepped silhouette carries the approximation's identity while the interior remains quiet. A viewer can point to the three geometric roles before relying on the bottom caption. This follows the observed reference practice of preserving the whole object while making the currently compared local structure selectively legible; it does not merely copy a palette.

**Refinement transitions:** samples at 357 ± 1/60 and 359 ± 1/60 preserve their outgoing held states. At source 357.5 and 359.5, the outgoing staircase and cyan sum are almost invisible while the target/smooth surface remain. By 357.983 and 359.983 the finer staircase and cyan sum are clearly back. These are transient replacement phases, not held-state contrast failures. Still, actual playback must establish whether this reads as refinement or briefly as removal/recreation. Do not cite the held-state pass as evidence that the transition experience has passed.

**Comparison entry/exit:** source 355.983 → 356.0 changes from completed weighted chain to comparison; source 361.983 → 362.0 changes to field/normal variation on the shrinking patch. Adjacent sampled frames show coherent geometry and no stale face-family fill. The exit intentionally restores stronger gold surface fill. Whether these cue changes allow enough time to parse is a continuous-perception question.

## Learner reconstruction and remaining work

The inspected visual sequence supports reconstructing the intended argument: preserve q and the complete boundary; enlarge the same patch; collect coordinate-face areas with signed unit-normal directions; add their weighted components; compare the resulting finite vector with the tangent target; refine; shrink the local patch; return to the complete boundary. I found no new unearned mathematical step introduced by the contrast revision. The earliest unresolved perceptual risk is whether the short chain-to-resultant handoff around source 355.5–356 is comfortably readable in real time, followed by the refinement fades. These are not newly proven timing defects.

Ranked remaining actions:

1. **Continuous perception gate for this pilot:** watch source 351–362 at the expected player size, followed by the complete 42-second clip. Check that family area weighting, the half-second resultant build, and the two refinement replacements are perceived in the intended order. If the midpoint fades read as loss of identity, retain a faint outgoing contour/sum until the replacement is legible. Do not implement that conditional change solely from this still-frame review.
2. **Next major craft experiment remains sphere area collection, source 412–428:** make the actual patch → full band → complete sphere collection carry the arithmetic, as specified in `output/fresh-craft-review/next-contrast-and-sphere-plan.md`. This is a design hypothesis for later work, not acceptance of unseen sphere revisions.

Audio is deliberately deferred, so missing narration is not a defect here. Silent captions remain useful for this review. Their persistent layout and the full film's broader composition still require a separate craft judgment when narration is introduced; this contrast pass does not endorse permanent caption density.

**Creator-level verdict remains unchanged: “extremely similar” is not supported.** This is a successful, limited correction to explanatory hierarchy, not evidence of parity across the full film's composition, motion, pacing, and narration.
