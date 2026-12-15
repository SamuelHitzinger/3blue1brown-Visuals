"""Original visual variation of the manually rebuilt complex-multiplication passage.

All visible content is Manim geometry or freshly typeset vector text.
No reference video, screenshot, image texture, or creator scene code is loaded.
Example vector is 2 + 3i. The established 30-second teaching sequence is retained.
"""
from pathlib import Path
import json
import math
import os
import sys

import numpy as np
from manim import *
from scipy.interpolate import PchipInterpolator

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from studio.math_labels import math_label

W, H = 1280, 720
SCALE = 90.0
WHITE_INK = "#F0F2F8"
REAL_INK = "#47D7C8"
IMAGINARY_INK = "#FFAC66"
POSITION_INK = "#7EA8FF"
VELOCITY_INK = "#C7A0FF"
GRID_INK = "#405875"


def xy(x, y):
    return np.array([(x - W / 2) / SCALE, (H / 2 - y) / SCALE, 0.0])


def line(a, b, color=WHITE_INK, px=2, opacity=1):
    return Line(xy(*a), xy(*b), color=color, stroke_width=px * 4 / 3,
                stroke_opacity=opacity)


def formula(tex, x, y, height, color=WHITE_INK, colors=None):
    mob = math_label(tex, height=height / SCALE, color=color)
    if colors:
        for index, ink in colors.items():
            mob[index].set_color(ink)
    mob.move_to(xy(x, y), aligned_edge=UL)
    return mob


def prose(text, x, y, height, color=WHITE_INK):
    mob = Text(text, font="Times New Roman", color=color, disable_ligatures=True)
    mob.set_height(height / SCALE).move_to(xy(x, y), aligned_edge=UL)
    return mob


def fit(mob, x, y, width, height):
    mob.stretch_to_fit_width(width / SCALE)
    mob.stretch_to_fit_height(height / SCALE)
    return mob.move_to(xy(x, y), aligned_edge=UL)


def quintic(t):
    return t*t*t*(10-15*t+6*t*t)


def frame_box(x, y, width, height, color):
    return Rectangle(width=width/SCALE, height=height/SCALE, color=color,
                     stroke_width=1.4*4/3, stroke_opacity=0.72).move_to(
                         xy(x+width/2,y+height/2))


def arrow(a, b, color=WHITE_INK, shaft=4.4, head=25, halfwidth=11):
    a, b = np.array(a, dtype=float), np.array(b, dtype=float)
    direction = (b - a) / np.linalg.norm(b - a)
    normal = np.array([-direction[1], direction[0]])
    base = b - head * direction
    body = line(a, base + 1.5 * direction, color, shaft)
    tip = Polygon(xy(*b), xy(*(base + halfwidth * normal)),
                  xy(*(base - halfwidth * normal)), color=color,
                  fill_opacity=1, stroke_width=0)
    return VGroup(body, tip)


def main_grid():
    minor, major, axes, labels = VGroup(), VGroup(), VGroup(), VGroup()
    for j in range(-36, 37):
        x = 640 + j * 18
        if 0 <= x <= W and j % 5:
            minor.add(line((x, 0), (x, H), "#35445C", 0.8, 0.24))
    for j in range(-20, 21):
        y = 360 + j * 18
        if 0 <= y <= H and j % 5:
            minor.add(line((0, y), (W, y), "#35445C", 0.8, 0.24))
    for j in range(-7, 8):
        x = 640 + j * 90
        if j:
            major.add(line((x, 0), (x, H), GRID_INK, 1.05, 0.9))
        label = math_label(str(j), height=20 / SCALE)
        label.move_to(xy(x - 10, 369), aligned_edge=UR)
        labels.add(label)
    for j in range(-3, 5):
        y = 360 - j * 90
        if j:
            major.add(line((0, y), (W, y), GRID_INK, 1.05, 0.9))
            text = ("-" if j < 0 else "") + (str(abs(j)) if abs(j) != 1 else "") + "i"
            label = math_label(text, height=20 / SCALE)
            label.move_to(xy(632, y + 9), aligned_edge=UR)
            labels.add(label)
    axes.add(line((0, 360), (W, 360), WHITE_INK, 1.5, 0.75),
             line((640, 0), (640, H), WHITE_INK, 1.5, 0.75))
    return VGroup(minor, major, axes, labels)


def boxed(mob, color, pad=6, width=1.4):
    return SurroundingRectangle(mob, buff=pad / SCALE, color=color,
                                stroke_width=width * 4 / 3, stroke_opacity=0.7)


