"""Original silent rotation explanation, rendered as actual OpenGL geometry."""
import json
import os
import sys
from pathlib import Path
import numpy as np
from manim import *
from manim.mobject.opengl.opengl_surface import OpenGLSurface
from tqdm import tqdm

sys.path.insert(0, str(Path(__file__).resolve().parent))
from model import TIP, BLUE_TIP, rx, ry, orientation, verify
from studio.spatial import face_camera_label
from studio.spatial_meshes import sphere, tube

BACKGROUND = '#111A25'
INK = '#EEF2F4'
MUTED = '#9AAEBE'
GOLD = '#FFD166'
BLUE = '#67D9FA'
AXIS_COLORS = ['#EC8992', '#79D2B1', '#80AAE8']
VIEW_SCALE = 1.30

def solid_box(low, high, color):
    low, high = np.array(low), np.array(high)
    faces = []
    for fixed in range(3):
        free = [i for i in range(3) if i != fixed]
        for side in [0, 1]:
            def point(u, v, fixed=fixed, free=free, side=side):
                # Opposing faces need opposing outward normals for correct lighting.
                if side == fixed % 2:
                    u = 1-u
                p = low.copy()
                p[fixed] = high[fixed] if side else low[fixed]
                p[free[0]] += u * (high[free[0]]-low[free[0]])
                p[free[1]] += v * (high[free[1]]-low[free[1]])
                return p
            du = point(.6, .5)-point(.4, .5)
            dv = point(.5, .6)-point(.5, .4)
            outward = np.eye(3)[fixed]*(1 if side else -1)
            assert np.dot(np.cross(du, dv), outward) > 0
            faces.append(OpenGLSurface(point, u_range=[0, 1], v_range=[0, 1], resolution=(2, 2),
                                       color=color, gloss=0.12, shadow=0.45, depth_test=True))
    return faces

