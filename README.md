# Explanatory film generator and the Aha! website

Two apps on one animation engine (`shared/animlib`):

- **The film generator** (`director/`): topic in, narrated film out. Described first, below.
- **The Aha! website** (`backend/`, `frontend/app/`): course material in, interactive narrated lessons in the
  browser. See [The website](#the-website-aha) below.

Topic in, film out: one pipeline plans, narrates, animates, checks, reviews and renders short explanatory films
for any field — mathematics, physics, cell and molecular biology. Visuals carry the reasoning (in the spirit of
3Blue1Brown), mechanisms are seen happening (the WEHI lesson), and the picture shows what the narration says at
the moment it says it (the Aha! lessons' pedagogy). Every model step runs on `gpt-6.3-astra`.

```sh
npm ci && npm run build
node director/src/cli.ts make "Why the derivative of sin is cos" --seconds 75                       # voice-over (default)
node director/src/cli.ts make "How a ribosome reads mRNA" --seconds 75 --narration captions        # burned-in captions, no audio
node director/src/cli.ts make "…" --until plan                                                     # stop after the approved script
node director/src/cli.ts resume films/<slug>                                                       # continue a run
node director/src/cli.ts check                                                                     # model login + voice key
```

Requirements: a Pi login (`~/.pi/agent`, provider `openai-codex`; model `gpt-6.3-astra`, override with
`FILM_PROVIDER` / `FILM_MODEL` / `FILM_THINKING`); ffmpeg with libass (`$FFMPEG` or on `PATH`); a native WebGPU
adapter; for voice, `ELEVENLABS_API_KEY` / `ELEVENLABS_VOICE_ID` in the environment or `backend/.env.local`
(read from this checkout or the repository's main checkout; never printed).

## How a film is made (`director/`)

```
topic ─► plan: script beats + visual plan ─► editor (≤ 3 revisions, fails closed) ─► narration ─► resolve beats to seconds
      ─► per scene: author ⇄ host checks ─► critic ─► ≤ 2 repairs ─► render ─► frame-accurate assembly
      ─► film.mp4 (+ film.srt) or film.draft.mp4
```

1. **Plan** (`planner.ts`, `plan.ts`). Each scene (one sub-idea, 15–40 s) is a list of narration **beats** —
   what is said, the pause after it, what the picture shows meanwhile — plus entities, events, camera shots,
   labels and checkable assertions placed on those beats (`"b2"`, `"b2.end"`, `"b2+1.5"`, `"end-1"`). The prompt
   merges the lesson pedagogy (learner model, concrete before abstract, parts named before the process, one idea
   per beat, participation pauses), 3Blue1Brown craft (one colour per concept, labels on referents, equations
   staged and retired) and WEHI mechanism rules (what changes, what causes it, what keeps moving).
2. **Editor** (`editorial.ts`). A separate session reads the script as a teacher and editor — truth, teaching,
   picture/word sync, speakability, pacing, feasibility — before anything is spent. Major notes go back to the
   planner (at most three revisions). The gate fails closed: an editor error, or a plan still not approved, stops
   the run; the approval is stored with the plan's hash and the request (`editorial/approval.json`), so a resumed
   run never uses an edited plan or one made for a different request.
3. **Narration** (`narration/`). `voice`: ElevenLabs per beat (`with-timestamps`, PCM 24 kHz, neighbouring text
   for prosody), word times from the character alignment, cached per beat in `~/.cache/film-narration`
   (`FILM_NARRATION_CACHE`), never retried after a request was sent; a run reuses its own `audio/` while the
   script and voice are unchanged. The voice reads a respelled copy where it mispronounces a word ("co-sign",
   "gwah-neen"; `narration/pronunciation.ts`), one word for one word, so captions and timings keep the script.
   Each beat's audio ends where the voice falls quiet after its last word, and an inhale before its first word is
   silenced. Captions break at sentence ends, then commas, never after "the / of / how / between"; a question stays
   up through its thinking pause. `captions`: the same timing from a reading clock, no audio. `none`: a
   labels-only film on numeric times.
4. **Resolve** (`timing.ts`). Beat anchors become seconds — a beat's start (`"b2"`), its end (`"b2.end"`) or the
   moment a word is spoken (`"b2@tangent"`), each with an optional offset; the scene's length is its narration (0.8 s
   lead-in, beats and pauses, and a closing hold of at least 1.2 s that the last pause counts toward). Scene sources get a read-only `__narration` object on their first line
   (`__narration.at('b3')`, `__narration.word('b3', 'tangent')`) so the picture is timed to the words.
5. **Author** (`author.ts`). A session writes the scene through host tools on immutable candidates — `compile`,
   `edit`, `check`, `look`, `docs`, `dispute`, `submit`. Submission is gated: it compiles, creates every planned
   entity, hits the duration, declares its kit's look, and passes every undisputed assertion — the plan's plus the
   host's on every scene, measured at the delivery size: glyph height (`legible`), 4% safe margins (`safeArea`; in
   narrated films keep labels above the bottom 18% caption/subtitle band), no overlapping
   labels including mid-fade (`textClear`), no expression drawn over a visible one (`noOverprint`), state kept
   across cuts (`cutHolds`).
6. **Review** (`critic.ts`). A separate session judges gate-passing candidates from 2×640 px frames with the words
   being spoken at each frame: causal, concurrency, motion, camera, labels, completeness, teaching, sync (0–4).
   Accepted = no blocker/major and every score ≥ 3; candidates that fail the host checks go straight back to the
   author.
7. **Assemble** (`film.ts`). Clips are cut to exact frame counts and joined end to end; `fade` boundaries dip
   through the background inside the scenes' silent lead-in and tail. One edit list places the audio
   (sample-exact) and the subtitles: soft track + `film.srt` for voice, burned in for captions. The narration is
   brought to −16 LUFS (measured as dual mono) by one constant gain and a true-peak limiter at −1.5 dBTP.

**Looks.** Every kit but `molecular` renders in the flat **schematic** look (slate-navy `#0D1117`, no AO / fog /
depth of field): `math`, `physics`, `bio-schematic` (cell biology as clear diagrams — see
`director/exemplars/bio-schematic-ribosome.js`) and `general`. `molecular` (atomistic PDB structures, flexible
DNA, the cinematic look) is opt-in for scenes where the atomic structure itself is the point.

Resumable: the approved script (`plan.json`), timed narration (`audio/`), accepted scenes (under an evaluation
contract that covers the plan, narration, predecessor, assets, policy, engine and director) and renders are reused;
earlier exports are renamed aside and `manifest.json` records each revision.

SDK: `import { makeFilm } from './director/src/film.ts'` — `makeFilm({ topic, seconds, narration }, { out, onEvent })`.

## The website (Aha!)

Turn course material into short, narrated, interactive visual lessons. Upload notes, slides, documents or photos;
Aha plans the explanation, reviews it, narrates it with ElevenLabs and animates every scene with the same engine.
Scenes stream into the player as they finish, and you can pause anywhere to ask a follow-up question that becomes a
new scene. Lessons have draggable objects, sliders and orbitable 3D views; the library keeps, searches and archives
them.

```sh
npm ci
npm run dev                                 # builds everything and serves http://localhost:8080
VIDEO_GENERATOR=simulated npm run dev       # fixture lessons with a test tone, no AI credentials
npm run app:dev                             # frontend hot reload (keep npm run dev running)
```

Real generation needs `backend/.env.local` (copy `backend/.env.example`, add an ElevenLabs key) and
`npm run agents:login`. The server listens on `127.0.0.1`; set `HOST=0.0.0.0` for other devices. The website's
backend keeps its own Pi agent packages (1.1.0) next to the director's (1.10.0).

- [Website architecture](docs/website-architecture.md): how a lesson is generated, narrated, delivered and played
- [Model and narration setup](docs/website-agents.md): credentials, configuration, server login
- [Deployment](docs/website-deployment.md): CI, Docker release, runtime storage, identity proxy

## The animation library (`shared/animlib`)

A standalone, installable package (`npm pack` in `shared/animlib`) that any agent drives through the `animlib`
CLI — `compile`, `check`, `look`, `render`, `docs`, `recipes`, `target` — with one JSON object per command and
typed exit codes; see [shared/animlib/AGENTS.md](shared/animlib/AGENTS.md). The director uses the same services
through `animlib/verify` and `animlib/workbench`.

Scenes are sandboxed JavaScript (`export default scene(options, s => …)`) describing a finite, seekable
timeline: every frame is a pure function of time. [API reference](shared/animlib/docs/reference.md).

- **Concurrency:** `s.parallel(...)` lanes, `s.at(time | mark, …)`, `s.mark`, `s.stagger`.
- **Math:** planes and maps (one transformation drives every dependent visual), LaTeX with part morphs and
  counters (TeX errors fail compilation, naming the label), graphs, surfaces.
- **Physics:** `s.bind(…, [s.time], …)` and `s.simulate` state driving bodies, springs, traces and readouts.
- **Biology:** schematic shapes, nucleic acids and the translation cycle; `molecularStage` for atomistic scenes
  (real structures, flexible dynamic DNA, filaments, membranes, crowds).
- **Looks:** `look: 'schematic'` or `'cinematic'` (or options). 3D labels render on top of geometry by default.
- **Offline rendering:** `animlib/offline` (`openGpu`, `renderScene` → frames, stills, contact sheets, MP4).

## Repository

| Path | Contents |
|---|---|
| `director` | The pipeline: plan, editor, narration, author, check, review, render, assemble; CLI and SDK |
| `shared/animlib` | Engine: sandboxed scene compiler, scheduler, timeline, WebGPU/WebGL2 renderer, kits, checks |
| `backend` | Website server: Bun, lesson generation (`src/agents`), narration (`src/narration`), prompts |
| `frontend/app` | Website React app; its build is served from `frontend/site` |
| `shared/video`, `shared/study-plan.ts` | Request and manifest types shared by the website's backend and frontend |
| `scripts` | Website release packaging, container smoke tests and deployment; `Dockerfile`, `compose.yaml` |
| `structures` | wwPDB download and AATM preparation; `library.json` names the director's structure library (`npm run library -w @molfilm/structures` fills `structures/library/`) |
| `docs` | Pipeline notes and history, reference analysis, research notes, the local package map |

The hand-made WEHI reconstruction (8 shots, `film/`) lives on branch `archive/reference-film`. `archive/aha-app`
keeps the website's own history up to 2026-10-21, when it still had its own `main`.

```sh
npm run check       # build, typecheck, tests (animlib, structures, director, website backend + frontend)
```
