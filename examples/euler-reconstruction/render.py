"""Render the manually authored scene through the studio's silent path."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
OUT = ROOT / "output" / "euler-recreated-0030-0100"
from studio.cli import main

sys.argv = ["studio", "render", str(Path(__file__).with_name("scene.py")),
            "EulerRecreated", "--output", str(OUT), "--quality", "m",
            "--renderer", "cairo", "--silent"]
raise SystemExit(main())
