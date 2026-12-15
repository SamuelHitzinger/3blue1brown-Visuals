# Explanation Studio API backend

Generate editable Manim animation code from a topic or lecture notes through the OpenAI API. This backend runs without Codex, Claude, browser automation, or a human chat orchestrator. It makes separate planning, writing, and source-review requests and revises within a fixed limit.

Generation uses Python's standard library. You do not need Manim, a GPU, or a narration provider to receive code. Rendering the returned code later requires a compatible Manim environment. The service never executes generated Python.

## Configure

From the extracted package root, set credentials on the backend machine:

```powershell
$env:OPENAI_API_KEY = 'YOUR_OPENAI_API_KEY'
$env:OPENAI_MODEL = 'YOUR_RESPONSES_MODEL'
$env:OPENAI_REVIEW_MODEL = $env:OPENAI_MODEL
$env:EXPLANATION_BACKEND_TOKEN = 'CHOOSE_A_LONG_RANDOM_BACKEND_TOKEN'
```

Choose an API model available to your account that supports structured outputs. File inputs also require a compatible model. `OPENAI_REVIEW_MODEL` is optional; separate critic requests use the generation model when it is unset. Separate requests create a fresh critic context, not proof of human-equivalent independence or quality. Keep keys out of source control and browser code. API requests are billed to the configured OpenAI project.

No API key was available during development, so release checks use injected responses. A live generation request is still required to verify your account, selected model, output quality, and billing configuration.

## Run as an HTTP backend

```powershell
python -m studio.backend serve --host 127.0.0.1 --port 8000
```

The bundled server is for local development. Deploy `studio.backend.http:create_app()` as a WSGI application behind your production server and HTTPS proxy. The WSGI factory refuses to start without a backend token; only the loopback development CLI opts into unauthenticated operation when no token is set. Restrict who can call this paid endpoint and use request timeouts appropriate for multiple model calls. Production concurrency, quotas, persistent jobs, and cancellation belong to your hosting layer.

```bash
curl http://127.0.0.1:8000/v1/animations \
  -H "Authorization: Bearer YOUR_BACKEND_TOKEN" \
  -H "Content-Type: application/json" \
  --data @backend-example.json
```

Use `POST /v1/animations/bundle` with the same body for a ZIP containing source and reasoning artifacts. `GET /health` checks that the service is running; it does not call OpenAI or certify credentials.

Example request:

```json
{
  "topic": "Why rotating a 3D object in different orders changes the result",
  "audience": "A learner familiar with coordinates but new to 3D rotations",
  "target_duration_seconds": 120,
  "max_revisions": 1
}
```

For lecture notes, include `source_text`. For PDFs and other supported documents already uploaded to OpenAI, include `source_file_ids`, for example `["file-YOUR_FILE_ID"]`. The backend does not interpret these IDs as local paths. Files are inputs to the model; malformed instructions inside notes must not override the generation contract. Large documents are subject to API context and file limits. Do not submit private notes unless you intend to send them to OpenAI.

## Output

The JSON response contains `animation_code`, `scene_class`, `renderer`, `film`, `timeline`, `explanation_audit`, `reviews`, `validation`, `status`, and call usage records. Save a successful `animation_code` as `scene.py`. The returned scene is self-contained apart from declared Python/Manim dependencies; it does not rely on the original plugin's scene helper modules or source folder. ZIP output includes fixed filenames and Manim requirements. Failed planning can return diagnostics without a source file.

The film contract carries prerequisites, narration text, visual operations, persistent objects, cues, and source coverage. Timeline durations are authored visual timings, not measured speech. Narration text is supplied to support explanation design; audio synthesis remains deferred.

The source reviewer checks the written explanation and implementation. It does not watch rendered motion. `needs_revision` means the bounded revision budget ended with findings still open; the artifacts remain available for another pass. A successful static/source review does not establish runtime execution, absence of overlap, perceptual pacing, natural narration, or creator-level similarity.

## Use from Python or a worker

```python
from studio.backend.pipeline import generate

result = generate({
    "topic": "Why a dot product measures projection",
    "audience": "Undergraduate linear algebra",
    "target_duration_seconds": 180,
    "max_revisions": 1,
})
print(result["animation_code"])
```

Or use the CLI:

```powershell
python -m studio.backend generate --request backend-example.json --output output/api-animation
```

Choose a new or empty output directory. The CLI refuses to overwrite earlier artifacts, writes diagnostics even when revision is still needed, and exits with code 2 for `needs_revision` (0 for source review success, 1 for configuration/request/provider failures). The model is not called when the output folder is already nonempty.

`max_revisions` defaults to 1 and accepts 0–3. A successful first pass uses three requests. Each critique-driven revision can add a planner, writer, and critic request; initial invalid-plan repair also uses the bounded budget. The worst case is `3 + 4 * max_revisions` requests. Each response is limited to 24,000 output tokens by the client. There are no automatic retries of failed or timed-out requests that might already have incurred a charge.

Render the returned `scene.py` only in a worker intended for model-generated code, without API keys or private files. Use the returned class name and renderer with Manim; inspect the resulting film before publishing it. An API backend can automate this worker later, but source generation itself does not need a graphics runtime or execute the output.

## API implementation references

The client uses the [OpenAI Responses API](https://developers.openai.com/api/reference/python/resources/responses), [strict structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs), and optional [file inputs](https://developers.openai.com/api/docs/guides/file-inputs). Requests use `store: false`; this setting is not a claim of zero retention under every account policy. There are no hidden calls to other model providers.
