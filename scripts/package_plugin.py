"""Build a clean distributable plugin without caches, credentials or reference media."""
import argparse
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
INCLUDE_DIRS = (".codex-plugin", "skills", "studio", "scripts", "tests")
INCLUDE_FILES = ("plugin.json", "README.md", "requirements.txt", "requirements-lock.txt", "requirements-local-voice.txt")


def build(destination):
    files = [ROOT / name for name in INCLUDE_FILES if (ROOT / name).is_file()]
    for directory in INCLUDE_DIRS:
        files.extend(p for p in (ROOT / directory).rglob("*") if p.is_file()
                     and not any(x in p.parts for x in ("__pycache__", "media", ".venv"))
                     and p.suffix in (".py", ".ps1", ".md", ".json", ".yaml", ".txt", ".svg"))
    # Example rendering can use arbitrary media directory names. Include
    # authored top-level code/notes/contracts and explicitly authored assets;
    # never recursively sweep generated SVG caches or movie concat lists.
    for example in (ROOT / "examples").glob("*"):
        if not example.is_dir():
            continue
        files.extend(p for p in example.iterdir() if p.is_file()
                     and (p.suffix in (".py", ".md") or p.name == "film.json"))
        files.extend(p for p in (example / "assets").rglob("*") if p.is_file()
                     and p.suffix in (".svg", ".json", ".csv"))
    for name in ("research/reference-analysis.md", "research/source-corpus.json", "research/animation-source-study.md",
                 "research/animation-workshop-analysis.md", "research/local-narrator-options.md",
                 "research/local-forced-alignment.md", "research/eigenvector-reference-study.md",
                 "research/rotation-composition-study.md", "research/divergence-reference-study.md",
                 "research/calculus-local-context-study.md",
                 "research/divergence-fluid-interpretation-study.md",
                 "evaluations/status.json"):
        if (ROOT / name).is_file():
            files.append(ROOT / name)
    # Original critique is part of the reusable learning record. Reference
    # screenshots, rendered media and downloaded transcripts remain excluded.
    files.extend((ROOT / "evaluations").glob("*.md"))
    destination = Path(destination).resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(set(files)):
            archive.write(path, path.relative_to(ROOT).as_posix())
    with zipfile.ZipFile(destination) as archive:
        bad = archive.testzip()
        if bad:
            raise RuntimeError(f"Corrupt archive entry: {bad}")
        names = archive.namelist()
        required = ["plugin.json", "skills/explanation-video/SKILL.md", "studio/__main__.py"]
        if any(name not in names for name in required):
            raise RuntimeError("Missing required plugin entry")
        json.loads(archive.read("plugin.json"))
    print(f"Built {destination}: {len(files)} files, {destination.stat().st_size:,} bytes")
    return destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default=str(ROOT / "dist/explanation-studio.zip"))
    build(parser.parse_args().output)
