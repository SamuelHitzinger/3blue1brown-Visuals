# Local forced-alignment research handoff

Reviewed 2026-10-06. Read-only primary-source inspection; no installation, model download, or inference performed. The task is aligning known original narration to its generated WAV, not transcribing unknown speech.

## First candidate: Qwen3-ForcedAligner-0.6B

[Official Qwen3-ASR repository](https://github.com/QwenLM/Qwen3-ASR) exposes standalone `Qwen3ForcedAligner.align(audio, text, language)` returning word/character text and start/end times. No ASR model is required. Eleven languages and up to five minutes per call are documented; existing per-beat WAVs are preferable to whole films. [Checkpoint weights](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B/tree/main) are approximately 1.84 GB, Apache 2.0. Use local paths/arrays, without uploading narration.

Important implementation qualifications from the [official aligner source](https://raw.githubusercontent.com/QwenLM/Qwen3-ASR/main/qwen_asr/inference/qwen3_forced_aligner.py): predictions pass through `fix_timestamp`; anomalous nonmonotonic spans may be copied from neighbors or linearly interpolated. Preserve raw predictions plus repair flags. Do not describe repaired boundaries as directly model-observed. Its English normalization removes punctuation inside whitespace-separated tokens: hyphenated words and decimals can become unexpected strings. Align the exact spoken-form script and maintain a mapping back to display text.

The [model configuration](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B/blob/main/config.json) sets `timestamp_segment_time` to 80 ms. Decimal output formatting does not imply millisecond precision.

The [package](https://raw.githubusercontent.com/QwenLM/Qwen3-ASR/main/pyproject.toml) pins Transformers 4.57.6; Qwen TTS pins 4.57.3. A separate aligner environment is safer than silently replacing the TTS dependency. Japanese/Korean text dependencies are installed even for an English use case; Windows installation remains to be verified. A [native Transformers variant](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B-hf) exists but currently directs users to a newer development Transformers installation; this also does not fit the existing pinned TTS environment without validation.

## Alternatives and traps

**WhisperX** can align supplied segments with its English Wav2Vec2 model, bypassing ASR. Its [alignment source](https://raw.githubusercontent.com/m-bain/whisperX/main/whisperx/alignment.py) defaults to interpolating missing timings; unknown characters can use wildcard acoustic scores. Use `interpolate_method="ignore"`, retain character evidence, and reject missing/wildcard-only boundaries. [Utilities](https://raw.githubusercontent.com/m-bain/whisperX/main/whisperx/utils.py) confirm ignore preserves missing values. Supply actual per-beat audio bounds rather than fabricated proportional segment times.

The [current WhisperX package](https://raw.githubusercontent.com/m-bain/whisperX/main/pyproject.toml) pins Torch/Torchaudio approximately 2.8 and includes ASR, diarization, Torchcodec and other dependencies unnecessary for this narrow use. Isolate it. Its default English Wav2Vec2 ASR base weights are identified as MIT by [Torchaudio's source documentation](https://docs.pytorch.org/audio/2.8/_modules/torchaudio/pipelines/_wav2vec2/impl.html). No Windows inference or model-size measurement was performed here.

**Torchaudio MMS_FA** has actual CTC alignment and scores, but its [model weights are CC BY-NC 4.0](https://docs.pytorch.org/audio/2.8/generated/torchaudio.pipelines.MMS_FA.html). The [forced alignment API](https://docs.pytorch.org/audio/2.8/tutorials/ctc_forced_alignment_api_tutorial.html) was deprecated in 2.8 for removal in 2.9. It is a poor default foundation for a broadly distributable plugin; do not confuse the library's license with the weights' license.

## Required integration evidence

1. Cache model revision, exact spoken text, audio hash, tokenizer/normalizer version and all settings.
2. Keep raw versus repaired boundaries, declared model resolution, and unmatched spans distinct.
3. Validate monotonic, finite in-range timestamps and token correspondence. Never invent word times from character count.
4. For a cue phrase, use verified matching consecutive words; repeated phrases require occurrence/context disambiguation. Mark unmatched cues estimated, and forbid estimated timing from being reported as aligned.
5. Test numbers, acronyms, symbols expanded to speech, hyphenated terms, repeated clauses, silence and truncation. Check critical referent changes against audio listening when a capable reviewer is available.
6. Generate captions from the same alignment, while retaining original readable mathematical notation where a verified text mapping permits it.

Recommendation: try isolated Qwen alignment after the selected stock voice has passed human listening. Unload TTS before loading the aligner if memory requires it. Support 80 ms model resolution and repair provenance honestly; do not make exact-sync claims from a successful API call alone.
