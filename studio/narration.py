"""Explicit neural providers with content-addressed caches and measured clips."""
import hashlib
import json
import os
import math
from pathlib import Path
import tempfile

from .contract import cache_key, timed_beats, validate
from .media import assemble_audio, srt_text, to_pcm, wav_duration
from .alignment import align_beats, align_phoneme_beats, word_captions

DEFAULT_DIRECTION = ("Teach an interested adult one idea at a time. Warm, natural, quietly curious. "
                     "Speak conversationally, with clear thought groups and small pauses before a surprising conclusion. "
                     "Emphasize changing mathematical relationships. No advertising cadence, announcer voice or imitation.")


def effective_settings(settings, recorded=False):
    """Resolve defaults before cache lookup and disclose unapplied controls."""
    if not isinstance(settings, dict):
        raise ValueError("Speech settings must be an object")
    qwen_keys = {"qwen_python", "qwen_runtime", "seed", "max_new_tokens", "attention",
                 "qwen_aligner_python", "qwen_aligner_runtime", "aligner_model"}
    allowed = {"provider", "voice", "model", "rate", "instructions", "voice_data", "speed"} | qwen_keys
    unknown = set(settings) - allowed
    if unknown:
        raise ValueError("Unknown speech setting; allowed: " + ", ".join(sorted(allowed)))
    for key, value in settings.items():
        if value is not None and not isinstance(value, str):
            raise ValueError(f"Speech setting {key} must be text or null")
    if recorded:
        return {"provider": "recorded"}, sorted(k for k in settings if k != "provider" and settings[k])
    provider = settings.get("provider")
    if provider == "qwen":
        from .qwen_voice import resolve_qwen_settings
        return resolve_qwen_settings(settings)
    if provider not in ("edge", "openai", "elevenlabs", "kokoro"):
        raise ValueError(f"Unknown provider: {provider}")
    resolved = {"provider": provider}
    unsupported = []
    if provider == "kokoro":
        model = Path(settings.get("model") or os.environ.get("KOKORO_MODEL", ".runtime/kokoro/kokoro-v1.0.onnx")).resolve()
        voices = Path(settings.get("voice_data") or os.environ.get("KOKORO_VOICES", ".runtime/kokoro/voices-v1.0.bin")).resolve()
        for path in (model, voices):
            if not path.is_file():
                raise FileNotFoundError(f"Local neural voice file missing: {path}. Run scripts/setup_local_voice.py first.")
        speed = float(settings.get("speed") or "0.92")
        if not math.isfinite(speed) or not 0.5 <= speed <= 2:
            raise ValueError("Local voice speed must be between 0.5 and 2")
        resolved.update(voice=settings.get("voice") or "am_michael", model=str(model), voice_data=str(voices),
                        model_sha256=file_hash(model), voices_sha256=file_hash(voices), speed=speed)
        unsupported.append("instructions")
        if settings.get("rate"):
            unsupported.append("rate")
    elif provider == "edge":
        resolved.update(voice=settings.get("voice") or "en-US-AndrewMultilingualNeural",
                        rate=settings.get("rate") or "-8%")
        unsupported.append("instructions")  # Includes the studio's default direction.
        if settings.get("model"):
            unsupported.append("model")
    elif provider == "openai":
        resolved.update(voice=settings.get("voice") or "cedar",
                        model=settings.get("model") or "gpt-4o-mini-tts",
                        instructions=settings.get("instructions") or DEFAULT_DIRECTION)
        if settings.get("rate"):
            unsupported.append("rate")
    else:
        voice = settings.get("voice") or os.environ.get("ELEVENLABS_VOICE_ID")
        if not voice:
            raise ValueError("Select an ElevenLabs voice or set ELEVENLABS_VOICE_ID")
        resolved.update(voice=voice, model=settings.get("model") or "eleven_multilingual_v2",
                        voice_settings={"stability": 0.5, "similarity_boost": 0.7})
        unsupported.append("instructions")
        if settings.get("rate"):
            unsupported.append("rate")
    if provider != "kokoro":
        unsupported.extend(key for key in ("speed", "voice_data") if settings.get(key))
    unsupported.extend(key for key in qwen_keys if settings.get(key))
    return resolved, sorted(unsupported)


