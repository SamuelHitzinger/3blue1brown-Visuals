"""Local-only neural speech after model files have been provisioned."""
from functools import lru_cache
import json
from pathlib import Path


@lru_cache(maxsize=2)
def runtime(model, voice_data, model_sha256, voices_sha256):
    # Content hashes deliberately participate in the runtime cache identity.
    from kokoro_onnx import Kokoro
    return Kokoro(model, voice_data)


def synthesize_local(text, path, settings):
    import soundfile
    engine = runtime(settings["model"], settings["voice_data"], settings["model_sha256"], settings["voices_sha256"])
    samples, sample_rate, timings = engine.create_timed(text, voice=settings["voice"], speed=settings["speed"], lang="en-us")
    # Explicit WAV container: caller may use a temporary .mp3 name for providers.
    soundfile.write(str(path), samples, sample_rate, format="WAV", subtype="PCM_16")
    Path(path).with_suffix(".phonemes.json").write_text(json.dumps({
        "schema": 1, "language": "en-us", "sample_rate": sample_rate,
        "timing_basis": "kokoro_phoneme_durations",
        "phonemes": [{"phoneme": t.phoneme, "start": float(t.start), "end": float(t.end)} for t in timings]
    }, ensure_ascii=False), encoding="utf-8")


def phonemize_local(text, settings):
    engine = runtime(settings["model"], settings["voice_data"], settings["model_sha256"], settings["voices_sha256"])
    return engine.tokenizer.phonemize(text, "en-us")
