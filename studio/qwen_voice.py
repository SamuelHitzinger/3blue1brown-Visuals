"""Experimental isolated local Qwen stock speech. No inference dependencies here."""
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
WORKER = ROOT / "scripts" / "qwen_worker.py"
DEFAULT_INSTRUCTIONS = ("Speak conversationally with thoughtful varied emphasis and brief natural pauses. "
                        "Keep the explanation moving; avoid dramatic pauses and announcer delivery.")


def file_hash(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def _run_worker(python, request, folder, timeout=1800):
    folder = Path(folder)
    request_file, response_file = folder / "request.json", folder / "response.json"
    request_file.write_text(json.dumps(request), encoding="utf-8")
    response_file.unlink(missing_ok=True)
    env = dict(os.environ, HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
               HF_HUB_DISABLE_TELEMETRY="1", HF_HUB_DISABLE_IMPLICIT_TOKEN="1")
    command = [str(python), str(WORKER), "--request", str(request_file), "--response", str(response_file)]
    try:
        result = subprocess.run(command, shell=False, capture_output=True, text=True,
                                encoding="utf-8", errors="replace", env=env, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise RuntimeError(f"Qwen {request['operation']} worker could not complete: {error}") from error
    if result.returncode:
        raise RuntimeError(f"Qwen {request['operation']} worker failed ({result.returncode}): " +
                           (result.stderr or result.stdout)[-4000:])
    if not response_file.is_file():
        raise RuntimeError("Qwen worker exited without a response; no audio accepted")
    try:
        value = json.loads(response_file.read_text(encoding="utf-8"))
    except (ValueError, OSError) as error:
        raise RuntimeError("Qwen worker returned an invalid response") from error
    if not isinstance(value, dict):
        raise RuntimeError("Qwen worker response must be an object")
    return value


def _model_identity(runtime, model, package):
    provenance_path = runtime / "model-provenance.json"
    if not provenance_path.is_file():
        raise FileNotFoundError(f"Qwen model provenance missing: {provenance_path}. See references/local-qwen.md setup.")
    provenance = json.loads(provenance_path.read_text(encoding="utf-8"))
    expected_repo = ("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice" if package == "qwen-tts"
                     else "Qwen/Qwen3-ForcedAligner-0.6B")
    entries = provenance.get("models", [provenance])
    matches = [entry for entry in entries if entry.get("repository") == expected_repo]
    if len(matches) != 1 or not matches[0].get("revision"):
        raise ValueError(f"Expected revision-pinned official model provenance for {expected_repo}")
    entry = matches[0]
    files = []
    for record in entry["files"]:
        path = (model / record["path"]).resolve()
        if not path.is_relative_to(model):
            raise ValueError("Model provenance path escapes configured model directory")
        if not path.is_file() or file_hash(path) != record["sha256"]:
            raise ValueError(f"Qwen model content differs from pinned provenance: {path}")
        files.append({"path": str(path.relative_to(model)), "sha256": record["sha256"]})
    actual = {str(p.relative_to(model)) for p in model.rglob("*") if p.is_file() and ".cache" not in p.relative_to(model).parts}
    if actual != {f["path"] for f in files} or not any(f["path"].endswith(".safetensors") for f in files):
        raise ValueError("Qwen model file inventory differs from pinned provenance or lacks weights")
    return {"repository": expected_repo, "revision": entry["revision"], "files": files}


def _path(settings, key, env, directory=False):
    value = settings.get(key) or (os.environ.get(env) if env else None)
    if not value:
        raise ValueError(f"Qwen requires {key}" + (f" or {env}" if env else "") + "; see references/local-qwen.md")
    path = Path(value).expanduser().resolve()
    if not (path.is_dir() if directory else path.is_file()):
        raise FileNotFoundError(f"Qwen {key} missing: {path}; setup must be completed before inference")
    return path


def _number(settings, key, default, minimum, maximum):
    raw = settings.get(key)
    if raw is not None and (isinstance(raw, bool) or not isinstance(raw, (str, int))):
        raise ValueError(f"Qwen {key} must be an integer")
    try:
        value = int(default if raw is None or raw == "" else raw)
    except (ValueError, TypeError) as error:
        raise ValueError(f"Qwen {key} must be an integer") from error
    if str(value) != str(raw) and raw not in (None, "", value):
        raise ValueError(f"Qwen {key} must be an integer")
    if not minimum <= value <= maximum:
        raise ValueError(f"Qwen {key} must be in [{minimum}, {maximum}]")
    return value


def resolve_qwen_settings(settings):
    python = _path(settings, "qwen_python", "QWEN_PYTHON")
    runtime = _path(settings, "qwen_runtime", "QWEN_RUNTIME", True)
    model = Path(settings.get("model") or runtime / "models" / "customvoice").resolve()
    voice = settings.get("voice") or "Ryan"
    if voice.lower() not in ("ryan", "aiden"):
        raise ValueError("Experimental Qwen supports only stock Ryan or Aiden")
    attention = settings.get("attention") or "sdpa"
    if attention not in ("sdpa", "eager"):
        raise ValueError("Qwen attention must be sdpa or eager")
    resolved = {"provider": "qwen", "qwen_python": str(python), "qwen_runtime": str(runtime),
        "model": str(model), "voice": voice.title(), "instructions": settings.get("instructions") or DEFAULT_INSTRUCTIONS,
        "seed": _number(settings, "seed", 23, 0, 2**32-1),
        "max_new_tokens": _number(settings, "max_new_tokens", 4096, 256, 8192),
        "attention": attention, "dtype": "bfloat16", "language": "English", "experimental": True,
        "model_identity": _model_identity(runtime, model, "qwen-tts"),
        "implementation": {str(p.relative_to(ROOT)): file_hash(p) for p in
            [Path(__file__), WORKER, ROOT / "scripts/qwen_audition.py", ROOT / "scripts/qwen_align.py"]}}
    with tempfile.TemporaryDirectory() as temp:
        resolved["runtime_identity"] = _run_worker(python, {"operation": "probe", "package": "qwen-tts"}, temp, 120)
    align_requested = any(settings.get(k) for k in ["qwen_aligner_python", "qwen_aligner_runtime", "aligner_model"]) or bool(os.environ.get("QWEN_ALIGNER_PYTHON") or os.environ.get("QWEN_ALIGNER_RUNTIME"))
    if align_requested:
        align_python = _path(settings, "qwen_aligner_python", "QWEN_ALIGNER_PYTHON")
        align_runtime = _path(settings, "qwen_aligner_runtime", "QWEN_ALIGNER_RUNTIME", True)
        align_model = Path(settings.get("aligner_model") or align_runtime / "model").resolve()
        resolved.update(qwen_aligner_python=str(align_python), qwen_aligner_runtime=str(align_runtime), aligner_model=str(align_model),
                        aligner_identity=_model_identity(align_runtime, align_model, "qwen-asr"))
        with tempfile.TemporaryDirectory() as temp:
            resolved["aligner_runtime_identity"] = _run_worker(align_python, {"operation": "probe", "package": "qwen-asr"}, temp, 120)
    return resolved, [k for k in ("rate", "speed", "voice_data") if settings.get(k)]


def _validate_pcm(path):
    try:
        with wave.open(str(path), "rb") as wav:
            frames, rate = wav.getnframes(), wav.getframerate()
            if wav.getsampwidth() != 2 or wav.getnchannels() != 1 or rate != 24000 or frames <= rate / 10:
                raise ValueError("Qwen output must be nonempty mono 24 kHz PCM16 WAV")
            if len(wav.readframes(frames)) != frames * 2:
                raise ValueError("Qwen WAV is truncated")
    except (wave.Error, EOFError) as error:
        raise ValueError("Qwen output is not a valid PCM WAV") from error
    return frames / rate


def synthesize_qwen(text, path, settings):
    if not isinstance(text, str) or not text.strip() or len(text.split()) > 350:
        raise ValueError("Qwen requires 1–350 spoken words per beat")
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if _model_identity(Path(settings["qwen_runtime"]), Path(settings["model"]), "qwen-tts") != settings["model_identity"]:
        raise ValueError("Qwen model identity changed after settings resolution")
    # Everything is staged. Any inference/validation failure leaves existing outputs untouched.
    with tempfile.TemporaryDirectory(dir=path.parent) as temp:
        folder = Path(temp)
        result = _run_worker(settings["qwen_python"], {"operation": "synthesize", "text": text,
            "runtime": settings["qwen_runtime"], "model": settings["model"], "output_dir": str(folder),
            **{k: settings[k] for k in ("voice", "instructions", "seed", "max_new_tokens", "attention")}}, folder)
        records = result.get("records", [])
        if result.get("runtime_identity") != settings["runtime_identity"]:
            raise ValueError("Qwen runtime packages changed after settings resolution")
        if len(records) != 1:
            raise ValueError("Qwen must return exactly one audio record")
        source = Path(records[0]["file"]).resolve()
        if not source.is_relative_to(folder.resolve()):
            raise ValueError("Qwen output escaped staging directory")
        duration = _validate_pcm(source)
        if file_hash(source) != records[0].get("sha256") or not math.isclose(duration, records[0].get("duration", -1), abs_tol=1e-6):
            raise ValueError("Qwen output hash/duration does not match worker evidence")
        if result.get("text") != text or not result.get("inference_offline"):
            raise ValueError("Qwen output text/offline provenance mismatch")
        termination = records[0].get("termination", [])
        if len(termination) != 1 or termination[0].get("ended_with_eos") is not True:
            raise ValueError("Qwen output has no observed EOS termination; possible truncation")
        full_alignment = None
        if settings.get("qwen_aligner_python"):
            if _model_identity(Path(settings["qwen_aligner_runtime"]), Path(settings["aligner_model"]), "qwen-asr") != settings["aligner_identity"]:
                raise ValueError("Qwen aligner identity changed after settings resolution")
            text_path = folder / "spoken.txt"
            text_path.write_text(text, encoding="utf-8")
            aligned = _run_worker(settings["qwen_aligner_python"], {"operation": "align", "audio": str(source),
                "text_file": str(text_path), "runtime": settings["qwen_aligner_runtime"],
                "model": settings["aligner_model"], "output_dir": str(folder)}, folder)
            if aligned.get("runtime_identity") != settings["aligner_runtime_identity"]:
                raise ValueError("Qwen aligner packages changed after settings resolution")
            alignment_path = Path(aligned["alignment"]).resolve()
            if not alignment_path.is_relative_to(folder.resolve()):
                raise ValueError("Alignment output escaped staging directory")
            full_alignment = json.loads(alignment_path.read_text())
            if full_alignment.get("audio_sha256") != file_hash(source) or full_alignment.get("text") != text:
                raise ValueError("Qwen alignment does not match generated audio/text")
            from .alignment import validate_words
            validate_words(full_alignment.get("words"), duration)
            if not all(full_alignment.get("validation", {}).get(k) for k in ["token_coverage", "finite", "in_audio_bounds", "monotonic"]):
                raise ValueError("Qwen alignment failed structural validation")
        result.update(settings=settings, audio_sha256=file_hash(source), duration=duration, experimental=True,
                      spoken_text_completeness_verified=False, voice_review="pending")
        result["records"][0]["file"] = str(path.resolve())
        publication = {path.with_suffix(".qwen.json"): result}
        if full_alignment:
            full_alignment["audio"] = str(path.resolve())
            publication[path.with_suffix(".alignment.json")] = full_alignment
            publication[path.with_suffix(".words.json")] = full_alignment["words"]
        for index, (destination, value) in enumerate(publication.items()):
            staged = folder / f"publish-{index}.json"
            staged.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
            os.replace(staged, destination)
        # Audio is the commit marker; callers must only accept caches with this file present.
        os.replace(source, path)
