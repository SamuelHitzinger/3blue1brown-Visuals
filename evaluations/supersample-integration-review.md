# Supersampling integration review

Date: 2026-10-06. Scope: `studio/cli.py`, `studio/spatial_meshes.py`, `tests/test_render_environment.py`, `tests/test_spatial_meshes.py`, and the supersampling guidance in the production and animation-workshop references.

## Findings

No actionable regression found in the reviewed code or documentation. No production edits were made by this review.

## Evidence

- `python -m unittest tests.test_render_environment tests.test_spatial_meshes`: all 9 tests passed. Checks cover genuine larger render dimensions, downsample delivery settings, rejection of wrong dimensions, preservation of an earlier film on failed delivery validation, invocation-isolated output discovery, renderer forwarding, output-local caches, and separate material selection for two grid planes.
- Independently decoded the existing CLI smoke's source and delivery: 3840×2160 source and 1920×1080 final, each 60 frames at 60 fps. That smoke uses Cairo, as its report states; it is not claimed as OpenGL pixel evidence.
- Compared `GridPlane.get_shader_wrapper` with the installed Manim CE 0.21 implementation and its renderer call site. The override preserves the same vertex data, indices, uniforms, depth-test flag, textures and primitive, and changes only shader-folder selection to the instance property. The actual renderer reads that folder when constructing its shader.
- Independently rendered two `GridPlane` instances together through actual OpenGL: XY square basis with `pixel_scale=1`, and a 45-degree rotated XY basis with `pixel_scale=2`. The encoded 960×540 frame visibly retains the thin square lattice on one plane and the thicker diagonal lattice on the other. Neither plane inherits the other's basis or width. Artifact: `.runtime/visual-quality/instance-planes.png`; source: `.runtime/visual-quality/instance_planes.py`; raw clip: `.runtime/visual-quality/instance-smoke/videos/instance_planes/540p15/InstancePlanes.mp4`. The 0.2-second smoke decoded to three frames at 15 fps and exited successfully.
- The CLI checks the oversized encoded source before any scale operation and checks final delivery dimensions/fps before replacing `film.mp4`. Default supersample 1 retains the video-copy path. Supersample 2 retains the quality preset's fps and uses the tested Lanczos/CRF 18/slow/yuv420p path.
- Documentation correctly keeps supersampling optional and separates edge quality from grid density, camera composition and world-unit geometry. It describes derivative-width compensation rather than multiplying geometric sizes.

## Limits

The nine tests are focused implementation checks, including mocked rendering/muxing. The decoded Cairo smoke supplements them with a real supersampling pipeline result; the separate short OpenGL smoke verifies per-instance materials in encoded pixels. The latter is static and does not establish temporal or full-film visual quality. No full-film playback or audio review is claimed.