class RotationFilm(ThreeDScene):
    def get_time_progression(self, run_time, description, n_iterations=None, override_skip_animations=False):
        count = round(run_time * config.frame_rate)
        values = [run_time] if self.renderer.skip_animations and not override_skip_animations else np.arange(count)/config.frame_rate
        return tqdm(values, desc=description, total=len(values), leave=False, disable=config.progress_bar == 'none')

    def construct(self):
        verify()
        path = Path(os.environ['EXPLANATION_TIMELINE'])
        timeline = json.loads(path.read_text(encoding='utf-8-sig'))
        assert timeline.get('visual_iteration_only') is True
        for beat in timeline['beats']:
            assert all(c['timing_basis'] == 'authored_visual_timing' for c in beat['cues'])
        config.background_color = BACKGROUND
        self.camera.background_color = BACKGROUND
        self.camera.set_euler_angles(theta=-35*DEGREES, phi=62*DEGREES, gamma=0)
        self.camera.set_width(14.22222222)
        # CE's surface shader always applies perspective. A long focal distance
        # gives matching parallel views to much better than one output pixel.
        self.camera.focal_distance = 1_000_000
        # The same camera views both objects. Origins differ only by a camera-plane translation.
        inverse_view = np.asarray(self.camera.inverse_rotation_matrix).T
        self.origins = [inverse_view @ np.array([x, 0.20, 0.0]) for x in [-3.30, 3.30]]
        self.bodies = []
        self.axis_sets = []
        self.trails = []
        self.radii = []
        self.active_axes = []
        self.second_trails = []
        labels = []
        for origin in self.origins:
            axes = []
            for i, color in enumerate(AXIS_COLORS):
                direction = np.eye(3)[i]
                axis = tube(-1.75*direction, 1.95*direction, color, radius=0.010, arrow=True)
                axis.scale(VIEW_SCALE, about_point=ORIGIN).shift(origin)
                self.add(axis)
                axes.append(axis)
                highlight = tube(-1.75*direction, 1.95*direction, color, radius=0.026, arrow=True)
                highlight.scale(VIEW_SCALE, about_point=ORIGIN).shift(origin)
                highlight.set_opacity(0)
                self.add(highlight)
                self.active_axes.append(highlight)
                for sign in [1, -1]:
                    label = Text(('' if sign == 1 else '−')+'xyz'[i], font='Arial', font_size=22, color=color)
                    label.move_to(origin+VIEW_SCALE*sign*2.15*direction)
                    face_camera_label(label, self.camera)
                    labels.append(label)
            self.axis_sets.append(axes)
            parts = []
            parts += solid_box([-.16, -.16, -.16], [1.05, .16, .16], '#4AB6D4')
            parts += solid_box([-.16, .16, -.16], [.16, .68, .16], '#698DA5')
            parts += solid_box([-.16, -.16, .16], [.16, .16, 1.18], '#D8E1E7')
            parts += [sphere(TIP, GOLD, .15), sphere(BLUE_TIP, BLUE, .14)]
            templates = [VIEW_SCALE*part.points.copy() for part in parts]
            for part, points in zip(parts, templates):
                part.set_points(points+origin)
                self.add(part)
            self.bodies.append((parts, templates))
        for label in labels:
            self.add(label)
        for index, origin in enumerate(self.origins):
            # These arcs are true world-space circles in the relevant rotation plane.
            fn = rx if index == 0 else ry
            trail = ParametricFunction(lambda a, fn=fn, origin=origin: origin+VIEW_SCALE*(fn(a)@TIP),
                                       t_range=[0, PI/2, PI/80], color=GOLD, stroke_width=3)
            trail.set_fill(opacity=0)
            trail.set_stroke(opacity=0)
            self.add(trail)
            endpoint = origin+VIEW_SCALE*(fn(PI/2)@TIP)
            tangent = fn(PI/2)@TIP - fn(PI/2-.1)@TIP
            arrow = tube(endpoint-VIEW_SCALE*.40*tangent/np.linalg.norm(tangent), endpoint,
                         GOLD, VIEW_SCALE*.030, arrow=True)
            arrow.set_opacity(0)
            self.add(arrow)
            self.trails.append((trail, arrow))
            radius = tube(origin, endpoint, GOLD, VIEW_SCALE*.033)
            radius.set_opacity(0)
            self.add(radius)
            self.radii.append(radius)
            first_matrix = rx(PI/2) if index == 0 else ry(PI/2)
            second_fn = ry if index == 0 else rx
            second_trail = ParametricFunction(
                lambda a, fn=second_fn, first=first_matrix, origin=origin: origin+VIEW_SCALE*(fn(a)@first@BLUE_TIP),
                t_range=[0, PI/2, PI/80], color=BLUE, stroke_width=3)
            second_trail.set_fill(opacity=0)
            second_trail.set_stroke(opacity=0)
            self.add(second_trail)
            self.second_trails.append(second_trail)

        def overlay(text, x, y, size=26, color=INK):
            label = Text(text, font='Arial', font_size=size, color=color)
            label.move_to([x, y, 0])
            self.add_fixed_in_frame_mobjects(label)
            return label

        overlay('Rotation order  •  fixed axes, fixed viewpoint', 0, 3.62, 22, MUTED)
        overlay('x then y', -3.30, 3.05, 25)
        overlay('y then x', 3.30, 3.05, 25)
        divider = Line([0, -2.48, 0], [0, 2.80, 0], color='#324357', stroke_width=1)
        self.add_fixed_in_frame_mobjects(divider)
        text_rows = {
            'same-start': ('Two identical objects. Same starting pose.', 'Follow the gold tip.'),
            'world-axes': ('These axes stay fixed in the room.', 'The object turns; the axes do not.'),
            'quarter-turn': ('Each turn is 90°, in the arrow’s direction.', 'The gold arcs show the first turns.'),
            'left-first': ('First: turn around x.', ''),
            'left-landing': ('The gold tip now lies on the y axis.', ''),
            'left-second': ('Then: turn around y.', 'The blue arm swings. The gold tip stays on the axis.'),
            'left-hold': ('Left result: the gold tip points along −y.', ''),
            'right-first': ('Reverse the order: first turn around y.', ''),
            'right-landing': ('Here, the gold tip lands on the x axis.', ''),
            'right-second': ('Then: turn around x.', 'The blue arm swings. The gold tip stays on the axis.'),
            'results': ('Same turns. Different final orientations.', 'Compare both objects from the same viewpoint.'),
            'why': ('The first turn changes the starting pose for the second.', 'For these fixed axes:   x then y  ≠  y then x'),
            'conclusion': ('For these fixed axes, rotation order matters.', 'x then y  ≠  y then x'),
        }
        captions = []
        for beat in timeline['beats']:
            main, sub = text_rows[beat['id']]
            first = overlay(main, 0, -3.12, 23)
            second = overlay(sub, 0, -3.57, 20, GOLD if beat['id']=='conclusion' else MUTED) if sub else None
            first.set_opacity(0)
            if second is not None:
                second.set_opacity(0)
            captions.append((beat, first, second))
        status = []
        for x, entries in [(-3.3, [(0, 16, 'START'), (16, 25, '1  •  x turn'), (25, 30, '2  •  y turn'), (30, 60.1, 'TIP ON −y')]),
                           (3.3, [(0, 34, 'START'), (34, 43, '1  •  y turn'), (43, 48, '2  •  x turn'), (48, 60.1, 'TIP ON +x')])]:
            for start, end, text in entries:
                label = overlay(text, x, -2.65, 20, GOLD)
                label.set_opacity(0)
                status.append((start, end, label))
        camera_start = self.camera.euler_angles.copy()

        def update(_, alpha):
            t = timeline.get('source_start', 0)+alpha*timeline['duration']
            for index, trial in enumerate(['left', 'right']):
                matrix = orientation(t, timeline['events'], trial)
                parts, templates = self.bodies[index]
                for part, points in zip(parts, templates):
                    part.set_points(points @ matrix.T+self.origins[index])
                opacity = .55 if t >= 12 else 0
                self.trails[index][0].set_stroke(opacity=opacity)
                self.trails[index][1].set_opacity(.95 if t >= 12 else 0)
                self.radii[index].set_opacity(.90 if t >= 48 else 0)
                start, end = timeline['events'][trial+'_second']
                self.second_trails[index].set_stroke(opacity=.7 if start <= t <= end+4 else 0)
                for axis in range(3):
                    first_start, first_end = timeline['events'][trial+'_first']
                    active = ((first_start <= t <= first_end and axis == (0 if index == 0 else 1)) or
                              (start <= t <= end and axis == (1 if index == 0 else 0)))
                    self.active_axes[index*3+axis].set_opacity(int(active))
            for beat, first, second in captions:
                visible = beat['start'] <= t < beat['end']
                first.set_opacity(int(visible))
                if second is not None:
                    second.set_opacity(int(visible))
            for start, end, label in status:
                label.set_opacity(int(start <= t < end))
            assert np.allclose(self.camera.euler_angles, camera_start)

        clock = ValueTracker(0)
        update(clock, 0)
        self.play(UpdateFromAlphaFunc(clock, update), run_time=timeline['duration'], rate_func=linear)
        assert np.allclose(orientation(60, timeline['events'], 'left')@TIP, [0, -1.25, 0])
        assert np.allclose(orientation(60, timeline['events'], 'right')@TIP, [1.25, 0, 0])
