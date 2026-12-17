# Deployment

CI (`.github/workflows/ci.yml`) runs `npm run check` on every pull request and push to `main`, then builds and tests a Linux Docker image (`scripts/package-release.sh`).

Production deployment is opt-in. Set the repository variable `DEPLOY_ENABLED=true` only after configuring the secrets and variables below. On `main`, the tested image is then uploaded over SSH and activated with Docker Compose. Superseded revisions are skipped, and only one deployment runs at a time. No container registry is needed.

## Image

The multistage `Dockerfile` builds everything with Node, then ships the backend, built assets, production dependencies, Bun, Node, Chromium, and Mesa Vulkan drivers in Debian bookworm. Base images are pinned by digest. The Vulkan drivers come from `bookworm-backports`, because Mesa 22 lacks features native WebGPU needs. The build runs `node shared/animlib/tools/smoke-frames.mjs` as the app user and fails unless real pixels render.

The container lifecycle test (`scripts/smoke-container.sh`) runs on a loopback-only port with temporary data. It checks:
- routes, assets, identity headers, and stored audio
- a non-root process and a read-only filesystem
- clean shutdown, crash recovery, and persistence across container recreation

It makes no external model or speech calls.

## GitHub configuration

| Name | Kind | Value |
|---|---|---|
| `VM_SSH_PRIVATE_KEY` | secret | Dedicated deploy key; the public key goes in `authorized_keys` with the `restrict` prefix |
| `VM_SSH_KNOWN_HOSTS` | secret | Verified host-key line |
| `ELEVENLABS_API_KEY` | secret | Text-to-speech key |
| `VM_HOST`, `VM_SSH_USER` | variables | SSH host and deploy account |
| `APP_PUBLIC_ORIGIN` | variable | Public HTTPS origin; also becomes `NARRATION_PUBLIC_ORIGIN` |
| `DEPLOY_ENABLED` | variable | `true` to deploy |

The VM needs:
- Docker Engine (enabled at boot) and Compose 2.30 or newer
- SSH, Bash, tar, curl, Python 3, and flock
- a `deploy` user with passwordless sudo

## Activation and rollback

`scripts/deploy-release.sh` streams the uploaded image into Docker, verifies its revision label, and repeats the lifecycle test before production is touched. It then replaces the Compose project `3yellow3white` on port 8080, waits for health, and checks that `/healthz` reports the expected commit. If activation fails, it restarts the previous release. Rollback restores code and configuration, not database changes. Before loading an image, deployment requires 8 GiB free, or four times the upload plus 2 GiB, whichever is larger.

To test a release without activating it:

```sh
bash scripts/package-release.sh "$(git rev-parse HEAD)" /tmp/aha-release
# on the VM, as deploy, beside the uploaded files:
sha256sum --check release.sha256 && bash deploy-release.sh release.tar.gz COMMIT_SHA --check
```

## Runtime configuration and storage

Configuration is layered; later sources win:
1. `/srv/apps/3yellow3white/.env`
2. `/etc/3yellow3white/environment`
3. the per-deployment `deployment.env`

Values are literal `KEY=value` lines and are never shell-interpolated. Compose manages `NODE_ENV`, `HOST`, `PORT`, `APP_REVISION`, and the storage paths.

The container runs as the host `deploy` user with a read-only filesystem and dropped capabilities. Persistent bind mounts (each must be a separate directory, outside release directories):

| Data | Host default | Container |
|---|---|---|
| SQLite (+ WAL) and model GLBs | `/srv/apps/3yellow3white-actions/data` (or the parent of `VIDEO_DB_PATH`) | `/data/videos` |
| Narration | `/var/lib/3yellow3white/narration` (or `NARRATION_DATA_DIR`) | `/data/narration` |
| Pi credentials (`pi/`) and job checkpoints (`jobs/`) | `/srv/apps/3yellow3white-actions/agents` (or `AGENT_STATE_DIR`) | `/data/agents` |

Never run a second writer against the same data. See [agent setup](website-agents.md) for logging in on the server.

## Operating the service

```sh
cd /srv/apps/3yellow3white-actions/docker-current
sudo docker compose -p 3yellow3white --env-file compose.env ps
sudo docker compose -p 3yellow3white --env-file compose.env logs --tail 100
sudo docker compose -p 3yellow3white --env-file compose.env stop     # stays stopped across reboots
sudo docker compose -p 3yellow3white --env-file compose.env up -d --wait
curl --fail http://127.0.0.1:8080/healthz
```

For a manual rollback, bring up the release linked as `previous-docker` with its own `compose.env`, then point `docker-current` at it. Image retention keeps the current release and its two predecessors. `scripts/cleanup-images.py` runs after each deployment, and hourly if you install `scripts/3yellow3white-image-retention.{service,timer}` under systemd. It never touches data, volumes, or other projects; `--check` previews what it would remove.

## Identity

Sign-in is handled by an identity-aware reverse proxy (e.g. the VIScon managed proxy). It forwards `X-User-Id` (a stable email) and a percent-encoded `X-User-Name`. `backend/src/identity.ts` reads them for `GET /api/me`. Without the proxy, `/api/me` returns `{"user": null}` and the app still works. Lessons live in one shared library regardless of identity.

Expose port 8080 only through the proxy: anyone who reaches it directly can forge these headers. TLS and access control are the proxy's job.