def second_diagram():
    """Newly typeset derivative, a number line, and two vector arrows."""
    initial = VGroup()
    # Individual glyphs allow i to retain its semantic color.
    derivative_operator = fit(formula(r"\frac{d}{dt}",59,76,134),59,76,60,134)
    derivative_exp = fit(formula(r"e^{it}",126,108,58,colors={1:REAL_INK}),126,108,68,58)
    derivative = VGroup(derivative_operator,derivative_exp)
    equals = fit(formula("=", 222, 142, 17),222,142,43,17)
    multiplier = formula("i", 289, 122, 42, REAL_INK)
    dot = formula(r"\cdot", 330, 146, 8)
    position = formula(r"e^{it}", 361, 107, 59)
    if len(position) >= 3:
        position[1].set_color(REAL_INK)
    initial.add(derivative, equals, multiplier, dot, position,
                frame_box(48,64,154,157,VELOCITY_INK),
                frame_box(281,100,36,76,REAL_INK),
                frame_box(354,98,83,78,POSITION_INK),
                prose("Velocity", 43, 244, 41, VELOCITY_INK),
                fit(prose("Rotate 90°",239,46,40,REAL_INK),239,46,210,40),
                fit(prose("Position",316,196,40,POSITION_INK),316,196,146,36),
                fit(formula(r"e^0=1",44,351,67),44,351,180,67))
    initial.add(line((0, 450), (W, 450), WHITE_INK, 2, 0.8))
    for x in np.arange(-13, 1300, 225):
        initial.add(line((x, 442), (x, 458), WHITE_INK, 1.5, 0.8))
    initial.add(arrow((662, 450), (887, 450), POSITION_INK, 5, 32, 15),
                arrow((887, 450), (887, 225), VELOCITY_INK, 5, 32, 15),
                fit(prose("Position",706,474,34,POSITION_INK),706,474,140,31),
                fit(prose("Velocity",902,209,32,VELOCITY_INK),902,209,128,32),
                fit(formula(r"e^{i\cdot0.00}",897,400,44,colors={1:REAL_INK}),897,400,99,44))
    scaffold = VGroup()
    for j in np.arange(-3, 3.01, 0.5):
        x = 662 + 225 * j
        if 0 <= x <= W and j != 0:
            scaffold.add(line((x, 0), (x, H), GRID_INK if float(j).is_integer() else "#35445C",
                              1.25 if float(j).is_integer() else 0.8,
                              0.95 if float(j).is_integer() else 0.45))
    for j in np.arange(-1, 2.01, 0.5):
        y = 450 - 225 * j
        if 0 <= y <= H and j != 0:
            scaffold.add(line((0, y), (W, y), GRID_INK if float(j).is_integer() else "#35445C",
                              1.25 if float(j).is_integer() else 0.8,
                              0.95 if float(j).is_integer() else 0.45))
    scaffold.add(line((662, 0), (662, H), WHITE_INK, 1.8, 0.85))
    for j in [-3, -2, -1, 1, 2]:
        label = formula(str(j), 662 + j*225 + 10, 460, 18)
        scaffold.add(label)
    for j in [-1, 1, 2]:
        scaffold.add(formula(f"{j}i", 681, 450 - j*225 + 11, 18))
    title = fit(prose("Complex plane",653,46,82),653,46,584,82)
    return initial, scaffold, title


