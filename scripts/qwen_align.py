"""Local Qwen forced alignment with raw/repaired timestamp provenance.

No installed source is edited. A temporary wrapper around one processor instance's
fix_timestamp records its input/output and delegates unchanged to the official code.
"""
import argparse
import hashlib
import importlib.metadata
import inspect
import json
import math
import os
from pathlib import Path
import shutil
import time

REPO = "Qwen/Qwen3-ForcedAligner-0.6B"


def digest(path):
    value = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(8 * 1024**2), b""):
            value.update(block)
    return value.hexdigest()


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def download(runtime):
    from huggingface_hub import HfApi, snapshot_download
    info = HfApi(token=False).model_info(REPO, files_metadata=True)
    total = sum(x.size or 0 for x in info.siblings)
    free = shutil.disk_usage(runtime).free
    if free < total * 2 + 10 * 1024**3:
        raise RuntimeError("Insufficient disk headroom")
    print(json.dumps({"repo": REPO, "revision": info.sha, "bytes": total, "free": free}), flush=True)
    folder = runtime / "model"
    snapshot_download(REPO, revision=info.sha, token=False, local_dir=folder,
                      allow_patterns=["*.json", "*.safetensors", "*.txt", "*.model", "*.tiktoken", "README.md", "LICENSE"])
    files = [{"path": str(p.relative_to(folder)), "bytes": p.stat().st_size, "sha256": digest(p)}
             for p in sorted(folder.rglob("*")) if p.is_file() and ".cache" not in p.parts]
    save(runtime / "model-provenance.json", {"repository": REPO, "revision": info.sha,
         "url": f"https://huggingface.co/{REPO}/tree/{info.sha}",
         "license": info.card_data.to_dict().get("license"), "files": files})


def checks(words, expected, duration):
    sequence = [value for word in words for value in [word["start"], word["end"]]]
    return {"token_coverage": [w["text"] for w in words] == expected,
            "finite": all(math.isfinite(t) for t in sequence),
            "in_audio_bounds": all(0 <= t <= duration for t in sequence),
            "monotonic": all(a <= b for a, b in zip(sequence, sequence[1:])),
            "word_count": len(words), "expected_word_count": len(expected),
            "repaired_words": sum(w["repaired"] for w in words),
            "zero_duration_words": sum(w["start"] == w["end"] for w in words)}


