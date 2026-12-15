# Eigenvector reference study: mechanism and substitution

Study date: 2026-10-06. Scope: actionable visual lessons for the PCA unit-vector → covariance-vector sequence. This document is original analysis; no reference assets or full transcripts are included.

## Evidence and limits

- [Official 3Blue1Brown lesson](https://www.3blue1brown.com/lessons/eigenvalues/) identifies Grant Sanderson and the September 15, 2016 lesson, and links directly to the creator source. The website calls it Chapter 14; the historical source filename is chapter10.py.
- [Official video](https://www.youtube.com/watch?v=PFDu9oVAE-g) was verified using the creator's [video_url.txt](https://github.com/3b1b/captions/blob/main/2016/eigenvalues/video_url.txt), rather than inferred from a search title.
- [Creator animation source, pinned revision](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py) was inspected. It exactly matches the currently fetched file. Its last file-changing commit is dated December 28, 2022, so it is evidence of authored mechanisms, not proof of the precise 2016 encoded edit.
- [Creator sentence timings, pinned revision](https://github.com/3b1b/captions/blob/008ed7b6d8352876201806fa6dd9f9eea7dd7267/2016/eigenvalues/english/sentence_timings.json) supply the time ranges below. They were updated March 1, 2024. Caption timing is evidence of where narration makes a claim; it does not independently verify the on-screen event's frame timing.
- **Initial source-only pass:** the in-app browser returned “Browser not available: iab”; browser inventory was empty. The later direct-frame pass below supersedes that availability limit, without establishing continuous playback or audiovisual quality. No video was downloaded or source re-rendered.

The initial pass added source and caption analysis. The later pass adds actual encoded-frame observations, with separate provenance and limits below.

## Concrete mechanisms to transfer

| Reference interval from captions | Creator-source evidence | Action for the PCA film |
| --- | --- | --- |
| 1:36.60–1:55.32: general vector leaves its span; 1:57.40–2:07.04: special vector stays on it | [VectorKnockedOffSpan / VectorRemainsOnSpan](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py#L197-L248) create the original span before applying the matrix. | Keep a faint, fixed reference line through the unit arrow. Show Cu away from the line for an off-axis candidate, then parallel at the optimum. A rotating candidate alone does not establish what the covariance map does. |
| 2:14.64–2:24.12: the first basis vector becomes three times itself | [IHatAsEigenVector](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py#L250-L305) connects the matrix column to the landing coordinates, with a brace on the resulting arrow. | Preserve the unit-length reference while its duplicate becomes the actual Cu. Show the true endpoint and ratio. The label λ should attach to measured stretch, not appear as an unrelated definition. |
| 2:38.50–2:47.14: a diagonal vector stretches by two | [SneakierEigenVector](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py#L320-L355) moves the coordinate label with the transformed tip while introducing the scalar multiplier; path_arc is explicitly zero. | For a pure stretch, use a straight endpoint path. Keep direction and origin fixed so the movement itself communicates scalar multiplication. Stage any free-vector comparison in a separate translation step. |
| 2:59.82–3:37.38: compare the two invariant families, then name eigenvectors/eigenvalues | [NameEigenvectorsAndEigenvalues](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py#L384-L473) includes a non-eigenvector and replaces physical descriptions with terminology after the transformation. | Earn “eigenvector” through parallelism before naming it. Preserve the same arrow while naming its property. A panel declaring no sideways component cannot replace seeing that property. |

The reference's important comparison is an invariant **span**, not merely unchanged orientation on screen. In PCA the covariance matrix is positive semidefinite, so the relevant eigenvalues are nonnegative; the general lesson's negative-eigenvalue example is useful context but should not be inserted as if it were a covariance case.

## Mathematical substitution should have a visible reason

The algebra sequence has a clear dependency order in the captions: equality of two operations at 5:40.68–5:49.90; their multiplication types at 6:01.92–6:10.54; constructing an equivalent matrix at 6:11.12–6:44.86; subtracting and factoring at 6:45.86–6:51.86. Those intervals establish a substantial explanation of why a rewrite is legal. They are not a reusable seconds-per-equation rule.

The [SymbolicEigenvectors source](https://github.com/3b1b/videos/blob/7588ef39f247bdc34b3134cbc12d1f6721c129a3/_2016/eola/chapter10.py#L653-L966) keeps the expression's constituent objects. It briefly emphasizes each side with a brace, builds the scaling matrix from basis-vector effects, moves the identity symbol into the right-hand side, then repositions the existing terms to subtract and factor. The scalar and vector identities retain their color assignments. This is source evidence of continuity rather than a succession of unrelated complete equation cards.

For the PCA derivation, an original analogous staging would be:

1. Keep V(u) = u·Cu anchored and the actual u/Cu pair visible.
2. Indicate the Cu factor and the geometric fact Cu = λu together.
3. Replace only that factor, yielding u·(λu), while leaving the expression prefix stable.
4. Extract λ to obtain λ(u·u), then associate u·u = 1 with the preserved unit-length reference.
5. Resolve to λ and return attention to the data spread, giving the number its statistical interpretation.

This five-step PCA sequence is our proposed adaptation, **not** a claim that the reference teaches covariance or performs this exact derivation. It should use existing narration anchors, with a short observation interval after each novel relationship. A complete-expression crossfade risks showing incompatible glyphs simultaneously; maintaining unchanged terms and replacing only the changed factor is the safer implementation.

## Pacing implications and a bounded review test

The source repeatedly separates preparation, transformation, interpretation and naming. For example, it reveals the span before matrix application and adds a relationship label afterward; its naming sequence pauses after transformed geometry. Holds serve a newly visible inference. The useful target is not permanent motion: every long spoken explanation should either prepare, execute, inspect or qualify a mathematical operation.

For the current eigen sequence, inspect the final encoded clip for these five questions:

- Can a viewer distinguish the original unit length, transformed endpoint and fixed span throughout the stretch?
- Does the ordinary off-axis case make the optimum's parallelism consequential?
- Does λ appear as the actual factor between the same geometric objects?
- Can each equation rewrite be followed by tracking the changed factor while unchanged terms remain legible?
- Does a hold offer a new relationship to inspect, or merely leave a completed prose panel stationary?

The source and transcript support these review questions. They do not establish that the current film passes them, or that its motion or overall quality matches 3Blue1Brown. That requires the independent reviewer to inspect the final encoded frames and transitions.

## Later direct-frame pass: 2026-10-06

The in-app browser became available. Twelve screenshots from the official video are retained locally in `research/frames/eigen-2026-10-06/`, with exact file hashes, clock evidence and framing limits in `manifest.json`. Reference pixels are excluded from the distributed plugin. No remote video was downloaded. Playback was muted; this is not an audio review.

The source video reported 1280×720 encoded pixels; the normal page displayed roughly 854×480 video pixels inside a 1254×706 browser screenshot. These observations therefore cannot grade native-resolution sharpness. Two screenshots crop the video top after player focus scrolled the page. Two playing screenshots have uncertain timestamps because the accessibility clock was stale; they are excluded from timed claims. The other captures use paused seek labels or the read-only DOM video's `currentTime`. Sparse samples do not establish continuous motion quality, easing or sustained pacing.

At 3:01.536 both invariant vector families occupy the same grid, before formal terminology. At 3:21.536 the transformed grid and an off-span pink vector remain visible alongside the physical stretch descriptions. At 3:31.536 the same families are called eigenvectors, with the horizontal family's eigenvalue written beneath it. These are actual pixels supporting the source-derived sequence: demonstrate a property, preserve its objects, then give the property a name. They do not establish the exact transition duration or every intermediate event.

At 4:06.536 and 4:11.536 a transparent colored cube changes orientation against a stable three-axis frame. At 4:16.536 a pink arrow through the cube is labeled “Eigenvector”; at 4:21.536 that arrow remains in the same direction and is labeled “Axis of rotation.” The cube, stable axes and distinguished arrow carry the claim. In these sampled states, there is no separate prose panel listing the same explanation. This supports a useful design question: can the geometric invariant receive the visual emphasis currently allocated to explanatory text? It does not imply that all films should use transparent cubes or omit comparison labels.

The direct evidence reinforces geometry-first naming and meaningful spatial invariants. Its relevance to the current PCA and rotation films is assessed separately in `evaluations/topic-matched-craft-review.md`; mechanism similarity must not be reported as creator-level parity.
