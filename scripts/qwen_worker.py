"""Subprocess bridge; inference delegates to the verified audition/alignment code."""
import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import platform
from types import SimpleNamespace


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--request", required=True)
    parser.add_argument("--response", required=True)
    args = parser.parse_args()
    request = json.loads(Path(args.request).read_text(encoding="utf-8"))
    operation = request["operation"]
    for name in ("HF_HUB_OFFLINE", "TRANSFORMERS_OFFLINE", "HF_HUB_DISABLE_TELEMETRY", "HF_HUB_DISABLE_IMPLICIT_TOKEN"):
        os.environ[name] = "1"
    if operation == "probe":
        names = [request["package"], "torch", "torchaudio", "transformers", "accelerate", "huggingface-hub", "numpy", "soundfile"]
        result = {"python": platform.python_version(), "platform": platform.platform(),
                  "versions": {name: importlib.metadata.version(name) for name in names}}
    elif operation == "synthesize":
        import qwen_audition
        runtime = Path(request["runtime"])
        qwen_audition.configure(runtime)
        qwen_audition.synthesize(SimpleNamespace(seed=request["seed"], text_file=None,
            text=request["text"], model_path=request["model"], attention=request["attention"],
            output_dir=request["output_dir"], speakers=[request["voice"]], label="worker",
            instruct=request["instructions"], max_new_tokens=request["max_new_tokens"], require_eos=True), runtime)
        result = json.loads((Path(request["output_dir"]) / "worker-report.json").read_text())
    elif operation == "align":
        import qwen_audition
        import qwen_align
        runtime = Path(request["runtime"])
        qwen_audition.configure(runtime)
        qwen_align.align(SimpleNamespace(text_file=request["text_file"], audio=[request["audio"]],
                         output_dir=request["output_dir"], model_path=request["model"]), runtime)
        result = {"alignment": str(Path(request["output_dir"]) / (Path(request["audio"]).stem + ".alignment.json"))}
    else:
        raise ValueError(f"Unsupported worker operation: {operation}")
    if operation != "probe":
        package = "qwen-tts" if operation == "synthesize" else "qwen-asr"
        names = [package, "torch", "torchaudio", "transformers", "accelerate", "huggingface-hub", "numpy", "soundfile"]
        result["runtime_identity"] = {"python": platform.python_version(), "platform": platform.platform(),
            "versions": {name: importlib.metadata.version(name) for name in names}}
    Path(args.response).write_text(json.dumps(result, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
