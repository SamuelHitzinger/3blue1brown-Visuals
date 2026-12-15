"""Isolated, local-only Qwen3-TTS stock-voice audition. Not a plugin backend.

Download official artifacts once with --download. Normal synthesis forces
Hugging Face/Transformers offline and reads only the task-local model copy.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import shutil
import time


REPOS = {
    "customvoice": "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice",
    "tokenizer": "Qwen/Qwen3-TTS-Tokenizer-12Hz",
}
TEXT = ("Watch what happens when we double the frequency. The wave bends four times "
        "as sharply, so its temperature differences disappear four times as quickly. "
        "The shape stays the same; only its amplitude shrinks.")
INSTRUCT = ("Speak in natural conversational English, with an engaged explanatory rhythm "
            "at about 180 words per minute. Keep pauses brief and vary emphasis naturally. "
            "Emphasize the words four times. Use a relaxed, matter-of-fact delivery.")


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2), encoding="utf-8")


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(8 * 1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def configure(runtime):
    runtime.mkdir(parents=True, exist_ok=True)
    os.environ["HF_HOME"] = str(runtime / "hf-cache")
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HUB_DISABLE_XET"] = "1"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"
    os.environ["NUMBA_CACHE_DIR"] = str(runtime / "numba-cache")


def download(runtime):
    from huggingface_hub import HfApi, snapshot_download
    api = HfApi(token=False)
    entries = []
    for name, repo in REPOS.items():
        info = api.model_info(repo, files_metadata=True)
        total = sum(entry.size or 0 for entry in info.siblings)
        free = shutil.disk_usage(runtime).free
        if free < 2 * total + 10 * 1024**3:
            raise RuntimeError(f"Insufficient disk headroom for {repo}: {free} bytes free")
        destination = runtime / "models" / name
        print(json.dumps({"downloading": repo, "revision": info.sha,
                          "repository_bytes": total, "free_disk_bytes": free}), flush=True)
        snapshot_download(repo, revision=info.sha, local_dir=destination, token=False,
                          allow_patterns=["*.json", "*.safetensors", "*.txt", "*.model",
                                          "*.tiktoken", "README.md", "LICENSE"], max_workers=4)
        files = []
        for path in sorted(destination.rglob("*")):
            if path.is_file() and ".cache" not in path.parts:
                files.append({"path": str(path.relative_to(destination)),
                              "bytes": path.stat().st_size, "sha256": sha256(path)})
        card = info.card_data.to_dict() if info.card_data else {}
        entries.append({"repository": repo, "revision": info.sha,
                        "source_url": f"https://huggingface.co/{repo}/tree/{info.sha}",
                        "license_reported_by_model_card": card.get("license"),
                        "directory": str(destination), "files": files})
        write_json(runtime / "model-provenance.json", {"models": entries})
    print("Official model copies downloaded and hashed.", flush=True)


def synthesize(args, runtime):
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    import numpy as np
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA is unavailable in the isolated runtime")
    torch.manual_seed(args.seed)
    torch.cuda.reset_peak_memory_stats()
    text = Path(args.text_file).read_text(encoding="utf-8").strip() if args.text_file else args.text
    model_path = Path(getattr(args, "model_path", None) or runtime / "models" / "customvoice")
    if not (model_path / "config.json").exists():
        raise RuntimeError("Run --download first; inference will not fetch missing files")
    start = time.perf_counter()
    model = Qwen3TTSModel.from_pretrained(str(model_path), device_map="cuda:0",
        dtype=torch.bfloat16, attn_implementation=args.attention, local_files_only=True)
    load_seconds = time.perf_counter() - start
    voices = model.get_supported_speakers()
    print(json.dumps({"model_loaded_seconds": load_seconds, "supported_speakers": voices,
                      "device": torch.cuda.get_device_name(0), "attention": args.attention}), flush=True)
    output = Path(getattr(args, "output_dir", None) or runtime / "auditions")
    output.mkdir(parents=True, exist_ok=True)
    records = []
    for speaker in args.speakers:
        torch.manual_seed(args.seed)
        start = time.perf_counter()
        termination = []
        original_generate = model.model.talker.generate
        def observe_generate(*positional, **kwargs):
            result = original_generate(*positional, **kwargs)
            sequence = result.sequences[0].tolist()
            eos = model.model.config.talker_config.codec_eos_token_id
            termination.append({"generated_sequence_length": len(sequence),
                                "final_token": sequence[-1] if sequence else None,
                                "expected_eos_token": eos,
                                "ended_with_eos": bool(sequence and sequence[-1] == eos)})
            return result
        model.model.talker.generate = observe_generate
        try:
            wavs, rate = model.generate_custom_voice(text=text, language="English", speaker=speaker,
                instruct=args.instruct, non_streaming_mode=True, max_new_tokens=args.max_new_tokens)
        finally:
            model.model.talker.generate = original_generate
        if getattr(args, "require_eos", False) and (len(termination) != 1 or not termination[0]["ended_with_eos"]):
            raise RuntimeError("Qwen generation did not end with observed codec EOS; possible token-cap truncation")
        torch.cuda.synchronize()
        seconds = time.perf_counter() - start
        audio = np.asarray(wavs[0], dtype=np.float32)
        if not np.isfinite(audio).all() or not len(audio):
            raise RuntimeError(f"Invalid waveform for {speaker}")
        path = output / f"qwen-{speaker.lower()}-{args.label}.wav"
        sf.write(path, audio, rate, subtype="PCM_16")
        duration = len(audio) / rate
        record = {"speaker": speaker, "file": str(path), "sample_rate": rate,
                  "duration": duration, "generation_seconds": seconds,
                  "real_time_factor": seconds / duration, "peak": float(np.max(np.abs(audio))),
                  "sha256": sha256(path), "requested_smoke_length_met": 8 <= duration <= 15,
                  "termination": termination, "spoken_text_completeness_verified": False}
        records.append(record)
        print(json.dumps(record), flush=True)
    versions = {name: importlib.metadata.version(name) for name in
                ["qwen-tts", "torch", "torchaudio", "transformers", "accelerate", "huggingface-hub"]}
    write_json(output / f"{args.label}-report.json", {
        "text": text, "instructions": args.instruct, "seed": args.seed,
        "max_new_tokens": args.max_new_tokens,
        "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
        "model_provenance_sha256": sha256(runtime / "model-provenance.json"),
        "attention": args.attention, "dtype": "bfloat16", "versions": versions,
        "python": platform.python_version(), "gpu": torch.cuda.get_device_name(0),
        "cuda_runtime": torch.version.cuda, "cuda_architectures": torch.cuda.get_arch_list(),
        "peak_cuda_allocated_bytes": torch.cuda.max_memory_allocated(),
        "model_load_seconds": load_seconds, "inference_offline": True,
        "stock_voices_only": True, "ai_generated": True, "listening_review": "pending",
        "naturalness_certified": False, "records": records})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", default=".runtime/qwen")
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--speakers", nargs="+", choices=["Ryan", "Aiden"], default=["Ryan", "Aiden"])
    parser.add_argument("--attention", choices=["sdpa", "eager"], default="sdpa")
    parser.add_argument("--seed", type=int, default=23)
    parser.add_argument("--max-new-tokens", type=int, default=1024)
    parser.add_argument("--label", default="smoke")
    parser.add_argument("--text", default=TEXT)
    parser.add_argument("--text-file")
    parser.add_argument("--instruct", default=INSTRUCT)
    args = parser.parse_args()
    if not args.label.replace("-", "").replace("_", "").isalnum():
        parser.error("label must contain only letters, numbers, hyphens and underscores")
    runtime = Path(args.runtime).resolve()
    configure(runtime)
    download(runtime) if args.download else synthesize(args, runtime)


if __name__ == "__main__":
    main()
