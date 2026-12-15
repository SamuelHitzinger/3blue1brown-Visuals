# Sphere-area native-v1: independent encoded-image review

**Bounded verdict: revise.** Filled patch selection, actual band accumulation, attached area weights, and retention of the normal factor are material improvements over the original film. However, the held completed-sphere image still does not make closed-surface coverage sufficiently clear: overlapping translucent rings create dark polar ovals and competing rear/front boundaries. Correct patch counts and area weights cannot substitute for that visual requirement.

## Evidence contract

- Completed candidate: `output/divergence-sphere-area/native-v1/film.mp4`, independently verified SHA-256 `0fdb3a2b053862a2893aae7ba8eb235d9f0758de7688cf5b58568b49778069b0`.
- Independently decoded all 4,080 frames: 1920 × 1080, 60 fps, 68 seconds, zero audio streams, exact requested presentation-time grid. Source interval 388–456; source time = local time + 388. The completed render report also records retained genuine 4K output; this review inspected the delivery images, not that master.
- Extracted 68 states. Personally inspected 45 distinct candidate states at exactly 800 × 450, plus four of these at native 1920 × 1080: source 414, 419.1, 423.5, and 428. The evidence manifest explicitly lists inspected indices. Extraction of other states is not a claim to have viewed them.
- Independently inspected saved original-film PNGs at source 412, 416, 424, 428, resized to exactly 800 × 450. No protected full-film MP4 read or bypass.
- Independently inspected the actual primary reference screenshot pixels for `projection-equal` and `slice-into-rings`; provenance and observations are in `output/fresh-craft-review/sphere-reference-preparation.md`. Published stills only: no reference playback or audio.
- Source and CPU events were read to locate phases and identity handoffs, not used as visual proof. No source edits, GPU jobs, or package changes. Prior evaluations preserved.
- Evidence: `output/fresh-craft-review/sphere-native-v1/manifest.json`; reproducible extraction: `output/fresh-craft-review/extract_sphere_v1.py`.

## Findings against the proposed sphere experiment

| Criterion | Verdict | Observed result |
|---|---|---|
| Active curved patch is obvious at 800 × 450 | Supported | Source 414–415.983: filled gold patch dominates subdued grid, with a short leader to its area. Much clearer than the baseline outline. The entire sphere remains recognizable, although its context is quite faint. |
| Original patch survives inside the completed band | Supported in sampled states | Source 417, 418, 419.1: fill progresses around the actual sphere; original near-right patch remains brighter. Both front and far portions of the isolated band are visible, so the sixteen-patch collection does not silently become sixteen front-facing patches. |
| Each retained band has a spatially attached area weight | Supported in sampled states | Source 420–423.5: weights accumulate on the left and leaders terminate on successive physical bands. Earlier bands remain; the selected original band is identifiable. This is substantially better than the baseline's detached repeated terms. |
| Full collection visibly covers the complete sphere | **Partial; blocking for this pilot's coverage goal** | Source 423.5–433.983: the sphere outline is recognizable, but overlapping see-through belts, dark upper/lower ovals, and an upper-pole notch make closed coverage visually ambiguous. The caption asserts complete coverage more clearly than the image establishes it. See finding 1. |
| The common normal factor survives into area-to-flux multiplication | Supported in sampled states | `F·n=a` remains visible through collection. Source 425.3–426.8 shows separate cyan a and gold area factors reaching the product; source 427.2–428.4 completes the relation. The known factor has visible provenance. |
| Global context, relevant depth, and handoff preserved | Mostly supported | Curved patches and wraparound bands are relevant 3D. No decorative orbit or flattening surrogate. Source 434 restores the wireframe/interior context with the surface result retained; 444 and 455.983 preserve the independent volume computation. This does not certify an uninspected full-film splice. |
| Continuous perception and pacing | Unverified | Decode and samples cannot establish actual reading time, smoothness, cue order, or absence of transient collisions. Audio is intentionally deferred. |

