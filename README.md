# Explanation Studio

A reusable plugin for AI chats that can execute local code. It turns topics or lecture notes into a prerequisite-aware explanation, original neural narration, continuous Manim animation and a critical review package.

**Development status:** visual development remains active; narration is deferred at the user's request. The latest silent divergence lesson runs 7m20s and combines a moving local-field query with a boundary proof that retains the complete surface and the location of its magnified patch. Its genuine 4K60 master and 1080p60 delivery each pass all 26,400 frame checks. Independent review covers 112 selected timestamps, 24 native details and 12 baseline comparisons across all 17 passages; no material integration defect was found. The separately staged portable source also passed review, but canonical promotion awaits an explicit folder-permission repair. A fresh-context curved-space example is undergoing its own native revision and critique. Continuous perceptual playback and creator-level parity remain unverified. The project is complete only when independent observed-film critique supports the user's full similarity bar.

## Use in a chat

Install the plugin, then ask:

> Create a narrated explanation video of [topic], for [audience]. Use these notes as the source. Explain prerequisites before using them; make the animation demonstrate the reasoning. Review the actual film independently and improve it before delivery.

The skill authors new scene code for the subject. This is not a closed renderer that converts arbitrary text into predefined slides. It needs a code-capable host, Python rendering dependencies and a selected narration source. Installing a skills package does not provide cloud compute or API credits.

## Local setup and demo

From the repository/plugin root in PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/bootstrap.ps1 -SmokeRender
uv pip install --python .venv/Scripts/python.exe -r requirements-local-voice.txt
.venv/Scripts/python.exe scripts/setup_local_voice.py
.venv/Scripts/python.exe -m studio validate examples/pca/film.json
.venv/Scripts/python.exe -m studio narrate examples/pca/film.json --output output/pca --provider kokoro --voice am_michael
.venv/Scripts/python.exe -m studio render examples/pca/scene.py PCAFilm --output output/pca --quality l --renderer opengl
.venv/Scripts/python.exe -m studio evidence --output output/pca
```

Choose OpenAI (`--provider openai --voice cedar`, `OPENAI_API_KEY`) or ElevenLabs (`--provider elevenlabs --voice YOUR_LICENSED_VOICE_ID`, `ELEVENLABS_API_KEY`) for provider auditioning. Edge (`--provider edge --voice en-US-AndrewNeural`) is another preview option; no provider selection automatically guarantees quality. `--recordings` imports existing `<beat-id>.wav` files. Online synthesis sends narration text to the chosen provider. The included demo uses original mathematical narration. Voice cloning is not part of this package.

Audio is measured before animation. Renders with mismatched duration fail instead of truncating speech. Helpers generate an MP4, WAV, timeline, SRT, render metadata and review frames. Use `--quality h` after the motion draft is verified. Manim's high preset is 1080p60.

PCA's spatial scenes require `--renderer opengl`. Optional `--quality h --supersample 2` renders at genuine 4K60 and downsamples to 1080p60 for cleaner edges. Both raster sizes are verified and recorded; native rendering remains the default. Supersampling improves raster quality, while camera, layout and explanatory clarity still need actual visual review.

If the user requests visual work only, skip narration generation and use `studio render ... --silent`. Keep `timeline.json` in a separate visual output directory. Reuse measured timings only for unchanged text; new reasoning needs explicitly authored provisional timings and `visual_iteration_only: true`. Silent export never reads or includes narration, even if an old WAV exists. Narrated export rejects a visual-only timeline until matching speech is regenerated. The packaged `examples/volume-transfer` is a short silent native-3D mechanism study; its notes define its narrow scope and review status. A silent draft does not establish narration or audiovisual pacing quality.

Private local preview narration is also available: install `requirements-local-voice.txt` into the environment, run `scripts/setup_local_voice.py`, then select `--provider kokoro --voice am_michael`. Initial setup downloads about 355 MB of public model/stock-voice data; narration text never leaves the machine. Core bootstrap sync removes optional packages, so reinstall the optional requirements after rerunning bootstrap. This voice was rejected for final delivery in the current project. Experimental Qwen auditions run separately through `scripts/qwen_audition.py`; see `research/local-narrator-options.md` for evidence and limits. No provider is a quality guarantee.

Kokoro saves actual phoneme intervals; Edge saves word boundaries. The timeline distinguishes matched cues from estimates and lists alignment warnings. Scene code must use these cue times. Generate a navigable local film/transcript review page with `.venv/Scripts/python.exe scripts/review_page.py output/pca`.

## Installation and distribution

Run `.venv/Scripts/python.exe scripts/package_plugin.py` to create `dist/explanation-studio.zip`. Package contains both portable `plugin.json` and Codex compatibility metadata. Import through the plugin UI supported by your host, or add a local marketplace according to [official plugin packaging documentation](https://developers.openai.com/plugins/build/plugins).

For a local repository marketplace, copy this package under `plugins/explanation-studio` and add it to `.agents/plugins/marketplace.json`:

```json
{
  "name": "explanation-tools",
  "plugins": [{
    "name": "explanation-studio",
    "source": {"source": "local", "path": "./plugins/explanation-studio"},
    "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
    "category": "Productivity"
  }]
}
```

Restart the host to refresh discovery. Personal installation can make the plugin available across local chats; it does not install Python dependencies on other machines or make plain web chats capable of local rendering. Source paths are relative to the marketplace root, not its `.agents/plugins` directory. Do not overwrite an existing marketplace; merge the entry.

## Verification and provenance

Run `.venv/Scripts/python.exe -m unittest discover -s tests -v`. `scripts/doctor.py --render --speech` checks actual rendering/speech capability. Tests establish structural/runtime behavior, not artistic quality.

Research files distinguish actual sampled reference frames, transcripts and inference. Reference media are not distributed in the ZIP. Review reports must state whether motion and sound were actually observed. Neural narration remains unreviewed until listened to; contact sheets cannot establish continuity or natural delivery. No affiliation with reference creators is implied.
