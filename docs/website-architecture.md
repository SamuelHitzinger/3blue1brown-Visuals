# Architecture

Aha turns course material into narrated, interactive animated lessons. There are three packages:

| Package | Role |
|---|---|
| `shared/animlib` | Animation engine. LLM-authored JavaScript scenes compile in a QuickJS sandbox into JSON timelines, which are evaluated per frame and rendered with WebGPU (falling back to WebGL2). Includes LaTeX, 3D, molecules, interaction, and audio-clocked playback. Its [API reference](../shared/animlib/docs/reference.md) is also the scene author's prompt. |
| `backend` | Bun server: SQLite job store, generation pipeline, ElevenLabs narration, SSE delivery, static frontend. |
| `frontend/app` | React app: workspace, course planner, lesson library, and player. Built into `frontend/site`, which the backend serves. |

`shared/video` and `shared/study-plan.ts` hold the request/manifest types shared by backend and frontend.

## Generation pipeline

One `VideoService` job per video (`backend/src/videos.ts`); the generator is `backend/src/agents/generator.ts`. Every stage persists to `AGENT_DATA_DIR/<videoId>/`, so a restarted job resumes from its last completed stage.

1. **Sources.** Uploaded PDF, DOCX, text, and Markdown become text; images go to the models as attachments.
2. **Style references.** One model call picks up to two visual style families and five reference images from `backend/prompts/visual-references/catalog.json`. The choice is frozen for the job.
3. **Plan and script.** The author writes the Markdown script and a structured plan in one response (`prompts/guidance.md`, `visual-planning.md`, and the contract in `agents/planning.ts`). The plan records the learner model, central question, shared entities and colors, and per-scene purpose, visuals, carry/cleanup, interactions, view, and style references.
4. **Editorial review.** A separate review call (`prompts/story-review.md`) checks reasoning, accuracy, pacing, and requested interactivity before any speech is paid for. Material errors trigger a full revision, up to 4 drafts.
5. **Narration.** ElevenLabs synthesizes the approved script (`narration/service.ts`): up to 3 chunks in parallel, assembled in order, with word timings from character alignment. Each scene's audio and timing are published as soon as they are ready, so scene work starts before the rest of the narration finishes.
6. **Scene authoring.** Scenes are written one at a time, each starting from the previous scene's evaluated end frame (`prompts/scene-craft.md` plus the API reference). The author can call `validate_output`, `inspect_scene` (layout and overlap analysis), and `preview_scene` (real rendered frames), and finishes by naming a validated candidate. Validation checks timing against the narration, the planned carry/cleanup and interactions, orbit policy, and text overlap at two aspect ratios.
7. **Visual gate.** A rendered contact sheet is reviewed (`prompts/scene-verify.md`). Findings are `blocker` or `polish`, and only blockers hold a scene back. Blockers are fixed by targeted patches (`prompts/scene-repair.md`), falling back to a full rewrite, for up to 5 rounds. A scene is published only after approval.
8. **Publication.** The scene and its audio are committed in one SQLite transaction and pushed to viewers over SSE.

A thumbnail is generated in parallel (`agents/thumbnail.ts`). It is sanitized SVG converted to typed paths.

### Prompt ownership

| Stage | System prompt |
|---|---|
| Plan and draft | `guidance.md` + `visual-planning.md` + style instructions + `PLANNING_CONTRACT` |
| Inserted scene | `scene-request-guidance.md` + `visual-planning.md` + contract |
| Editorial review | same guidance prefix + `story-review.md` |
| Scene author | timing contract (`narration/handoff.ts`) + `scene-craft.md` + API reference sections (`agents/authoring-reference.ts`) + style instructions |
| Verify / repair | author prompt + `scene-verify.md` / `scene-repair.md` |

Molecular lessons add `molecular-planning.md`, `molecular-craft.md`, and `molecular-verify.md`. Prompts load once per process. Each stage saves its exact prompt and an instruction snapshot in the job folder for debugging.

### Speed and cost

- All calls for one video share a provider prompt-cache key (`aha-<videoId>`). Stable text comes first: draft and review share their guidance prefix, and every scene, review, and repair call shares the timing contract, craft, and API reference.
- The host prepends a `__narration` timing prelude to scene source, so models never copy timing tables.
- Retry budgets are bounded by evidence that self-repair plateaus after a few rounds:
  - provider errors: 3 attempts per call
  - invalid output: 5 fresh attempts
  - editorial review: 4 drafts
  - visual gate: 5 rounds

  Exhausting a budget fails the job but keeps its published scenes. Provider, quota, and network failures retry with backoff.

### Failures and logs

The server writes JSON lines: progress to stdout, warnings to stderr. Filter by `videoId` to follow a job from `video.queued` to `video.completed`. Logs never contain lesson text, credentials, or provider bodies. Narration that fails or is interrupted resumes from cached chunks; the last unsaved request may be billed again.

## Narration and timing

The script format is described in `prompts/guidance.md`: `## Beat N` headings, spoken labels (`Narration:`, `Invitation (spoken):`, `Hint (spoken):`, `Reveal (spoken):`), nonspoken context (`Content needed:`, `Notes:`), and `Pause: Ns` lines. Each beat becomes one scene.

Audio is 24 kHz mono PCM in WAV. Word, sentence, and pause times are local to their scene; `startSec` places the scene on the lesson timeline. Narration plays at speed 1.0, and thinking time comes from scripted pauses rather than slower speech. Changing the voice, speech settings, or script produces new audio and new timings, never a mix of old and new.

`narrationMode: "subtitles"` skips speech. Captions get reading-time estimates, and a silent track drives the clock.

## Delivery and playback

| Endpoint | Purpose |
|---|---|
| `POST /api/videos` | Create a job: JSON `{title, topic, documents}` or multipart with `files`. Requires `Idempotency-Key`; returns 202. |
| `GET /api/videos`, `GET /api/videos/:id` | Library and snapshot. |
| `GET /api/videos/:id/events` | SSE `manifest` snapshots with increasing revisions. Disconnecting never cancels work. |
| `POST /api/videos/:id/archive`, `DELETE /api/videos/:id` | Archive, or delete with its audio, uploads, and added scenes. |
| `POST`/`GET /api/videos/:id/scene-requests` | Ask a question at a moment in the lesson. This generates one inserted scene. |
| `POST /api/study-plans` | Turn course material into topics and lesson outlines. |
| `GET /api/me` | Identity forwarded by the reverse proxy. |

Writes check the browser origin; set `NARRATION_PUBLIC_ORIGIN` behind a proxy. All visitors share one library.

The player (`frontend/app/src/lessonPlayback.ts`, `LessonPlayer.tsx`) appends scenes as they arrive, holds at the available edge, and keeps the viewer's play or pause intent. Scene source, not just a compiled timeline, is delivered, because sliders and drags recompile geometry in a browser QuickJS worker. Inserted scenes play after the scene they belong to; playback waits at that point while the scene is still generating.

## Local development

```sh
npm ci                      # installs every workspace
npm run dev                 # builds, then serves http://localhost:8080 with the backend in watch mode
npm run app:dev             # optional: Vite dev server for the frontend (proxies /api to 8080)
npm run check               # build, typecheck, all tests, demo build (same as CI)
```

`VIDEO_GENERATOR=simulated npm run dev` runs a three-scene fixture with a test tone and no model calls. See [agent setup](website-agents.md) for model credentials and [deployment](website-deployment.md) for production.
