# Desmos Studio

Local Codex plugin for fast Desmos graph authoring through direct APIs. No computer-use tools, browser automation, clicks, keystrokes, DOM selectors, CDP, or WebDriver.

## Capabilities

- Persistent interactive Desmos 2D and 3D viewers, with expression editors. Create 3D with `settings:{calculatorType:"3d"}`.
- One-call batch editing: expressions, tables, notes, colors, labels, sliders, bounds and settings.
- Short JavaScript generators for large graphs; direct access to `calculator`, `Desmos`, and helper bridge.
- Local images, folders, clickable action configuration, native actions/ticker and raw state patches through an **experimental compatibility adapter**.
- Native slider animation and wall-clock scalar animation.
- One-call `desmos_shape` recipes for rotating 3D cubes, square pyramids and spheres. Reuses an existing 3D viewer; replaces graph contents.
- Structured scenes, object patches, mechanisms and supplied molecular coordinates through `desmos_scene`; numeric/motion/frame verification and inline previews in the same call.
- Numeric/list evaluation, expression error reporting, graph-state rollback on thrown errors.
- PNG/SVG exports through Desmos; JSON state save/restore; automatic local checkpoints.
- Separate session IDs and compact tool results; no full-state output unless requested.

## Install

Requires Node.js 22+ and Codex desktop with local plugins. No npm install needed.

The accompanying marketplace contains this plugin. Register its folder with:

```powershell
codex plugin marketplace add C:\absolute\path\to\desmos-marketplace
codex plugin add desmos-studio@desmos-local
```

The included `install.ps1` assembles/registers that marketplace from this package. Restart Codex or start a fresh chat if tools do not appear immediately. Invoke **Desmos Studio** or its `desmos` skill.

## API key setup

Get your own key at https://www.desmos.com/my-api. Create a graph and enter the key in its viewer, call `desmos_configure`, or set `DESMOS_API_KEY`. Local configuration lives under `%USERPROFILE%\Documents\Codex\DesmosStudio\config.json`; `DESMOS_STUDIO_HOME` overrides the data directory. Keys are browser API credentials, visible to Desmos and your local browser. This plugin does not provide a key or sign up for you.

`desmos_create({"demo":true})` explicitly selects Desmos's public documentation demo key for development/testing. It is **not** your production key or an access guarantee. Demo may stop working.

## Typical chat workflow

1. Reuse known session; otherwise use `desmos_sessions`. Create/open viewer only when needed.
2. One `desmos_shape`, `desmos_scene` recipe/patch, batch or script.
3. Include optional `verify` and `preview` in that same call. Stop after required checks pass.

New tools: `desmos_scene` (recipes and differential patches), `desmos_verify` (numeric, motion and frame evidence), `desmos_help` (in-tool schema), `desmos_connect` (register another local viewer runtime). Registration persists for future chats. Routine authoring requires no shell or file reads. Standalone servers also write `runtime-standalone.json`, a stable registration target. Set `DESMOS_STUDIO_PORT` to retain a specific local port across restarts; saved session URLs retain their capabilities.

Example: `desmos_scene({sessionId,recipe:"benzene",verify:{motion:["a"],render:true},preview:{width:800,height:600}})`. Then `desmos_scene({sessionId,patch:{animation:{speed:0.8}}})` changes speed without resetting phase. `paused:true/false` pauses/resumes. For slider-crank, parameters are `c` (crank radius), `l` (rod length), and `a` (angle); require `l > c > 0`.

Custom scenes accept sphere/point/segment/curve/surface objects, numeric or LaTeX coordinates, rotation, parameters and XYZ bounds. Molecules accept explicit atoms and bonds, with single/double/triple bonds. Coordinates are supplied, not predicted; no force field or energy minimizer. Custom implicit surfaces and parametric curves support organic forms. Recipes are schematic rather than physics simulations. Raw expression edits clear structured-scene metadata to prevent stale patches; clocks remain.

Keep the viewer tab open. It is the actual Desmos runtime. Closing it disconnects editing and stops animations; reopen the session's viewer URL to restore its latest checkpoint. One renderer per session is allowed. Saved graph sessions are listed after server restart.

Example generator: [`examples/kinetic-orbits.js`](examples/kinetic-orbits.js). Pass the file's source as the `code` argument to `desmos_script`. It builds sliders, parametric orbits, actions, clickable point and ticker in one call.

## API / standalone use

