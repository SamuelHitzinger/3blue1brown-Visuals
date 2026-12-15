# Reference study — observed evidence and production consequences

Study date: 2026-10-06. Research agent: reference_research.

## Evidence limits

This study inspected actual YouTube playback frames from all five requested creators, sampled short temporal sequences, read creator-published chapter metadata, read two official 3Blue1Brown written lesson adaptations, and inspected the creator's actual caption/transcript repository. It did **not** watch all five videos continuously, hear their audio, or perform a perceptual voice comparison. Playback was muted. Sparse frames establish layout, object continuity and representation choices; they do not establish smoothness, easing, exact audiovisual synchronization, or overall production parity. No generated film was available to this researcher for comparison. No claim of “extremely similar” is supported yet.

YouTube transcript export returned no transcript for the transformer video. Its official caption repository provided an independent usable source. The repository now describes itself as deprecated in favor of Criblate; historical timing files remain useful, but should not be assumed to reflect later edits. Full third-party transcripts were not copied into this project. Local screenshots are research evidence, not reusable production assets. Full screenshots may include browser chrome and recommendations; exclude them from distributable plugin assets.

## 3Blue1Brown: high-dimensional geometry, not decorative 3D

[Video](https://www.youtube.com/watch?v=wjZofJX0v4M), [official lesson adaptation](https://www.3blue1brown.com/lessons/gpt/), [official sentence timings](https://github.com/3b1b/captions/blob/main/2024/gpt/english/sentence_timings.json).

Observed frames: 13:40 maps words to vectors in an oblique coordinate frame. 14:36 keeps a yellow target vector while a white neighbor occupies the same space. 14:41, seen in playback but not retained reliably, adds dim comparison vectors around that target. At 15:01 and 15:06, two colored vectors retain identity while their subtraction is introduced. At 15:12 the corresponding second pair and yellow difference vectors appear; the equation uses approximate equality. The backdrop is nearly black; axes and grids are subordinate to semantic objects. Three-dimensional projection is doing explanatory work.

Timing evidence: 13:44.18–13:51.78 contrasts ordinary coordinates with high dimensions; 13:52.28–14:00.44 names the dimensionality; 14:01.18–14:20.48 explains the projection bridge; 14:34.98–14:45.90 tests nearest neighbors; 14:58.30–15:13.20 introduces paired differences. At 15:27–15:40.78 the narration corrects the imperfect analogy. A bridge receives approximately 19 seconds; correction receives approximately 14 seconds. These are topic-specific observations, not universal pacing prescriptions.

## 3Blue1Brown: explanation structure from actual transcript

[Attention transcript](https://github.com/3b1b/captions/blob/main/2024/attention/english/transcript.txt), [official adaptation](https://www.3blue1brown.com/lessons/attention/).

The transcript first supplies intended behavior, then an explicitly hypothetical adjective–noun mechanism. It distinguishes that teaching example from an interpretation of real learned weights. Query/key vectors become matching operations before the compact formula is introduced. Softmax solves the stated normalization requirement. Masking is motivated by information leakage; setting entries to zero is considered and rejected because normalization would break. The value map first gets a comprehensible full-space interpretation, then its low-rank factorization is explained. Nonstandard explanatory names are identified as nonstandard. This is a useful standard for completeness: explain why each complication exists and identify every simplification.

Chapter 5's published boundaries devote 12:27–18:25 to embeddings and 22:22–26:03 to softmax/temperature. They support substantial time allocations for prerequisite mechanisms. They do not justify copying the same duration for unrelated audiences or topics.

## ScienceClic English: expose misleading models

[A new way to visualize General Relativity](https://www.youtube.com/watch?v=wrwgIjBUYVc).

Direct samples: at 02:30 a red cross marks the familiar dented-sheet picture; 04:00 shows a curved track and Earth on a gridded surface; 06:31 shows Earth and an apple inside a volumetric lattice. These are observed representational changes, not proof that all transitions are continuous. The official description frames the video around accuracy of the rubber-sheet metaphor and curvature of time. The practical lesson is to budget an explicit misleading-model correction, then change representation when the missing dimension matters. A beautiful surface can still encode the wrong causal story.

## Ari Seff: keep equations attached to operations

[What are Normalizing Flows?](https://www.youtube.com/watch?v=i7LjDvsLWCg).

Direct samples: 02:00 presents the change-of-variables expression with the latent variable colored green; 02:51 displays two coordinate systems labeled Z and X, a filled square on the source side, and the Jacobian above; 02:58 replaces the symbolic matrix with a numeric example. The retained 02:58 screenshot is partly outside the viewport and is not suitable as a composition benchmark. These frames support the use of color correspondence and a concrete local geometry example after symbolic notation. They do not establish that the entire lesson is dynamically animated or that its narration is complete.

## Reducible: separate existence, uniqueness, convergence, computation

[PageRank: A Trillion Dollar Algorithm](https://www.youtube.com/watch?v=JGQe4kiPnrU).

Observed 07:30/07:38 frames place a directed graph beside two different questions: uniqueness of a stationary distribution and convergence from initial distributions. Creator chapter metadata places stationary distributions at 06:26, irreducibility at 07:20, periodicity at 09:11, the ergodic theorem at 12:15, computation at 13:32, practical computation at 17:43 and PageRank at 19:29. This is strong evidence for a prerequisite ladder with separate failure modes before application. It is not evidence that every proof is complete. The 07:38 saved image is partially occluded by viewport position; use its visible questions, not it as a full-frame quality target.

## Artem Kirsanov: connect phenomena to abstract coordinates

[Neural manifolds — The Geometry of Behaviour](https://www.youtube.com/watch?v=QHj9uVmwA_0).

Direct samples: 11:55 shows a three-axis frame; 12:14 and 12:42 show the presenter against manifold illustrations. At 14:06 a rat appears; 14:16 couples that rat with a direction dial and a 3D frame; at 14:26 those objects persist while the dial and frame orientation differ. The temporal samples establish repeated visual anchors, not a verified continuous mapping between measured neural values and geometry. They suggest a production requirement: carry a physical or behavioral example alongside state-space representations so each coordinate has a meaning. Talking-head segments also mean “continuous explanation” must not be confused with “all objects always moving.”

## Derived production requirements

The following are our engineering and editorial proposals, not claims that creators use these numeric rules or workflows.

1. **One causal model per sequence.** Define persistent objects with IDs, units, coordinate frames and meanings. Save their state across beats. Prefer changing the model over discarding it and displaying a new card. A scene cut is justified by a new scale, representation or question, not a timer.
2. **Write dependency edges.** For every important conclusion, identify prerequisites and the exact beat that supplies each one. Mark dependencies as already known, taught, reminded or deferred. A deferred dependency must not secretly carry the current argument.
3. **Attach every mechanism sentence to an operation.** A verb such as stretch, accumulate, rotate, project, compare, mix, converge or integrate requires a visible corresponding action or an explicit reason it cannot be shown. A label reveal alone does not count.
4. **Dimension is a modeling decision.** Select 2D, 3D, sections, projections, linked views or parameter sweeps from the conceptual need. Never mandate 3D everywhere. For spaces above three dimensions, show the mapping and state which relations survive the projection and which may be distorted. Do not label a rotating arbitrary point cloud “high-dimensional space.”
5. **Use a concrete example, then challenge it.** Carry one example through the derivation, supply a counterexample where an assumption matters, and return to the opening question. A correct formula without its domain, failure case or interpretation can still be an incomplete explanation.
6. **Budget inference time locally.** Separate speech duration, animation duration and interpretation hold. The difficult step is allowed extra time; known setup is compressed. Compute timing from synthesized audio, then retime animation anchors. Never force a dense derivation into a preselected short total duration by accelerating the narrator.
7. **Simplifications require a ledger.** Record what is schematic, exaggerated, projected, hypothetical or omitted, and whether the spoken explanation discloses it. Do not present a pedagogical analogy as empirical discovery.
8. **Camera has a question to answer.** An orbit can disambiguate depth or expose an invariant; otherwise it distracts. Every camera movement should name its perceptual purpose. Labels remain readable through motion and occlusion.
9. **Audio quality is a separate gate.** Text analysis cannot certify natural speech. Require a reviewer capable of hearing the generated audio, checking pronunciation, emphasis, phrase endings, breaths/pauses, chunk joins and fatigue. Choose an original licensed voice; do not confuse imitation of explanation craft with identity imitation.

## Independent comparison protocol

Before claiming high similarity, give critics the final encoded film, its script, input coverage map, exact reference URLs, selected source time ranges and verified frame artifacts. Require separate assessments of mathematical correctness, dependency closure, representational fidelity, temporal continuity, visual hierarchy, speech naturalness and audiovisual timing. Critics must state what they actually watched or heard and provide timecoded defects. They must be able to fail the result despite passing automated checks.

For each generated 30–90 second mechanism sequence, choose a reference sequence with the same explanatory job: geometric operation, many-to-few-dimensional projection, counterexample, physical-to-abstract map or algorithmic iteration. Compare object persistence, meaningful state changes, screen-space hierarchy and time spent resolving each inference. Do not compare only opening frames, color palettes or number of transitions.

Automated checks can flag overlapping labels, offscreen geometry, silent gaps, clipping, unsupported claims, missing source coverage or motionless spans. None can prove engagement, narration naturalness or “extremely similar to 3Blue1Brown.” No release claim should be inferred from a weighted average that hides a failed core dimension. A voice or explanation failure remains a failure even if render quality is excellent.

Current study is an initial evidence corpus, not the requested large reference archive. Strong next expansion: a geometric proof from 3Blue1Brown outside machine learning, one full continuous 60-second mechanism comparison, and listening-capable review of the narration. Other creators' transcripts remain unverified here.

## Later topic-matched studies — 2026-10-06

The original non-ML sampling gap now has additional evidence: `eigenvector-reference-study.md` records twelve browser captures, including invariant vector families and a genuine spatial rotation-axis reveal. `divergence-reference-study.md` records six paused states and a public transcript from the creator's divergence lesson. Their manifests distinguish exact paused clocks, uncertain playing clocks, cropped compositions and observed video resolution. Reference pixels and transcripts remain local research inputs, outside the plugin distribution.

The eigenvector comparison led to reviewed PCA comparison/normalization mechanisms and a separate rotation hierarchy refinement. The divergence study informs the external lecture-note transfer experiment: preserve a local neighborhood and its signed face contributions before introducing the global integral. These extensions improve topic coverage; neither sparse frames nor source/transcript reading certify continuous playback, narration or overall creator-level parity.
