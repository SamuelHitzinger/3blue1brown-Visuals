# Local narrator research handoff

Reviewed 2026-10-06; primary-source research only. No new models downloaded or synthesized by this reviewer. Audio input is unavailable; none of these choices is certified more natural. The user's actual judgment that Kokoro am_michael at 0.92 is robotic and slow overrides earlier preference-only evidence.

## Recommended next audition

Qwen3-TTS 1.7B CustomVoice offers predefined English Ryan/Aiden voices and natural-language instruction control. Its 0.6B CustomVoice ignores instructions. The stock API returns waveform and sample rate, without word timing; changing voice requires rebuilding timing. Sources: [official repository](https://github.com/QwenLM/Qwen3-TTS), [implementation](https://raw.githubusercontent.com/QwenLM/Qwen3-TTS/main/qwen_tts/inference/qwen3_tts_model.py).

The [1.7B checkpoint](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice/tree/main) is approximately 4.52 GB including tokenizer; 0.6B approximately 2.5 GB. Apache 2.0. Download size is not runtime VRAM. An RTX 5080 with 12.6 GB free is a plausible single-model BF16 target, not a verified memory guarantee. Audition conversational, brisk, carefully emphasized delivery on the same mathematical passage; measure achieved pace rather than claiming the prompt fixes words per minute.

Windows installation risks: [Qwen pins transformers 4.57.3](https://raw.githubusercontent.com/QwenLM/Qwen3-TTS/main/pyproject.toml). [PyTorch 2.7 introduced Blackwell/CUDA 12.8 support](https://pytorch.org/blog/pytorch-2-7/). [FlashAttention](https://github.com/Dao-AILab/flash-attention) describes Linux as its tested platform and Windows compilation as needing more testing. Use a validated CUDA wheel and supported non-Flash attention first; keep the working renderer/Kokoro environment isolated.

## Alternatives

| Candidate | Verified properties | Practical limitation |
|---|---|---|
| Chatterbox Nano / Turbo | 110M / 350M English, MIT, built-in conditionals can generate without uploaded voice recording. Nano required checkpoints roughly 1.94 GB; Turbo roughly 2.99 GB. | Current source ignores CFG, exaggeration and min_p in these models; expressive tags are not scientific prosody controls. No direct numerical rate setting. Officially tested Debian/Python 3.11, not verified here on Windows. |
| Existing Kokoro | 82M, Apache 2.0, explicit speed control, already working locally with native phoneme timings. | Speed 1.12 versus 0.92 separates pacing from timbre, but cannot by itself establish naturalness. No instruction-based delivery control. |
| Pocket TTS | 100M, MIT, CPU focused, default checkpoint about 236 MB. | Not the first choice for this GPU host. Voice assets have separate licenses; choose an explicitly suitable stock asset. No explicit text pause control documented. |

Chatterbox sources: [official repository](https://github.com/resemble-ai/chatterbox), [generation implementation](https://raw.githubusercontent.com/resemble-ai/chatterbox/master/src/chatterbox/tts_turbo.py), [Nano weights](https://huggingface.co/ResembleAI/chatterbox-nano/tree/main), [Turbo weights](https://huggingface.co/ResembleAI/chatterbox-turbo/tree/main). The [dependency file](https://raw.githubusercontent.com/resemble-ai/chatterbox/master/pyproject.toml) pins Torch 2.6 and Transformers 5.2 on current main, conflicting with the Qwen environment and a straightforward Blackwell wheel choice. Isolate if pursued.

Kokoro sources: [model card](https://huggingface.co/hexgrad/Kokoro-82M), [voice notes](https://huggingface.co/hexgrad/Kokoro-82M/raw/main/VOICES.md), [pipeline](https://raw.githubusercontent.com/hexgrad/kokoro/main/kokoro/pipeline.py). Short/long chunk behavior matters; test actual narration sentences.

Pocket sources: [official repository](https://github.com/kyutai-labs/pocket-tts), [weights](https://huggingface.co/kyutai/pocket-tts/tree/main), [voice licenses](https://huggingface.co/kyutai/tts-voices). Model MIT licensing does not override CC BY or noncommercial voice-asset restrictions.

## Listening acceptance remains human

Use one identical 30–60 second passage with causal emphasis, a subordinate clause, eigenvector, covariance, delta, a signed expression, and a fraction. Compare pace, meaningful pauses, stress on contrasting quantities, pronunciation, breath/phrase continuity, and distracting synthetic artifacts. No creator voice cloning is needed. A successful smoke inference proves execution, not narration quality.
