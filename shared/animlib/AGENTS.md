# animlib — for agents

You write a scene as JavaScript (`export default scene(options, s => { … })`) and drive everything else through the
`animlib` CLI. Every command prints one JSON object on stdout; read `status`, `result`, `diagnostics` and
`artifacts`. Exit codes: 0 ok · 1 a mandatory check failed · 2 bad input · 3 invalid scene · 4 missing dependency
(asset, GPU, ffmpeg) · 5 evidence unknown · 6 tool defect.

Requirements: Node 22+. `look` and `render` need a native WebGPU adapter; `render` also needs ffmpeg (`FFMPEG` env
var or on PATH). Run `animlib doctor --gpu --ffmpeg` first. In Windows PowerShell, use `npx.cmd animlib …` if the
execution policy blocks `npx`.

## The loop
1. `animlib target show <id>` — what to make (`mustShow`), the roles and events your scene must bind, the machine
   checks, the visual questions, required assets and recipes.
2. `animlib recipes`, then `animlib new <dir> --recipe <id> --target <id>` — a working scene.js + shot.json to start
   from. Put prepared structures where shot.json's `assets` point.
3. Edit scene.js. `animlib compile scene.js --config shot.json` until it compiles; read `diagnostic.hint` — it names
   the real API when you guessed one. Look APIs up with `animlib docs <symbol or topic>`; do not invent them.
4. `animlib target check <id> scene.js --config shot.json` (or `animlib check … --assertions a.json`). Fix failures at
   the reported witness time.
5. `animlib look scene.js --config shot.json --times … --strip …` — open the PNG artifacts and read `layout` (where
   each element is on screen). Judge the target's visual questions yourself.
6. Repeat 3–5. Finish with `animlib render scene.js --config shot.json --out preview.mp4`.

## Done means
The target check's `machineVerdict` is `pass`, you looked at frames around every event, and every `mustShow` item is
visible. If something cannot pass, stop and report exactly which check fails and why — never edit target files,
weaken a check, or claim acceptance (`acceptance` stays `needs-review` until someone reviews the frames).

Read `animlib docs workflow` for units (the most common trap), the JSON shapes and known pitfalls.