def file_hash(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


async def synthesize(text, path, settings):
    provider = settings["provider"]
    if provider == "qwen":
        from .qwen_voice import synthesize_qwen
        synthesize_qwen(text, path, settings)
    elif provider == "kokoro":
        from .local_voice import synthesize_local
        synthesize_local(text, path, settings)
    elif provider == "edge":
        import edge_tts
        voice = settings.get("voice") or "en-US-AndrewMultilingualNeural"
        communicator = edge_tts.Communicate(text, voice, rate=settings.get("rate", "-8%"), boundary="WordBoundary")
        await communicator.save(str(path), str(path.with_suffix(".boundaries.jsonl")))
    elif provider == "openai":
        if not os.environ.get("OPENAI_API_KEY"):
            raise RuntimeError("OPENAI_API_KEY missing. Select another provider explicitly or configure credentials.")
        from openai import AsyncOpenAI
        async with AsyncOpenAI() as client:
            async with client.audio.speech.with_streaming_response.create(
                model=settings.get("model") or "gpt-4o-mini-tts", voice=settings.get("voice") or "cedar",
                input=text, instructions=settings.get("instructions") or DEFAULT_DIRECTION,
                response_format="mp3") as response:
                await response.stream_to_file(path)
    elif provider == "elevenlabs":
        import requests
        key = os.environ.get("ELEVENLABS_API_KEY")
        voice = settings.get("voice") or os.environ.get("ELEVENLABS_VOICE_ID")
        if not key or not voice:
            raise RuntimeError("ELEVENLABS_API_KEY and a licensed stock ELEVENLABS_VOICE_ID required")
        response = requests.post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}",
                                 headers={"xi-api-key": key, "Content-Type": "application/json"},
                                 json={"text": text, "model_id": settings.get("model") or "eleven_multilingual_v2",
                                       "voice_settings": settings.get("voice_settings", {"stability": 0.5, "similarity_boost": 0.7})}, timeout=120)
        if response.status_code != 200:
            raise RuntimeError(f"ElevenLabs speech failed: HTTP {response.status_code}")
        path.write_bytes(response.content)
    else:
        raise ValueError(f"Unknown provider: {provider}")


