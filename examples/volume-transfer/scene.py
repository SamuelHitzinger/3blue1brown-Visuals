"""Original 36-second silent study. Native OpenGL, no narration dependency.

Render only after the shared GPU is released:
python -m manim --renderer opengl -qh --write_to_movie --disable_caching \
  --media_dir output/volume-transfer-study/media examples/volume-transfer/scene.py VolumeTransfer
"""
import itertools
import json
import os
from pathlib import Path

import numpy as np
from manim import *
from manim.mobject.opengl.opengl_surface import OpenGLSurface
from studio.math_labels import math_label
from studio.spatial import camera_turn, face_camera_label
from studio.spatial_meshes import sphere, tube

BG = '#10141E'
INK = '#E8EDF5'
MUTED = '#7E8A9C'
COLORS = ['#F5CE6B', '#EC8F98', '#78C7BD']
RATES = np.array([.8, -.5, .3])
HALF = .85
DURATION = 36
OUTDIR = Path(os.environ.get('VOLUME_OUTPUT', 'output/volume-transfer-study'))
os.environ.setdefault('EXPLANATION_MATH_CACHE', str(OUTDIR / 'math-cache'))


def scales(t):
    return np.exp(RATES * t)


def flow(points, t):
    return np.asarray(points) * scales(t)


def ratio(t):
    return float(np.exp(RATES.sum() * t))


def finite_rate(t):
    return float(np.expm1(RATES.sum() * t) / t) if t else float(RATES.sum())


PARTICLES = {f'p-{i}{j}{k}': np.array([x, y, z])
             for (i, x), (j, y), (k, z) in itertools.product(enumerate([-HALF, 0, HALF]), repeat=3)}


def edge_segments():
    result = []
    for axis in range(3):
        other = [n for n in range(3) if n != axis]
        for signs in itertools.product([-1, 1], repeat=2):
            a = np.zeros(3)
            a[other] = HALF * np.array(signs)
            b = a.copy()
            a[axis], b[axis] = -HALF, HALF
            result.append((axis, a, b))
    return result


def face_frame(axis, sign):
    """Four opaque surface strips: an honest open mesh boundary, no alpha sorting."""
    axes = [i for i in range(3) if i != axis]
    strips = []
    for fixed in range(2):
        for side in [-1, 1]:
            def patch(u, v, fixed=fixed, side=side):
                p = np.zeros(3)
                p[axis] = sign * HALF
                p[axes[fixed]] = side * (HALF - .055 * v)
                p[axes[1-fixed]] = u
                return p
            strips.append(OpenGLSurface(patch, u_range=[-HALF, HALF], v_range=[0, 1],
                          resolution=(2, 2), color='#30404E', opacity=1,
                          gloss=.08, shadow=.45, depth_test=True))
    return Group(*strips)


def make_material_box():
    frames = Group(*[face_frame(axis, sign) for axis in range(3) for sign in [-1, 1]])
    edges = Group(*[tube(a, b, COLORS[axis], .013) for axis, a, b in edge_segments()])
    particles = Group(*[sphere(p, '#C9D7EC' if key != 'p-202' else '#FFFFFF',
                              .041 if key != 'p-202' else .070)
                        for key, p in PARTICLES.items()])
    # These dictionaries survive the whole film: no replacement particle cloud.
    particles.by_id = dict(zip(PARTICLES, particles))
    return Group(frames, edges, particles), particles


def math_body(expression, color=INK, size=.24):
    reference = math_label('x', height=None)
    return math_label(expression, height=None, color=color).scale(size/reference.height)


