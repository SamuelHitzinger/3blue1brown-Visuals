"""Typeset mathematical SVG labels without requiring a system TeX install.

MathText supports a useful TeX subset. For unsupported notation, configure a
full TeX toolchain; do not silently replace formulas with malformed text.
"""
import hashlib
import os
from pathlib import Path
import xml.etree.ElementTree as ET


def math_svg(expression, cache=None):
    directory = Path(cache or os.environ.get("EXPLANATION_MATH_CACHE", ".runtime/math-labels")).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("MPLCONFIGDIR", str(directory / "mplconfig"))
    import matplotlib
    from matplotlib.font_manager import FontProperties
    from matplotlib.mathtext import math_to_image
    key = hashlib.sha256((matplotlib.__version__ + ":cm:no-canvas-v2:" + expression).encode()).hexdigest()[:24]
    path = directory / f"{key}.svg"
    if not path.exists():
        with matplotlib.rc_context({"savefig.transparent": True, "svg.fonttype": "path", "mathtext.fontset": "cm"}):
            math_to_image("$" + expression + "$", path, prop=FontProperties(size=48), format="svg", color="white")
        # Matplotlib includes a transparent canvas path. Manim's set_opacity
        # makes that path visible along with the glyphs unless it is removed.
        tree = ET.parse(path)
        for parent in tree.iter():
            for child in list(parent):
                if child.get("id") == "patch_1":
                    parent.remove(child)
        tree.write(path, encoding="utf-8", xml_declaration=True)
    return path


def math_label(expression, height=0.5, color="#E8EDF5", cache=None):
    from manim import SVGMobject
    # Imported SVG styles override constructor color; apply after parsing so
    # every visible glyph inherits the semantic color selected by the scene.
    label = SVGMobject(str(math_svg(expression, cache)), height=height).set_color(color)
    # CE 0.21's OpenGL SVG container can retain a scalar stroke_width even
    # though Transform/FadeOut require array-valued data. Preserve its value.
    from manim.mobject.opengl.opengl_mobject import OpenGLMobject
    if isinstance(label, OpenGLMobject):
        import numpy as np
        for part in label.get_family():
            width = part.data.get("stroke_width")
            if width is not None and np.ndim(width) == 0:
                part.data["stroke_width"] = np.atleast_1d(width).astype(float)
    return label
