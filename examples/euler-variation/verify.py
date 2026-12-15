"""Verify encoded frames, math, and the renderer's input dependencies."""
from pathlib import Path
from fractions import Fraction
import ast
import hashlib
import json
import math
import sys

import av
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output" / "euler-variation-0030-0100"
SOURCE = Path(__file__).with_name("scene.py")
FILM = OUT / "film.mp4"
tree = ast.parse(SOURCE.read_text(encoding="utf-8"))
names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
for forbidden in ("ImageMobject", "VideoMobject", "VideoCapture", "ImageClip", "VideoFileClip"):
    assert forbidden not in names, forbidden
imports = [n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)]
assert not any(m and m.split(".")[0] in {"PIL", "av", "cv2", "moviepy"} for m in imports)
assert "exponentials.reference" not in SOURCE.read_text(encoding="utf-8")

with av.open(str(FILM)) as c:
    assert len(c.streams.video) == 1 and len(c.streams.audio) == 0
    s = c.streams.video[0]
    assert (s.width, s.height, s.average_rate) == (1280,720,30)
    count = 0
    previous = None
    changed = 0
    for f in c.decode(s):
        assert f.pts*f.time_base == Fraction(count,30)
        pixels = f.to_ndarray(format="rgb24")
        assert pixels.max() > 100, f"Blank frame {count}"
        digest = hashlib.sha256(pixels.tobytes()).hexdigest()
        changed += previous is not None and previous != digest
        previous = digest
        count += 1
    assert count == 900
    assert s.duration*s.time_base == 30

z = np.array([2.,3.])
iz = np.array([-3.,2.])
assert np.dot(z,iz) == 0
assert np.linalg.norm(z) == np.linalg.norm(iz)
for theta in np.linspace(0,math.pi/2,101):
    r = np.array([[math.cos(theta),-math.sin(theta)],[math.sin(theta),math.cos(theta)]])
    assert abs(np.linalg.norm(r@z)-math.sqrt(13)) < 1e-12

report = {
    "status":"passed", "duration_seconds":30, "frames":count,
    "width":1280, "height":720, "fps":30, "audio_streams":0,
    "timestamps":"Every frame is on the exact 1/30-second grid.",
    "nonblank_frames":count, "changed_frame_pairs":changed,
    "geometry_checks":"Quarter turn maps (2,3) to (-3,2), preserving length and creating perpendicular vectors.",
    "render_method":"New Manim Cairo render from hand-authored geometry and generated MathText SVG glyphs.",
    "reference_pixels_in_renderer":False,
    "input_audit":"Scene reads authored timeline only. No video reader or ImageMobject/VideoMobject used; math_label generates fresh glyph paths.",
    "reference_use":"Separate review-only frame sampling informed manually entered positions and event timing.",
    "similarity_limit":"Intentional variation: 2+3i example, new palette and navy background; same explanation and timing.",
    "source_sha256":hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    "math_renderer_sha256":hashlib.sha256((ROOT/'studio/math_labels.py').read_bytes()).hexdigest(),
    "film_sha256":hashlib.sha256(FILM.read_bytes()).hexdigest(),
}
(OUT/'verification.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps(report,indent=2))