class EulerVariation(Scene):
    def construct(self):
        self.camera.background_color = "#080D18"
        self.clock_frames = 0
        timeline = os.environ.get("EXPLANATION_TIMELINE")
        if timeline:
            assert json.loads(Path(timeline).read_text(encoding="utf-8"))["duration"] == 30

        def to(frame, *animations, easing=quintic):
            duration = (frame - self.clock_frames) / config.frame_rate
            if duration <= 0:
                raise ValueError((self.clock_frames, frame))
            if animations:
                self.play(*animations, run_time=duration, rate_func=easing)
            else:
                self.wait(duration)
            self.clock_frames = frame

        grid = main_grid()
        real = line((640,360),(820,360),REAL_INK,3.2)
        imaginary = line((820,360),(820,90),IMAGINARY_INK,3.2)
        vector = arrow((640,360),(820,90))
        a_label = formula("2", 721,334,17,REAL_INK)
        bi_label = formula("3i",829,211,25,colors={0:IMAGINARY_INK})
        z_label = formula("2+3i",831,48,33,colors={0:REAL_INK,2:IMAGINARY_INK})
        times_i = formula(r"\times i",1160,28,54)
        outgoing = VGroup(grid,real,imaginary,vector,a_label,bi_label,z_label,times_i)
        self.add(outgoing)

        # 2 -> 2i, keeping the original real component visible.
        to(87)
        a_rotated = real.copy()
        a_moving = a_label.copy()
        ai_label = formula("2i",650,259,23,colors={0:REAL_INK})
        flying_i = times_i[-1].copy()
        outgoing.add(a_rotated,a_moving,flying_i)
        to(117,Rotate(a_rotated,angle=PI/2,about_point=xy(640,360)),
           Transform(a_moving,ai_label[0],path_arc=PI/2),Transform(flying_i,ai_label[1],path_arc=PI/3))
        to(211)

        # 3i turns into -3 as the copied component travels to the real axis.
        b_rotated = imaginary.copy()
        b_moving = bi_label.copy()
        b_product = formula(r"3i\cdot i",475,330,24,colors={0:IMAGINARY_INK})
        flying_b_i = times_i[-1].copy()
        outgoing.add(b_rotated,b_moving,flying_b_i)
        to(241,Transform(b_rotated,line((640,360),(370,360),IMAGINARY_INK,3.2),path_arc=PI/2),
           Transform(b_moving,VGroup(*b_product[:-1]),path_arc=PI/2),Transform(flying_b_i,b_product[-1]))
        outgoing.remove(b_moving,flying_b_i)
        self.remove(b_moving,flying_b_i)
        b_moving = b_product
        outgoing.add(b_moving)
        to(312)
        b_result = fit(formula(r"3i\cdot i=-3",436,328,24,colors={0:IMAGINARY_INK,6:IMAGINARY_INK}),436,328,139,24)
        highlight = SurroundingRectangle(VGroup(b_rotated,b_result),buff=10/SCALE,
                                          color=IMAGINARY_INK,stroke_width=3)
        to(352,AnimationGroup(Transform(b_moving,b_result,run_time=.6,rate_func=quintic),
                ShowPassingFlash(highlight,time_width=.65,run_time=4/3),
                lag_ratio=0,rate_func=linear),easing=linear)
        to(454)

        # Translate -3 to the top of 2i, then rotate a copy of the full vector.
        to(484,b_rotated.animate.shift(2*UP),b_moving.animate.shift(2*UP))
        rotated_vector = vector.copy()
        outgoing.add(rotated_vector)
        to(544,Rotate(rotated_vector,angle=PI/2,about_point=xy(640,360)))
        to(576)
        # A true right-angle witness between (2,3) and (-3,2).
        u=np.array([2.,-3.])/math.sqrt(13)
        v=np.array([-3.,-2.])/math.sqrt(13)
        origin=np.array([640.,360.]); r=19
        witness=VGroup(line(origin+r*u,origin+r*(u+v),WHITE_INK,1.7),
                       line(origin+r*(u+v),origin+r*v,WHITE_INK,1.7))
        outgoing.add(witness)
        to(595,Create(witness))
        to(666)

        # The next shot enters from the left while the component plane exits.
        diagram, scaffold, title = second_diagram()
        faint_title = title.copy().shift(DOWN).set_opacity(0.015)
        incoming = VGroup(diagram,faint_title)
        incoming.shift(W/SCALE*LEFT)
        self.add(incoming)
        outgoing_center = outgoing.get_center().copy()
        incoming_center = incoming.get_center().copy()
        # Manually measured edge positions, interpolated as a continuous curve.
        slide = PchipInterpolator(np.arange(16)/10,
            [0,4,32,104,194,312,438,566,688,796,890,984,1072,1150,1228,1280])
        to(711,UpdateFromAlphaFunc(outgoing,lambda m,a: m.move_to(outgoing_center+float(slide(1.5*a))/SCALE*RIGHT)),
           UpdateFromAlphaFunc(incoming,lambda m,a: m.move_to(incoming_center+float(slide(1.5*a))/SCALE*RIGHT)),easing=linear)
        self.remove(outgoing)
        to(807)
        incoming.remove(faint_title)
        self.remove(faint_title)
        # Plane lines stay behind the retained equation and arrows.
        self.add(scaffold)
        self.bring_to_front(incoming)
        title_center = title.get_center().copy()
        enter_times = np.arange(10)/10
        title_opacity = PchipInterpolator(enter_times,[0,.025,.174,.438,.663,.847,.954,.982,.993,1])
        title_offset = PchipInterpolator(enter_times,[90,82,70,48.5,28.7,13.2,4.6,1.3,.2,0])
        title.set_opacity(0)
        self.add(title)
        def enter_title(m,a):
            m.move_to(title_center+float(title_offset(.9*a))/SCALE*DOWN)
            m.set_opacity(float(title_opacity(.9*a)))
        to(834,FadeIn(scaffold),UpdateFromAlphaFunc(title,enter_title),easing=linear)
        to(868)
        to(888,FadeOut(title))
        to(900)
