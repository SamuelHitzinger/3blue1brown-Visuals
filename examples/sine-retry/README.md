# Sine transformations — root attempt

A 30-second silent animlib animation develops two connected pointwise operations:
`sin x -> 2 sin x -> -2 sin x`. A selected ordinate is copied and stacked, that
operation propagates across the wave, one doubled ordinate changes sign, and the
same sign change propagates to the entire curve. Local expressions and original
curves remain attached to the corresponding geometric states.

The scene uses the unmodified `3yellow3white` animlib on `main`, commit
`c842afa84838a72fd2f8a3acfe8b5d5db2789f97`, through its QuickJS compiler, seekable
timeline, native MathJax vector glyphs, and production WebGPU renderer. The shared
engine snapshot and locked dependencies are in
`output/euler-animlib-0030-0100/vendor`; the user's original checkout is untouched.
The offscreen export host uses Dawn/D3D12 and encodes fresh GPU frames with FFmpeg.
No input video or reference pixels are loaded by the renderer.

The native film is 1280×720, 30 fps, 900 frames, without audio. It is an original
style-transfer attempt, not a pixel-identical reproduction or a comprehensive
catalogue of sine transformations. The separate fresh Astra attempt is independent.

From the workspace root:

```powershell
node examples/sine-retry/build-scene.mjs
node examples/sine-retry/render.mjs --proof
node examples/sine-retry/render.mjs
node examples/sine-retry/verify.mjs
.venv/Scripts/python.exe examples/sine-retry/verify-media.py
```

`scene.template.js` is the editable authoring source. The build script embeds
native glyph metrics into `scene.js` and an eight-second `proof.js`. `--preview`
exports native samples without encoding the full film. Geometry vertices are
rounded to six decimal scene units (0.00009 pixels) to fit the library's compiled
scene budget; style-only wave changes are scheduled once to avoid duplicating
large geometry in per-frame tracks. Sine tessellation uses 160 segments across
16 radians, while every delivery-frame state follows the actual transformation.

Review and verification evidence lives in `output/sine-retry`. The original
eight-second proof was independently reviewed before full expansion. Source
subsequently evolved; the final film receives its own review and source hashes.
