# Euler rotation passage, rendered with animlib

This is the 30-second silent variation of clip time 0:30–1:00 (original video
4:30–5:00). It keeps the approved `2+3i` example, teal/orange components,
blue/violet position and velocity arrows, navy background, and all 18 cue times.

## Engine identity

The engine is `frontend/animlib` from local `3yellow3white`, branch `main`, commit
`c842afa84838a72fd2f8a3acfe8b5d5db2789f97`. An archive of this commit is stored at
`output/euler-animlib-0030-0100/main-source.zip`; the expanded snapshot and its
locked dependencies are under `vendor` in that output directory. No changes were
made to the user's original checkout or the archived library source.

The source is compiled by the library's QuickJS scene compiler and evaluated by
its seekable timeline. The unmodified `CanvasRenderer` draws its native geometry
and MathJax glyphs with its production WGSL shader and four-sample antialiasing.
The host uses Dawn's native D3D12 WebGPU device and an offscreen texture, following
the library's own native GPU test pattern. FFmpeg only encodes the GPU readback
frames into H.264. There is no Manim render or input video in this pipeline.

## Editable files

- `scene.template.js`: authored animation; native scene API only.
- `build-scene.mjs`: embeds glyph bounds measured by the library's MathJax layout.
- `scene.js`: generated, self-contained source suitable for animlib scene submission.
- `render.mjs`: native WebGPU host and 900-frame video exporter.
- `verify.py`: checks every frame and timestamp, event schedule, and engine source identity.

From the workspace root:

```powershell
node examples/euler-animlib/build-scene.mjs
node examples/euler-animlib/render.mjs --preview
node examples/euler-animlib/render.mjs
.venv/Scripts/python.exe examples/euler-animlib/verify.py
```

Native rendering requires Windows with a D3D12 WebGPU adapter. The renderer uses
the installed workspace FFmpeg binary. The library itself remains usable in a
WebGPU browser through its normal `createPlayer` interface; the source can be
submitted without this native export host.

## Scope and differences

The explanation shows `2 -> 2i`, `3i -> -3`, component addition, the full quarter
turn `(2,3) -> (-3,2)`, and the position/velocity interpretation of
`d/dt e^(it) = i e^(it)`. This is a silent excerpt with the same prerequisites as
the previous version. It is not a standalone narrated lesson or a pixel-identical
copy. Native MathJax typography, label trajectories, highlight behavior, and
transition easing differ slightly. No reference frames are embedded or sampled
by the renderer.
