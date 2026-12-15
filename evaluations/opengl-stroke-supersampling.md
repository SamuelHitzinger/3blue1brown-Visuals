# OpenGL vector strokes under 2× supersampling

Date: 2026-10-06. **Result: ordinary OpenGL vector strokes need no extra width compensation in the tested pipeline.** Preserve existing Arrow, Line and NumberPlane stroke values. Keep the separately tested derivative-width compensation for the procedural GridPlane shader.

## Frozen actual-render comparison

The native reference is `output/pca-eigen-motion-check/videos/pca_eigen_focus/1080p60/PCAEigenFocus.mp4`, animation range 24–27. The exact native scene snapshot was copied into `.runtime/visual-quality/stroke-scale/frozen_scene.py`; SHA-256 `e3657b586a72f2df84a614ac549e9c5f308d95bb05ff5c2cd80ea233591f306c`. Its bytes were verified identical to `output/pca-eigen-motion-check/scene.py` after rendering.

The focus wrapper is frozen as `frozen_focus.py`; its only adaptation changes the PCAFilm import from the active example to the frozen scene. The `output/pca-v10/timeline.json` input is also copied into the experiment directory. `command.json` records original input hashes, exact command, environment scale and render result. No production source was modified.

Both native and UHD variants use the same four-animation range at 60 fps. UHD was genuinely rendered at 3840×2160 with `EXPLANATION_RENDER_SCALE=2`, then downsampled to 1920×1080 using Lanczos, libx264 CRF 18, preset slow, yuv420p. All three files decode to **364 frames at 60 fps, duration 6.066667 seconds**. The UHD render process completed successfully in 16.89 seconds on this workstation; this is a single observation, not a benchmark.

## Observed pixels and width checks

Native-pixel comparisons were generated at matching frames 0, 60, 120, 180, 240, 300 and 363. Inspected endpoint, mid-motion and completed-state crops preserve NumberPlane grid/axis thickness, the long ruler, and Arrow shaft/head proportions. At frame 120 (2.000 s), the right-hand moving arrow has the same geometric extent and weight in both variants. At frames 300 and 363, the completed arrows retain their proportions; downsampling improves edge and glyph smoothness.

Pixel cross-sections at frame 120 give the following approximate full width at half maximum (FWHM). These are encoded-pixel diagnostics measured across the same isolated screen coordinates, not a perceptual quality score or a world-space radius estimate.

| Isolated cross-section | Native 1080p | 4K downsampled to 1080p |
| --- | ---: | ---: |
| Faint horizontal grid near y = 418 | 2.39 px | 2.61 px |
| Vertical axis near x = 716 | 2.48 px | 2.45 px |
| Gold arrow shaft at x = 1410, vertical cross-section | 7.14 px | 7.22 px |

Minor antialiasing, subpixel and encoding differences remain. There is no half-width result resembling the uncompensated procedural GridPlane. Multiplying these ordinary vector strokes by two would make the final design heavier.

This agrees with the installed Manim CE 0.21 shader: `quadratic_bezier_stroke/vert.glsl` computes `v_stroke_width = 0.01 * stroke_width`, a geometric/frame-space width independent of raster resolution. The renderer's antialias transition width separately scales by `frame_height / pixel_height`. Higher resolution therefore supplies more samples of the same stroke geometry. The procedural grid is different because its authored width explicitly uses `fwidth` derivatives in render-pixel units.

## Evidence and limits

Artifacts live under `.runtime/visual-quality/stroke-scale/`: `compare-120.png`, `compare-300.png`, `compare-363.png`, full native/downsampled frame PNGs, `metadata.json`, `stroke-profiles.json`, and the actual UHD/downsampled clips. `compare.py` regenerates the native-pixel crops and cross-section results. `.runtime/visual-quality/run_stroke_scale.py` records/repeats the frozen-source render procedure.

This report uses actual encoded frames and decoded clip metadata. It does not claim continuous playback observation or a full-film pass. Its conclusion covers the tested default CE 0.21 OpenGL vector-stroke path; a custom pixel-based shader requires its own scale treatment. No further GPU work was started after the full production master began.
