"""Download public Kokoro model files. No narration text is transmitted."""
import argparse
import hashlib
import json
from pathlib import Path
import requests

BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
FILES = ("kokoro-v1.0.onnx", "voices-v1.0.bin")


def setup(directory):
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    metadata = {"source": BASE, "model_license": "Apache-2.0", "runtime_license": "MIT", "files": {}}
    for name in FILES:
        path = directory / name
        if not path.exists():
            partial = path.with_suffix(path.suffix + ".download")
            try:
                with requests.get(BASE + name, stream=True, timeout=(20, 120)) as response:
                    response.raise_for_status()
                    with partial.open("wb") as stream:
                        for chunk in response.iter_content(1024 * 1024):
                            stream.write(chunk)
                partial.replace(path)
            finally:
                if partial.exists():
                    partial.unlink()
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        metadata["files"][name] = {"sha256": digest, "bytes": path.stat().st_size}
        print(f"{name}: {path.stat().st_size:,} bytes", flush=True)
    (directory / "provenance.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", default=".runtime/kokoro")
    setup(parser.parse_args().directory)
