# Narrator selection

User compared two local stock-voice auditions of the same original mathematical passage and selected Voice B on 2026-10-06.

- Voice A: Kokoro `af_heart`, speed 0.92, 41.74 seconds.
- Voice B: Kokoro `am_michael`, speed 0.92, 46.57 seconds.
- Source passage: `output/voice-auditions/script.txt`; rendered WAVs alongside it.

Both films are being regenerated with `am_michael`, and the plugin's local default now follows this preference. This records an actual user preference, not a claim of independent narration quality certification or a full-film listening review. Voice is a stock model voice; no creator identity was cloned.

A direct local eight-second audio-input probe returned: 'audio content omitted because you do not support audio input'. Current agent session cannot independently hear narration. This is an observed modality limit, not an inference from missing tools.

## Actual-passage feedback supersedes audition preference

User heard the 101-word mathematical proof in selected Voice B and reported: “its a bit robotc and is too slow”. Treat this as a failed narration-quality gate. The 1080p heat export was stopped; completed drafts remain developmental. A speed 1.12 control produces 38.36 seconds versus 43.48 seconds at 0.92, but has not yet been accepted. A stronger local Qwen 1.7B stock-voice runtime is under investigation on the available RTX 5080.