## 1. Make completed coverage read as a closed sphere

**Source 423.5, 424, 428, 430, 433.983; local 35.5–45.983.** At both native and expected player size, the complete collection resembles stacked translucent belts. Dark oval regions remain near both poles, and a small dark triangular notch is visible at the upper pole. Rear/front edges and overlapping colors create extra apparent divisions. This persists through the final area and flux holds; it is not an isolated fade midpoint.

Learner consequence: the viewer can follow the counting action yet remain unsure whether the retained bands cover the polar regions and one complete closed surface. The formula `8 · πa²/2 = 4πa²` and the caption supply the conclusion while the shape leaves a competing impression of openings. This is a perceptual finding, **not a claim that the audited mesh records mathematically omit area**. The exact rendering cause has not been established in this review.

Reference basis: the inspected [rings illustration](https://storage.googleapis.com/3blue1brown-website-bucket/lessons/2018/sphere-area/slice-into-rings.jpg) keeps the near surface opaque and its rear portions hidden, with continuous polar closure and a clean spherical outline. Its bands subdivide one object rather than visually overlaying separate shells. The applicable principle is depth and coverage clarity, not blue coloring or a requirement to reproduce the creator's cylinder proof.

**Rank 1 bounded next experiment:** retain the existing patch identities, selection order, exact areas, leaders, equations, and known factor. Adjust the completed/accumulating surface rendering so foreground bands resolve into a coherent closed shaded surface; subordinate or occlude rear portions and remove the apparent polar openings/notch. Diagnose the cause before choosing whether opacity, depth treatment, polar tessellation, or normals need correction. Preserve the isolated first band's wraparound evidence. Do not repair the appearance with a flat disk or an unearned cap added as new area.

Success criteria: at source 423.5, 424, and 428, native and 800 × 450 views show an unmistakably closed sphere without dark hole-like polar ovals; eight contiguous band regions can be traced with their weights; the original highlighted patch remains recognizable; the first-band view still demonstrates the full wrap; mathematical coverage and original semantic identities remain unchanged. A new encoded pilot is required to accept this change.

## Other observations and learner reconstruction

The intended causal sequence is substantially clearer: one actual area patch → fill around a complete band → retain successively weighted bands → total area → multiply by the already established a. I do not require a new proof of equal-height band area or a cylinder derivation: the bounded assignment uses those area weights and focuses on collecting them. The earliest unresolved visual inference is the move from visibly collected belts to **complete closed coverage**, at source 423–424.4.

The eight small labels are readable with leader associations at 800 × 450 but create a left-side ledger. They are a marked improvement over disconnected terms and are not a blocker on their own. Quiet global grid during the single-patch hold is appropriate, though slightly more silhouette contrast could help retain context on less favorable displays. These are subordinate to the closed-coverage issue.

**Rank 2, continuous-perception gate:** watch the short patch additions and half-second band additions at player size, including the mathematical total and factor transfer around 424.4–428.4. The source 412 sampled transition contains overlapping formula glyphs while the long dot-product relation changes to `F·n=a`; inspect that experience rather than assuming a screenshot proves either acceptable motion or a sustained collision. Likewise the total-area row is temporarily absent during the factor handoff; samples establish semantic endpoints, not adequate reading time. Do not turn these watchpoints into new source changes without actual playback evidence.

At source 434 ± one frame the collected surfaces disappear for the independent interior calculation while the completed flux result survives. Sampled states show the expected ownership handoff. Its abruptness/readability still belongs to continuous review.

Silent captions are necessary evidence aids in the current scope; their presence is not an audio defect. Their eventual relationship with narration and the persistent equation layout remains a separate composition decision.

**Creator-level verdict: “extremely similar” remains unsupported.** This pilot closes much of the prior gap between area arithmetic and the object being measured. It still falls short in closed-surface rendering, and still-frame evidence cannot certify creator-level motion, pacing, or narration. Keep the successful causal structure while correcting the specific coverage image.