```powershell
node src/server.mjs --serve
node scripts/cli.mjs C:\path\to\runtime-PID.json desmos_create arguments.json
```

Server prints its runtime-file path to stderr. The runtime file includes a local bearer capability. CLI requires that exact file, preventing implicit selection of another chat's server. HTTP binds only to `127.0.0.1` on an ephemeral port. MCP is newline-delimited JSON-RPC over stdio.

Tools: `desmos_create`, `sessions`, `connect`, `help`, `shape`, `scene`, `style`, `flow`, `verify`, `configure`, `batch`, `inspect`, `evaluate`, `script`, `image`, `action`, `clock`, `history`, `export`, `import` (all with `desmos_` prefix).

## Boundaries

This supports **Desmos GraphingCalculator and Calculator3D API v1.11**, not every Desmos website/account feature. The API key must enable the requested calculator. 3D exports PNG/state only; SVG and asyncScreenshot are not implemented by its API. Geometry is not included. No Desmos account login, cloud save, sharing URL creation or website-tab takeover. Cloud-only ChatGPT would need a separately deployed remote MCP service.

Images/folders/ticker/clickable actions/raw slider settings rely on undocumented state or controller details. They can break even with a pinned API URL. The adapter checks supported state structure, verifies item types and ticker values, and restores prior graph state when an operation throws. It cannot validate every unknown field, and raw state remains experimental. Mathematical errors are reported, not automatically rolled back.

Arbitrary script code runs with the local viewer's browser privileges and must terminate. Only run code authored for the current request, not untrusted imported content. Graph state rollback cannot undo network requests, custom listeners or arbitrary JS timers. A timeout after dispatch has an **unknown outcome**; inspect before retrying. Timers are not real-time guarantees; browser background throttling applies. Studio clocks pause on renderer closure and resume from saved phase after reconnect/import. Network access to Desmos is required.

2D and 3D edits wait at most 750 ms for evaluator readiness and return an explicit `evaluation.status`. A pending evaluation leaves the edit applied; callers must verify before claiming success. PNG export rejects an unready evaluator. Known raw numeric style fields are converted to LaTeX strings before `setState`, preventing a confirmed worker-crash condition. Internal dropped-worker recovery is feature-detected, bounded and experimental. These safeguards cannot guarantee against network outages, arbitrary scripts or every future Desmos failure.

Sessions checkpoint approximately every two seconds and after normal edits, with atomic file replacement. Mutations return `persistence.saved`; a failed checkpoint reports "applied but unsaved". HTTP payloads are limited to 64 MiB. Duplicate viewers in one server cannot write checkpoints without the active renderer lease. Avoid opening the same saved session from two independently running server processes; each process has its own renderer and can overwrite that session's checkpoint. Session URLs and runtime files contain capability tokens; keep them local.

## Tests

```powershell
node --test tests/*.test.mjs
$env:DESMOS_CHROMIUM = 'C:\path\to\chrome-headless-shell.exe'
node tests/live.mjs
node tests/live3d.mjs
node tests/live-scenes.mjs
node tests/live-flow.mjs
node tests/live-style.mjs
```

Live tests load the local application in a hidden Chromium rendering process and communicate solely through HTTP/SSE and Desmos JS API. They use no browser control protocol. They require network access, including loopback. DESMOS_API_KEY selects a configured key; otherwise tests explicitly select the public demo key. Tests cover real expressions/evaluation, a 1,000-expression generator, images/folders, native action/ticker, native slider, host clock, errors, PNG/SVG and state restore. Physical clicking is not tested.

