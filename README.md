# Explanatory film generator

Topic in, film out: an LLM agent plans, writes, checks, reviews and renders short, labels-only explanatory
animation films for any field — molecular and cell biology, mathematics, physics. The quality bar is the
WEHI / Drew Berry style of molecular film applied everywhere: whole systems moving together, continuously and
plausibly, with purposeful camera work and short labels beside what they name.

```sh
npm ci && npm run build
node director/src/cli.ts make "Why a shear transformation preserves area" --seconds 40 --size 1920x1080
node director/src/cli.ts resume films/why-a-shear-transformation-preserves-area   # continue a run
node director/src/cli.ts check                                                    # verify the model login
```

Requirements: a Pi login (`~/.pi/agent`, provider `openai-codex`; model `gpt-6.3-astra`, override with
`FILM_PROVIDER` / `FILM_MODEL` / `FILM_THINKING`), ffmpeg (`$FFMPEG` or on `PATH`), a native WebGPU adapter.

## How a film is made (`director/`)

1. **Plan** (`planner.ts`, `plan.ts`): a typed plan — question and visible answer, sourced claims, and scenes.
   A scene is one continuously evaluated system (camera cuts inside it keep state) with entities, overlapping
   events (what changes, what causes it, what keeps moving), camera shots, labels with reading time, continuity,
   and **assertions** checked on sampled scene state (10–30 samples per second depending on the check; see
   `animlib docs assertions`). Molecular scenes choose real PDB structures before committing.
2. **Author** (`author.ts`): a model session writes the scene against the animlib API with host tools on
   immutable candidates — `compile`, `edit`, `check` (assertions), `look` (event-aligned frames + motion strips),
   `docs`, `dispute`, `submit`. Submission is gated: it must compile, create every planned entity, hit the
   duration and pass every undisputed assertion.
3. **Review** (`critic.ts`): a separate session judges the rendered frames and evidence (causality, concurrency,
   motion, camera, labels, completeness); up to two repair rounds; the best gate-passing candidate is kept.
4. **Render and assemble** (`film.ts`): content-hashed renders on native WebGPU, crossfades or cuts between
   scenes, `film.mp4` plus `report.json`. Every stage is resumable from the run directory.

SDK: `import { makeFilm } from './director/src/film.ts'` — `makeFilm({ topic, seconds }, { out, onEvent })`.

## The animation library (`shared/animlib`)

A standalone, installable package (`npm pack` in `shared/animlib`) that any agent drives through the `animlib`
CLI — `compile`, `check`, `look`, `render`, `docs`, `recipes`, `target` — with one JSON object per command and
typed exit codes; see [shared/animlib/AGENTS.md](shared/animlib/AGENTS.md). Shot targets from the WEHI reference
live in `shared/animlib/targets`; runnable starting points in `shared/animlib/recipes`. The director uses the same
services through `animlib/verify` and `animlib/workbench`.

Scenes are sandboxed JavaScript (`export default scene(options, s => …)`) describing a finite, seekable
timeline: every frame is a pure function of time. [API reference](shared/animlib/docs/reference.md).

- **Concurrency:** `s.parallel(...)` lanes, `s.at(time | mark, …)`, `s.mark`, `s.stagger` — processes overlap
  freely; each animation starts from the state the timeline has at its start.
- **Math:** planes and maps (one transformation drives every dependent visual), LaTeX with part morphs and
  counters, graphs, surfaces.
- **Physics:** `s.bind(…, [s.time], …)` state functions driving bodies, springs, traces and readouts; meshes,
  solids, tubes, lighting.
- **Molecular:** `molecularStage` — real structures as atom spacefill, flexible dynamic DNA (holds, routes,
  slides, stretch, resection/synthesis fronts), filaments, membranes, crowds, cinematic look.
- **Offline rendering:** `animlib/offline` (`openGpu`, `renderScene` → frames, stills, contact sheets, MP4).
- **Tools:** `tools/render-film.mjs` (scene → MP4), `tools/bench-frame.mjs` (where frame time goes),
  `tools/check-rope.mjs` (rope continuity), `director/tools/sheet.ts` (contact sheet).

## Repository

| Path | Contents |
|---|---|
| `director` | The generation pipeline: plan, author, check, review, render, assemble; CLI and SDK |
| `shared/animlib` | Engine: sandboxed scene compiler, scheduler, timeline, WebGPU/WebGL2 renderer, kits |
| `structures` | wwPDB download and AATM preparation |
| `film` | The hand-made WEHI reconstruction (8 shots) used as a molecular reference and fixture set |
| `docs` | Reference analysis, research notes, development goals |

```sh
npm run check       # build, typecheck, tests (animlib, structures, director)
```
