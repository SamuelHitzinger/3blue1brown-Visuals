# Aha!

Turn course material into short, narrated, interactive visual lessons in the spirit of 3Blue1Brown. Upload notes, slides, documents, or photos. Aha plans the explanation, reviews it, narrates it with ElevenLabs, and animates every scene with its own engine. Scenes stream into the player as they finish, and you can pause anywhere to ask a follow-up question that becomes a new scene.

- **Learn from your material:** PDF, DOCX, Markdown, text, and images, or pasted notes.
- **Organize your studies:** course material becomes topics and short lessons.
- **Watch and explore:** narrated animations with draggable objects, sliders, and orbitable 3D views.
- **Keep a library:** search, bookmark, replay, and archive lessons, in light or dark themes.

## Run locally

Requires **Node.js 22.19+**; `npm ci` installs the pinned Bun.

```sh
npm ci
npm run dev        # builds everything and serves http://localhost:8080
```

- **Without AI credentials:** `VIDEO_GENERATOR=simulated npm run dev` generates fixture lessons with a test tone.
- **Network:** the server listens on `127.0.0.1` by default; set `HOST=0.0.0.0` to reach it from other devices.
- **To enable real generation:** copy `backend/.env.example` to `backend/.env.local`, add an ElevenLabs key, and run `npm run agents:login`. See [model and narration setup](docs/agents.md).
- **To develop the frontend:** keep `npm run dev` running and start `npm run app:dev` for hot reload.

Run `npm run check` before pushing; it runs the same build, typecheck, and tests as CI.

## Repository

| Path | Contents |
|---|---|
| `shared/animlib` | Animation engine: sandboxed scene compiler, timeline, WebGPU/WebGL2 renderer, LaTeX, 3D, molecules, interaction ([reference](shared/animlib/docs/reference.md)) |
| `backend` | Bun server, generation pipeline (`src/agents`), narration (`src/narration`), prompts (`prompts/`) |
| `frontend/app` | React app; its build is served from `frontend/site` |
| `shared/video` | Request and manifest types shared by backend and frontend |
| `scripts` | Release packaging, container smoke tests, and deployment |

## Documentation

- [Architecture](docs/architecture.md): how a lesson is generated, narrated, delivered, and played
- [Model and narration setup](docs/agents.md): credentials, configuration, server login
- [Deployment](docs/deployment.md): CI, Docker release, runtime storage, identity proxy
