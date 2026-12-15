"""Inspect the local rendering runtime without disclosing credentials.

Default mode has no network requests. --render verifies a real 3D Manim movie;
--speech explicitly requests a short stock Edge neural voice preview.
"""
from __future__ import annotations

import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

PACKAGES = ("manim", "imageio-ffmpeg", "edge-tts", "openai", "requests", "pypdf", "jsonschema")


def run(command: list[str], timeout: int = 120) -> dict:
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
        return {"ok": result.returncode == 0, "exit_code": result.returncode,
                "output": (result.stdout + result.stderr)[-4000:]}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"ok": False, "error": str(exc)}


def inspect(render: bool = False, speech: bool = False, workdir=None) -> dict:
    report = {
        "python": {"executable": sys.executable, "version": sys.version.split()[0]},
        "packages": {},
        "credentials_present": {name: bool(os.environ.get(name)) for name in
                                ("OPENAI_API_KEY", "ELEVENLABS_API_KEY", "AZURE_SPEECH_KEY")},
        "latex": shutil.which("latex"), "dvisvgm": shutil.which("dvisvgm"),
        "notes": ["LaTeX is optional for geometry and Pango Text; MathTex requires LaTeX and dvisvgm.",
                  "Edge neural is an online preview fallback; production voice quality requires listening review.",
                  "A configured speech API key is not evidence that synthesis or billing works."]
    }
    for package in PACKAGES:
        try:
            report["packages"][package] = importlib.metadata.version(package)
        except importlib.metadata.PackageNotFoundError:
            report["packages"][package] = None
    try:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        probe = run([ffmpeg, "-version"])
        report["ffmpeg"] = {"path": ffmpeg, "ok": probe["ok"], "version": probe.get("output", "").splitlines()[:1]}
    except (ImportError, RuntimeError, OSError) as exc:
        report["ffmpeg"] = {"ok": False, "error": str(exc)}
    report["manim_import"] = run([sys.executable, "-c", "import manim; print(manim.__version__)"])
    runtime = Path(workdir).resolve() if workdir else Path(__file__).resolve().parents[1] / ".runtime"
    if render or speech:
        runtime.mkdir(parents=True, exist_ok=True)
    if render:
        with tempfile.TemporaryDirectory(prefix="doctor-", dir=runtime) as folder:
            source = Path(folder) / "probe.py"
            source.write_text('''from manim import *
class RuntimeProbe(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=65*DEGREES, theta=-45*DEGREES)
        axes = ThreeDAxes()
        cube = Cube(side_length=2, fill_opacity=0.35, fill_color=BLUE)
        label = Text("3D rendering ready", font_size=30).to_edge(UP)
        self.add_fixed_in_frame_mobjects(label)
        self.add(axes, cube)
        self.begin_ambient_camera_rotation(rate=0.25)
        self.play(Rotate(cube, PI/3, axis=UP), run_time=1)
''', encoding="utf-8")
            report["render"] = run([sys.executable, "-m", "manim", "-ql", "--disable_caching", "--media_dir", str(runtime / "doctor-media"), str(source), "RuntimeProbe"])
            movies = list((runtime / "doctor-media" / "videos").rglob("RuntimeProbe.mp4"))
            report["render"]["movies"] = [str(path) for path in movies]
            report["render"]["ok"] = report["render"]["ok"] and bool(movies)
    if speech:
        target = runtime / "doctor-narration.mp3"
        report["speech"] = run([sys.executable, "-m", "edge_tts", "--voice", "en-US-AndrewNeural", "--text",
                                "Imagine a shadow moving across a wall. What can it tell us about the hidden shape?",
                                "--write-media", str(target)])
        report["speech"]["path"] = str(target)
        report["speech"]["ok"] = report["speech"]["ok"] and target.exists() and target.stat().st_size > 1000
    report["ok"] = all(report["packages"].values()) and report["ffmpeg"]["ok"] and report["manim_import"]["ok"]
    for optional in ("render", "speech"):
        if optional in report:
            report["ok"] = report["ok"] and report[optional]["ok"]
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--render", action="store_true", help="Render a rotating 3D cube with an actual text label")
    parser.add_argument("--speech", action="store_true", help="Use the network to request a stock neural voice sample")
    parser.add_argument("--output", type=Path, help="Also save the JSON report at this path")
    parser.add_argument("--workdir", type=Path, help="Writable runtime directory outside a read-only installed plugin")
    args = parser.parse_args()
    report = inspect(args.render, args.speech, args.workdir)
    serialized = json.dumps(report, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
    print(serialized)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
