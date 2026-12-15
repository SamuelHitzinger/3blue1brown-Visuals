# Matrix multiplication is composition

Seven original scene modules implementing the supplied `scenes.zip` storyboard with the actual `3yellow3white/frontend/animlib` compiler and native WebGPU renderer. Silent, 1920×1080, 30 fps, 224 seconds. The requested right formula panel is retained throughout.

## Editable sources

- `authors/s01.js` through `authors/s07.js`: separate scene authors' editable modules.
- `runtime.js`: shared mathematical geometry, clipping, single-head vector arrows, typesetting and timing helpers.
- `input/`: original supplied storyboard, scene prompts and timeline files, safely extracted with traversal checks.
- `generated/`: executable native animlib scene sources and ordered manifest.
- `style-contract.md`, `AUTHOR-CONTRACT.md`, `revision-ledger.json`: production contract, author interface and accepted revisions.

The `build.mjs` script compiles each scene with the preceding executed endpoint as its native `previous` state. All kept IDs use `s.previous.get` in successors. Source files are self-contained for native scene submission after generation; no imported raster animation is used.

## Runtime

The requested library was snapshotted from `C:/Users/samue/Stuff/3yellow3white/frontend/animlib`, branch `amilibsam`, commit `1d4aa2faded5e3420f623173a72ce6606edefc36`. The original checkout was left unchanged. The snapshot, per-file hashes and API report live under `output/matrix-astra/vendor/`. Its dependency directory links to the already installed local dependency set; see the provenance manifest. Rendering uses unmodified CanvasRenderer, MathJax vector outlines and Dawn WebGPU D3D12.

From the project root in PowerShell:

```powershell
node examples/matrix-astra/build.mjs
node examples/matrix-astra/render.mjs --preview
node examples/matrix-astra/render.mjs --scene 1
node examples/matrix-astra/verify-math.mjs
.\.venv\Scripts\python.exe examples/matrix-astra/verify-media.py --file output/matrix-astra/scenes/s01/film.mp4 --duration 32
.\.venv\Scripts\python.exe examples/matrix-astra/assemble.py
```

The native render host supports `--scene N`, `--preview`, `--times 0,1,2`, and an alternate `--manifest`/`--out`. Render and verify all seven scenes before assembly; their durations are 32, 32, 26, 36, 24, 38 and 36 seconds. Scene frame clocks concatenate without retiming. Assembly rejects stale source/dependency hashes or unverified boundaries.

`output/matrix-astra/film.mp4` is the finished playable film. `matrix-composition-editable.zip` preserves source, supplied inputs, the current library snapshot and verification records with their project-relative paths. The ZIP excludes Node dependencies, the Python environment and encoded media. On another machine, restore matching dependencies from `runtime-manifest.json`; the renderer's Windows D3D12 and FFmpeg paths may need local configuration. `package-sources.py` rebuilds the archive and checks every archived file's SHA256.

## Evidence and limits

`output/matrix-astra/scenes/sNN/` holds each candidate's exact endpoint PNG, initial/endpoint executed state, native review samples, encoded film and verification reports. Exact endpoint states are captured separately from the last encoded frame. `boundary-verification.json` measures persistent-object and camera equality at native handoffs. `math-verification.json` checks the shared origin and vector linear combination at every frame timestamp, the commuting example against 2R, and final figure vertices against their contemporaneous basis map. Encoded-media verification decodes every frame and checks duration, timestamps, resolution, frame rate, absence of audio and runtime snapshot hashes.

Independent perceptual review uses ordered native and encoded frame samples, including dense samples of critical actions. The available tools cannot provide agents with continuous normal-speed video playback; that modality remains unverified. Decoding the whole stream and inspecting frame sequences are not represented as continuous playback review. The playable MP4 is provided for normal-speed viewing.
