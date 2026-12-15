# Spatial renderer quality: frozen v4 comparison

Status: frozen-scene comparison and compensated-grid experiment complete. Date: 2026-10-06.

## Scope and provenance

The comparison holds the accepted `output/spatial-proof-v4/scene.py` geometry, camera move, labels, colors and timing fixed. The four-second animation 11 is source time 11.9–15.9 seconds. `.runtime/visual-quality/scene.py` changes only the helper import to a frozen local copy. The MSAA variant additionally substitutes a four-sample framebuffer with explicit resolve. Source hashes are in `.runtime/visual-quality/source-provenance.json`; video hashes and decoded metadata are in `.runtime/visual-quality/decoded-verification.json`.

Native test frames 0, 60, 120, 180 and 239 are pixel-identical to accepted-v4 source frames 714, 774, 834, 894 and 953 (decoded RGB mean absolute difference 0 in all five). This comparison therefore measures raster quality on the accepted scene, without attributing scene redesign to the renderer.

## Actual encodes

| Variant | Raster | Decoded frames | Rate | Duration |
| --- | --- | --- | --- | --- |
| Native OpenGL | 1920 × 1080 | 240 | 60 fps | 4.000 s |
| Four-sample MSAA OpenGL | 1920 × 1080 | 240 | 60 fps | 4.000 s |
| Genuine UHD OpenGL | 3840 × 2160 | 240 | 60 fps | 4.000 s |
| UHD downsampled with Lanczos | 1920 × 1080 | 240 | 60 fps | 4.000 s |
| Width-compensated UHD OpenGL | 3840 × 2160 | 240 | 60 fps | 4.000 s |
| Width-compensated UHD downsampled | 1920 × 1080 | 240 | 60 fps | 4.000 s |

Every decoded presentation interval is 1/60 second (floating point tolerance). The four 1080p variants contain no consecutive pixel-identical frames. UHD is verified by decoded raster size and frame count, not a renamed quality preset or enlarged 1080p input.

## Native-pixel and temporal inspection

`.runtime/visual-quality/comparison-{0,60,120,180,239}-native-pixels.png` contains equal-coordinate native-pixel crops at segment times 0, 1, 2, 3 and 3.983 seconds. `.runtime/visual-quality/temporal-native-pixels.png` shows eight adjacent encoded frames at 1.500–1.617 seconds. These sheets do not upscale the output pixels. The original four-second video files remain available for playback. This report describes decoded metadata and sampled visual inspection, not continuous playback observation.

The UHD-downsampled labels have visibly cleaner curved outlines, particularly the italic x, r and projected-x hat. Sphere silhouettes, thin geometry and diagonal sheet edges are cleaner. Four-sample MSAA gives a smaller improvement to geometric silhouettes; it does not sufficiently address the grid pattern inside the surface shader. In the adjacent-frame strips, native/MSAA grid coverage and glyph outlines appear more uneven than the downsampled version.

The uncompensated UHD grid is visibly thinner and fainter. Its shader uses `1.2 * max(fwidth(uv.x), fwidth(uv.y))`; those derivatives describe render pixels, so rendering at twice the width and height halves the resulting final-output line width. This is a scene shader scale issue, not evidence that supersampling itself damages the grid.

The compensated scene changes exactly that multiplier from 1.2 to 2.4. At segment times 0 and 2 seconds it restores the original grid's visual weight while keeping the cleaner glyph and geometry edges. The eight adjacent frames show the same benefit with the moving camera. At 3.983 seconds, the nearly edge-on plane still has a dense bright grid and the projected-x label overlaps its sheet; supersampling does not fix those composition choices. This is a rendering-quality recommendation, not a pass for the whole scene's camera or label layout.

For a controlled final comparison, both UHD sources were downsampled with identical settings: `scale=1920:1080:flags=lanczos`, `libx264`, CRF 18, preset `slow`, `yuv420p`, no frame-rate conversion. `uhd-down1080-controlled.mp4` supersedes the earlier medium-preset downsample in the regenerated comparison sheets. The old file remains intact; current hashes are in decoded-verification.json. No sharpening or frame interpolation was applied.

Static heading crops across all 240 frames differ from frame zero by at most 0.11 RGB levels on average (0–255 scale) in the existing variants. These tiny encoded-pixel differences are not treated as a ranking metric; no geometric heading movement is visible in the sampled frames. Frame uniqueness and regular timestamps also do not establish absence of perceptual shimmer.

## Performance limits

Existing logs show approximately 60.6 native, 56.1 MSAA and 35.7 UHD frames/second near the end of the animation render loop. Those are progress estimates from individual runs, excluding setup and final encoding; they are not a controlled hardware benchmark or end-to-end throughput claim. The compensated four-second UHD render process completed in 10.19 seconds including startup and Manim encoding, and its render plus downsample took 11.4 seconds. These are single-run observations. MSAA requires a custom renderer path; UHD rendering uses the ordinary OpenGL path.

## Recommendation

Use real 3840 × 2160 at 60 fps for the final visual render, then Lanczos downsample to a 1920 × 1080 delivery copy with the tested CRF 18/slow/yuv420p settings. Keep native 1080p60 for fast composition/camera iterations. Make 2× supersampling an explicit option. Do not increase gloss, blur, sharpening or bloom to conceal edge aliasing. Multiply screen-pixel shader widths by the render/output scale (2 here) to preserve their authored weight. Keep this explicit in the scene shader or a supplied scale parameter: world-unit tube radii, glyph sizes and mesh dimensions must not be doubled. A deliberately finer grid remains an independent artistic choice. No audio changes are part of this investigation.

Reproduction helpers live entirely in `.runtime/visual-quality`: `run_compensated.py` creates the isolated width-compensated UHD variant; `check_comparison.py` re-decodes the variants and regenerates metadata and review crops. Product and shared spatial helpers are not edited by this investigation.