async def narrate(film, output, settings, recordings=None):
    errors = validate(film)
    if errors:
        raise ValueError("Invalid film contract:\n" + "\n".join(errors))
    recorded = recordings is not None
    settings, unsupported = effective_settings(settings, recorded=recorded)
    output = Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    cache = output / "audio"
    cache.mkdir(exist_ok=True)
    paths, durations, metadata = [], [], []
    boundary_map, phoneme_map = {}, {}
    for beat in film["beats"]:
        text = beat["narration"]
        local_settings = dict(settings)
        local_unsupported = list(unsupported)
        if beat.get("delivery"):
            if settings["provider"] in ("openai", "qwen"):
                local_settings["instructions"] += " " + beat["delivery"]
            else:
                local_unsupported.append("delivery")
        provenance = {"origin": "recorded" if recorded else "synthesized",
                      "settings": local_settings}
        # Timed Kokoro generation can change pause handling, so never attach its
        # intervals to an older create()-generated waveform. Other caches stay.
        identity = {"cache_version": 4 if settings["provider"] == "kokoro" else 3,
                    "origin": provenance["origin"], "settings": local_settings}
        if recorded:
            source = Path(recordings) / f"{beat['id']}.wav"
            if not source.is_file():
                raise FileNotFoundError(f"Missing recording: {source}")
            wav_duration(source)  # Reject damaged recordings before FFmpeg can conceal a short read.
            provenance["source_sha256"] = file_hash(source)
            identity["source_sha256"] = provenance["source_sha256"]
        key = cache_key(text, identity)
        path = cache / f"{beat['id']}-{provenance['origin']}-{key}.wav"
        if not path.exists():
            with tempfile.TemporaryDirectory(dir=cache) as temp:
                staged = Path(temp) / "speech.wav"
                if recorded:
                    to_pcm(source, staged)
                    if file_hash(source) != provenance["source_sha256"]:
                        raise ValueError(f"Recording changed during import: {beat['id']}")
                else:
                    compressed = Path(temp) / "speech.mp3"
                    await synthesize(text, compressed, local_settings)
                    to_pcm(compressed, staged)
                    raw_boundaries = compressed.with_suffix(".boundaries.jsonl")
                    if raw_boundaries.exists():
                        records = [json.loads(line) for line in raw_boundaries.read_text(encoding="utf-8").splitlines() if line.strip()]
                        words = [{"text": r["text"], "start": r["offset"] / 1e7,
                                  "end": (r["offset"] + r["duration"]) / 1e7}
                                 for r in records if r.get("type") == "WordBoundary"]
                        staged_words = Path(temp) / "words.json"
                        staged_words.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
                        os.replace(staged_words, path.with_suffix(".words.json"))
                if wav_duration(staged) <= 0.1:
                    raise ValueError(f"Empty narration clip: {beat['id']}")
                if settings["provider"] == "kokoro":
                    raw_phonemes = compressed.with_suffix(".phonemes.json")
                    if not raw_phonemes.is_file():
                        raise ValueError("Kokoro did not produce its phoneme timing sidecar")
                    phoneme_data = json.loads(raw_phonemes.read_text(encoding="utf-8"))
                    if not isinstance(phoneme_data, dict) or phoneme_data.get("schema") != 1 or phoneme_data.get("language") != "en-us":
                        raise ValueError("Unsupported Kokoro phoneme timing sidecar")
                    phoneme_data.update(audio_sha256=file_hash(staged),
                                        source_text_sha256=hashlib.sha256(text.encode("utf-8")).hexdigest())
                    raw_phonemes.write_text(json.dumps(phoneme_data, ensure_ascii=False), encoding="utf-8")
                    os.replace(raw_phonemes, path.with_suffix(".phonemes.json"))
                if settings["provider"] == "qwen":
                    sidecar_hashes = {}
                    if not compressed.with_suffix(".qwen.json").is_file():
                        raise ValueError("Qwen did not produce generation provenance")
                    for suffix in (".qwen.json", ".alignment.json", ".words.json"):
                        sidecar = compressed.with_suffix(suffix)
                        if sidecar.is_file():
                            sidecar_hashes[suffix] = file_hash(sidecar)
                            os.replace(sidecar, path.with_suffix(suffix))
                    cache_manifest = {"audio_sha256": file_hash(staged),
                                      "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
                                      "sidecars": sidecar_hashes}
                    path.with_suffix(".qwen-cache.json").write_text(json.dumps(cache_manifest), encoding="utf-8")
                os.replace(staged, path)
        duration = wav_duration(path)
        if duration <= 0.1:
            raise ValueError(f"Empty narration clip: {beat['id']}")
        paths.append(path)
        durations.append(duration)
        if settings["provider"] == "qwen":
            cache_manifest_path = path.with_suffix(".qwen-cache.json")
            if not cache_manifest_path.is_file():
                raise ValueError(f"Qwen cache sidecar missing: {beat['id']}")
            cache_manifest = json.loads(cache_manifest_path.read_text(encoding="utf-8"))
            if (cache_manifest.get("audio_sha256") != file_hash(path)
                    or cache_manifest.get("text_sha256") != hashlib.sha256(text.encode("utf-8")).hexdigest()
                    or ".qwen.json" not in cache_manifest.get("sidecars", {})):
                raise ValueError(f"Qwen cache sidecar does not match audio/text: {beat['id']}")
            for suffix, digest in cache_manifest["sidecars"].items():
                if suffix not in (".qwen.json", ".alignment.json", ".words.json") or not path.with_suffix(suffix).is_file() or file_hash(path.with_suffix(suffix)) != digest:
                    raise ValueError(f"Qwen cache sidecar changed: {beat['id']}")
            for suffix in (".qwen.json", ".alignment.json", ".words.json"):
                if path.with_suffix(suffix).is_file() != (suffix in cache_manifest["sidecars"]):
                    raise ValueError(f"Qwen cache sidecar is unbound: {beat['id']}")
            provenance["sidecar_hashes"] = cache_manifest["sidecars"]
        word_path = path.with_suffix(".words.json")
        if word_path.exists() and not recorded:
            boundary_map[beat["id"]] = json.loads(word_path.read_text(encoding="utf-8"))
        provenance["audio_sha256"] = file_hash(path)
        if settings["provider"] == "kokoro":
            phoneme_path = path.with_suffix(".phonemes.json")
            if not phoneme_path.is_file():
                raise ValueError(f"Kokoro cache missing phoneme timing sidecar: {phoneme_path}")
            phoneme_data = json.loads(phoneme_path.read_text(encoding="utf-8"))
            if (not isinstance(phoneme_data, dict) or phoneme_data.get("schema") != 1
                    or phoneme_data.get("language") != "en-us"
                    or phoneme_data.get("audio_sha256") != provenance["audio_sha256"]
                    or phoneme_data.get("source_text_sha256") != hashlib.sha256(text.encode("utf-8")).hexdigest()):
                raise ValueError(f"Kokoro timing sidecar does not match audio/text: {beat['id']}")
            phoneme_map[beat["id"]] = phoneme_data.get("phonemes")
            provenance["phoneme_timing_sha256"] = file_hash(phoneme_path)
        metadata.append({"provenance": provenance, "unsupported_controls": sorted(set(local_unsupported))})
        print(f"{beat['id']}: {duration:.2f}s", flush=True)
    timeline = timed_beats(film["beats"], durations)
    alignment_warnings = []
    if boundary_map:
        timeline, alignment_warnings = align_beats(timeline, boundary_map)
    if phoneme_map:
        from .local_voice import phonemize_local
        timeline, phoneme_warnings = align_phoneme_beats(timeline, phoneme_map,
                                                       lambda text: phonemize_local(text, settings))
        alignment_warnings.extend(phoneme_warnings)
    for row, path, details in zip(timeline, paths, metadata):
        row.update(details)
        row["audio"] = str(path.relative_to(output))
        row["words_per_minute"] = round(len(row["narration"].split()) / row["speech_duration"] * 60, 1)
    assemble_audio(paths, [b.get("pause_after", 0.4) for b in film["beats"]], output / "narration.wav")
    manifest = {"title": film["title"], "provider": settings["provider"],
                "settings": settings, "ai_generated_voice": not recorded,
                "unsupported_controls": sorted(set(unsupported) | {c for m in metadata for c in m["unsupported_controls"]}),
                "voice_review": "pending", "cue_alignment": "estimated; review spoken phrase boundaries",
                "duration": timeline[-1]["end"], "beats": timeline}
    if boundary_map:
        manifest["cue_alignment"] = ("local forced alignment; repaired or zero-duration cues remain estimates; verify actual spoken referents"
                                     if settings["provider"] == "qwen" else "provider word boundaries; verify actual spoken referents")
        manifest["alignment_warnings"] = alignment_warnings
        (output / "word-boundaries.json").write_text(json.dumps(boundary_map, indent=2, ensure_ascii=False), encoding="utf-8")
    if phoneme_map:
        has_phonemes = any(phoneme_map.values())
        manifest["cue_alignment"] = ("Kokoro model phoneme durations; unmatched cues retain estimates; verify spoken referents"
                                     if has_phonemes else "estimated; model supplied no phoneme timings")
        manifest["phoneme_alignment"] = {
            "timed_beats": sum(bool(records) for records in phoneme_map.values()),
            "matched_cues": sum(c.get("timing_basis") == "kokoro_phoneme_durations" for row in timeline for c in row["cues"]),
            "unmatched_cues": sum(c.get("timing_basis") == "unmatched_estimate" for row in timeline for c in row["cues"]),
            "normalization": "Unicode NFD; punctuation and whitespace delimit phrases; IPA/stress retained; no fuzzy matching",
        }
        manifest["alignment_warnings"] = alignment_warnings
    (output / "timeline.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    captions = []
    for row in timeline:
        if row.get("phrases"):
            captions.extend({"start": row["start"] + p["start"], "speech_duration": p["end"] - p["start"],
                             "narration": p["text"]} for p in row["phrases"])
        else:
            captions.extend(word_captions(row["words"], row["start"]) if row.get("words") else [row])
    (output / "captions.srt").write_text(srt_text(captions), encoding="utf-8")
    return manifest