class VolumeTransfer(ThreeDScene):
    def play(self, *animations, **kwargs):
        from manim.animation.animation import prepare_animation
        animations = [prepare_animation(a) for a in animations]
        duration = kwargs.get('run_time', max(a.run_time for a in animations))
        kwargs['run_time'] = max(1, round(duration*config.frame_rate))/config.frame_rate
        return super().play(*animations, **kwargs)

    def get_time_progression(self, run_time, description, n_iterations=None, override_skip_animations=False):
        if self.renderer.skip_animations and not override_skip_animations:
            return super().get_time_progression(run_time, description, n_iterations, override_skip_animations)
        from tqdm import tqdm
        frames = max(1, round(run_time*config.frame_rate))
        return tqdm(np.arange(frames)/config.frame_rate, desc=description, total=frames,
                    leave=config.progress_bar == 'leave', disable=config.progress_bar == 'none', ascii=True)

    def construct(self):
        if config.renderer != RendererType.OPENGL:
            raise RuntimeError('VolumeTransfer requires genuine OpenGL surfaces and depth testing')
        self.renderer.background_color = BG
        self.set_camera_orientation(phi=65*DEGREES, theta=-52*DEGREES)
        self.camera.scale(.93)
        self.camera.light_source.move_to([-4, -6, 8])
        t = ValueTracker(0)

        def text(s, size=24, color=INK):
            return Text(s, font='Arial', font_size=size, color=color)

        def fixed(obj):
            self.add_fixed_in_frame_mobjects(obj)
            return obj

        title = fixed(text('Follow the same tiny box of particles.', 27).move_to([0, 3.52, 0]))
        field = fixed(math_body(r'\mathbf{v}(x,y,z)=(0.8x,\,-0.5y,\,0.3z)', size=.23).move_to([0, 2.94, 0]))
        fixed(text('SILENT MECHANISM STUDY  /  LINEAR FIELD', 12, MUTED).to_corner(DL, buff=.16))
        fixed(text('Open mesh marks the material boundary', 13, MUTED).to_corner(DR, buff=.16))

        def title_to(s, duration=.3):
            self.play(FadeOut(title), run_time=duration/2)
            title.become(text(s, 27).move_to([0, 3.52, 0]))
            title.fix_in_frame()
            self.play(FadeIn(title), run_time=duration/2)

        # World origin stays fixed. Camera orbit reveals the third extent.
        # Clear the projected box at both orbit endpoints and all trial sizes.
        axis_extents = [4.4, 3.2, 1.95]
        axes = Group(*[tube(-1.8*np.eye(3)[i], axis_extents[i]*np.eye(3)[i], '#394454', .006, arrow=True) for i in range(3)])
        self.add(axes)
        for i, letter in enumerate('xyz'):
            label = math_body(letter, COLORS[i], .15).move_to((axis_extents[i]+.16)*np.eye(3)[i])
            face_camera_label(label, self.camera)
            self.add(label)
        material, particles = make_material_box()
        # Deform each native mesh's original points, including its normal samples.
        original = [(m, m.points.copy()) for m in material.get_family() if m.has_points()]
        def deform(_=None):
            for m, points in original:
                m.set_points(points * scales(t.get_value()))
        material.add_updater(deform)
        self.play(FadeIn(material), run_time=1)
        self.play(camera_turn(self.camera, theta=-35*DEGREES, phi=61*DEGREES), run_time=2)
        assert np.allclose(self.camera.euler_angles[:2], [-35*DEGREES, 61*DEGREES])
        self.wait(1, frozen_frame=False)

        # 4-12s: exact simultaneous flow; finite intervals are never called divergence.
        ghost = Group(*[tube(a, b, '#495366', .007) for _, a, b in edge_segments()])
        self.add(ghost)
        title_to('Two directions expand. One contracts.')
        arrows = Group()
        for axis in range(3):
            for sign in [-1, 1]:
                def build_arrow(axis=axis, sign=sign):
                    p = sign*HALF*scales(t.get_value())[axis]*np.eye(3)[axis]
                    return tube(p, p+.75*RATES[axis]*p, COLORS[axis], .022, arrow=True)
                arrow = build_arrow()
                arrow.add_updater(lambda m, build=build_arrow: m.become(build()))
                arrows.add(arrow)
        self.add(arrows)
        factor_labels = Group()
        factor_glyphs = []
        for axis, (letter, exponent) in enumerate(zip('xyz', ['0.8t', '-0.5t', '0.3t'])):
            label = math_body(rf'L_{letter}/L_{{{letter}0}}=e^{{{exponent}}}', COLORS[axis], .20)
            label.move_to([-4.15+4.15*axis, -2.43, 0])
            # Select the trailing SVG glyphs from the already-typeset equation.
            factor_count = len(math_body(rf'e^{{{exponent}}}', size=.20).submobjects)
            factor = Group(*label.submobjects[-factor_count:])
            factor_labels.add(label)
            factor_glyphs.append(factor)
        fixed(factor_labels)
        tlabel = fixed(text('elapsed t =', 20, MUTED).move_to([-1.0, -3.13, 0]))
        tnum = fixed(DecimalNumber(0, num_decimal_places=2, mob_class=Text, font_size=25).move_to([.7, -3.13, 0]))
        tnum.add_updater(lambda m: (m.set_value(t.get_value()), m.fix_in_frame()))
        self.play(t.animate.set_value(.8), run_time=5.7, rate_func=linear)
        self.wait(2, frozen_frame=False)

        # 12-24s: factorization of the held endpoint, never sequential physical flow.
        title_to('Volume multiplies all three stretches.')
        self.play(FadeOut(tlabel), FadeOut(tnum), run_time=.3)
        product_anchor = math_body(r'\frac{V(t)}{V_0}=', size=.22)
        product_factors = [math_body(rf'e^{{{exponent}}}', COLORS[i], .22)
                           for i, exponent in enumerate(['0.8t', '-0.5t', '0.3t'])]
        product_layout = Group(product_anchor, *product_factors).arrange(RIGHT, buff=.16)
        product_layout.move_to([0, -3.12, 0])
        for factor in product_factors:
            factor.shift(UP*(product_anchor[-1].get_y()-factor[0].get_y()))
        for obj in product_layout:
            obj.fix_in_frame()
        self.play(FadeIn(product_anchor), run_time=.4)
        edge_families = [Group(*list(material[1])[4*i:4*i+4]) for i in range(3)]
        for axis, target in enumerate(product_factors):
            # Dim other directions; neither positions nor physical time change.
            self.play(*[family.animate.set_opacity(1 if i == axis else .22)
                        for i, family in enumerate(edge_families)], run_time=.2)
            self.play(TransformFromCopy(factor_glyphs[axis], target), run_time=.8)
            self.wait(.4, frozen_frame=False)
        self.play(*[family.animate.set_opacity(1) for family in edge_families], run_time=.3)
        self.play(camera_turn(self.camera, theta=-63*DEGREES, phi=66*DEGREES), run_time=3)
        assert np.allclose(self.camera.euler_angles[:2], [-63*DEGREES, 66*DEGREES])
        rhs_left = product_factors[0].get_left().copy()
        sum_exponent = math_body(r'e^{(0.8-0.5+0.3)t}', size=.22)
        sum_exponent.move_to([0, -3.12, 0]).align_to(rhs_left, LEFT).fix_in_frame()
        sum_exponent.shift(UP*(product_anchor[-1].get_y()-sum_exponent[0].get_y()))
        self.play(*[FadeOut(factor) for factor in product_factors], run_time=.2)
        self.play(FadeIn(sum_exponent), run_time=.3)
        self.wait(.7, frozen_frame=False)
        simplified = math_body(r'e^{0.6t}', size=.22)
        simplified.move_to([0, -3.12, 0]).align_to(rhs_left, LEFT).fix_in_frame()
        simplified.shift(UP*(product_anchor[-1].get_y()-simplified[0].get_y()))
        self.play(FadeOut(sum_exponent), run_time=.2)
        self.play(FadeIn(simplified), run_time=.3)
        self.wait(1.8, frozen_frame=False)

        # 24-32s: parameter comparison, explicitly labelled; not reverse physical time.
        title_to('Restart the same box. Shorten the trial interval h.')
        self.play(FadeOut(product_anchor), FadeOut(simplified), FadeOut(factor_labels), FadeOut(arrows), run_time=.3)
        for arrow in arrows:
            arrow.clear_updaters()
        self.remove(arrows)
        rate_formula = fixed(math_body(r'\frac{V(h)/V_0-1}{h}=', size=.22).move_to([-2, -2.67, 0]))
        rate_num = fixed(DecimalNumber(finite_rate(.8), num_decimal_places=4, mob_class=Text,
                         font_size=29, color=COLORS[0]).move_to([.5, -2.67, 0]))
        arrow_limit = fixed(math_body(r'\longrightarrow\ 0.6', size=.22).move_to([2.35, -2.67, 0]))
        interval_label = fixed(text('trial interval h =', 20, MUTED).move_to([-1.1, -3.30, 0]))
        interval_num = fixed(DecimalNumber(.8, num_decimal_places=2, mob_class=Text, font_size=24).move_to([.85, -3.30, 0]))
        result_group = Group(rate_formula, rate_num, arrow_limit)
        result_group.set_opacity(0)
        for interval in [.4, .1, .02]:
            # A brief explicit disappearance separates trials; no backwards flow.
            self.play(FadeOut(material), result_group.animate.set_opacity(0), run_time=.15)
            t.set_value(0)
            deform()
            interval_num.set_value(interval).fix_in_frame()
            self.play(FadeIn(material), run_time=.15)
            self.play(t.animate.set_value(interval), run_time=.8, rate_func=linear)
            rate_num.set_value(finite_rate(interval)).fix_in_frame()
            self.play(result_group.animate.set_opacity(1), run_time=.2)
            self.wait(1, frozen_frame=False)
        self.wait(.5, frozen_frame=False)

        # 32-36s: display the limiting derivative, not a false finite-step equality.
        title_to('Divergence is the instantaneous fractional volume rate.')
        self.play(FadeOut(rate_formula), FadeOut(rate_num), FadeOut(arrow_limit),
                  FadeOut(interval_label), FadeOut(interval_num), run_time=.3)
        final = fixed(math_body(r'\left.\frac{1}{V}\frac{dV}{dt}\right|_{t=0}=0.8-0.5+0.3=\nabla\!\cdot\!\mathbf{v}=0.6', size=.225).move_to([0, -2.76, 0]))
        fixed(text('For this linear field, the same rate holds everywhere.', 18, MUTED).move_to([0, -3.40, 0]))
        self.wait(3.4, frozen_frame=False)
        OUTDIR.mkdir(parents=True, exist_ok=True)
        (OUTDIR/'render-state.json').write_text(json.dumps({
            'duration_requested': DURATION, 'renderer_time': self.renderer.time,
            'particle_ids': list(particles.by_id), 'particle_count': len(particles.by_id),
            'final_t': t.get_value(), 'final_camera': self.camera.euler_angles.tolist(),
            'encoded_video_review': 'pending independent review'}, indent=2), encoding='utf-8')
