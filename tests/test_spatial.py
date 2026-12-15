"""Exercise actual OpenGL camera and glyph APIs without a renderer window."""
import unittest
import numpy as np
from manim import tempconfig, linear
from manim.renderer.opengl_renderer import OpenGLCamera
from manim.mobject.opengl.opengl_mobject import OpenGLMobject
from studio.spatial import camera_turn, face_camera_label


class SpatialTests(unittest.TestCase):
    def test_camera_rotation_changes_actual_view_and_preserves_roll(self):
        with tempconfig({"renderer": "opengl"}):
            camera = OpenGLCamera()
            camera.set_euler_angles(theta=0.3, phi=0.8, gamma=0.2)
            before = camera.inverse_rotation_matrix.copy()
            animation = camera_turn(camera, theta=1.2, phi=1.4, rate_func=linear)
            animation.begin()
            animation.interpolate(0.5)
            np.testing.assert_allclose(camera.euler_angles, [0.75, 1.1, 0.2])
            self.assertFalse(np.allclose(before, camera.inverse_rotation_matrix))
            animation.finish()
            np.testing.assert_allclose(camera.euler_angles, [1.2, 1.4, 0.2])

    def test_camera_frame_scale_preserves_center_and_reaches_width(self):
        with tempconfig({"renderer": "opengl"}):
            camera = OpenGLCamera()
            width, center = camera.width, camera.get_center().copy()
            animation = camera_turn(camera, theta=0.3, phi=0.8, frame_scale=1.2, rate_func=linear)
            animation.begin()
            animation.interpolate(0.5)
            self.assertAlmostEqual(camera.width, width*1.1)
            animation.finish()
            self.assertAlmostEqual(camera.width, width*1.2)
            np.testing.assert_allclose(camera.get_center(), center)

    def test_camera_facing_label_keeps_anchor_and_disables_glyph_depth(self):
        glyph = OpenGLMobject().set_points(np.array([[1., 2., 3.], [2., 2., 3.]]))
        other = glyph.copy().shift([2., 0., 0.])
        label = OpenGLMobject().add(glyph, other)
        center = label.get_center().copy()
        face_camera_label(label, OpenGLCamera())
        for part in label.get_family():
            self.assertEqual(part.is_fixed_orientation, 1)
            self.assertFalse(part.depth_test)
            np.testing.assert_allclose(part.fixed_orientation_center, center)

    def test_translated_camera_is_rejected_before_label_drift(self):
        camera = OpenGLCamera().move_to([2., 0., 0.])
        with self.assertRaisesRegex(ValueError, "origin-centered"):
            face_camera_label(OpenGLMobject(), camera)
        camera.move_to([0., 0., 0.])
        label = face_camera_label(OpenGLMobject(), camera)
        camera.shift([1., 0., 0.])
        with self.assertRaisesRegex(ValueError, "origin-centered"):
            label.update()


if __name__ == "__main__":
    unittest.main()
