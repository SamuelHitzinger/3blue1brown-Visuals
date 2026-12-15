# Independent spatial helper review

Reviewed actual `studio/spatial.py`, `tests/test_spatial.py`, installed Manim CE 0.21 shader/API source, and a local encoded reproduction on 2026-10-06. No product code edited by reviewer.

## Confirmed finding: translated cameras break label anchoring

**P1 for reusable helper correctness, not a defect in the current origin-centered spatial proof.** `face_camera_label` promises a world-anchored label, but installed `position_point_into_frame.glsl` handles fixed orientation as `point + (R*anchor - anchor)` while ordinary geometry uses `R*(point-camera_center)`. The camera center is omitted for labels.

Actual repro: `.runtime/spatial-critic/label_pan_repro.py` puts an opaque native sphere and `face_camera_label(Text('X'))` at the identical world point `[0,0,0]`, then moves camera center to `[2,0,0]`. Encoded `.runtime/spatial-critic/pan-repro.png` shows sphere around x=307 and label around x=427: approximately **120 pixels of separation at 480p**. This is an observed render failure, not only a source hypothesis. Parent notified.

Correct the camera-center compensation with a regression covering nonzero camera centers, or explicitly constrain/validate origin-centered use rather than advertising general pan-safe anchoring. Shared glyph anchors fix intra-formula deformation but do not fix this camera translation issue. Any correction must preserve shape during rotation and retain label/world correspondence through a pan.

## Verified behavior

- All three existing tests passed when independently run: camera real Euler state/matrix update and gamma preservation, frame-scale endpoint, shared glyph anchor plus disabled depth.
- Independent additional probe moved camera to `[2,3,1]`, then called `camera_turn(...frame_scale=1.2)`: camera center was preserved and width reached the expected ratio.
- The shared glyph-center assignment is consistent with the installed fixed-orientation shader and avoids rotating each glyph around a different center. Depth disabling occurs after orientation registration, matching the measured API trap.
- Camera start state is captured at animation construction. The doc correctly requires construction immediately before playback; prebuilt queued turns would still use stale state. This is a documented caller requirement, not a newly discovered defect.

Existing tests do not render pixels, cannot certify occlusion/layout, and did not cover translated-camera label correspondence. The short actual render was necessary to reveal that gap.

## Resolution within declared scope

The parent changed the API to `face_camera_label(label, camera)`, validates an origin-centered OpenGL camera, and documents that it must stay centered throughout the label's lifetime. Four tests now pass on independent execution, including rejection of a translated camera before label registration. The previously failing pan is intentionally unsupported rather than silently misrendered. The current orbit/zoom-only spatial proof remains within the supported scope.

This resolves the overclaim for the narrowed API. It does not implement pan support; callers must not translate the camera later while registered labels remain. No additional helper correctness blocker was found in the reviewed supported behavior.
