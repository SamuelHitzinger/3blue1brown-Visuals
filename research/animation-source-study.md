# Animation mechanics from creator source

Inspected 2026-10-06 using the connected GitHub read tool. Source: `3b1b/videos/_2024/transformers/embedding.py`. Pinned file revision: `f986605165fb9077f58f39b8cd227bb74c722fc4` (2025-09-05). Its content was verified identical to the fetched current file. The revision postdates the sampled 2024 video, so code is corroborating implementation evidence, not a guaranteed reconstruction of the released edit. No source code was copied into the plugin.

## What makes the sampled sequence work

| Source location | Verified mechanism | Consequence for our implementation |
|---|---|---|
| [Word2VecScene, lines 612–641](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L612) | Uses actual GloVe word vectors and a three-component covariance eigenspace basis. | Geometry should come from a model/data transformation when the claim is quantitative; decorative random point clouds cannot substantiate claims. |
| [Grid styling, lines 643–661](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L643) | Main grid and secondary grid use different stroke widths and opacities. | Spatial scaffolding must be visible without competing with the argument. |
| [Labeled vector, lines 663–692](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L663) | Projects a word vector, anchors its label, and continuously faces the arrow toward the camera. | Labels and arrow shapes need camera-aware behavior; static placements will break during orbits. |
| [LearningEmbeddings, lines 1065–1092](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1065) | Label positions update from arrow endpoints. Camera motion runs concurrently with repeated coordinate changes. | Use shared state and updaters for coupled motion rather than generating unrelated snapshots. |
| [Progressive updates, lines 1094–1104](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1094) | Each update interpolates endpoints toward target coordinates, using a half-second change followed by a half-second hold. | Micro-pauses can make discrete optimization updates legible. This is source-specific timing, not a global rule. |
| [Color matching and first difference, lines 1164–1183](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1164) | Equation pieces take vector colors. Initial camera move spans six seconds; difference-vector growth occupies only part of a five-second simultaneous action. | Overlap camera motion and semantic events deliberately; do not serialize every animation by default. |
| [Second pair, lines 1185–1204](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1185) | Copies existing vectors and labels into the analogous pair; copies the existing difference with a delayed sub-interval. Camera reframes to contain both, then moves over ten seconds. | Spatial analogies should grow from objects viewers already understand. Keep both cases visible for comparison. |
| [Equation rearrangement, lines 1207–1225](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1207) | Repositions existing equation pieces along arcs rather than replacing the whole equation. | Algebraic continuity matters as much as geometric continuity. |
| [Correcting demonstration geometry, lines 1246–1256](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1246) | Introduces the actual queen vector from the idealized one and dims the latter to 20% before removing it. | A caveat can itself become an explanatory visual comparison rather than a disclaimer sentence. |
| [Nearest neighbors, lines 1601–1672](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1601) | Target stays present, camera rotates one degree per second, annotation panel stays fixed in frame. Each old candidate remains at 20% opacity while the new candidate receives attention; per-candidate hold is half a second. | Prior states can form a dim visual memory. Fixed overlays and world-space objects need separate coordinate systems. |

## Critical caution: explanatory geometry is sometimes deliberately altered

The source does not support a simplistic rule that all displayed geometry is an untouched literal measurement. [Lines 1110–1113](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1110) rescale a basis direction; [1127–1129](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1127) reposition vector pairs; [1148](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1148) constructs an idealized queen location. [1283](https://github.com/3b1b/videos/blob/f986605165fb9077f58f39b8cd227bb74c722fc4/_2024/transformers/embedding.py#L1283) also adjusts later example endpoints. The sampled transcript explicitly corrects the queen analogy, but this study did not verify disclosure of every coordinate adjustment.

Our stronger requirement: distinguish schematic demonstration from measured evidence in the plan and presentation. Never let an attractive analogy become an unqualified quantitative assertion. For a PCA film, a projection that preserves neither selected variance nor the declared coordinates would be a correctness failure even if the camera and colors resemble the reference.

## Compatibility consequence

This source uses Grant Sanderson's `InteractiveScene`, camera frame controls, `LabeledArrow` and animation APIs imported through `manim_imports_ext`. These are not proof that identical calls exist in Manim Community. Recreate the explanatory mechanism using the installed renderer's supported API; do not paste these calls into a Community scene and assume compatibility. Persistent geometry, transform correspondence, low-contrast history and meaningful camera timing are the transferable ideas.

## Evidence-based additions to critic prompts

- At each analogy, can the reviewer trace the original objects into the second case? Cite the generated timestamp where correspondence becomes visible.
- Does the camera reveal structure while labels remain anchored and readable, or merely add motion?
- When a candidate is replaced, does enough of its prior state remain to support comparison?
- Does the formula transformation preserve recognizable pieces and color meanings?
- If displayed data are modified for exposition, is the claim explicitly schematic and is any important discrepancy shown?
- Does the generated film give its hardest bridge enough real time? Compare a mechanism to the reference's overlapping 5–10 second actions, not to a count of scenes.
