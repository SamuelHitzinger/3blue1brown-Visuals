# Independent Astra sine transformation film

The scene is original geometry authored for 3yellow3white's native animlib. It uses the existing unmodified main snapshot at `output/euler-animlib-0030-0100/vendor`, including its compiler, timeline, MathJax paths and CanvasRenderer. The offscreen render host uses native Dawn WebGPU / D3D12 and encodes silent H.264 with FFmpeg.

From the workspace root:

```powershell
node examples/sine-astra/build-scene.mjs
node examples/sine-astra/render.mjs
node examples/sine-astra/verify-native.mjs
.venv/Scripts/python.exe examples/sine-astra/verify.py
.venv/Scripts/python.exe examples/sine-astra/sample-encoded.py
```

`scene.template.js` is the editable scene. `build-scene.mjs` adds measured native MathJax baseline information to create `scene.js`; a common em size preserves relative mathematical glyph dimensions. `render.mjs --preview` produces native PNG samples without encoding. `proof.scene.js` preserves the seven-second review scene; its video and verification are in `output/sine-astra`.

To render the preserved proof independently, run `node examples/sine-astra/render.mjs --proof`, then `.venv/Scripts/python.exe examples/sine-astra/verify.py --proof`.

Timing: 0–7s doubles one selected ordinate; 7–12s carries the same map across positive and negative lobes; 12–18.6s retains that wave while translating its copy right by pi/2; 18.6–23.1s establishes the coordinate relation and its inverse; 23.1–24.8s substitutes the original input into the local expression; the resulting geometry remains to 30s.

See `style-contract.md` for reference evidence, scope and design intent. Media verification establishes duration, every decoded frame, frame timestamps, resolution, silent audio state and matching native library sources. It is separate from the independent visual gate.
