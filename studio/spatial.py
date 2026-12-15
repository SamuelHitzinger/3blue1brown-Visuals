"""Measured workarounds for Manim CE 0.21 OpenGL camera and label behavior.

These helpers require the OpenGL backend. They do not replace encoded-frame
inspection: transparency ordering, object crossings and layout remain scene work.
"""
import numpy as np
from manim import UpdateFromAlphaFunc
from manim.renderer.opengl_renderer import OpenGLCamera
from manim.mobject.opengl.opengl_mobject import OpenGLMobject


def camera_turn(camera, *, theta, phi, frame_scale=1.0, **animation_kwargs):
    """Animate actual Euler state; preserve roll and update the view matrix.

    Construct immediately before scene.play(), not before preceding camera moves.
    Generic Transform missed euler_angles in the tested CE 0.21 installation.
    Angles are radians; the caller chooses a meaningful path and endpoint.
    frame_scale multiplies initial camera width, so values above one zoom out.
    """
    if not isinstance(camera, OpenGLCamera):
        raise TypeError("camera_turn requires a Manim OpenGLCamera")
    target = np.asarray([theta, phi], dtype=float)
    if not np.isfinite(target).all():
        raise ValueError("Camera angles must be finite")
    if not np.isfinite(frame_scale) or frame_scale <= 0:
        raise ValueError("Camera frame scale must be positive and finite")
    start = camera.euler_angles.copy()
    start_width = camera.width

    def update(mobject, alpha):
        angles = (1-alpha)*start[:2] + alpha*target
        mobject.set_euler_angles(theta=angles[0], phi=angles[1], gamma=start[2])
        if frame_scale != 1:
            mobject.set_width(start_width * (1 + alpha*(frame_scale-1)))

    return UpdateFromAlphaFunc(camera, update, **animation_kwargs)


def face_camera_label(label, camera):
    """Face a world-anchored label toward camera without geometry clipping it.

    Requires an origin-centered OpenGL camera throughout the label's lifetime.
    CE 0.21's fixed-orientation shader omits camera translation; actual rendered
    testing showed label drift under a translated camera. Orbit/zoom is supported.
    Position the label first, then call this helper and scene.add(label). All
    glyphs share one anchor so a formula keeps its typesetting during a turn.
    Reapply after moving the label. Overlay labels require explicit collision
    review because they intentionally remain visible across world geometry.
    """
    if not isinstance(label, OpenGLMobject):
        raise TypeError("face_camera_label requires an OpenGL mobject")
    def require_origin(_=None):
        if not isinstance(camera, OpenGLCamera) or not np.allclose(camera.get_center(), 0, atol=1e-9):
            raise ValueError("Camera-facing labels currently require an origin-centered OpenGL camera; do not pan it while labels exist")
    require_origin()
    center = tuple(label.get_center())
    label.fix_orientation()
    for glyph in label.get_family():
        glyph.fixed_orientation_center = center
        glyph.deactivate_depth_test()
    label.add_updater(require_origin)
    return label
