"""Check encoded-frame iteration, not only Manim's requested-time counter."""
from types import SimpleNamespace
import unittest
import numpy as np
from manim import tempconfig
from manim.scene.scene import Scene
from examples.pca.scene import PCAFilm


class PCAFrameClockTests(unittest.TestCase):
    def test_float_endpoint_regression_and_integer_frame_sequence(self):
        scene = object.__new__(PCAFilm)
        scene.renderer = SimpleNamespace(skip_animations=False)
        with tempconfig({"renderer": "opengl", "frame_rate": 15, "progress_bar": "none"}):
            # Installed CE 0.21 float-stop progression emits 24 samples for a
            # nominal 23-frame run while its OpenGL clock advances 23/15 s.
            self.assertEqual(len(list(Scene.get_time_progression(scene, 23/15, "baseline"))), 24)
            for count in (1, 23, 31, 46, 62, 77, 123):
                times = list(scene.get_time_progression(count/15, "fixed"))
                self.assertEqual(len(times), count)
                np.testing.assert_allclose(times, np.arange(count)/15)

    def test_sixty_fps_and_skip_semantics(self):
        scene = object.__new__(PCAFilm)
        scene.renderer = SimpleNamespace(skip_animations=False)
        with tempconfig({"renderer": "opengl", "frame_rate": 60, "progress_bar": "none"}):
            self.assertEqual(len(list(scene.get_time_progression(77/60, "fixed"))), 77)
            scene.renderer.skip_animations = True
            self.assertEqual(list(scene.get_time_progression(77/60, "skip")), [77/60])
            self.assertEqual(len(list(scene.get_time_progression(77/60, "override", override_skip_animations=True))), 77)
