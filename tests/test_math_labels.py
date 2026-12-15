import tempfile
import unittest
import xml.etree.ElementTree as ET
from studio.math_labels import math_svg, math_label


class MathLabelTests(unittest.TestCase):
    def test_opengl_math_labels_support_real_fades(self):
        # Manim renderer selection mutates class bases; isolate this backend
        # rather than contaminating later Cairo SVG tests in this process.
        import subprocess
        import sys
        with tempfile.TemporaryDirectory() as d:
            code = ("from manim import FadeOut, config; config.renderer='opengl'; "
                    "from studio.math_labels import math_label; "
                    f"label=math_label(r'u_1', cache={d!r}); "
                    "animation=FadeOut(label); animation.begin(); "
                    "animation.interpolate(0.5); animation.finish()")
            subprocess.run([sys.executable, "-c", code], check=True, capture_output=True, text=True)

    def test_dimming_a_glyph_does_not_reveal_canvas_rectangle(self):
        with tempfile.TemporaryDirectory() as d:
            label = math_label("x", cache=d).set_opacity(0.25)
            parts = label.family_members_with_points()
            self.assertEqual(len(parts), 1, "Only the x glyph should remain, not an invisible canvas patch")

    def test_requested_color_reaches_svg_glyphs(self):
        with tempfile.TemporaryDirectory() as d:
            label = math_label(r"a^2", color="#55CC88", cache=d)
            glyphs = [part for part in label.family_members_with_points() if part.get_fill_opacity() > 0]
            self.assertTrue(glyphs)
            self.assertTrue(all(part.get_fill_color().to_hex() == "#55CC88" for part in glyphs))

    def test_mathtext_generates_reusable_vector_formula_without_tex(self):
        with tempfile.TemporaryDirectory() as d:
            path = math_svg(r"(a+\delta b)^2=a^2+2a\delta b+\delta^2b^2", d)
            self.assertEqual(path, math_svg(r"(a+\delta b)^2=a^2+2a\delta b+\delta^2b^2", d))
            tree = ET.parse(path)
            self.assertTrue(tree.findall(".//{http://www.w3.org/2000/svg}path"))
            self.assertFalse(tree.findall(".//{http://www.w3.org/2000/svg}image"))
