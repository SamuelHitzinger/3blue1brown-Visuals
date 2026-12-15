# Methanol combustion in 3D

Three original 40-second scenes explain methanol's structure, ignition and a selected carbon pathway, then conserved-atom accounting and net energy release. The film is silent, 1920×1080, 30 fps. Concise labels identify molecules and distinguish a schematic from a physical trajectory.

## Editable content

- `authors/s01.js` through `s03.js`: separate scene authors' modules.
- `authors/proof.js`: initial six-second motion proof.
- `runtime.js`: molecular coordinates, native sphere/bond construction and animation helpers.
- `generated/`: executable native animlib scenes and ordered manifest.
- `style-contract.md`, `timing.json`, `scientific-sources.md`, `revision-ledger.json`: design, timing, chemistry sources and review history.
- `input/`: the supplied ANI1 and ORCH1 skills.

All rendering uses the actual updated 3yellow3white library. The current repository moved `frontend/animlib` to `shared/animlib`. The unmodified source snapshot is from branch `amilibsam`, commit `9acab7cf13327071d871ed1c46d464e3bcf4b8b0`; its path and hashes are in `output/methanol-astra/vendor/source-manifest.json`.

Native QuickJS compiles the scenes. Native geometry, MathJax glyphs, timeline, camera, shaded tessellated spheres and depth-tested meshes are rendered by CanvasRenderer through Dawn WebGPU D3D12. Every frame is exported from the GPU to PNG, then FFmpeg encodes the sequence. No source-video frames are reused.

## Reproduction

### Live browser demo

Run `node examples/methanol-astra/serve.mjs` from the project root, then open
`http://127.0.0.1:5174/`. The fullscreen canvas, play/pause button and global seeker
reuse animlib's own demo interface. All three original generated scenes compile
and render live through the native browser Player; the MP4 is not used.
The seeker spans 0–120 seconds and playback advances between scenes automatically.
Space toggles playback while the canvas has keyboard focus. Use a WebGPU-capable browser.
The server binds only to local loopback. Current background server PID: 22168.

Run from the project root in PowerShell:

```powershell
node output/methanol-astra/vendor/node_modules/typescript/bin/tsc -p output/methanol-astra/vendor/shared/animlib/tsconfig.build.json
node examples/methanol-astra/build.mjs
node examples/methanol-astra/render.mjs --scene 1
node examples/methanol-astra/render.mjs --scene 2
node examples/methanol-astra/render.mjs --scene 3
node examples/methanol-astra/verify-chemistry.mjs
.\.venv\Scripts\python.exe examples/methanol-astra/verify-media.py --duration 40 --file output/methanol-astra/scenes/s01/film.mp4
.\.venv\Scripts\python.exe examples/methanol-astra/verify-media.py --duration 40 --file output/methanol-astra/scenes/s02/film.mp4
.\.venv\Scripts\python.exe examples/methanol-astra/verify-media.py --duration 40 --file output/methanol-astra/scenes/s03/film.mp4
.\.venv\Scripts\python.exe examples/methanol-astra/assemble.py
```

The host also accepts `--preview`, `--times`, `--manifest` and `--out`. Proof build uses `node examples/methanol-astra/build.mjs --proof`, then `render.mjs --manifest examples/methanol-astra/generated/proof-manifest.json --out output/methanol-astra/proof`.

The editable archive preserves project-relative paths but excludes installed dependencies, Python environment and large media. The local `vendor/node_modules` junction reuses existing packages; exact versions are listed in `vendor/dependency-versions.json`. On another machine, install compatible dependencies into `output/methanol-astra/vendor/node_modules`, provide Python with PyAV/Pillow/numpy and the expected FFmpeg executable, or adjust the host paths. The current host targets Windows D3D12.

## Interpretation and verification

The 18 persistent atoms conserve 2 C, 8 H and 8 O in `2 CH3OH + 3 O2 → 2 CO2 + 4 H2O`. Methanol uses NIST experimental coordinates; other structures are idealized. Sphere sizes are display conventions. The carbon pathway omits partners and branches; the overall regrouping is atom accounting, not one elementary collision, a unique isotope route, or molecular dynamics. Water is gas in the flame model. Energy is qualitative; no numerical activation barrier or combustion enthalpy is asserted.

Boundary checks compare actual native endpoint states with successor starts. The host retains the Dawn runtime explicitly through asynchronous readbacks. Repeated native state evaluation must match exactly; separately recorded raster checks tolerate only a tiny antialiasing footprint (48 channel samples, maximum 64/255, mean below 0.001/255). This is not a claim of bit-identical GPU rendering.

Media verification decodes every frame and checks timestamps, dimensions, rate, duration, silent audio state and library hashes. Independent visual review uses ordered native and encoded samples, including joins. Continuous normal-speed perceptual playback is unavailable to the agents and remains unverified. See the output verification reports for exact checked artifacts and limits.
