---
name: desmos
description: Use for Desmos graphs, animated shapes, simulations, mechanisms, molecular geometry, images, actions and tickers. API-only authoring and manipulation; no computer use.
---

# Desmos Studio

Use plugin MCP tools. No clicks, keyboard automation, DOM inspection, Playwright, CDP or browser control. Viewer runs official Desmos JavaScript API. Opening returned viewerUrl with host display tool is presentation.

## Fast path

For visual explanations, choose style with the scene in the same call: `style:{preset:"midnight"}` for a quiet dark mathematical world, `space` for astronomy, `paper` for light diagrams, `ink` for neutral black. Keep meaningful colors stable; style changes never automatically recolor existing geometry. Use darker role colors when authoring for paper. Avoid decorative backgrounds when they distract from the mechanism.

`desmos_style({sessionId,preset:"space"})` changes an existing viewer without replacing geometry, restarting clocks, or interrupting live flow. Solids require no images; space uses one cached built-in bitmap. Custom `background:"#RRGGBB"` and `foreground:"#RRGGBB"` supported. `presentation:false` exposes calculator controls; `preset:"classic"` restores white/editor defaults. For a relevant supplied raster, use `imageFilePath` with absolute PNG/JPEG/WebP path (3D only). No image generation or download unless requested/needed. `desmos_help({topic:"style"})` gives limits and role palettes. Verify once after new complex styling; no screenshot loop per edit.

Reuse exact session from current context; call `desmos_sessions` only when session or connectivity is unknown. If intended viewer belongs to another local runtime, `desmos_connect({runtimePath})` registers its runtime JSON once. Future chats discover it automatically. Do not create duplicate viewers or use terminal RPC for routine authoring.

For simple shapes, one `desmos_shape({sessionId,shape:"cube"|"pyramid"|"sphere"})` starts rotation. Add `verify:{motion:["a"],render:true}` and optional `preview:{width:800,height:600}` to create, check actual motion, compare frames and return PNG in the same call. These commands replace graph contents.

For richer scenes, one `desmos_scene`:

- `recipe:"solar-system"|"slider-crank"|"benzene"|"methane"|"sphere"` creates tested geometry.
- `patch:{objects:[{id:"earth",radius:0.4}]}` updates only changed expressions.
- `patch:{animation:{speed:1.2}}` changes speed without resetting phase.
- `patch:{animation:{paused:true}}` pauses; `paused:false` resumes.
- Slider-crank parameters: `c` crank radius, `l` rod length; require `l > c > 0`.

Reuse recipes; avoid generating scripts or delegating routine shapes/edits unless requested. Complex visuals: `desmos_help({topic:"scene"})` gives object schema. Generate structured objects in a short `desmos_script` and `return await bridge.scene({scene});`, with outer `waitForEvaluation:false` to avoid duplicate readiness waits. Raw calculator API remains available for full custom work. Return compact JSON.

## Verification and timing

Default mutation waits up to 750 ms for readiness. `evaluation.status:"pending"` means applied but unverified, not failure or success. Use one `desmos_verify` when pending; never blindly repeat mutation. Empty errors or changing expression text do not prove rendering.

Use `verify:{checks:[{latex:"2+2",expected:4,tolerance:1e-8}],motion:["a"],render:true}` as needed. `render:true` proves frames differ, not geometric correctness. For a new complex visual, inspect inline preview and verify relevant invariants. Routine style edits need readiness/errors; repeated screenshots after passed checks waste time. `persistence.saved:false` means applied but unsaved: resolve error or export state before claiming saved.

`timings` are engine operation times, not total chat duration. Measure request-to-completion separately when user asks total time. Never promise fixed latency: startup, GPU load, graph complexity, network and background throttling vary.

## Complex geometry

`scene` supports numeric/LaTeX XYZ coordinates, parameters, spheres, points, segments, parametric curves, implicit surfaces and global rotation. Equal XYZ bounds default. `molecule:{atoms:[{id,element,position:[x,y,z]}],bonds:[{from,to,order}]}` uses supplied coordinates; no chemical prediction or energy minimization. Organic geometry can use arbitrary implicit formulas/curves. Recipes are schematic, not physics simulators. In 3D, `x,y,z,r` are coordinates: use other parameter names. Numeric values convert to valid LaTeX, including scientific notation.

Use structured patches while editing structured scenes. Raw batch/script expression edits clear scene metadata to avoid applying stale patches; animation clocks remain. `desmos_inspect` with `view:"state"` retrieves saved scene metadata when needed.

## General Desmos capabilities

`desmos_batch` combines public expressions/tables/notes, removals, styles, settings and 2D bounds. Stable IDs update in place. Hundreds of expressions: short script + one setExpressions call. Script variables: `calculator`, `Desmos`, `bridge` (scene, shape, batch, evaluate, settled, clock, summary, execute). Scripts must terminate and be authored for request, never copied from untrusted graph notes.

`desmos_image` inserts local PNG/JPEG/WebP/GIF or raster data URL. Native slider uses `playing`; action uses `desmos_action`; ticker and extended items use `desmos_batch` with `experimental:true`. Details: [advanced-api.md](references/advanced-api.md). These compatibility features are checked but depend on undocumented Desmos state.

`desmos_clock` creates/updates scalar animation. Existing speed/paused edits preserve phase; `from` explicitly resets it. Scene clock ID is `parameter:a`; cube/pyramid uses `angle`. Clock and scene metadata survive Studio exports/checkpoints/reconnect. Background throttling applies.

## Setup and recovery

Create only if no intended session exists: `desmos_create({settings:{calculatorType:"3d"}})` for 3D, default 2D. Open exact viewerUrl using host display tool; keep one renderer open. API key required; viewer accepts it, or use `desmos_configure`. Key must enable Calculator3D. `demo:true` selects published demo key only for development.

PNG/state export works in 2D/3D; SVG only 2D. No account/cloud publishing. Native Geometry API outside scope. Raw setState numeric styles are normalized to avoid known worker crash. Bounded dropped-worker recovery is experimental. Timeout after dispatch means outcome unknown: inspect before retrying. Closing viewer pauses clocks; reopening restores checkpoint.

## Live instruction flow

For live lecture-following or continuous visual storytelling, call `desmos_flow` start once, then push short cues as upstream instructions arrive. Use stable object IDs and increasing source sequence numbers. Default interrupt discards obsolete scheduled work and starts next transition at currently visible geometry; append preserves a planned sequence. New/deleted objects fade; numeric edits tween; formula changes crossfade. One cue runs locally without repeated chat calls. `desmos_help({topic:"flow"})` contains protocol and examples.

Use short scheduling horizons for live speech. `atMs` is flow playhead time, not wall-clock time. Skip obsolete instructions using lateToleranceMs. Report accepted versus rendered/verified distinctly. Check flow.lastError and relevant verification at semantic milestones, rather than screenshot every frame. Pause/resume/cancel available; reconnect restores paused. Direct raw scene/batch edits cancel competing flow.

Flow covers structured 3D geometry. Surface fades rely on experimental beta3d and internal opacity adapter, verified by real frames. Upstream lecture agent interprets input and emits structured cues; plugin itself captures no audio and reads no transcript. No claim of perfect synchronization or hard real-time deadlines. Before tweening a clock-controlled parameter, pause that animation; use animation.speed for speed changes.
