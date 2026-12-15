# Independent spatial proof revision review

Reviewed v2 and final v4 on 2026-10-06; reviewer did not author scene or film. Final file: `output/spatial-proof-v4/film.mp4` (same content as `videos/scene/1080p60/SpatialProof.mp4`). SHA256 **64bb656c5e7b43b71d0f2fd0edd144e44f0d0180afb8b10c08195715820d9c56**. Independently confirmed **22.6 seconds, 1920×1080, 60 fps**. The frozen metadata records 1,356 frames and zero audio streams. The author rerendered with the guarded helper signature; its hash is identical to the independently inspected media.

## Verdict

**Passes the inspected-frame spatial graphics gate for this short proof.** All three material findings from review 1 are visibly resolved; no new material pixel or mathematical regression was found. This is a narrow evidence-based pass, not a claim of continuous-motion smoothness, a finished narrated lesson, reliable generation for arbitrary inputs, or near-exact reference parity.

No further cosmetic rerender is required by this review. The next valuable step is using these spatial mechanisms in the complete measured-narration explanation and reviewing that actual film, rather than treating this 22.6-second success as completion of the user's full goal.

## Evidence and regression results

V2 and v4 each received the same 19 temporal samples as review 1, spanning setup, plane creation, selected projection, camera reveal, aggregate projection and endpoint. V4 native-size inspection additionally covered **7.1, 10.8, 15.7 and 22.5 seconds**. Files: `.runtime/spatial-critic/v2/` and `.runtime/spatial-critic/v4/`. Frozen `scene.py`, `spatial-helper.py`, media metadata and prior numerical report were read. Still sequences do not establish every intervening frame or perceptual playback quality; audio is absent and not scored.

| Prior finding | Actual revised evidence | Result |
|---|---|---|
| Gold x overlaps pink x−x̂ | At 10.8/12/13.3 and 20.8 seconds the residual is a separate pink `r`; no prior collision recurs. Final identity defines r. | Resolved |
| Plane grid appears as perimeter scratches | V4 7.1/10.8-second native frames show a complete regular lattice across the opaque plane. At 14.5/15.7 seconds it remains attached to that plane as the camera turns. | Resolved |
| u1 missing from final geometry | At 20.8/21.8/22.5 seconds both u1 and u2 are present. The final caption gives `x=x̂+r` and `r=x−x̂`. | Resolved |
| Crowded final double grid | Floor disappears during the reveal; the endpoint keeps one plane grid. Slightly wider framing separates the geometry from the bottom identity. | Improved |

V2 already separated the residual label, restored u1 and cleaned the endpoint. Its plane was clean but had no material grid; the author's attempted shader modification had not affected the rendered material. V4 supplies the actual lattice. This distinction matters: the successful recipe is explicit shader files selected by `GridPlane`, not the earlier in-memory edit.

## Criteria against the failed baseline

Use review 1's scale: 0 absent/failed; 1 partial/inconsistent; 2 clearly demonstrated in inspected evidence. No aggregate similarity percentage.

| Criterion | Prior PCA v6 | First complete proof | V4 |
|---|---:|---:|---:|
| Coherent spatial coordinate frame | 1 | 2 | 2 |
| Perceptible depth and occlusion | 0 | 2 | 2 |
| Camera reveals mathematical relation | 1 | 2 | 2 |
| Object identity through projection | 2 | 2 | 2 |
| Adequate frame area for geometry | 0 | 2 | 2 |
| Readable labels/formulas through sampled sequence | 1 | 1 | 2 |
| Clean compositing and scaffold hierarchy | 1 | 1 | 2 |
| Native delivery resolution demonstrated | 0 | 2 | 2 |

This rubric is intentionally specific. All twos means these observed criteria are demonstrated, not that aesthetic excellence or the user's overall bar has been achieved.

## What remains convincing after revision

The initial camera change preserves a coherent three-axis world. At 9.2 seconds a copy of the selected point moves toward its own foot; the original remains visible. At 10.8 seconds the foot, residual and actual world-space right-angle marker form one legible construction. The side view at 15.7/16.6 seconds clearly exposes point/plane separation. The plane's temporary occlusion of lower points is legitimate depth evidence; its later removal reveals them before aggregate projection.

At 18.5/19.5 seconds point-to-foot correspondence survives simultaneous camera motion and reconstruction. At 21.8/22.5 seconds bright projected points coexist with dim originals and residuals. The camera-facing glyphs retain their typesetting under the shared-anchor helper. Final formula and heading stay screen-stable.

The gold x and reconstructed x̂ remain identifiable. The restored u1 is close to a projected sphere, but readable at native size; this is optional label-position refinement, not a new material blocker. The grid is more prominent than the workshop's thin axes, but now serves explicit plane orientation and does not erase the selected residual. No fake screen-space right angle was introduced.

## Reference and lesson limits

The observed workshop frames emphasize bright current states, controlled history, thin spatial scaffolds, stable equations and a changing camera view of numerical geometry. V4 implements those broad relationships with its own shaded-sphere/plane materials. It does not mimic the workshop's luminous-trajectory appearance exactly, nor should the workshop's editor split-screen be copied into a finished lesson.

This clip illustrates a projection; it does not explain why this plane is principal, prove the closest-point theorem, teach covariance, or establish high-dimensional generalization. Those obligations remain in the full film. Its 1.4-second final hold is a graphics endpoint, not evidence of suitable novice explanation pace. Continuous playback and the eventual voice/animation coupling need capable review before stronger claims.

## Reusable helper audit

See [spatial-helper-review.md](spatial-helper-review.md). An actual rendered pan exposed label drift; the parent narrowed the helper to validated origin-centered cameras rather than claiming unsupported pan behavior. Four tests pass independently, including that rejection. This proof uses orbit and zoom about the origin, so the restricted pan behavior is not a defect in the reviewed film.