Sources: [Desmos API](https://www.desmos.com/api/v1.11/docs/index.html), [Codex plugin packaging](https://developers.openai.com/plugins/build/plugins). Independent personal integration; not affiliated with Desmos.

## Validation on 2026-10-19

13 unit/protocol tests and 10 real Desmos API integration checks passed. The synthetic 1,000-expression generator took approximately 2.1 seconds including evaluator settling; the complete orbit demo took approximately 123 ms. These are local measurements, not performance guarantees. Native ticker, native action, native slider, wall clock, images/folders, math errors and PNG/SVG/state export were exercised against the live API. The orbit recipe had zero expression errors. A separate read-only code review was completed; identified renderer ownership, save reporting and clock cleanup issues were fixed and regression tested. `validation.json` contains detailed live results.

## Version 0.3.0 validation on 2026-10-20

21 unit/protocol tests, all 10 existing real 2D checks and 4 real 3D checks passed. The 3D checks cover five successive shape calls (88–132 ms), rendered frame changes during rotation, raw numeric style normalization without a worker crash, and automatic clock restoration after renderer restart. In the user's existing viewer, cube and pyramid requests completed in 86 ms and 73 ms including evaluation and checkpoint save. These are warm-viewer API timings, excluding chat generation and cold startup. Reports: `validation-3d.json` and `live-viewer-validation.json`.

## Version 0.4.0 validation on 2026-10-20

33 unit/protocol tests, 10 real 2D checks, 4 real 3D checks and 11 MCP scene checks passed. MCP tests call a separate plugin process, register an existing viewer runtime, and manipulate it solely through plugin tools. Rendered previews were inspected; numeric crank/rod constraint and animation phase preservation were verified.

| Work, warm viewer | Measured complete MCP call |
| --- | ---: |
| Single-object patch, readiness and checkpoint | 58–70 ms |
| Sphere creation, numeric motion, two-frame comparison and preview | 779 ms |
| Slider-crank, same proof and preview | 450 ms |
| Benzene, same proof and preview | 473 ms |
| Methane, same proof and preview | 426 ms |
| Solar system, same proof and preview | 470 ms |
| Generated 72-site helical model, 143 objects, same proof and preview | 712 ms |

These timings include MCP transport, remote-runtime routing and checkpoint work, not model generation or cold viewer startup. They are local measurements, not latency guarantees. The helical model is synthetic geometry, not a validated chemical structure. Frame comparison proves visible change; it does not prove scientific or geometric correctness. See `validation-scenes.json` for raw results including separate startup measurement. Engine `timings` are a narrower measurement and labeled accordingly.

The release also fixes startup readiness races, scientific-notation coordinates, reserved radial parameter names, animation resets on speed changes, stale structured metadata after raw edits, and unbounded default 2D readiness waits. Pending edits remain applied and report unverified status. New code cannot eliminate delays caused by arbitrary scripts, network outages or renderer throttling.

## Live lecture-driven flow (0.5.0)

`desmos_flow` runs structured 3D choreography inside the viewer. New cues can arrive while an existing transition runs. No chat round trip is needed for each animation frame. Use `desmos_help({topic:"flow"})` for self-contained protocol/examples.

```javascript
// Adopt current structured scene without resetting its clock phase.
desmos_flow({sessionId, operation:"start"});
// New instruction interrupts current transition from its visible state.
desmos_flow({sessionId, operation:"push", source:"lecture", sequence:1,
  cues:[{id:"move-earth", durationMs:450,
    patch:{objects:[{id:"earth",radius:0.5}]}}]});
```

`start` may instead take `scene` or `recipe`. Cues take exactly one `patch`, `scene` or `recipe`. Stable object IDs preserve identity. Numeric positions, dimensions, colors and parameters interpolate; additions/removals fade; incompatible formula/type changes crossfade. Ordinary arbitrary expression scripts are outside the transition model. Flow supports the structured 3D scene schema.

Default `mode:"interrupt"` discards queued obsolete instructions and starts from current interpolated state. `mode:"append"` preserves chronology. Optional `atMs` uses playhead milliseconds since start, excluding pauses. Without explicit times, cues run sequentially from now (or end of existing queue for append). `durationMs` defaults to 350, range 0–60000; easing is smooth or linear. `lateToleranceMs` defaults to 1000; older cues are skipped and reported. Maximum queue 128; source sequence numbers reject stale packets. Use increasing sequence per lecture source; do not blindly retry timed-out mutations.

`status` exposes playhead, active cue, queue length, frame count, recent events and lastError. Acceptance is distinct from render verification. Use numeric assertions, motion/frame verification and previews at semantic milestones. `pause` freezes flow and running Studio clocks; `resume` continues them. `cancel` stops cues and keeps current graph; independent clocks remain. Raw batch/scene edits cancel competing flow. Reconnect/import restores flow paused, preventing stale lecture instructions from unexpectedly replaying. Explicit resume continues saved timeline. Pause a scene clock before tweening its variable; edit animation.speed to change rotation speed.

3D surface fades require an **experimental compatibility layer**: viewer enables Desmos beta3d at construction, and Studio sends surfaceOpacity through a feature-detected internal property dispatcher because v1.11's public setExpression whitelist drops it. Opacity is stored as LaTeX strings. Opting out with settings.beta3d:false disables flow support. Existing ordinary APIs remain available. Verified against current Desmos renderer; future changes, GPU load and background throttling prevent a hard real-time or flawless-operation guarantee. [Official 3D API documentation](https://www.desmos.com/api/v1.11/docs/3d.html).

Pipeline boundary: lecture capture/transcription and semantic instruction generation live upstream. They emit structured scene cues over MCP tools or the existing authenticated local RPC endpoint; plugin never evaluates transcript text as JavaScript. `examples/lecture-flow.mjs` exports a provider-independent async-stream adapter using an injected MCP client. `examples/live-flow.js` is a complete one-call choreography demo. No lecture source is connected by installing this feature; no background monitoring is scheduled.

## Version 0.5.0 validation on 2026-10-20

46 unit/protocol tests, 10 real 2D checks, 4 real 3D checks, 11 scene checks and 5 live-flow MCP checks passed. Flow checks cover rendered fades, mid-transition interruption, stale-sequence rejection, timed additions/removals and paused reconnect recovery. A regression test also covers interruption during a formula crossfade: temporary geometry disappears and target opacity is restored.

On the final isolated live-flow run, full MCP cue acknowledgment took 6 ms and interruption acknowledgment 12 ms. The corresponding animation-and-verification checks took 1,358 ms and 1,020 ms. These measurements exclude model generation; acknowledgment does not mean animation completed. See `validation-flow.json`, `validation-v05-2d.json`, `validation-v05-3d.json` and `validation-v05-scenes.json`.

Git rollback point before this feature: commit `434f7a9`, tag `desmos-studio-v0.4.0`. The repository is local; no remote push is performed by installation.

## Fast visual styles (0.6.0)

```javascript
// New scene and visual style in one MCP call.
desmos_scene({sessionId, recipe:"solar-system", style:{preset:"space"}});
// Restyle an existing graph while preserving geometry, clocks, and live flow.
desmos_style({sessionId, preset:"midnight"});
desmos_style({sessionId, background:"#172435"});
desmos_style({sessionId, preset:"paper", presentation:false});
// Optional supplied local raster, decoded once and saved with the graph.
desmos_style({sessionId, preset:"midnight", imageFilePath:"C:/images/backdrop.png"});
```

Presets: **midnight** (navy), **ink** (near black), **paper** (warm light), **space** (quiet stars), **classic** (white and editing controls). Normal style updates preserve the previous preset; selecting a preset resets previous image overrides. `imageDataUrl:null` clears a custom image; `texture:null` clears stars. PNG/JPEG/WebP backdrops support 3D only, up to 10 MiB and 16 megapixels. Images stretch to the view; these are fixed backdrops, not textures mapped onto geometry. Solid colors work in 2D and 3D. PNG exports include styling; 2D SVG retains native Desmos export behavior.

Styling adds no graph expressions or animation timer. Solid presets require no asset generation/network fetch. Space generates and encodes a small deterministic image once; repeated use caches it. Supplied images decode once until replaced. Backgrounds remain secondary to geometry. Returned palettes provide stable primary/secondary/emphasis/tertiary/neutral roles. Existing objects are never silently recolored; use darker palette colors for readable paper scenes.

Compatibility details: 3D colors use Desmos's internal graph-setting dispatcher, with beta3d color-space compensation verified against exported pixels. Raster backdrops use a transparent native canvas with a cached background image; PNG export composites the same image with a separate native renderer. This compensates for Desmos's stripped texture-background support. No computer use, external rendering service, or per-frame chat calls. Future Desmos internals may require adapter updates.

Validation: 3D checks assert actual PNG background pixels, evaluated motion, frame changes, image restore, invalid-image atomicity, and uninterrupted live flow. 2D checks verify styled PNG pixels alongside existing action/image/ticker/export operations. Warm complete MCP style calls measured **5–8 ms** for solids, **30 ms** for initial stars, **16 ms** for cached stars, and **16 ms** for the small local test image. These exclude model generation, cold startup, and optional screenshot verification; no fixed latency guarantee. Reports: `validation-style.json`, `validation-style-2d.json`.

Release checks: 51 unit/protocol tests, 5 style integration checks, 11 2D checks and 5 live-flow regression checks passed. Independent review inspected the actual dark/paper/space/image proofs and approved readability and reference inspiration for reusable styling. Paper proofs use explicit darker object colors. These are static styling proofs, not evidence of a complete explanatory sequence or temporal equivalence to 3Blue1Brown. Example PNGs: `examples/style-previews/`.