def align(args, runtime):
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    import soundfile as sf
    import torch
    from qwen_asr import Qwen3ForcedAligner
    from qwen_asr.inference.qwen3_forced_aligner import Qwen3ForceAlignProcessor
    model = Qwen3ForcedAligner.from_pretrained(str(getattr(args, "model_path", None) or runtime / "model"), device_map="cuda:0",
            dtype=torch.bfloat16, attn_implementation="sdpa", local_files_only=True)
    text = Path(args.text_file).read_text(encoding="utf-8").strip()
    expected, _ = model.aligner_processor.encode_timestamp(text, "English")
    source_file = Path(inspect.getsourcefile(Qwen3ForceAlignProcessor))
    version = importlib.metadata.version("qwen-asr")
    provenance = json.loads((runtime / "model-provenance.json").read_text())
    resolution = model.timestamp_segment_time / 1000
    # Keep a display-token mapping from the same official normalizer, not a second
    # approximation of its Unicode/punctuation rules.
    mapped = []
    for index, display in enumerate(text.split()):
        for token in model.aligner_processor.tokenize_space_lang(display):
            mapped.append({"text": token, "display_text": display, "display_token_index": index})
    if [m["text"] for m in mapped] != expected:
        raise RuntimeError("Cannot map normalized tokens to original text exactly")
    for audio_arg in args.audio:
        audio = Path(audio_arg).resolve()
        info = sf.info(audio)
        capture = []
        original = model.aligner_processor.fix_timestamp

        def capture_fix(data):
            raw = data.tolist()
            fixed = original(data)
            capture.append({"raw_ms": raw, "fixed_ms": fixed})
            return fixed

        model.aligner_processor.fix_timestamp = capture_fix
        start = time.perf_counter()
        try:
            results = model.align(audio=str(audio), text=text, language="English")
        finally:
            model.aligner_processor.fix_timestamp = original
        elapsed = time.perf_counter() - start
        if len(capture) != 1 or len(results) != 1:
            raise RuntimeError("Expected one raw timestamp capture per audio")
        raw, fixed = capture[0]["raw_ms"], capture[0]["fixed_ms"]
        if len(raw) != 2 * len(expected):
            raise RuntimeError("Timestamp count does not match normalized words")
        words = []
        for i, item in enumerate(results[0]):
            raw_start, raw_end = raw[2*i:2*i+2]
            fixed_start, fixed_end = fixed[2*i:2*i+2]
            changed_start, changed_end = raw_start != fixed_start, raw_end != fixed_end
            if item.start_time != round(fixed_start / 1000, 3) or item.end_time != round(fixed_end / 1000, 3):
                raise RuntimeError("Official returned timing differs from captured repair output")
            words.append({**mapped[i], "text": item.text, "start": item.start_time, "end": item.end_time,
                "raw_start": raw_start / 1000, "raw_end": raw_end / 1000,
                "raw_start_ms": raw_start, "raw_end_ms": raw_end,
                "raw_start_bin": raw_start / model.timestamp_segment_time,
                "raw_end_bin": raw_end / model.timestamp_segment_time,
                "repaired": changed_start or changed_end,
                "start_repaired": changed_start, "end_repaired": changed_end,
                "zero_duration": item.start_time == item.end_time,
                "usable_for_cue": not (changed_start or changed_end) and item.end_time > item.start_time,
                "timing_source": "qwen_forced_alignment_repaired" if changed_start or changed_end else "qwen_forced_alignment",
                "model_resolution_seconds": resolution,
                "confidence": None})
        validation = checks(words, expected, info.duration)
        report = {"schema": "qwen-local-word-alignment-v1", "text": text,
            "text_sha256": hashlib.sha256(text.encode()).hexdigest(),
            "audio": str(audio), "audio_sha256": digest(audio), "audio_duration": info.duration,
            "sample_rate": info.samplerate, "language": "English", "words": words,
            "validation": validation, "raw_timestamp_ms": raw, "fixed_timestamp_ms": fixed,
            "model_resolution_seconds": resolution,
            "precision_note": "80 ms model timestamp bins. Repair can interpolate; three decimals do not establish millisecond accuracy.",
            "repaired_definition": "At least one boundary changed by official fix_timestamp, as observed before/after its unchanged call.",
            "instrumentation": "Temporary instance-method observer delegates to official fix_timestamp and restores it in finally; no package edits.",
            "instrumentation_sha256": digest(__file__),
            "package_source_file": str(source_file), "package_source_sha256": digest(source_file),
            "package_source_url": "https://github.com/QwenLM/Qwen3-ASR/blob/main/qwen_asr/inference/qwen3_forced_aligner.py",
            "model": provenance, "versions": {p: importlib.metadata.version(p) for p in ["qwen-asr", "torch", "transformers", "accelerate"]},
            "device": torch.cuda.get_device_name(0), "dtype": "bfloat16", "attention": "sdpa",
            "offline_inference": True, "generation_seconds": elapsed, "listening_verified": False,
            "normalizer": f"qwen-asr {version} Qwen3ForceAlignProcessor.tokenize_space_lang"}
        output = Path(args.output_dir) / f"{audio.stem}.alignment.json"
        save(output, report)
        print(json.dumps({"output": str(output), "duration": info.duration, "seconds": elapsed, **validation}), flush=True)
        if not all(validation[key] for key in ["token_coverage", "finite", "in_audio_bounds", "monotonic"]):
            raise RuntimeError(f"Alignment structural validation failed; evidence preserved at {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", default=".runtime/qwen-aligner")
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--audio", nargs="+")
    parser.add_argument("--text-file")
    parser.add_argument("--output-dir", default="output/voice-auditions")
    args = parser.parse_args()
    runtime = Path(args.runtime).resolve()
    runtime.mkdir(parents=True, exist_ok=True)
    for key, value in {"HF_HOME": str(runtime / "hf-cache"), "HF_HUB_DISABLE_TELEMETRY": "1",
                       "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1", "HF_HUB_DISABLE_XET": "1",
                       "TOKENIZERS_PARALLELISM": "false", "NUMBA_CACHE_DIR": str(runtime / "numba-cache")}.items():
        os.environ[key] = value
    if args.download:
        download(runtime)
    else:
        if not args.audio or not args.text_file:
            parser.error("--audio and --text-file are required for alignment")
        align(args, runtime)


if __name__ == "__main__":
    main()
