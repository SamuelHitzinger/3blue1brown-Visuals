# Model and narration setup

Generation uses the pinned [Pi SDK](https://pi.dev/docs/latest/sdk) with OpenAI models and ElevenLabs speech. Each model task runs in a fresh Pi conversation: built-in shell and file tools, discovered extensions, skills, and local instructions are disabled. The host-owned tools are `validate_output`, `publish_model`, and, for scene authors, `inspect_scene` and `preview_scene`. The pinned `pi-web-access` extension adds web research (`web_search`, `fetch_content`). Generated scene code runs only in animlib's QuickJS sandbox.

## Local setup

Requires Node 22.19+; `npm ci` installs the pinned Bun.

1. `npm ci`
2. Copy `backend/.env.example` to `backend/.env.local` and set `ELEVENLABS_API_KEY` and a voice in that account (`ELEVENLABS_VOICE_ID`).
3. Keep `AGENT_AUTH_MODE=subscription` and run `npm run agents:login`. Open the printed URL, complete **Sign in with ChatGPT**, and paste the final redirect URL if asked. The app registers as **Aha Demo &lt;host-id prefix&gt;**.
4. `npm run agents:check` makes one small real inference request. `npm run agents:status` only checks local configuration.
5. `npm run dev` and create a video.

Credentials default to `~/.aha/pi/auth.json`, outside the checkout. To use another directory, set the same absolute `PI_CODING_AGENT_DIR` for every command. To reuse an existing Pi `openai-codex` login, set `AGENT_PROVIDER=openai-codex` and point `PI_CODING_AGENT_DIR` at that Pi directory (e.g. `~/.pi/agent`).

To use an API key instead: `AGENT_AUTH_MODE=api-key` and `OPENAI_API_KEY=...`. Subscription mode never falls back to an API key.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `VIDEO_GENERATOR` | `pi` | `simulated` runs a no-model fixture |
| `AGENT_MODEL` / `AGENT_THINKING` | `gpt-6-astra` / `high` | Planning, review, and scene models |
| `THUMBNAIL_MODEL` | `gpt-6.1-sol` (low thinking) | Thumbnail illustrator |
| `AGENT_DATA_DIR` | `data/agents` | Per-video checkpoints, prompts, and diagnostics (private) |
| `NARRATION_DATA_DIR` | `.narration` | Speech chunks and packages |
| `NARRATION_CONCURRENCY` | `3` | Parallel ElevenLabs requests per narration job |
| `ELEVENLABS_MODEL_ID` | `eleven_multilingual_v2` | Speech model (speed is fixed at 1.0) |
| `SCENE_PREVIEW` / `SCENE_PREVIEW_CHROMIUM` | on / `/usr/bin/chromium` | Rendered previews for scene authors; `0` disables them |
| `VIDEO_DB_PATH` | `data/videos.sqlite` | Job store; run one writer per database |

Rendered verification uses animlib's native WebGPU renderer (`shared/animlib/tools/render-frames.mjs`). Check a machine with `node shared/animlib/tools/smoke-frames.mjs`.

Each conversation allows 12 turns. Recognizable network, throttling, and transient provider errors are retried twice with backoff. Job-level provider, quota, and authentication failures retry from saved progress with exponential backoff, from 5 s up to 5 min.

## Thumbnail trials

`npm run agents:thumbnails` (optionally `-- "Title" "Description"`) runs the production thumbnail task on sample topics. It writes the results privately under `AGENT_DATA_DIR/thumbnail-trials/` and consumes model usage.

## Server login and revocation

In Docker, credentials live in the persistent `/data/agents/pi` mount. Log in interactively after deployment:

```sh
cd /srv/apps/3yellow3white-actions/docker-current
sudo docker compose -p 3yellow3white --env-file compose.env exec app bun backend/src/agents/cli.ts login
sudo docker compose -p 3yellow3white --env-file compose.env exec app bun backend/src/agents/cli.ts check
```

Give each machine its own login; don't copy refresh tokens between machines.

- **Locally:** stop the backend and run `npm run agents:logout`. It revokes the token first, and keeps the credential if revocation fails.
- **On the VM:** stop the app, then `... run --rm --no-deps app backend/src/agents/cli.ts logout`.
- **Anywhere:** you can always disconnect **Aha Demo &lt;host-id&gt;** in ChatGPT Settings, even without VM access.

Revoking access does not delete generated content.
