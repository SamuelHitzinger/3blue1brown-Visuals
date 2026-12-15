# Independent review: first complete spatial proof

Reviewer did not author the scene. Reviewed 2026-10-06. File: `output/spatial-proof/videos/scene/1080p60/SpatialProof.mp4`; SHA256 `E4715EB38CFD5C8AEB353067C6A7199E8014DC431AE9275E3ADD66FE90636C07`. Decoded metadata: **22.6 seconds, 1920×1080, 60 fps, H.264/yuv420p**. It is a silent graphics proof, not a narrated PCA explanation.

## Verdict

**Substantial, visible improvement in genuine spatial presentation, but not yet a clean production-quality pass.** The camera now reveals actual point/plane separation, depth is perceptible, and the projection is computed correctly. Material label and surface defects remain. This does not certify the user's near-reference similarity goal or the whole plugin.

## Evidence inspected

Extracted 19 temporal samples at 0.8, 2, 3.8, 5.5, 7.1, 8, 9.2, 10.8, 12, 13.3, 14.5, 15.7, 16.6, 17.5, 18.5, 19.5, 20.8, 21.8 and 22.5 seconds. Evidence is under `.runtime/spatial-critic/full/`; additionally inspected 10.8, 15.7, 20.8 and 22.5 at native size. Source, numerical report and the camera/label API reproduction were read. This establishes sampled geometry, composition and temporal correspondence; it is not continuous playback or a smoothness certification. Speech is not scored on a silent proof.

Reference pixels actually inspected: workshop 33:41, 39:05, 46:05 and 48:37, saved in `research/frames/workshop-*.jpg`. The [reference analysis](../research/animation-workshop-analysis.md) distinguishes these pixels from creator code and caption evidence. The workshop rendering viewport is embedded in an editor demonstration; its outer split-screen layout is not a finished-film template.

## Material findings

### P1: the selected-point and residual labels collide during their explanation

At **10.8, 12 and 13.3 seconds**, the gold `x` overlaps the first pink `x` in `x−x̂`. The collision returns at **20.8 seconds**. Native 1080p inspection confirms it; this is not contact-sheet downsampling. It occurs precisely where viewers must distinguish original point from discarded component.

Separate the labels through the entire camera path, or label the residual `r` with a short leader and a stable `r=x−x̂` identity. Keep the selected point label anchored but avoid relying on a fixed world offset whose projected position crosses another label. Inspect both endpoint views and intermediate camera angles.

### P2: the opaque-plane grid remains broken

At **7.1–13.3 seconds**, expected grid lines appear as short parallel scratches near the perimeter and vanish through much of the plane's middle. The same grid becomes complete after the filled surface disappears, especially **19.5–22.5 seconds**. This weakens the plane's orientation scaffold and looks like a graphics artifact. Replacing line primitives has not yet fixed the actual output.

Resolve the depth interaction, or intentionally omit the filled-surface grid and establish orientation by a clean boundary and two readable basis axes. Either can work; do not preserve partially visible accidental scratches. The clean wireframe after the reveal is useful and should remain.

### P2: the final formula refers to a basis direction whose label has disappeared

`u1` is removed before the side view and never restored. At **21.8–22.5 seconds** the final equation states both `r⊥u1` and `r⊥u2`, but only `u2` is labeled in the geometry. Restore the first basis label for the final comparison, placing it away from the reconstructed points near the arrowhead. The arrow itself remains, so this is a repair to correspondence, not missing geometry.

## Observed criteria, scored diagnostically

Scale: **0 = absent or failed; 1 = partial/inconsistent; 2 = clearly demonstrated in inspected evidence**. These scores diagnose specific observed criteria; they are not percentages of resemblance, audience-learning scores, or a statistical quality measure. No aggregate similarity score is given.

| Criterion | Prior PCA v6 spatial draft | Current proof | Evidence |
|---|---:|---:|---|
| Coherent spatial coordinate frame | 1 | 2 | Three axes, plane basis and floor share a readable world at 2/3.8/7.1s. |
| Perceptible depth and occlusion | 0 | 2 | Shaded spheres; plane hides lower-side points; side view reveals separation at 15.7/16.6s. |
| Camera reveals a mathematical relation | 1 | 2 | A broad plane becomes nearly edge-on while the selected normal stays attached; this makes lost thickness visible. |
| Object identity through projection | 2 | 2 | Gold original persists; copy descends to foot; aggregate points move toward their own feet with dim originals retained. |
| Geometry receives adequate frame area | 0 | 2 | No large static prose panel; selected construction is legible at native resolution. |
| Labels and formulas are readable throughout | 1 | 1 | Screen-stable typesetting improves; point/residual collision and missing final u1 prevent a pass. |
| Scaffold hierarchy and clean compositing | 1 | 1 | Severe triangle corruption is gone; opaque-plane scratches remain. Final double grid is busy but does not obscure the selected relation. |
| Native delivery resolution demonstrated | 0 | 2 | Actual encoded 1080p60 confirmed; previous 480p/15fps output was only a draft. Temporal smoothness still needs capable playback. |

## What the proof earns

At **9.2 seconds**, the moving copy connects the selected point to its projected foot. By **10.8 seconds**, the foot, residual, real world-space right-angle marker and projection equation coexist. From **13.3 to 15.7 seconds**, the camera changes the projected silhouette substantially; the normal segment becomes visibly distinct from the plane. The **15.7/16.6-second** view is the strongest demonstrated spatial improvement over v6.

The opaque sheet hiding lower points is not intrinsically a failure. It establishes occlusion, and the later surface removal reveals the whole cloud before aggregate projection. Keep that deliberate before/after. At **18.5/19.5 seconds** all-point connectors and motion establish correspondence; at **21.8/22.5 seconds** faint originals, bright reconstructed points and residuals coexist. The final source hold is 1.4 seconds: enough to verify a static endpoint exists, but not evidence that a novice can read the full symbolic conclusion in a narrated lesson. Final teaching pace must follow the selected voice and scope.

Source numerical checks agree with the construction: rank-two symmetric idempotent projector, residual dot products below 5e-16, 12 points on each side, and mean squared residual 0.2304 matching the discarded eigenvalue. These checks support mathematical integrity; the pixel observations separately establish visibility. The title's nearest-point claim is illustrated here, not fully proved; a finished explanation still needs its justification.

## Comparison with the actual workshop

Both the workshop viewport and current proof now emphasize an evolving spatial object over prose. Both use subordinate axes and persistent identities. The reference's luminous heads and fading history distinguish present from past; the proof's selected gold point and dim originals serve a related explanatory purpose using a different rendering style.

The workshop 48:37 frame has cleaner visual hierarchy than the proof's final double-grid view, and its equations avoid the demonstrated point-label collision. Smooth spheres are an original material choice, not evidence of matching the reference. Matching mechanisms and resolution alone do not establish aesthetic parity. Fix the three material findings and inspect the actual revised film before calling the spatial craft gate passed.
