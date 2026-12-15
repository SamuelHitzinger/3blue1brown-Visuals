# Narration quality

Use original voice identity. Aim for thoughtful conversational instruction, not a cloned creator voice or announcer delivery.

## Providers

- **OpenAI:** `OPENAI_API_KEY`; default `gpt-4o-mini-tts`, `cedar`, configurable model/voice. Direction includes phrasing and emphasis. [Official guidance](https://developers.openai.com/api/docs/guides/text-to-speech) recommends cedar/marin for quality; this does not replace auditioning the actual output.
- **ElevenLabs:** `ELEVENLABS_API_KEY` plus explicit licensed stock voice ID through `--voice` or `ELEVENLABS_VOICE_ID`. Default model `eleven_multilingual_v2`; override after checking current provider guidance. [API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert).
- **Edge:** accessible neural preview through `edge-tts`, explicitly chosen. No premium-quality claim follows from successful synthesis. Service/network availability may vary. Confirm usage conditions before distribution.
- **Recorded:** place one WAV per beat. Ideal when an approved human narrator supplies delivery; imported audio is reprocessed rather than trusted from stale cache.
- **Local Kokoro:** optional private inference with original packaged stock voices. Install `requirements-local-voice.txt`, then run `scripts/setup_local_voice.py` to download model and voice data. Use `--provider kokoro --voice am_michael`; text stays local. `--model` and `--voice-data` select model files, `--speed` controls supported pacing. Model files are hashed into cache provenance. Runtime [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) uses MIT; [model](https://huggingface.co/hexgrad/Kokoro-82M) uses Apache-2.0. Model weights are downloaded separately, not redistributed in this plugin. Freeform direction is unsupported and explicitly reported. Successful synthesis does not establish naturalness.

## Audition protocol

Select a passage containing a question, new mathematical term, counterexample, pause and conclusion. Compare at least two available voices or deliveries when quality is uncertain. Listen without watching once, then watch for referent timing. Record observations about stress, pauses, breath/noise, word clipping, pronunciation and phrase-final intonation. If no listening modality is available, retain `voice_review: pending`; waveform metrics cannot certify realism.

Write speech as spoken prose. Say symbols in meaning-bearing language rather than reading dense notation character by character. A long string of noun phrases is hard to voice naturally. Place difficult terminology after an operational explanation. Use small clauses and purposeful rests, but do not segment so aggressively that each sentence restarts with identical synthetic cadence.

Generate audio before final animation. Cue fractions initially estimate phrase times; use provider boundaries or explicit listened alignment to refine them. Animation must be present while the narrator says “this,” “here” or “the sideways part.” Do not accelerate dense speech to meet an arbitrary runtime. Increase time or narrow scope.

The local Kokoro backend stores model-produced phoneme intervals with audio/text hashes. Cue phrases match exact normalized phonemes, retaining IPA stress; ambiguous matches require an explicit occurrence. Context-dependent pronunciation can prevent a match. Read `phoneme_alignment` and `alignment_warnings` in the timeline; never treat estimated fallback times as exact. Prefer complete spoken phrases over arbitrary opening word fragments. Sentence captions use model timing only when the independently phonemized sentences concatenate exactly to the full timed stream. Edge uses returned word boundaries. Other providers require supplied alignment or explicit timing review.

Scene code must consume the measured cue `time` and `end_time` values. Merely generating alignment does not synchronize an animation that still uses hard-coded beat fractions. Keep the final render clock within a frame of the measured timeline where possible; use the renderer's elapsed time to absorb frame rounding.

Final deliverable identifies AI-generated narration. Audio normalization helps playback consistency but does not fix an unnatural performance.
