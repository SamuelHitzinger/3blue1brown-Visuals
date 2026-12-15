"""Original PCA film. Production uses a measured narration clock.

EXPLANATION_TIMELINE points to the timing manifest. Explicit visual_iteration_only
manifests may use provisional authored visual timing while audio is deferred.
Set PCA_FAST=1 only for a geometry smoke test, never for a finished film.
"""
import json
import os
from pathlib import Path

import numpy as np
from manim import *
from studio.spatial import camera_turn, face_camera_label

BG = "#10141E"
INK = "#E8EDF5"
MUTED = "#8491A8"
DATA = "#58B7D3"
KEEP = "#F4CA64"
LOSS = "#E7868B"
COV = "#AE9AE8"
SECOND = "#79C7A0"


def math_body(expression, color=INK, body_height=0.27):
    """Keep one mathematical font size across sums, fractions and operators."""
    from studio.math_labels import math_label
    reference = math_label("x", height=None)
    result = math_label(expression, height=None)
    return result.scale(body_height / reference.height).set_color(color)


class PCAFilm(ThreeDScene):
    def play(self,*animations,**kwargs):
        if config.renderer==RendererType.OPENGL:
            from manim.animation.animation import prepare_animation
            animations=[prepare_animation(animation) for animation in animations]
            duration=kwargs.get("run_time",max(animation.run_time for animation in animations))
            frames=max(1,round(float(duration)*float(config.frame_rate)))
            kwargs["run_time"]=frames/float(config.frame_rate)
        return super().play(*animations,**kwargs)

    def get_time_progression(self,run_time,description,n_iterations=None,override_skip_animations=False):
        if config.renderer!=RendererType.OPENGL or (self.renderer.skip_animations and not override_skip_animations):
            return super().get_time_progression(run_time,description,n_iterations,override_skip_animations)
        from tqdm import tqdm
        frames=max(1,round(float(run_time)*float(config.frame_rate)))
        # CE's float-stop arange can emit an extra encoded frame while its
        # renderer clock advances only requested duration. Count frames first.
        return tqdm(np.arange(frames)/float(config.frame_rate),desc=description,total=frames,
                    leave=config.progress_bar=="leave",disable=config.progress_bar=="none",ascii=True)

    def construct(self):
        self.camera.background_color = BG
        if config.renderer == RendererType.OPENGL:
            self.renderer.background_color = BG
        self.set_camera_orientation(phi=0, theta=0 if config.renderer == RendererType.OPENGL else -PI / 2)
        path = os.environ.get("EXPLANATION_TIMELINE")
        if not path:
            raise RuntimeError("Set EXPLANATION_TIMELINE to the timing manifest; authored visual timing requires visual_iteration_only")
        manifest = json.loads(Path(path).read_text(encoding="utf-8"))
        rows = manifest["beats"] if isinstance(manifest, dict) else manifest
        self.clock = {r["id"]: r for r in rows}
        self.visual_iteration_only = bool(manifest.get("visual_iteration_only", False)) if isinstance(manifest, dict) else False
        self.elapsed_frames = 0
        self.target_seconds = 0.0
        self.fast = os.environ.get("PCA_FAST") == "1"
        self.fps = float(config.frame_rate)
        if os.environ.get("PCA_SILENT_DRAFT") == "1":
            draft_label = self.text("SILENT DRAFT · ESTIMATED TIMING", 16, MUTED).to_corner(UL, buff=0.2)
            self.add_fixed_in_frame_mobjects(draft_label)

        # Antipodal pairs have exactly zero mean. Whiten before applying the
        # prescribed eigenbasis so the depicted optimum is numerically exact.
        rng = np.random.default_rng(14)
        raw = rng.normal(size=(18, 3))
        raw = np.vstack([raw, -raw])
        vals, vecs = np.linalg.eigh(raw.T @ raw / len(raw))
        raw = raw @ vecs @ np.diag(1 / np.sqrt(vals)) @ vecs.T
        self.opt = 28 * DEGREES
        e1 = np.array([np.cos(self.opt), np.sin(self.opt), 0.0])
        flat_second = np.array([-np.sin(self.opt), np.cos(self.opt), 0.0])
        beta = 34 * DEGREES
        e2 = flat_second * np.cos(beta) + OUT * np.sin(beta)
        e3 = np.cross(e1, e2)
        self.basis = (e1, e2, e3)
        self.data = raw @ np.diag([1.35, 0.58, 0.18]) @ np.array([e1, e2, e3])
        self.center = np.array([-1.8, -0.1, 0.0])
        self.angle = ValueTracker(-25 * DEGREES)
        self.depth = ValueTracker(0)
        self.offset = ValueTracker(1)
        self.yscale = ValueTracker(1)
        self.projection_alpha = ValueTracker(0)
        self.residual_alpha = ValueTracker(0)
        self.cloud_alpha = ValueTracker(1)
        self.cov_alpha = ValueTracker(0)
        self.side_alpha = ValueTracker(0)
        self.second_angle = ValueTracker(PI / 2)
        self.plane_alpha = ValueTracker(0)
        self.plane_residual_alpha = ValueTracker(0)
        self.track = int(np.argmax(self.data[:, 0] + 0.6 * self.data[:, 1]))
        self.negative = (self.track + 18) % 36

        def xyz():
            p = self.data.copy()
            p[:, 2] *= self.depth.get_value()
            p[:, 1] *= self.yscale.get_value()
            return p

        def u():
            a = self.angle.get_value()
            return np.array([np.cos(a), np.sin(a), 0.0])

        def origin():
            return self.center + self.offset.get_value() * np.array([0.62, 0.4, 0.0])

        def point(i):
            return origin() + xyz()[i]

        def cov():
            p = xyz()
            return p.T @ p / len(p)

        def variance():
            return float(u() @ cov() @ u())

        def second():
            return np.cos(self.second_angle.get_value()) * e2 + np.sin(self.second_angle.get_value()) * e3

        self.xyz, self.u, self.origin, self.cov, self.variance = xyz, u, origin, cov, variance
        grid = NumberPlane(x_range=[-4, 4, 1], y_range=[-3, 3, 1],
                           x_length=8, y_length=6, background_line_style={"stroke_color": "#344055", "stroke_opacity": 0.35},
                           axis_config={"stroke_opacity": 0.4, "stroke_color": MUTED}).move_to(self.center)
        # Crop by design: geometry occupies left 8 units; right panel stays fixed.
        self.add(grid)
        dots = VGroup()
        for i in range(len(self.data)):
            dot = Dot(point(i), radius=0.058 if i != self.track else 0.085,
                      color=KEEP if i == self.track else DATA)
            dot.add_updater(lambda m, i=i: m.move_to(point(i)).set_opacity(self.cloud_alpha.get_value()))
            dots.add(dot)
        self.add_fixed_orientation_mobjects(*dots)
        dots.set_opacity(0)

        ruler = always_redraw(lambda: Line(origin() - 3.3 * u(), origin() + 3.3 * u(), color=KEEP, stroke_width=2.8))
        direction = always_redraw(lambda: Arrow(origin(), origin() + u(), buff=0, color=KEEP, stroke_width=4, max_tip_length_to_length_ratio=0.18))
        projections = VGroup()
        residuals = VGroup()
        for i in range(len(self.data)):
            foot = Dot(radius=0.035, color=KEEP)
            foot.add_updater(lambda m, i=i: m.move_to(origin() + np.dot(xyz()[i], u()) * u()).set_opacity(self.projection_alpha.get_value()))
            line = Line(ORIGIN, RIGHT, stroke_width=1, color=LOSS)
            line.add_updater(lambda m, i=i: m.put_start_and_end_on(point(i), origin() + np.dot(xyz()[i], u()) * u() + 1e-7 * OUT).set_opacity(self.residual_alpha.get_value() * (1 if i == self.track else 0.3)))
            projections.add(foot)
            residuals.add(line)
        self.add(residuals, projections)
        self.add_fixed_orientation_mobjects(*projections)
        covariance_arrow = always_redraw(lambda: Arrow(origin(), origin() + cov() @ u(), buff=0, color=COV, stroke_width=6).set_opacity(self.cov_alpha.get_value()))
        sideways = always_redraw(lambda: Arrow(origin() + (u() @ cov() @ u()) * u(), origin() + cov() @ u() + 1e-6 * OUT,
                                                buff=0, color=LOSS, stroke_width=5).set_opacity(self.side_alpha.get_value()))

        header = self.text("ONE NUMBER PER OBJECT", 22, MUTED).to_corner(UL, buff=0.4)
        self.add_fixed_in_frame_mobjects(header)
        self.panel = VGroup()
        self.panel_title = VGroup()
        self.score_group = VGroup()

        def set_panel(title, *lines):
            self.remove(self.panel, self.panel_title)
            self.panel_title = self.text(title, 23, KEEP).move_to([4.65, 2.5, 0])
            content = VGroup(*[self.text(s, 21, INK) for s in lines]).arrange(DOWN, buff=0.24, aligned_edge=LEFT)
            if content.width > 3.45:
                content.scale_to_fit_width(3.45)
            content.move_to([4.65, 1.0, 0])
            self.panel = content
            self.add_fixed_in_frame_mobjects(self.panel_title, self.panel)

        def score(show_error=False, single=False):
            self.remove(self.score_group)
            total = float(np.sum(xyz()[self.track] ** 2)) if single else float(np.mean(np.sum(xyz() ** 2, axis=1)))
            value = (lambda: float(np.dot(xyz()[self.track], u()) ** 2)) if single else variance
            title = self.text("gold point: retained²" if single else "retained variance", 18, KEEP).move_to([4.6, -0.65, 0])
            number = DecimalNumber(value(), num_decimal_places=2, mob_class=Text, font_size=31, color=KEEP).move_to([4.6, -1.15, 0])
            number.add_updater(lambda m: m.set_value(value()))
            bar = Rectangle(width=3.1, height=0.17, fill_color="#273044", fill_opacity=1, stroke_width=0).move_to([4.6, -1.65, 0])
            fill = always_redraw(lambda: Rectangle(width=max(0.001, 3.1 * value() / total), height=0.17,
                                                  fill_color=KEEP, fill_opacity=1, stroke_width=0).align_to(bar, LEFT).set_y(bar.get_y()))
            self.score_group = VGroup(title, number, bar, fill)
            if show_error:
                error_title = self.text("discarded square", 18, LOSS).move_to([4.6, -2.1, 0])
                error_num = DecimalNumber(total - value(), num_decimal_places=2, mob_class=Text, font_size=27, color=LOSS).move_to([4.6, -2.55, 0])
                error_num.add_updater(lambda m: m.set_value(total - value()))
                self.score_group.add(error_title, error_num)
            self.add_fixed_in_frame_mobjects(self.score_group)

        def turn(theta):
            return lambda t: self.play(self.angle.animate.set_value(theta), run_time=t, rate_func=smooth)

        def animate(*animations):
            return lambda t: self.play(*animations, run_time=t)

        # Before centering, measurements refer to the visible grid origin.
        # This deliberately simple encoder keeps x1; it is not the PCA answer.
        self.cloud_alpha.set_value(0)
        raw_gold=point(self.track)-self.center
        horizontal_foot=self.center+raw_gold[0]*RIGHT
        measurement_x=Line(self.center,horizontal_foot,color=KEEP,stroke_width=4)
        measurement_y=Line(horizontal_foot,point(self.track),color=DATA,stroke_width=4)
        x_number=math_body(rf"{raw_gold[0]:.2f}",KEEP,.28)
        x_measure=VGroup(math_body(r"x_1=",KEEP,.28),x_number).arrange(RIGHT,buff=.08).move_to([4.65,0,0])
        y_measure=math_body(rf"x_2={raw_gold[1]:.2f}",DATA,.28).move_to([4.65,1.3,0])
        # Labels occupy the empty panel, beyond the cloud; leaders stay to
        # the right of the selected measurement legs and do not cross.
        x_leader=Line(horizontal_foot+.1*RIGHT,x_measure.get_left()-.15*RIGHT,color=KEEP,stroke_width=1.3)
        y_leader=Line(measurement_y.get_center()+.1*RIGHT,y_measure.get_left()-.15*RIGHT,color=DATA,stroke_width=1.3)
        stored=math_body(rf"{raw_gold[0]:.2f}",KEEP,.38).move_to([4.65,.85,0])
        storage_box=RoundedRectangle(width=2.5,height=.85,corner_radius=.12,color=KEEP,stroke_width=2).move_to(stored)
        storage_caption=self.text("KEEP HORIZONTAL COORDINATE",16,KEEP).move_to([4.65,1.65,0])
        ambiguity=Line(horizontal_foot-.7*UP,horizontal_foot+2.85*UP,color=MUTED,stroke_width=1.5)
        possibilities=VGroup(*[Circle(radius=.085,color=LOSS,stroke_width=2).move_to(horizontal_foot+y*UP) for y in (0,.8,1.6)])
        reconstruction=Dot(horizontal_foot,radius=.065,color=KEEP)
        discarded=Line(horizontal_foot,point(self.track),color=LOSS,stroke_width=3)
        possibility_note=self.text("hollow: possible originals",17,LOSS).move_to([4.65,-.45,0])
        lost_note=self.text("the vertical value is missing",17,INK).move_to([4.65,-.95,0])
        set_panel("Two measurements", "")
        def reveal_measurements(t):
            self.play(self.cloud_alpha.animate.set_value(1),run_time=t*.28)
            self.play(Create(measurement_x),Create(measurement_y),Create(x_leader),Create(y_leader),FadeIn(x_measure),FadeIn(y_measure),run_time=t*.72)
        def store_one_measurement(t):
            self.remove(self.panel_title,self.panel)
            self.panel_title=self.text("One-number example",23,KEEP).move_to([4.65,2.5,0]);self.add(self.panel_title)
            clear_time=min(.3,t*.2)
            self.play(FadeOut(y_measure),FadeOut(y_leader),run_time=clear_time)
            # Move the measured number into storage without leaving a second
            # overlapping set of digits at the start of this short path.
            self.remove(x_measure)
            self.add(x_number)
            self.play(FadeIn(storage_caption),ReplacementTransform(x_number,stored),FadeOut(x_leader),run_time=(t-clear_time)*.75)
            self.play(FadeIn(storage_box),run_time=(t-clear_time)*.25)
        def expose_missing_measurement(t):
            self.play(FadeOut(measurement_y),Create(ambiguity),Create(possibilities),FadeIn(reconstruction),FadeIn(possibility_note),run_time=t*.55)
            self.play(Create(discarded),FadeIn(lost_note),run_time=t*.45)
        self.beat("question",[(.38,reveal_measurements),(.25,store_one_measurement),(.37,expose_missing_measurement)],
                  anchors=["Suppose each dot describes an object with two measurements.",
                           "You can keep only one number per object.",
                           "Which number would let you reconstruct the dots with the least error?"],action_caps=[3.5,2.0,3.2])
        self.remove(measurement_x,measurement_y,x_measure,y_measure,x_leader,y_leader,stored,storage_box,storage_caption,
                    ambiguity,possibilities,reconstruction,discarded,possibility_note,lost_note)
        self.cloud_alpha.set_value(1)
        set_panel("One shared straight line", "through the mean", "least average squared distance")
        self.add(ruler, direction)
        self.beat("ruler",[(.35,None),(.3,animate(self.projection_alpha.animate.set_value(1),self.residual_alpha.animate.set_value(.7))),(.35,turn(65*DEGREES))],
                  anchors=["We will reconstruct every object on one shared straight line through the mean, minimizing average squared distance.",
                           "Drop each point perpendicularly onto that line, then store its coordinate.",
                           "Turning the line changes the reconstruction errors."],action_caps=[0,2.8,3.5])
        self.remove(header)

        set_panel("Remember the mean once", "shared by all 36 objects", "subtract before projecting")
        old_origin = Dot(self.center, radius=0.045, color=MUTED)
        mean_dot = always_redraw(lambda: Dot(origin(), color=KEEP, radius=0.07))
        mean_memory=math_body(r"\mu=(0.62,\ 0.40)",KEEP,.25).move_to([4.65,-.3,0])
        centered_rule=math_body(r"x=p-\mu",DATA,.3).move_to([-1.8,-3.45,0])
        restored_rule=math_body(r"\hat p=\mu+a u",KEEP,.3).move_to([-1.8,-3.45,0])
        self.add(old_origin, mean_dot)
        def remember_mean(t):
            self.play(FadeIn(mean_memory),FadeIn(centered_rule),run_time=t)
        def center_points(t):
            self.play(self.offset.animate.set_value(0),run_time=t)
        def add_mean_back(t):
            set_panel("Reconstruct raw measurements", "one shared mean", "+ one coordinate per object")
            self.remove(centered_rule)
            self.play(FadeIn(restored_rule),Indicate(mean_memory,color=KEEP,scale_factor=1.04),FadeOut(old_origin),run_time=t)
        self.beat("centering",[(.3,remember_mean),(.35,center_points),(.35,add_mean_back)],
                  anchors=["Remember the mean once for the whole dataset.",
                           "Subtract it from every point before measuring its coordinate.",
                           "To reconstruct the original measurements, add that shared mean back to a times u."],action_caps=[1.4,3.2,1.5])
        self.remove(mean_memory,centered_rule,restored_rule)
        set_panel("Compare directions fairly", "u has length 1", "turning ≠ stretching")
        unit_circle = Circle(radius=1, color=MUTED, stroke_opacity=0.55).move_to(self.center)
        self.add(unit_circle)
        u_label = self.text("u", 27, KEEP)
        u_label.add_updater(lambda m: m.move_to(origin() + 1.18 * u() + 0.18 * np.array([-u()[1], u()[0], 0])))
        self.add_fixed_orientation_mobjects(u_label)
        self.unit_length_counterexample(dots[self.track])

        set_panel("A signed coordinate", "a = x · u", "reconstruction = a u", "negative a: opposite side")
        tracked_vector = always_redraw(lambda: Arrow(origin(), point(self.track), buff=0, color=DATA, stroke_width=4))
        retained = always_redraw(lambda: Line(origin(), origin() + np.dot(xyz()[self.track], u()) * u(), color=KEEP, stroke_width=7))
        self.add(tracked_vector, retained)
        x_label = self.text("x", 25, DATA).move_to(point(self.track) + 0.23 * UP)
        self.add_fixed_orientation_mobjects(x_label)
        self.beat("coordinate", [(0.55, turn(5 * DEGREES)), (0.45, animate(Indicate(dots[self.negative], color=LOSS, scale_factor=2)))])

        self.variance_construction(dots[self.track])
        set_panel("Spread retained", "all 36 squared coordinates", "divide their sum by 36")
        score()
        self.beat("score", [(0.5, turn(self.opt + PI / 2)), (0.5, turn(self.opt))])

        set_panel("One right triangle", "original²", "= retained² + error²")
        score(show_error=True, single=True)
        self.residual_alpha.set_value(1)
        triangle = always_redraw(lambda: Polygon(origin(), point(self.track), origin() + np.dot(xyz()[self.track], u()) * u(),
                                                 fill_color=KEEP, fill_opacity=0.08, stroke_opacity=0))
        self.add(triangle)
        self.beat("error_triangle", [(0.45, turn(-12 * DEGREES)), (0.55, None)])
        self.error_scope_bridge()
        set_panel("A fixed mean total", "all 36 points", "retained square + error square")
        score(show_error=True)
        self.remove(triangle, tracked_vector, retained, unit_circle, x_label)

        set_panel("Which way should u turn?", "the cloud supplies", "a second arrow")
        self.beat("covariance_question", [(1, turn(-5 * DEGREES))])
        self.add(covariance_arrow, sideways)
        cu_label = self.text("C u", 25, COV)
        cu_label.add_updater(lambda m: m.move_to(origin() + cov() @ u() + 0.28 * UP).set_opacity(self.cov_alpha.get_value()))
        self.add_fixed_orientation_mobjects(cu_label)
        self.covariance_construction(dots[self.track])
        self.variance_covariance_bridge()
        self.central_proof(dots[self.track])
        # The preceding proof already reaches the optimum. Compare nearby
        # directions, then show the actual parallel stretch instead of a no-op
        # turn and two stationary prose panels.
        self.remove(self.panel, self.panel_title)
        score()
        eigen_u=u().copy()
        eigen_cu=cov()@eigen_u
        eigen_lambda=float(eigen_u@eigen_cu)
        assert np.linalg.norm(eigen_cu-eigen_lambda*eigen_u)<1e-10
        best_note=self.text(f"best variance  {eigen_lambda:.4f}",22,KEEP).move_to([4.6,2.5,0])
        zero_side=math_body(r"v\cdot Cu=0",SECOND,.28).move_to([4.6,.5,0])
        eigen_name=self.text("an eigenvector",24,KEEP).move_to([4.6,2.5,0])
        self.add(best_note)
        unit_origin=np.array([3.05,1.0,0])
        stretch_origin=np.array([3.05,-.4,0])
        eigen_scale=1.4
        unit_example=Arrow(unit_origin,unit_origin+eigen_scale*eigen_u,buff=0,color=KEEP,stroke_width=5)
        stretched_example=Arrow(stretch_origin,stretch_origin+eigen_scale*eigen_cu,buff=0,color=COV,stroke_width=5)
        unit_name=math_body("u",KEEP,.26).next_to(unit_example.get_end(),UP,buff=.1)
        stretched_name=math_body("Cu",COV,.26).next_to(stretched_example.get_end(),RIGHT,buff=.2)
        unit_length=math_body(r"\|u\|=1",KEEP,.23).move_to([3.65,.75,0])
        stretch_rule=math_body(r"Cu=\lambda u",COV,.28).move_to([4.6,-1.55,0])
        def test_neighboring_turns(t):
            self.play(self.angle.animate.set_value(self.opt+12*DEGREES),run_time=t*.4)
            self.play(self.angle.animate.set_value(self.opt-12*DEGREES),run_time=t*.6)
        def vanish_sideways(t):
            self.play(self.angle.animate.set_value(self.opt),FadeIn(zero_side),run_time=t)
        def show_parallel_stretch(t):
            self.remove(self.score_group,zero_side)
            self.play(GrowArrow(unit_example),FadeIn(unit_name),run_time=t*.25)
            self.play(TransformFromCopy(unit_example,stretched_example),FadeIn(stretched_name),run_time=t*.60)
            # The copied arrow sweeps through the gap between the two rows.
            # Introduce the unit-length annotation only after that path clears.
            self.play(FadeIn(unit_length),run_time=t*.15)
        def name_eigenvector(t):
            self.remove(best_note)
            self.play(FadeIn(eigen_name),FadeIn(stretch_rule),run_time=t)
        self.beat("eigenvector",[(.3,test_neighboring_turns),(.16,vanish_sideways),(.36,show_parallel_stretch),(.18,name_eigenvector)],
                  anchors=["At the best direction, neither sideways turn can improve the score.",
                           "The sideways component must vanish.",
                           "C u is then parallel to u: covariance stretches this direction without turning it.",
                           "That is an eigenvector."],action_caps=[4.3,1.6,4.1,1.0])
        lambda_value=math_body(rf"\lambda={eigen_lambda:.4f}",COV,.30).move_to([4.6,2.5,0])
        equation_prefix=math_body(r"V(u)=",KEEP,.31)
        equation_variants=[math_body(expression,KEEP,.31) for expression in
                           [r"u\cdot Cu",r"u\cdot(\lambda u)",r"\lambda(u\cdot u)",rf"\lambda={eigen_lambda:.4f}"]]
        equation_width=equation_prefix.width+.15+max(part.width for part in equation_variants)
        equation_prefix.move_to([-equation_width/2+equation_prefix.width/2,-3.4,0])
        for part in equation_variants:
            part.next_to(equation_prefix,RIGHT,buff=.15).set_y(-3.4)
        equation_rhs=equation_variants[0]
        def name_stretch(t):
            self.remove(eigen_name)
            self.play(FadeIn(lambda_value),Indicate(stretched_example,color=INK,scale_factor=1),run_time=t)
        def show_dot_product(t):
            self.play(FadeIn(equation_prefix),FadeIn(equation_rhs),Indicate(unit_example,color=INK,scale_factor=1),run_time=t)
        def substitute_unit_length(t):
            nonlocal equation_rhs
            for index,next_rhs in enumerate(equation_variants[1:]):
                emphasis=unit_length if index==1 else stretch_rule if index==0 else lambda_value
                # Keep the shared prefix fixed and never overlay different
                # equalities. Spend most of each step on its readable result.
                stage_frames=max(3,round(t*self.fps/3))
                fade_frames=max(1,min(round(.15*self.fps),stage_frames//4))
                self.play(FadeOut(equation_rhs),run_time=fade_frames/self.fps)
                self.play(FadeIn(next_rhs),run_time=fade_frames/self.fps)
                self.play(Indicate(emphasis,color=KEEP,scale_factor=1.06),
                          run_time=(stage_frames-2*fade_frames)/self.fps)
                equation_rhs=next_rhs
        self.beat("eigenvalue",[(.25,name_stretch),(.25,show_dot_product),(.5,substitute_unit_length)],
                  anchors=["The stretch factor is its eigenvalue, lambda.",
                           "Our variance is u dotted with C u.",
                           "When C u equals lambda u and u has unit length, that dot product is exactly lambda."],
                  action_caps=[1.8,1.7,5.4])
        self.remove(unit_example,stretched_example,unit_name,stretched_name,unit_length,stretch_rule,lambda_value,equation_prefix,equation_rhs)
        self.eigenaxis_comparison()

        self.spatial_chapter()

        def update_optimum(m):
            _, eigenvectors = np.linalg.eigh(cov())
            best = eigenvectors[:, -1]
            if best[0] < 0:
                best = -best
            m.set_value(np.arctan2(best[1], best[0]))
        def return_for_units(t):
            self.return_from_spatial(t)
            set_panel("Units change the question", "stretch one feature", "recompute the best direction", "choose scaling deliberately")
            self.add(ruler,direction,u_label)
            self.angle.add_updater(update_optimum)
        self.beat("scaling", [(0.3, return_for_units),
                              (0.7, animate(self.yscale.animate.set_value(1.75)))],action_caps=[2.2,2.8])
        self.angle.clear_updaters()
        set_panel("An explicit objective", "linear reconstruction", "squared distances", "variance ≠ cause or category")
        curve = ParametricFunction(lambda t: self.center + np.array([2.2*t, 1.6*t*t - 0.8, 0]), t_range=[-1, 1], color=SECOND)
        curve_ts = np.linspace(-1, 1, 17)
        curve_mean_y = float(np.mean(1.6 * curve_ts**2 - 0.8))
        curve_best = Line(self.center + np.array([-2.5, curve_mean_y, 0]), self.center + np.array([2.5, curve_mean_y, 0]), color=KEEP, stroke_width=3)
        curve_errors = VGroup(*[Line(self.center + np.array([2.2*t, 1.6*t*t - 0.8, 0]),
                                    self.center + np.array([2.2*t, curve_mean_y, 0]), color=LOSS, stroke_width=1.4)
                              for t in curve_ts])
        self.remove(ruler, direction, u_label)
        curve_label = self.text("NEW EXAMPLE: CURVED STRUCTURE", 18, SECOND).move_to([-1.8, -3.1, 0])
        self.add_fixed_in_frame_mobjects(curve_label)
        self.beat("limits", [(0.4, animate(self.cloud_alpha.animate.set_value(0.18), Create(curve))),
                             (0.6, animate(Create(curve_best), Create(curve_errors)))])
        self.remove(curve, curve_label, curve_best, curve_errors)
        self.add(ruler, direction, u_label)
        self.cloud_alpha.set_value(1)
        self.yscale.set_value(1)
        self.angle.set_value(self.opt)
        self.projection_alpha.set_value(1)
        self.residual_alpha.set_value(0.7)
        self.cov_alpha.set_value(1)
        # A local offset sweeps through data as the ruler rotates. Reserve
        # a clear corner for the label and connect it to the actual endpoint.
        cu_label.clear_updaters()
        cu_label.move_to([-4.75,2.45,0]).set_opacity(1)
        recap_cu_leader=always_redraw(lambda:Line(origin()+cov()@u(),cu_label.get_corner(DR)+.1*(DOWN+RIGHT),
                                                color=COV,stroke_width=1.2,stroke_opacity=.6))
        self.add(recap_cu_leader)
        set_panel("The complete chain", "the same cloud", "the same fixed total")
        score(show_error=True)
        recap_total=float(np.trace(cov()))
        recap_best=variance()
        recap_eigenvalues=np.linalg.eigvalsh(cov()[:2,:2])
        assert abs(recap_best-recap_eigenvalues[-1])<1e-10
        recap_relation=math_body(r"\mathrm{error}+V=\mathrm{constant}",INK,.25).move_to([-1.8,-3.45,0])
        recap_side=math_body(r"v\cdot Cu=0",SECOND,.29).move_to([4.65,.75,0])
        recap_lambda=math_body(rf"\lambda_1={recap_eigenvalues[-1]:.3f}>\lambda_2={recap_eigenvalues[0]:.3f}",KEEP,.26).move_to([-1.8,-3.45,0])
        def recall_fixed_total(t):
            self.play(FadeIn(recap_relation),self.angle.animate.set_value(self.opt+28*DEGREES),run_time=t)
        def recall_error_tradeoff(t):
            set_panel("Less error, more variance", "the total stays fixed", f"total square = {recap_total:.3f}")
            self.play(self.angle.animate.set_value(self.opt),run_time=t)
        def recall_stationarity(t):
            set_panel("No sideways component", "test a nearby direction", "return to the maximum")
            self.side_alpha.set_value(1)
            self.play(self.angle.animate.set_value(self.opt+14*DEGREES),run_time=t*.35)
            self.play(self.angle.animate.set_value(self.opt),run_time=t*.5)
            self.remove(self.panel)
            self.play(FadeIn(recap_side),run_time=t*.15)
            self.side_alpha.set_value(0)
        def recall_largest_eigenvalue(t):
            self.remove(recap_side,recap_relation)
            set_panel("Compare aligned directions", "both are eigenvectors", "which retains more?")
            self.play(self.angle.animate.set_value(self.opt+PI/2),run_time=t*.28)
            self.wait(t*.14,frozen_frame=False)
            set_panel("Choose the largest", "maximum retained variance", "minimum squared error")
            self.play(self.angle.animate.set_value(self.opt),FadeIn(recap_lambda),run_time=t*.40)
            self.wait(t*.18,frozen_frame=False)
        self.beat("recap",[(.13,recall_fixed_total),(.24,recall_error_tradeoff),(.24,recall_stationarity),(.39,recall_largest_eigenvalue)],
                  anchors=["The chain is now complete.",
                           "Least squared error means most retained variance.",
                           "A maximum has no sideways covariance component.",
                           "So its direction is an eigenvector, and its score tells us to choose the largest eigenvalue."],
                  action_caps=[2.1,3.1,3.4,5.6])


    def unit_length_counterexample(self, selected_dot):
        """Stretch only a hypothetical scoring arrow; preserve the real projection."""
        self.remove(self.panel,self.panel_title)
        center=self.origin().copy();x=self.xyz()[self.track].copy()
        target=10*DEGREES
        unit=np.array([np.cos(target),np.sin(target),0.])
        normal=np.array([-unit[1],unit[0],0.])
        coordinate=float(x@unit)
        assert len(self.xyz())==36 and abs(unit@unit-1)<1e-12
        assert np.allclose(self.xyz()@(2*unit),2*(self.xyz()@unit))
        heading=self.text("Compare directions fairly",23,KEEP).move_to([4.65,2.5,0])
        norm=math_body(r"\|u\|=1",KEEP,.29).move_to([4.6,1.55,0])
        value=math_body(rf"x\cdot u\approx {coordinate:.3f}",KEEP,.27).move_to([4.6,.85,0])
        x_vector=Arrow(center,center+x,buff=0,color=DATA,stroke_width=3)
        x_name=math_body("x",DATA,.27).move_to(center+x+.28*UP)
        x_scope=self.text("same centered point x",18,DATA).move_to([-1.8,-3.4,0])
        # Translation separates the hypothetical free vector from the real
        # projection ruler. Its scale tracker never controls self.u() or feet.
        copy_origin=center-.55*normal
        original=Arrow(center,center+unit,buff=0,color=KEEP,stroke_width=4)
        hypothetical=Arrow(copy_origin,copy_origin+unit,buff=0,color=SECOND,stroke_width=4)
        copy_name=math_body("2u",SECOND,.25).move_to(copy_origin+2*unit-.30*normal)
        copy_scope=self.text("hypothetical score only",18,SECOND).move_to([4.6,-.1,0])
        doubled=math_body(rf"x\cdot(2u)\approx {2*coordinate:.3f}",SECOND,.27).move_to([4.6,-.78,0])
        identity=math_body(r"x\cdot(2u)=2(x\cdot u)",SECOND,.27).move_to([4.6,-1.62,0])
        fair=self.text("keep the actual ruler unit length",18,KEEP).move_to([4.6,-2.55,0])
        def establish(t):
            self.add(heading,x_scope)
            self.play(self.angle.animate.set_value(target),GrowArrow(x_vector),FadeIn(x_name),
                      FadeIn(norm),Indicate(selected_dot,color=DATA,scale_factor=1.3),run_time=min(1.8,t*.65))
            self.play(FadeIn(value),run_time=t-min(1.8,t*.65))
        def stretch_copy(t):
            self.play(TransformFromCopy(original,hypothetical),FadeIn(copy_scope),run_time=t*.2)
            self.play(hypothetical.animate.put_start_and_end_on(copy_origin,copy_origin+2*unit),run_time=t*.55)
            self.play(FadeIn(copy_name),FadeIn(doubled),FadeIn(identity),run_time=t*.25)
        def choose_fair(t):
            self.play(FadeOut(hypothetical),FadeOut(copy_name),FadeOut(copy_scope),FadeOut(doubled),
                      FadeOut(identity),FadeIn(fair),Indicate(norm,color=INK,scale_factor=1.04),run_time=t)
        self.beat("unit_direction",[(.42,establish),(.37,stretch_copy),(.21,choose_fair)],
                  anchors=["Call the ruler direction u, and make its arrow exactly one unit long.",
                           "Otherwise we could inflate every coordinate just by stretching the arrow.",
                           "We want to compare directions fairly."],action_caps=[2.8,2.2,1.0])
        assert abs(self.angle.get_value()-target)<1e-10
        self.remove(heading,norm,value,x_vector,x_name,x_scope,hypothetical,copy_name,copy_scope,doubled,identity,fair)


    def eigenaxis_comparison(self):
        """Compare two actual planar eigenpairs on the same cloud and score scale."""
        self.remove(self.panel,self.panel_title,self.score_group)
        matrix=self.cov().copy()
        points=self.xyz().copy()
        assert len(points)==36 and np.allclose(points[:,2],0)
        assert np.allclose(points.mean(axis=0),0,atol=1e-12)
        major=np.array([np.cos(self.opt),np.sin(self.opt),0.])
        minor=np.array([-major[1],major[0],0.])
        low=float(np.mean((points@minor)**2));high=float(np.mean((points@major)**2))
        assert np.linalg.norm(matrix@minor-low*minor)<1e-10
        assert np.linalg.norm(matrix@major-high*major)<1e-10
        assert np.isclose(low,.2413402022311204) and np.isclose(high,1.8225)
        center=self.origin().copy()
        heading=self.text("Compare aligned directions",23,INK).move_to([4.65,2.7,0])
        scope=self.text("same 36 points · unit directions",19,MUTED).move_to([-1.8,-3.4,0])
        minor_guide=DashedLine(center-3.3*minor,center+3.3*minor,
                               color=SECOND,stroke_width=2,dash_length=.13).set_opacity(.7)
        minor_unit=Arrow(center,center+minor,buff=0,color=SECOND,stroke_width=3)
        minor_cu=Arrow(center,center+matrix@minor,buff=0,color=COV,stroke_width=3,
                       max_tip_length_to_length_ratio=.18)
        minor_name=math_body(r"u_{\min}",SECOND,.23).move_to(center+2.75*minor+.32*LEFT)
        scale_max=2.0;bar_width=3.1;bar_left=3.05
        def record(direction_name,value,color,top):
            label=self.text(direction_name+" direction",20,color).move_to([4.6,top,0])
            sub="min" if direction_name=="minor" else "max"
            identity=math_body(rf"Cu_{{\{sub}}}={value:.4f}u_{{\{sub}}}",COV,.23).move_to([4.6,top-.52,0])
            variance=math_body(rf"V(u_{{\{sub}}})={value:.4f}",color,.25).move_to([4.6,top-1.02,0])
            y=top-1.48
            baseline=Line([bar_left,y,0],[bar_left+bar_width,y,0],color=MUTED,stroke_width=2)
            bar=Rectangle(width=bar_width*value/scale_max,height=.16,stroke_width=0,
                          fill_color=color,fill_opacity=.95).move_to([bar_left+bar_width*value/scale_max/2,y+.08,0])
            ticks=VGroup(*[Line([bar_left+bar_width*v/scale_max,y-.06,0],
                                [bar_left+bar_width*v/scale_max,y+.06,0],color=MUTED,stroke_width=1)
                           for v in [0,1,2]])
            labels=VGroup(*[self.text(str(v),13,MUTED).move_to([bar_left+bar_width*v/scale_max,y-.23,0])
                            for v in [0,1,2]])
            return VGroup(label,identity,variance,baseline,bar,ticks,labels)
        minor_record=record("minor",low,SECOND,1.92)
        major_record=record("major",high,KEEP,-.73)
        self.add(heading,scope)
        def settle_minor(t):
            self.play(self.angle.animate.set_value(self.opt+PI/2),run_time=t)
        def retain_minor(t):
            self.play(Create(minor_guide),GrowArrow(minor_unit),GrowArrow(minor_cu),
                      FadeIn(minor_name),FadeIn(minor_record),run_time=t)
        self.beat("wrong_axis",[(.3,settle_minor),(.15,retain_minor),(.55,None)],
                  action_caps=[3.0,1.2,0])
        def settle_major(t):
            self.play(self.angle.animate.set_value(self.opt),run_time=t)
        def reveal_major(t):
            self.play(FadeIn(major_record),run_time=t)
        choice=self.text("Choose the larger variance",22,KEEP).move_to(heading)
        def compare_scores(t):
            self.remove(heading)
            self.play(FadeIn(choice),Indicate(major_record[4],color=INK,scale_factor=1.04),run_time=t)
        self.beat("choose_maximum",[(.25,settle_major),(.15,reveal_major),(.1,compare_scores),(.5,None)],
                  action_caps=[3.0,1.2,1.2,0])
        self.remove(heading,choice,scope,minor_guide,minor_unit,minor_cu,minor_name,minor_record,major_record)

    def spatial_chapter(self):
        """Same 36 objects and eigenbasis, with actual depth and honest thinness."""
        if config.renderer != RendererType.OPENGL:
            raise RuntimeError("The PCA spatial chapter now requires --renderer opengl")
        from studio.math_labels import math_label
        from studio.spatial_meshes import GridPlane,sphere,tube
        self.remove(self.score_group)
        preserved=list(self.mobjects)
        e1,e2,e3=self.basis
        data=self.data.copy()
        matrix=data.T@data/len(data)
        projector=np.outer(e1,e1)+np.outer(e2,e2)
        feet=data@projector
        residual=data-feet
        values=np.array([float(e@matrix@e) for e in (e1,e2,e3)])
        gold=self.track
        assert len(data)==36 and gold==19
        assert np.linalg.norm(matrix@e1-values[0]*e1)<1e-10
        assert np.max(np.abs(residual@e1))<1e-10 and np.max(np.abs(residual@e2))<1e-10
        assert np.allclose(np.mean(np.sum(residual**2,axis=1)),values[2])
        self.cov_alpha.set_value(0);self.side_alpha.set_value(0)
        origin_blend=ValueTracker(1)
        second_angle=ValueTracker(PI/2)
        reconstruction=ValueTracker(0)
        def world_origin():return origin_blend.get_value()*self.center
        def candidate():return np.cos(second_angle.get_value())*e2+np.sin(second_angle.get_value())*e3
        def live_point(i):
            pos=data[i].copy();pos[2]*=self.depth.get_value()
            return world_origin()+pos-(0 if i==gold else reconstruction.get_value())*residual[i]
        def caption(content):
            obj=self.text(content,25,INK).to_edge(UP,buff=0.3)
            obj.fix_in_frame();return obj
        title=caption("The same 36 objects, now in three dimensions")
        def set_title(content):
            nonlocal title
            self.remove(title);title=caption(content);self.add(title)
        def formula(expression,color=INK,height=0.43):
            result=math_label(expression,height=height,color=color).to_edge(DOWN,buff=0.3)
            result.fix_in_frame();return result
        def label(expression,position,color=INK,height=0.3):
            result=math_label(expression,height=height,color=color)
            result.move_to(position() if callable(position) else position)
            face_camera_label(result,self.camera)
            if callable(position):
                def move(m):
                    m.move_to(position());center=tuple(m.get_center())
                    for piece in m.get_family():piece.fixed_orientation_center=center
                result.add_updater(move)
            self.add(result);return result
        def line(a,b,color=MUTED,width=0.007,opacity=1):
            return tube(a,b,color,radius=width).set_opacity(opacity)
        def play_view(t,phi,theta,frame_scale=1,extra=()):
            self.play(camera_turn(self.camera,theta=theta,phi=phi,frame_scale=frame_scale),*extra,run_time=t)
        cloud=Group(*[sphere(live_point(i),KEEP if i==gold else DATA,radius=0.064 if i==gold else 0.044) for i in range(36)])
        for i,ball in enumerate(cloud):ball.add_updater(lambda m,i=i:m.move_to(live_point(i)))
        axes=Group(*[tube(-2.5*v,2.5*v,MUTED,radius=0.009,arrow=True) for v in (RIGHT,UP,OUT)])
        floor=Group(*[line(np.array([a,-2.5,-1.6]),np.array([a,2.5,-1.6]),opacity=0.25,width=0.004) for a in range(-3,4)],
                    *[line(np.array([-3,a,-1.6]),np.array([3,a,-1.6]),opacity=0.25,width=0.004) for a in range(-2,3)])
        u1_arrow=tube(ORIGIN,1.35*e1,KEEP,radius=0.018,arrow=True)
        second_arrow=always_redraw(lambda:tube(ORIGIN,1.35*candidate(),SECOND,radius=0.018,arrow=True))
        axis_labels=[]
        first_check=formula(r"C_{\mathrm{3D}}u_1=1.8225u_1",KEEP,0.44)
        check_arrow=tube(ORIGIN,values[0]*e1,COV,radius=0.012,arrow=True)
        constraint=ParametricFunction(lambda a:1.4*(np.cos(a)*e2+np.sin(a)*e3),t_range=[0,TAU],color=SECOND,stroke_width=1.6).set_fill(opacity=0).set_stroke(opacity=.5)
        variance_label=self.text("remaining variance",21,SECOND).move_to([-1.2,-3.4,0]);variance_label.fix_in_frame()
        variance_number=DecimalNumber(values[2],num_decimal_places=4,mob_class=Text,font_size=25,color=SECOND).move_to([1.2,-3.4,0]);variance_number.fix_in_frame()
        def update_variance(m):
            v=candidate();m.set_value(float(v@matrix@v));m.fix_in_frame()
        variance_number.add_updater(update_variance)
        def reveal(t):
            self.clear();self.add(cloud,axes,floor,title)
            play_view(t,61*DEGREES,58*DEGREES,extra=[origin_blend.animate.set_value(0),self.depth.animate.set_value(1)])
            for i,v in enumerate((RIGHT,UP,OUT)):
                axis_labels.append(label(f"x_{i+1}",2.75*v if i<2 else 2.5*OUT+.3*RIGHT,MUTED,0.20))
            self.add(u1_arrow)
            axis_labels.append(label("u_1",1.57*e1,KEEP))
        def recompute(t):
            self.add(first_check)
            self.play(FadeIn(check_arrow),run_time=t)
        def search(t):
            self.remove(first_check,check_arrow,floor)
            set_title("Search only perpendicular to the first direction")
            self.add(second_arrow,constraint,variance_label,variance_number)
            axis_labels.append(label("u_2",lambda:1.60*candidate(),SECOND))
            self.play(second_angle.animate.set_value(PI/4),run_time=t)
        self.beat("second_axis",[(.35,reveal),(.25,recompute),(.4,search)],
                  anchors=["Now reveal a third measurement on those same objects.",
                           "For this cloud, recomputing in three dimensions keeps the first direction unchanged.",
                           "To keep a second number, search perpendicular to the first direction, so we do not count its information twice."],
                  action_caps=[3.2,0.9,2.7])
        ext1=float(np.max(np.abs(data@e1))+.25);ext2=float(np.max(np.abs(data@e2))+.25)
        sheet=GridPlane(e1,e2,cache_dir=Path(config.media_dir)/"shader-cache",u_range=[-ext1,ext1],v_range=[-ext2,ext2],
                        resolution=(12,12),color="#284C46",opacity=1,gloss=.15,shadow=.25)
        wire=Group(*[line(a*e1-ext2*e2,a*e1+ext2*e2,SECOND,.0035,.27) for a in np.arange(-3.5,3.51,.5)],
                   *[line(-ext1*e1+b*e2,ext1*e1+b*e2,SECOND,.0035,.27) for b in np.arange(-1.5,1.51,.5)])
        boundary=Group(*[line(a,b,SECOND,.007,.7) for a,b in zip(
            [-ext1*e1-ext2*e2,ext1*e1-ext2*e2,ext1*e1+ext2*e2,-ext1*e1+ext2*e2],
            [ext1*e1-ext2*e2,ext1*e1+ext2*e2,-ext1*e1+ext2*e2,-ext1*e1-ext2*e2])])
        drops=Group(*[line(p,q,LOSS,.012 if i==gold else .0035,1 if i==gold else .36) for i,(p,q) in enumerate(zip(data,feet))])
        projected_gold=sphere(feet[gold],SECOND,radius=.032)
        error_sign=np.sign(float(residual[gold]@e3))
        normal_side=error_sign*e3
        k=.065
        right_angle=Group(line(feet[gold]+k*e2,feet[gold]+k*e2+k*normal_side,KEEP,.009),
                          line(feet[gold]+k*e2+k*normal_side,feet[gold]+k*normal_side,KEEP,.009))
        reconstruction_formula=formula(r"\hat{x}=(x\cdot u_1)u_1+(x\cdot u_2)u_2",SECOND,.42)
        detail_labels=[]
        def maximize_second(t):
            self.play(second_angle.animate.set_value(0),run_time=t)
        def span(t):
            self.remove(constraint,variance_label,variance_number)
            set_title("Two coordinates specify a point in this plane")
            self.play(FadeIn(sheet),Create(boundary),run_time=t)
            self.bring_to_front(*axis_labels,title)
        def project_all(t):
            # The gold point is genuinely below the opaque plane. Removing its
            # fill reveals both sides instead of inflating its small residual.
            self.play(FadeOut(sheet),run_time=t*.16)
            self.add(wire,reconstruction_formula)
            selected_copy=cloud[gold].copy();selected_copy.clear_updaters();self.add(selected_copy)
            self.play(selected_copy.animate.move_to(feet[gold]).set_color(SECOND),Create(drops[gold]),run_time=t*.45)
            self.remove(selected_copy);self.add(projected_gold,right_angle)
            # Camera-plane offsets keep adjacent, genuinely short quantities
            # readable without changing the data or residual geometry.
            def callout(expression,anchor,offset,color):
                def position():
                    return anchor+np.asarray(self.camera.inverse_rotation_matrix).T@np.array(offset)
                leader=always_redraw(lambda:Line(anchor,anchor+.75*(position()-anchor),
                                                  color=color,stroke_width=1.1).set_opacity(.7))
                self.add(leader)
                result=label(expression,position,color,.23)
                return result,leader
            for expression,anchor,offset,color in [
                ("x",data[gold],[.35,.42,0],KEEP),
                (r"\hat{x}",feet[gold],[-.38,-.42,0],SECOND),
                ("r",(data[gold]+feet[gold])/2,[.62,-.12,0],LOSS)]:
                detail_labels.extend(callout(expression,anchor,offset,color))
            ghosts=Group(*[sphere(p,KEEP if i==gold else DATA,radius=.032).set_opacity(.28) for i,p in enumerate(data)])
            self.add(ghosts)
            self.play(Create(Group(*[drops[i] for i in range(36) if i!=gold])),reconstruction.animate.set_value(1),run_time=t*.39)
            # Keep original gold dominant while its smaller green foot remains.
            cloud[gold].clear_updaters();cloud[gold].move_to(data[gold])
            self.bring_to_front(*axis_labels,*detail_labels,title,reconstruction_formula)
        self.beat("plane",[(.3,maximize_second),(.25,span),(.45,project_all)],
                  anchors=["Choose the perpendicular direction with the greatest remaining spread.",
                           "These two rulers span a plane.",
                           "Each point now keeps two coordinates; its perpendicular drop to that plane is the two-number reconstruction."],
                  action_caps=[2.0,1.3,3.5])
        normal_arrow=tube(ORIGIN,1.1*e3,LOSS,radius=.018,arrow=True)
        loss_formula=formula(r"\mathrm{mean}\,\|x-\hat{x}\|^2=\lambda_3=0.0324",LOSS,.5)
        tie_note=formula(r"\mathrm{If}\ \lambda_i=\lambda_j:\ \mathrm{equally\ good\ axes\ need\ not\ be\ unique}",INK,.38)
        tie_angle=ValueTracker(0)
        tie_center=np.array([-4.8,1.75,0])
        tie_panel=RoundedRectangle(width=3.55,height=2.15,corner_radius=.12,fill_color=BG,
                                   fill_opacity=.96,stroke_color=MUTED,stroke_width=1).move_to(tie_center+.15*UP)
        tie_title=self.text("SEPARATE EQUAL-SPREAD EXAMPLE",13,MUTED).move_to(tie_center+1.02*UP)
        tie_cloud=VGroup(*[Dot(tie_center+.55*np.array([np.cos(a),np.sin(a),0]),radius=.026,color=DATA)
                           for a in np.linspace(0,TAU,16,endpoint=False)])
        tie_equal=math_label(r"\lambda_a=\lambda_b",height=.23,color=SECOND).move_to(tie_center+.78*DOWN)
        tie_inset=VGroup(tie_panel,tie_title,tie_cloud,tie_equal);tie_inset.fix_in_frame()
        def tie_rulers():
            a=tie_angle.get_value()
            first=np.array([np.cos(a),np.sin(a),0]);second=np.array([-np.sin(a),np.cos(a),0])
            rulers=VGroup(Line(tie_center-.7*first,tie_center+.7*first,color=KEEP,stroke_width=2.5),
                          Line(tie_center-.7*second,tie_center+.7*second,color=SECOND,stroke_width=2.5))
            rulers.fix_in_frame();return rulers
        tie_axes=always_redraw(tie_rulers)
        def thickness_view(t):
            set_title("The true thickness is small, but it is not zero")
            self.remove(*axis_labels[:3],axis_labels[4])
            # Look near -u2, retaining the long u1 direction across the screen.
            # Looking along u1 instead collapses the cloud and hides the proof.
            play_view(t,119*DEGREES,28*DEGREES,frame_scale=.90)
        def third_component(t):
            self.remove(reconstruction_formula);self.add(loss_formula)
            self.play(FadeIn(normal_arrow),run_time=t)
            axis_labels.append(label("u_3",1.3*e3,LOSS,.28))
        def ties(t):
            self.remove(loss_formula);self.add(tie_note)
            self.play(FadeIn(tie_inset),run_time=t*.2)
            self.add(tie_axes)
            self.play(tie_angle.animate.set_value(PI/2),run_time=t*.8)
        self.beat("thickness",[(.4,thickness_view),(.3,third_component),(.3,ties)],
                  anchors=["The short segments are what we lose: the thickness outside that plane.",
                           "A third component measures that leftover spread.",
                           "If two eigenvalues tie, several choices of axes can be equally good."],
                  action_caps=[3.8,.8,4.8])

        # Continue in the same world. A fourth feature will change the full dot
        # product while the gold point's three displayed coordinates stay fixed.
        partial_note=self.text("VIEW: FIRST THREE COORDINATES ONLY",18,MUTED).to_edge(UP,buff=.3);partial_note.fix_in_frame()
        visible_values=data[gold]
        hidden=ValueTracker(0)
        full_coordinate=lambda:float(np.sum(visible_values)/2+hidden.get_value()/2)
        feature_label=self.text("same object x =",21,KEEP).move_to([-4.8,-2.65,0]);feature_label.fix_in_frame()
        visible_label=self.text(f"[{visible_values[0]:.2f}, {visible_values[1]:.2f}, {visible_values[2]:.2f},",23,INK).move_to([-1.9,-2.65,0]);visible_label.fix_in_frame()
        hidden_number=DecimalNumber(0,num_decimal_places=2,mob_class=Text,font_size=23,color=LOSS).move_to([.7,-2.65,0]);hidden_number.fix_in_frame()
        feature_end=self.text(", ...]",23,MUTED).move_to([1.6,-2.65,0]);feature_end.fix_in_frame()
        hidden_caption=self.text("97 hidden coordinates",16,LOSS).move_to([1.15,-2.2,0]);hidden_caption.fix_in_frame()
        visible_caption=self.text("3 visible coordinates",16,DATA).move_to([-1.9,-2.2,0]);visible_caption.fix_in_frame()
        direction_text=formula(r"u=[\frac{1}{2},\frac{1}{2},\frac{1}{2},\frac{1}{2},0,\ldots],\qquad\|u\|=1",KEEP,.39)
        generic_rule=math_body(r"x\cdot u=x_1u_1+\cdots+x_{100}u_{100}",KEEP,.27).to_edge(DOWN,buff=.3)
        generic_rule.fix_in_frame()
        dimension_rule=math_body(r"u\in\mathbb{R}^{100},\quad\|u\|=1",KEEP,.27).move_to([0,2.95,0]);dimension_rule.fix_in_frame()
        averaging_rule=math_label(r"Cu=\mathrm{mean}((x\cdot u)x)",height=.32,color=COV).move_to([0,2.3,0]);averaging_rule.fix_in_frame()
        total_label=self.text("full x · u =",22,INK).move_to([3.0,-2.65,0]);total_label.fix_in_frame()
        total_number=DecimalNumber(full_coordinate(),num_decimal_places=2,mob_class=Text,font_size=26,color=KEEP).move_to([5.0,-2.65,0]);total_number.fix_in_frame()
        def update_num(m,value):m.set_value(value);m.fix_in_frame()
        hidden_number.add_updater(lambda m:update_num(m,hidden.get_value()))
        total_number.add_updater(lambda m:update_num(m,full_coordinate()))
        feature_objects=Group(feature_label,visible_label,hidden_number,feature_end)
        coordinate_captions=Group(visible_caption,hidden_caption)
        terms=[]
        term_values=[float(v)/2 for v in visible_values]+[0.0]
        term_positions=[[-3.4,2.65,0],[-1.1,2.65,0],[1.15,2.65,0],[3.4,2.65,0]]
        for i,(value,pos) in enumerate(zip(term_values,term_positions)):
            item=self.text(f"{visible_values[i]:.2f} × ½" if i<3 else "0.00 × ½",22,INK if i<3 else LOSS).move_to(pos)
            item.fix_in_frame();terms.append(item)
        weighted_fourth=DecimalNumber(0,num_decimal_places=2,mob_class=Text,font_size=23,color=LOSS).move_to(term_positions[3]);weighted_fourth.fix_in_frame()
        weighted_fourth.add_updater(lambda m:update_num(m,hidden.get_value()/2))
        contribution_title=self.text("each coordinate contributes",18,MUTED).move_to([0,3.15,0]);contribution_title.fix_in_frame()
        pluses=Group(*[self.text("+",23,MUTED).move_to([x,2.65,0]) for x in [-2.25,0,2.25]])
        pluses.fix_in_frame()
        comparison=math_label(r"\Delta(x\cdot u)=\frac{1}{2}\Delta x_4=\frac{1}{2}(4)=2",height=.4,color=LOSS).move_to([0,2.65,0]);comparison.fix_in_frame()
        same_point=self.text("same visible point",20,KEEP).move_to([3.8,1.65,0]);same_point.fix_in_frame()
        complete_sum=formula(r"x\cdot u=x_1u_1+x_2u_2+x_3u_3+x_4u_4+\cdots+x_{100}u_{100}",INK,.34)
        def many_features(t):
            self.remove(title,tie_note,normal_arrow,tie_inset,tie_axes);self.add(partial_note)
            for m in detail_labels[2:]+axis_labels[-1:]:self.remove(m)
            play_view(t*.60,61*DEGREES,58*DEGREES,frame_scale=1/.90*1.2)
            self.add(*axis_labels[:3],axis_labels[4])
            self.play(FadeIn(feature_objects),Indicate(cloud[gold],color=KEEP,scale_factor=1.3),run_time=t*.40)
        def visible_three(t):
            self.play(FadeIn(coordinate_captions),Indicate(visible_label,color=DATA,scale_factor=1.03),run_time=t)
        def same_rules(t):
            self.play(FadeIn(generic_rule),FadeIn(dimension_rule),run_time=t*.4)
            self.play(FadeIn(averaging_rule),Indicate(hidden_caption,color=LOSS,scale_factor=1.06),run_time=t*.6)
        self.beat("high_dimensions",[(.3,many_features),(.2,visible_three),(.5,same_rules)],
                  anchors=["For a hundred measurements, each object has a hundred coordinates.",
                           "This picture can show only three.",
                           "The ruler becomes a hundred-entry unit vector, but dot products and weighted averaging still use exactly the same rules."],
                  action_caps=[4.2,1.8,5.8])
        def candidate_entries(t):
            self.remove(generic_rule,dimension_rule,averaging_rule)
            self.play(FadeIn(direction_text),FadeIn(contribution_title),run_time=t*.25)
            self.play(LaggedStart(*[FadeIn(term,shift=.12*UP) for term in terms],lag_ratio=.4),FadeIn(pluses),run_time=t*.5)
            self.play(FadeIn(total_label),FadeIn(total_number),run_time=t*.25)
        def hidden_change(t):
            self.remove(terms[3]);self.add(weighted_fourth)
            self.play(hidden.animate.set_value(4),run_time=t)
        def compare_hidden(t):
            self.remove(*terms,weighted_fourth,pluses,contribution_title)
            self.play(FadeIn(comparison),FadeIn(same_point),Indicate(cloud[gold],color=KEEP,scale_factor=1.25),run_time=t*.55)
            self.play(Indicate(total_number,color=LOSS,scale_factor=1.16),run_time=t*.45)
        def include_every_feature(t):
            self.remove(direction_text)
            self.play(FadeIn(complete_sum),run_time=t*.45)
            self.play(Indicate(visible_caption,color=DATA,scale_factor=1.06),
                      Indicate(hidden_caption,color=LOSS,scale_factor=1.06),run_time=t*.55)
        self.beat("hidden_features",[(.25,candidate_entries),(.12,hidden_change),(.25,compare_hidden),(.38,include_every_feature)],
                  anchors=["Use a new candidate direction with one half in each of its first four entries.",
                           "Change a hidden coordinate.",
                           "The visible point stays put, yet its full dot product changes.",
                           "A three-dimensional picture cannot certify the answer: the calculation must include every feature."],
                  action_caps=[4.6,2.2,3.2,4.6])
        def return_to_planar(t):
            # Uniform camera/world continuity returns the SAME coordinates.
            self.clear();self.add(cloud)
            cloud[gold].add_updater(lambda m:m.move_to(live_point(gold)))
            return_title=caption("Return to the same two measurements")
            self.add(return_title)
            self.play(camera_turn(self.camera,theta=0,phi=0,
                                  frame_scale=config.frame_width/self.camera.width),
                      origin_blend.animate.set_value(1),self.depth.animate.set_value(0),
                      reconstruction.animate.set_value(0),run_time=t)
            self.clear();self.angle.set_value(self.opt)
            self.cloud_alpha.set_value(1);self.projection_alpha.set_value(0);self.residual_alpha.set_value(0)
            self.add(*preserved)
        self.return_from_spatial=return_to_planar

    def _square_mean_objects(self, kept, lost=None):
        """One column per observation; mean pieces use a disclosed new scale."""
        kept=np.asarray(kept,dtype=float)
        lost=np.zeros_like(kept) if lost is None else np.asarray(lost,dtype=float)
        assert kept.shape==lost.shape==(36,) and np.min(kept)>-1e-12 and np.min(lost)>-1e-12
        heights=kept+lost
        column_scale=2.15/max(float(np.max(heights)),1e-9)
        columns=VGroup();markers=VGroup()
        for i,(a,b) in enumerate(zip(kept,lost)):
            x=-5.6+i*.32
            lower=Rectangle(width=.23,height=max(1e-6,column_scale*a),stroke_width=0,fill_color=KEEP,fill_opacity=.85)
            lower.move_to([x,-.8+column_scale*a/2,0])
            upper=Rectangle(width=.23,height=max(1e-6,column_scale*b),stroke_width=0,fill_color=LOSS,fill_opacity=.85)
            upper.move_to([x,-.8+column_scale*(a+b/2),0])
            columns.add(VGroup(lower,upper))
            markers.add(Dot([x,-1.02,0],radius=.025,color=KEEP if i==self.track else LOSS if i==self.negative else DATA))
        mean_scale=3.0
        cursor=np.array([-4.8,-2.5,0]);kept_pieces=VGroup();lost_pieces=VGroup()
        for values,color,destination in ((kept,KEEP,kept_pieces),(lost,LOSS,lost_pieces)):
            for value in values:
                width=mean_scale*float(value)/36
                piece=Rectangle(width=max(width,1e-6),height=.28,stroke_width=0,fill_color=color,fill_opacity=.95)
                piece.move_to(cursor+width/2*RIGHT);cursor+=width*RIGHT;destination.add(piece)
        column_note=self.text("36 columns · one squared contribution per point · common scale",19,MUTED).move_to([0,1.75,0])
        mean_note=self.text("divide each value by 36, then add · mean scale: 3×",19,MUTED).move_to([0,-1.65,0])
        return columns,markers,kept_pieces,lost_pieces,column_note,mean_note

    def variance_construction(self, source_dot):
        """Build the score from actual signed coordinates, not a finished gauge."""
        preserved=list(self.mobjects)
        points=self.xyz().copy();axis=self.u().copy();a=points@axis;squares=a*a
        assert len(points)==36 and abs(float(np.mean(a)))<1e-12
        assert abs(float(np.mean(squares))-self.variance())<1e-12
        selected=[self.track,self.negative]
        assert np.allclose(a[selected[0]],-a[selected[1]])
        self.clear()
        heading=self.text("A negative coordinate also contributes positive square",27,INK).to_edge(UP,buff=.35)
        example_lines=VGroup();example_squares=VGroup();example_labels=VGroup();area_labels=VGroup()
        for i,x in zip(selected,[-3.3,2.6]):
            start=np.array([x,1.25,0]);signed=float(a[i]);length=.46*abs(signed)
            line=Arrow(start,start+.46*signed*RIGHT,buff=0,color=KEEP if signed>0 else LOSS,stroke_width=5)
            square=Square(side_length=length,stroke_color=KEEP,stroke_width=2,fill_color=KEEP,fill_opacity=0).move_to([x,-.5,0])
            example_lines.add(line);example_squares.add(square)
            example_labels.add(math_body(rf"a={signed:+.3f}",KEEP if signed>0 else LOSS,.29).move_to([x,2.15,0]))
            area_labels.add(math_body(rf"a^2={signed*signed:.3f}",KEEP,.29).next_to(square,DOWN,buff=.18))
        area_note=self.text("square area represents a² · both examples use the same coordinate scale",18,MUTED).move_to([0,-3.5,0])
        selected_markers=VGroup(source_dot.copy().clear_updaters(),Dot(self.origin()+points[self.negative],radius=.085,color=LOSS))
        self.add(heading,area_note,selected_markers)
        columns,markers,pieces,_,column_note,mean_note=self._square_mean_objects(squares)
        signed_axis=Line([-5.6,2.45,0],[5.6,2.45,0],color=MUTED,stroke_width=1.2)
        signed_dots=VGroup(*[Dot([1.5*value,2.45,0],radius=.035,color=KEEP if i==self.track else LOSS if i==self.negative else DATA) for i,value in enumerate(a)])
        zero_tick=Line([0,2.32,0],[0,2.58,0],color=INK,stroke_width=2)
        zero_rule=math_body(r"\mathrm{mean}(a_i)=0",INK,.25).move_to([0,2.94,0])
        result=math_body(rf"V(u)=\mathrm{{mean}}(a_i^2)={np.mean(squares):.3f}",KEEP,.28).move_to([0,-3.35,0])
        def square_examples(t):
            self.play(FadeIn(example_labels),Create(example_lines),
                      *[selected_markers[j].animate.move_to(example_lines[j].get_end()) for j in range(2)],run_time=t*.32)
            # Copy the magnitude as one actual side. Arrowheads carry sign,
            # so they stay on the ruler instead of morphing into area.
            shafts=VGroup(*[Line(line.get_start(),line.get_end(),color=KEEP,stroke_width=3)
                           if a[selected[j]]>0 else Line(line.get_end(),line.get_start(),color=KEEP,stroke_width=3)
                           for j,line in enumerate(example_lines)])
            bases=VGroup(*[Line(square.get_corner(DL),square.get_corner(DR),color=KEEP,stroke_width=3)
                          for square in example_squares])
            self.play(*[TransformFromCopy(shafts[j],bases[j]) for j in range(2)],run_time=t*.20)
            self.play(*[Create(square) for square in example_squares],run_time=t*.24)
            self.remove(*bases)
            self.play(*[square.animate.set_fill(opacity=.3) for square in example_squares],
                      FadeIn(area_labels),run_time=t*.24)
        def show_centered_membership(t):
            self.clear()
            self.play(Create(signed_axis),FadeIn(signed_dots),Create(zero_tick),FadeIn(zero_rule),run_time=t*.45)
            self.play(FadeIn(columns),FadeIn(markers),FadeIn(column_note),run_time=t*.55)
        def compute_mean(t):
            self.add(mean_note)
            self.play(LaggedStart(*[TransformFromCopy(columns[i][0],pieces[i]) for i in range(36)],lag_ratio=.025),run_time=t*.67)
            self.play(FadeIn(result),run_time=t*.33)
        self.beat("spread",[(.35,square_examples),(.28,show_centered_membership),(.37,compute_mean)],
                  anchors=["Square these coordinates so both sides count positively, then average.",
                           "Because we centered the cloud, their average coordinate is zero.",
                           "This average square measures the spread retained on the ruler: the variance."],action_caps=[4.4,3.5,3.8])
        self.clear();self.add(*preserved)

    def error_scope_bridge(self):
        """Carry the fixed-total triangle from one point to all 36 means."""
        preserved=list(self.mobjects)
        points=self.xyz().copy();totals=np.sum(points*points,axis=1);mean_total=float(np.mean(totals))
        single_total=float(totals[self.track]);single_scale=6.4/single_total
        start=np.array([-5.1,-3.15,0])
        def single_kept():return float((points[self.track]@self.u())**2)
        single_bar=always_redraw(lambda:VGroup(
            Rectangle(width=max(single_scale*single_kept(),1e-6),height=.2,stroke_width=0,fill_color=KEEP,fill_opacity=.95).move_to(start+single_scale*single_kept()/2*RIGHT),
            Rectangle(width=max(single_scale*(single_total-single_kept()),1e-6),height=.2,stroke_width=0,fill_color=LOSS,fill_opacity=.95).move_to(start+single_scale*(single_kept()+(single_total-single_kept())/2)*RIGHT)))
        scope=VGroup(self.text("one gold point",16,MUTED),
                     self.text(f"fixed total square {single_total:.3f}",16,MUTED)).arrange(DOWN,buff=.08).move_to([4.6,-3.3,0])
        self.add(single_bar,scope)
        def fixed_point_total(t):
            self.play(self.angle.animate.set_value(self.opt+PI/2),run_time=t)
        def exchange_point_square(t):
            self.play(self.angle.animate.set_value(self.opt),run_time=t)
        def average_every_point(t):
            a=points@self.u();kept=a*a;lost=totals-kept
            assert np.max(np.abs(kept+lost-totals))<1e-12
            columns,markers,keep_pieces,loss_pieces,column_note,mean_note=self._square_mean_objects(kept,lost)
            self.clear()
            heading=self.text("The same tradeoff, averaged over all 36 points",28,INK).to_edge(UP,buff=.35)
            self.add(heading,column_note,mean_note)
            self.play(FadeIn(columns),FadeIn(markers),run_time=t*.16)
            self.play(LaggedStart(*[AnimationGroup(TransformFromCopy(columns[i][0],keep_pieces[i]),TransformFromCopy(columns[i][1],loss_pieces[i])) for i in range(36)],lag_ratio=.02),run_time=t*.25)
            self.wait(t*.08,frozen_frame=False)
            base=np.array([-4.8,-2.5,0]);scale=3.0
            def mean_kept():return float(np.mean((points@self.u())**2))
            mean_bar=always_redraw(lambda:VGroup(
                Rectangle(width=max(scale*mean_kept(),1e-6),height=.28,stroke_width=0,fill_color=KEEP,fill_opacity=.95).move_to(base+scale*mean_kept()/2*RIGHT),
                Rectangle(width=max(scale*(mean_total-mean_kept()),1e-6),height=.28,stroke_width=0,fill_color=LOSS,fill_opacity=.95).move_to(base+scale*(mean_kept()+(mean_total-mean_kept())/2)*RIGHT)))
            identity=math_body(rf"\mathrm{{mean}}(a_i^2)+\mathrm{{mean}}(\|r_i\|^2)={mean_total:.3f}",INK,.26).move_to([0,-3.3,0])
            mean_readout=DecimalNumber(mean_kept(),num_decimal_places=3,mob_class=Text,font_size=32,color=KEEP).move_to([-1.5,.65,0])
            loss_readout=DecimalNumber(mean_total-mean_kept(),num_decimal_places=3,mob_class=Text,font_size=32,color=LOSS).move_to([1.7,.65,0])
            mean_readout.add_updater(lambda m:m.set_value(mean_kept()))
            loss_readout.add_updater(lambda m:m.set_value(mean_total-mean_kept()))
            labels=VGroup(self.text("mean retained square",21,KEEP).move_to([-1.5,1.35,0]),self.text("mean error square",21,LOSS).move_to([1.7,1.35,0]))
            probe=always_redraw(lambda:Arrow([-4.4,.4,0],np.array([-4.4,.4,0])+self.u(),buff=0,color=KEEP,stroke_width=4))
            self.clear()
            self.add(heading,mean_note,mean_bar)
            self.play(FadeIn(identity),FadeIn(mean_readout),FadeIn(loss_readout),FadeIn(labels),Create(probe),run_time=t*.13)
            self.play(self.angle.animate.set_value(self.opt+20*DEGREES),run_time=t*.14)
            self.play(self.angle.animate.set_value(self.opt),run_time=t*.14)
            single_bar.clear_updaters()
        self.beat("error_tradeoff",[(.2,fixed_point_total),(.22,exchange_point_square),(.58,average_every_point)],
                  anchors=["The original length does not change when we turn the ruler.",
                           "So every increase in retained square is an equal decrease in error square.",
                           "Averaging over all points gives exactly the same tradeoff."],action_caps=[3.5,3.8,11.0])
        self.clear();self.add(*preserved)

    def variance_covariance_bridge(self):
        """Project the same true weighted average along u before using it as V."""
        preserved=list(self.mobjects)
        points=self.xyz().copy();axis=self.u().copy();normal=np.array([-axis[1],axis[0],0])
        a=points@axis;b=points@normal;weighted=points*a[:,None];squares=a*a
        Cu=self.cov()@axis;variance=float(np.mean(squares));parallel=float(axis@Cu);side=float(normal@Cu)
        assert len(points)==36 and np.allclose(weighted.mean(axis=0),Cu)
        assert np.max(np.abs(weighted@axis-squares))<1e-12 and abs(variance-parallel)<1e-12
        assert abs(side)>.05,"Use a non-eigenvector to establish the general identity"
        self.clear()
        heading=self.text("The forward component is the score we already defined",27,INK).to_edge(UP,buff=.35)
        O=np.array([-5.0,-1.1,0]);scale=.4;i=self.track
        end=O+scale*np.array([squares[i],a[i]*b[i],0]);foot=O+scale*squares[i]*RIGHT
        arrow=Arrow(O,end,buff=0,color=COV,stroke_width=6)
        axis_line=Arrow(O-.3*RIGHT,O+5.1*RIGHT,buff=0,color=MUTED,stroke_width=2)
        direction=math_body("u",KEEP,.28).next_to(axis_line,RIGHT,buff=.1)
        component=Line(O,foot,color=KEEP,stroke_width=7)
        drop=DashedLine(end,foot,color=MUTED,stroke_width=1.4)
        label=math_body(r"a_i x_i",COV,.3).next_to(arrow,UP,buff=.15)
        values=VGroup(math_body(rf"a_i={a[i]:.3f}",DATA,.3),math_body(rf"a_i^2={squares[i]:.3f}",KEEP,.3)).arrange(DOWN,buff=.45).move_to([3.5,.8,0])
        one_rule=math_body(r"u\cdot(a_i x_i)=a_i(x_i\cdot u)=a_i^2",KEEP,.29).move_to([0,-3.25,0])
        note=self.text("ruler-aligned view · same weighted arrow, true parallel projection",18,MUTED).move_to([0,-2.3,0])
        columns,markers,pieces,_,column_note,mean_note=self._square_mean_objects(squares)
        mean_symbol=math_body(r"\frac{1}{36}\sum_i a_i^2",KEEP,.26).move_to([3.8,-2.5,0])
        def recall_weighted_arrow(t):
            self.add(heading,axis_line,direction,note)
            self.play(GrowArrow(arrow),FadeIn(label),FadeIn(values[0]),run_time=t)
        def project_one(t):
            self.play(Create(drop),Create(component),FadeIn(values[1]),FadeIn(one_rule),run_time=t)
        def average_parallel_parts(t):
            self.clear()
            self.add(heading,column_note,mean_note)
            self.play(FadeIn(columns),FadeIn(markers),run_time=t*.35)
            self.play(LaggedStart(*[TransformFromCopy(columns[j][0],pieces[j]) for j in range(36)],lag_ratio=.025),FadeIn(mean_symbol),run_time=t*.65)
        aggregate_origin=np.array([-4.8,.35,0]);aggregate_scale=3.0
        aggregate_end=aggregate_origin+aggregate_scale*np.array([parallel,side,0])
        aggregate_foot=aggregate_origin+aggregate_scale*parallel*RIGHT
        average_arrow=Arrow(aggregate_origin,aggregate_end,buff=0,color=COV,stroke_width=6)
        average_projection=Line(aggregate_origin,aggregate_foot,color=KEEP,stroke_width=7)
        average_drop=DashedLine(aggregate_end,aggregate_foot,color=MUTED,stroke_width=1.3)
        average_label=math_body("Cu",COV,.3).next_to(average_arrow,UP,buff=.2)
        projection_label=math_body(r"u\cdot Cu",KEEP,.28).next_to(average_projection,DOWN,buff=.16)
        end_guide=DashedLine(aggregate_foot,[-4.8+aggregate_scale*variance,-2.5,0],color=KEEP,stroke_width=1.2)
        same_scale=self.text("same scalar scale · equal lengths",20,MUTED).move_to([3.7,-.25,0])
        full_identity=VGroup(*[math_body(s,c,.245) for s,c in [(r"V(u)=\mathrm{mean}(a_i^2)",KEEP),("=",INK),(r"u\cdot\mathrm{mean}(a_i x_i)",COV),("=",INK),(r"u\cdot Cu",KEEP)]]).arrange(RIGHT,buff=.14).move_to([0,-3.45,0])
        if full_identity.width>12.8:full_identity.scale_to_fit_width(12.8)
        def project_average(t):
            self.remove(columns,markers,column_note,mean_note)
            self.play(GrowArrow(average_arrow),Create(average_drop),Create(average_projection),FadeIn(average_label),FadeIn(projection_label),Create(end_guide),FadeIn(same_scale),run_time=t)
        def settle_identity(t):
            self.play(FadeIn(full_identity),run_time=t)
        self.beat("variance_covariance_bridge",[(.1,recall_weighted_arrow),(.25,project_one),(.25,average_parallel_parts),(.2,project_average),(.2,settle_identity)],
                  anchors=["Project a weighted arrow onto u.",
                           "Its coordinate is a times a, the squared coordinate.",
                           "Average over all thirty-six points.",
                           "Projecting their average gives the same result.",
                           "So u dotted with C u is exactly our retained variance."],action_caps=[1.6,2.4,3.4,2.0,1.0])
        self.clear();self.add(*preserved)

    def covariance_construction(self, source_dot):
        """Teach signed weighting at full scale before averaging every point."""
        from studio.math_labels import math_label
        def math(expression,color=INK,height=0.48):
            return math_label(expression,height=height,color=color).set_color(color)
        preserved=list(self.mobjects)
        self.clear()
        reference=self.angle.get_value()
        reference_u=self.u().copy()
        reference_v=np.array([-reference_u[1],reference_u[0],0])
        raw=self.xyz().copy()
        local=np.column_stack((raw@reference_u,raw@reference_v,np.zeros(len(raw))))
        chosen=self.track
        opposite=(chosen+len(raw)//2)%len(raw)
        assert np.allclose(local[opposite],-local[chosen])
        a=float(local[chosen,0])
        assert a>1
        O=np.array([-4.1,-1.2,0]);scale=0.65
        point=O+scale*local[chosen]
        opposite_point=O+scale*local[opposite]
        weighted_point=O+scale*a*local[chosen]
        ruler=Line(O+2.5*LEFT,O+6.0*RIGHT,color=KEEP,stroke_width=2.4)
        unit=Arrow(O,O+scale*RIGHT,color=KEEP,buff=0,stroke_width=4)
        u_label=math("u",KEEP,0.38).next_to(unit,DOWN,buff=0.13)
        origin_dot=Dot(O,radius=0.05,color=MUTED)
        original=Arrow(O,point,buff=0,color=DATA,stroke_width=5)
        dot=source_dot.copy().clear_updaters()
        dot_target=Dot(point,radius=0.085,color=KEEP)
        original_label=math("x",DATA,0.5).next_to(dot_target,UP,buff=0.1)
        projection=Line(O,O+scale*a*RIGHT,color=KEEP,stroke_width=6)
        drop=DashedLine(point,O+scale*a*RIGHT,color=MUTED,stroke_width=1.5)
        weight_label=math(r"a=x\cdot u",KEEP,0.44).move_to([3.9,2.0,0])
        weight_number=self.text(f"a = +{a:.3f}",29,KEEP).move_to([3.9,1.35,0])
        rule=VGroup(math("x",DATA,0.65),math(r"\longmapsto",INK,0.32),math(r"(x\cdot u)x",COV,0.65)).arrange(RIGHT,buff=0.23).move_to([3.7,0.35,0])
        title=self.text("Reuse the coordinate as a signed weight",29,INK).to_edge(UP,buff=0.35)
        scale_note=self.text("ruler-aligned view · both arrows use the same coordinate scale",18,MUTED).move_to([0,-3.55,0])
        weighted=Arrow(O,weighted_point,buff=0,color=COV,stroke_width=6)
        weighted_label=math_body(r"a x",COV,0.38).move_to(weighted_point+np.array([0.35,-0.5,0]))
        self.add(title,ruler,unit,u_label,origin_dot,scale_note,dot)
        def isolate(t):
            self.play(Transform(dot,dot_target),Create(original),FadeIn(original_label),run_time=t)
        def multiply(t):
            self.add(projection,drop,weight_label,weight_number)
            self.play(TransformFromCopy(original,weighted),FadeIn(rule),FadeIn(weighted_label),
                      original.animate.set_opacity(0.32),run_time=t)
        small_candidates=[i for i in range(len(raw)) if 0.5<local[i,0]<1.0 and np.linalg.norm(local[i])<1.8]
        small_i=small_candidates[0] if small_candidates else int(np.argmin(np.abs(local[:,0]-0.75)))
        small_a=float(local[small_i,0])
        # Translate this free-vector comparison below the unit ruler; preserve
        # both displacements and the common scale instead of hiding its tips.
        small_origin=O+.80*DOWN
        small_origin_dot=Dot(small_origin,radius=.028,color=MUTED)
        small_original=Arrow(small_origin,small_origin+scale*local[small_i],buff=0,color=DATA,stroke_width=3,
                             max_tip_length_to_length_ratio=.16)
        small_weighted=Arrow(small_origin,small_origin+scale*small_a*local[small_i],buff=0,color=COV,stroke_width=4)
        small_label=self.text(f"another point: a = {small_a:.2f}",20,COV).move_to([-3.1,-2.65,0])
        def compare_size(t):
            self.play(weighted.animate.set_opacity(.18),weighted_label.animate.set_opacity(.3),
                      weight_number.animate.set_opacity(.25),FadeIn(small_original),
                      FadeIn(small_origin_dot),FadeIn(small_label),run_time=t*.35)
            self.play(TransformFromCopy(small_original,small_weighted),run_time=t*.65)
        self.beat("positive_weight",[(0.2,isolate),(0.3,multiply),(0.5,compare_size)],
                  anchors=["Take one centered point vector.","Multiply it by its coordinate on the ruler.",
                           "A large positive coordinate makes a long arrow pointing toward that point; a small coordinate makes a short contribution."],
                  action_caps=[1.4,1.2,2.4])
        self.remove(small_weighted,small_original,small_origin_dot,small_label)
        weighted.set_opacity(1);weighted_label.set_opacity(1)
        negative_original=Arrow(O,opposite_point,buff=0,color=LOSS,stroke_width=5)
        negative_dot=Dot(opposite_point,radius=0.085,color=LOSS)
        negative_foot=Line(O,O-scale*a*RIGHT,color=LOSS,stroke_width=6)
        negative_drop=DashedLine(opposite_point,O-scale*a*RIGHT,color=MUTED,stroke_width=1.4)
        negative_label=math(r"-x",LOSS,0.46).next_to(negative_dot,DOWN,buff=0.12)
        negative_weight=self.text(f"−a = −{a:.3f}",28,LOSS).move_to([3.9,1.35,0])
        sign_rule=VGroup(math("(-a)",LOSS,0.52),math("(-x)",LOSS,0.52),math("=",INK,0.25),math("ax",COV,0.56)).arrange(RIGHT,buff=0.16).move_to([3.65,0.15,0])
        negative_weighted=Arrow(O,weighted_point,buff=0,color=COV,stroke_width=6)
        reinforce=self.text("opposite points\nsame weighted direction",23,COV).move_to([3.65,-1.0,0])
        def reveal_negative(t):
            self.remove(rule,weight_number)
            self.add(negative_weight)
            self.play(Create(negative_original),FadeIn(negative_dot),FadeIn(negative_label),
                      Create(negative_foot),Create(negative_drop),run_time=t)
        def reverse_negative(t):
            self.play(TransformFromCopy(negative_original,negative_weighted),FadeIn(sign_rule),
                      negative_original.animate.set_opacity(0.32),run_time=t)
        # Membership rows establish that the pair is only two examples. The
        # next view uses every one of these 36 actual observations.
        memberships=VGroup()
        for group_index in range(6):
            dots_group=VGroup()
            for j in range(6):
                i=group_index*6+j
                cell=Dot(radius=0.043,color=KEEP if i==chosen else LOSS if i==opposite else DATA)
                cell.move_to([-5.0+group_index*1.6+(j%3)*0.17,-2.9-(j//3)*0.17,0])
                dots_group.add(cell)
            memberships.add(dots_group)
        membership_note=self.text("all 36 points · six equal groups of six",18,MUTED).move_to([0,-3.6,0])
        def show_reinforcement(t):
            self.remove(scale_note)
            self.play(FadeIn(reinforce),FadeIn(memberships),FadeIn(membership_note),
                      Indicate(weighted,color=COV,scale_factor=1.035),run_time=t)
        self.beat("negative_weight",[(0.3,reveal_negative),(0.3,reverse_negative),(0.4,show_reinforcement)],
                  anchors=["A point behind the origin has a negative coordinate.",
                           "Multiplying by that negative number reverses its arrow.",
                           "Opposite ends of an elongated cloud therefore reinforce each other instead of canceling."],
                  action_caps=[1.0,1.2,0.9])

        def candidate():
            angle=self.angle.get_value()-reference
            return np.array([np.cos(angle),np.sin(angle),0])
        def group_means():
            weighted_vectors=local*(local@candidate())[:,None]
            return weighted_vectors.reshape(6,6,3).mean(axis=1)
        local_cov=local.T@local/len(local)
        assert np.allclose(group_means().mean(axis=0),local_cov@candidate())
        summary_origin=np.array([-3.5,-1.35,0])
        summary_scale=3.0
        chain=VGroup(*[Line(ORIGIN,RIGHT,color=COV,stroke_width=5) for _ in range(6)])
        def update_chain(m):
            cursor=summary_origin.copy()
            for segment,group_mean in zip(m,group_means()):
                endpoint=cursor+summary_scale*group_mean/6
                segment.put_start_and_end_on(cursor,endpoint)
                cursor=endpoint
        chain.add_updater(update_chain)
        chain.update()
        mean_arrow=always_redraw(lambda:Arrow(summary_origin,summary_origin+summary_scale*(local_cov@candidate()),
                                              buff=0,color=COV,stroke_width=7))
        mean_label=math("Cu",COV,0.62)
        mean_label.add_updater(lambda m:m.move_to(summary_origin+summary_scale*(local_cov@candidate())+0.35*UP))
        candidate_arrow=always_redraw(lambda:Arrow(summary_origin,summary_origin+summary_scale*candidate(),buff=0,color=KEEP,stroke_width=4))
        candidate_label=math("u",KEEP,0.42)
        candidate_label.add_updater(lambda m:m.move_to(summary_origin+summary_scale*candidate()+0.25*DOWN))
        summary_title=self.text("Six equal groups still include all 36 points",28,INK).to_edge(UP,buff=0.35)
        sum_note=self.text("six group means ÷ 6 · common coordinate scale: 3×",20,MUTED).move_to([0,-2.05,0])
        equation=VGroup(math_body("Cu",COV,0.23),math_body("=",INK,0.23),
                        math_body(r"\frac{1}{6}\sum_{g=1}^{6}\mathrm{mean}_g",COV,0.23),
                        math_body("=",INK,0.23),math_body(r"\frac{1}{36}\sum_{i=1}^{36}(x_i\cdot u)x_i",COV,0.23)).arrange(RIGHT,buff=0.18).move_to([0,-3.2,0])
        if equation.width>12.1:equation.scale_to_fit_width(12.1)
        example_vectors=VGroup();group_labels=VGroup()
        for i,value in enumerate(group_means()):
            base=np.array([-5.4+(i%3)*4.0,1.15-(i//3)*2.5,0])
            example_vectors.add(Arrow(base,base+0.75*value,buff=0,color=COV,stroke_width=4))
            group_labels.add(self.text(f"group {i+1}: mean of 6",18,MUTED).move_to(base+np.array([0.7,-0.45,0])))
        mini_scale=self.text("group-mean arrows share a 0.75× coordinate scale",18,MUTED).move_to([0,-3.3,0])
        def include_every_point(t):
            self.clear()
            self.add(summary_title,group_labels,mini_scale)
            self.play(FadeIn(example_vectors),run_time=t*0.25)
            self.wait(t*0.20,frozen_frame=False)
            self.play(*[TransformFromCopy(example_vectors[i],chain[i]) for i in range(6)],
                      FadeOut(example_vectors),FadeOut(group_labels),FadeOut(mini_scale),run_time=t*0.55)
            self.add(chain,sum_note,candidate_arrow,candidate_label)
        def name_result(t):
            self.play(Create(mean_arrow),FadeIn(mean_label),run_time=t)
        def name_operation(t):
            self.play(FadeIn(equation),run_time=t)
        def change_direction_and_return(t):
            self.play(self.angle.animate.set_value(8*DEGREES),run_time=t*0.65)
            self.cov_alpha.set_value(1)
            self.clear()
            self.add(*preserved)
            self.wait(t*0.35,frozen_frame=False)
        self.beat("average_map",[(0.25,include_every_point),(0.15,name_result),(0.35,name_operation),(0.25,change_direction_and_return)],
                  anchors=["Average these weighted arrows over every point.","Call the result C u.",
                           "This operation C is covariance: it takes a direction, and returns this weighted average.",
                           "The cloud stays fixed; its answer changes with u."],action_caps=[2.5,0.7,0.7,2.0])
        chain.clear_updaters()

    def central_proof(self, source_dot):
        """Four enlarged mechanisms, with a frozen reference frame throughout."""
        from studio.math_labels import math_label

        def math(expression, color=INK, height=0.42):
            return math_label(expression, height=height, color=color).set_color(color)

        def anim(*actions):
            return lambda t: self.play(*actions, run_time=t)

        preserved = list(self.mobjects)
        self.remove(*preserved)
        reference_angle = self.angle.get_value()
        u0 = self.u().copy()
        v0 = np.array([-u0[1], u0[0], 0.0])
        points = self.xyz().copy()
        aa, bb = points @ u0, points @ v0
        a, b = float(aa[self.track]), float(bb[self.track])
        assert a > 0 and b > 0, "Area construction requires the declared positive example"
        delta = ValueTracker(0)
        delta_max = 0.24
        focus_origin = np.array([-4.3, -0.45, 0])
        geometry_scale = 1.35
        point_tip = focus_origin + geometry_scale * np.array([a, b, 0])
        current_direction = lambda: np.array([np.cos(delta.get_value()), np.sin(delta.get_value()), 0])
        exact = lambda: a * np.cos(delta.get_value()) + b * np.sin(delta.get_value())
        approximate_gain = lambda: delta.get_value() * b
        title = self.text("Freeze the old ruler. Follow one point.", 29, INK).to_edge(UP, buff=0.4)
        basis_u = Arrow(focus_origin, focus_origin + 5.4 * RIGHT, buff=0, color=KEEP, stroke_width=3).set_opacity(0.4)
        basis_v = Arrow(focus_origin, focus_origin + 3.0 * UP, buff=0, color=SECOND, stroke_width=3)
        label_u = math(r"u_0", KEEP).next_to(basis_u, RIGHT, buff=0.15)
        label_v = math(r"v_0", SECOND).next_to(basis_v, UP, buff=0.12)
        x_arrow = Arrow(focus_origin, point_tip, buff=0, color=DATA, stroke_width=5)
        focus_dot = source_dot.copy().clear_updaters()
        target_dot = Dot(point_tip, radius=0.10, color=KEEP)
        a_line = Line(focus_origin, focus_origin + geometry_scale*a*RIGHT, color=KEEP, stroke_width=7)
        b_line = Line(focus_origin, focus_origin + geometry_scale*b*UP, color=SECOND, stroke_width=7)
        a_label = math("a", KEEP).next_to(a_line, DOWN, buff=0.15)
        b_label = math("b", SECOND).next_to(b_line, LEFT, buff=0.15)
        fixed_drops = VGroup(DashedLine(point_tip, focus_origin+geometry_scale*a*RIGHT, color=MUTED),
                            DashedLine(point_tip, focus_origin+geometry_scale*b*UP, color=MUTED))
        new_ruler = always_redraw(lambda: Line(focus_origin, focus_origin+5.3*current_direction(), color=KEEP, stroke_width=3.5))
        exact_foot = always_redraw(lambda: Dot(focus_origin+geometry_scale*exact()*current_direction(), color=KEEP, radius=0.07))
        exact_drop = always_redraw(lambda: DashedLine(point_tip, focus_origin+geometry_scale*exact()*current_direction(), color=KEEP, stroke_width=1.7))
        tangent = always_redraw(lambda: Arrow(focus_origin+geometry_scale*RIGHT, focus_origin+geometry_scale*RIGHT+geometry_scale*delta.get_value()*UP+1e-6*UP,
                                             color=SECOND, buff=0, stroke_width=5))
        tangent_label = math(r"\delta v_0", SECOND, 0.32).move_to(focus_origin+np.array([1.6,0.85,0]))
        unit_reference=Circle(radius=geometry_scale,color=MUTED,stroke_opacity=0.25).move_to(focus_origin)
        unit_arc=always_redraw(lambda:Arc(radius=geometry_scale,start_angle=0,angle=max(delta.get_value(),1e-6),
                                        arc_center=focus_origin,color=SECOND,stroke_width=6))
        unit_note=self.text("unit circle",15,MUTED).move_to(focus_origin+np.array([-0.55,-1.2,0]))
        frozen_values = self.text(f"fixed a = {a:.3f}       fixed b = {b:.3f}", 21, MUTED).move_to([3.5,2.5,0])
        # The rail is a close-up of the *same scalar coordinate*, not another
        # spatial axis. Its independent magnification is explicitly labeled.
        rail_origin = np.array([-3.5,-2.3,0])
        rail_scale = 9.0
        rail = NumberLine(x_range=[-0.1,0.65,0.1], length=6.75, include_numbers=False,
                          color=MUTED).shift(rail_origin)
        rail.shift(rail_origin-rail.n2p(0))
        rail_note = self.text("coordinate close-up · distances from the old a", 19, MUTED).move_to([0,-1.65,0])
        baseline_tick = Line(rail_origin+0.16*DOWN,rail_origin+0.16*UP,color=KEEP,stroke_width=3)
        baseline_label = math("a",KEEP).next_to(baseline_tick,DOWN,buff=0.13)
        rail_gain = always_redraw(lambda: Line(rail_origin,rail_origin+rail_scale*(exact()-a)*RIGHT+1e-6*RIGHT,color=KEEP,stroke_width=7))
        rail_exact = always_redraw(lambda: Dot(rail_origin+rail_scale*(exact()-a)*RIGHT,color=KEEP,radius=0.08))
        approx_tick = always_redraw(lambda: Line(rail_origin+rail_scale*approximate_gain()*RIGHT+0.18*UP,
                                               rail_origin+rail_scale*approximate_gain()*RIGHT+0.5*UP,color=SECOND,stroke_width=4))
        approximate_gain_line=always_redraw(lambda:Line(rail_origin+0.32*UP,
                                                        rail_origin+0.32*UP+rail_scale*approximate_gain()*RIGHT+1e-7*RIGHT,
                                                        color=SECOND,stroke_width=6))
        approximation_gap=lambda:approximate_gain()-(exact()-a)
        initial_gap=delta_max*b-(a*np.cos(delta_max)+b*np.sin(delta_max)-a)
        gap_interval=always_redraw(lambda:Line(rail_origin+rail_scale*(exact()-a)*RIGHT+0.24*DOWN,
                                              rail_origin+rail_scale*approximate_gain()*RIGHT+0.24*DOWN+1e-7*RIGHT,
                                              color=LOSS,stroke_width=5))
        approx_note = math(r"\delta b\quad\mathrm{(approx.)}",SECOND,0.36).move_to([3.4,-2.0,0])
        exact_note = math(r"a_\delta=a\cos\delta+b\sin\delta",KEEP,0.48).move_to([0,-3.3,0])
        delta_label = math(r"\delta=",SECOND,0.36).move_to([3.5,1.65,0])
        delta_number = DecimalNumber(0,num_decimal_places=3,mob_class=Text,font_size=28,color=SECOND).move_to([4.4,1.65,0])
        delta_number.add_updater(lambda m:m.set_value(delta.get_value()))
        exact_label = math(r"a_\delta=",KEEP,0.36).move_to([3.5,0.95,0])
        exact_number = DecimalNumber(a,num_decimal_places=3,mob_class=Text,font_size=28,color=KEEP).next_to(exact_label,RIGHT,buff=.22)
        exact_number.add_updater(lambda m:m.set_value(exact()).next_to(exact_label,RIGHT,buff=.22))
        gap_label=self.text("gap",22,LOSS).move_to([3.3,0.2,0])
        gap_number=DecimalNumber(0,num_decimal_places=4,mob_class=Text,font_size=26,color=LOSS).move_to([4.5,0.2,0])
        gap_number.add_updater(lambda m:m.set_value(approximation_gap()))
        ratio_label=self.text("gap / initial gap",17,MUTED).move_to([3.1,-0.45,0])
        ratio_number=DecimalNumber(0,num_decimal_places=2,mob_class=Text,font_size=25,color=LOSS).move_to([4.7,-0.45,0])
        ratio_number.add_updater(lambda m:m.set_value(approximation_gap()/initial_gap))
        self.add(title,focus_dot)
        setup = VGroup(basis_u,basis_v,label_u,label_v,x_arrow,a_line,b_line,a_label,b_label,fixed_drops,frozen_values)
        active = VGroup(new_ruler,exact_foot,exact_drop,tangent,tangent_label,unit_reference,unit_arc,unit_note,rail,rail_note,baseline_tick,
                        baseline_label,rail_gain,rail_exact,approx_tick,approximate_gain_line,gap_interval,approx_note,exact_note,
                        delta_label,delta_number,exact_label,exact_number,gap_label,gap_number,ratio_label,ratio_number)
        def reveal_active(t):
            self.add(geometry_active)
            self.play(delta.animate.set_value(delta_max),run_time=t,rate_func=smooth)
        geometry_active=VGroup(new_ruler,exact_foot,exact_drop,unit_reference,unit_arc,unit_note,delta_label,delta_number)
        rail_active=VGroup(rail,rail_note,baseline_tick,baseline_label,rail_gain,rail_exact,approx_tick,approximate_gain_line,
                          gap_interval,approx_note,exact_note,exact_label,exact_number,gap_label,gap_number,ratio_label,ratio_number)
        direction_change=always_redraw(lambda:Arrow(focus_origin+geometry_scale*RIGHT,
                                                   focus_origin+geometry_scale*current_direction()+1e-7*UP,
                                                   buff=0,color=LOSS,stroke_width=3))
        tangent_equation=VGroup(math(r"\Delta u",KEEP,0.52),math(r"\approx",INK,0.35),
                                math(r"\delta v_0",SECOND,0.52)).arrange(RIGHT,buff=0.2).move_to([0,-2.75,0])
        dot_result=VGroup(math_body(r"=\delta",SECOND),math_body("b",SECOND)).arrange(RIGHT,buff=0.045,aligned_edge=DOWN)
        dot_result.scale_to_fit_height(0.52)
        dot_equation=VGroup(math(r"\Delta a",KEEP,0.52),math(r"\approx x\cdot(\delta v_0)",DATA,0.52),
                            math(r"=\delta(x\cdot v_0)",SECOND,0.52),dot_result).arrange(RIGHT,buff=0.15).move_to([0,-2.75,0])
        def explain_tangent(t):
            self.add(tangent,tangent_label,direction_change)
            self.play(FadeIn(tangent_equation),run_time=t)
        def explain_dot(t):
            self.remove(tangent_equation)
            # Preserve the copied symbol's identity: b travels into b, while
            # the already-explained scalar and equality appear in place.
            self.play(FadeIn(VGroup(*dot_equation[:3],dot_result[0])),
                      TransformFromCopy(b_label,dot_result[1]),run_time=t)
            self.add(dot_equation)
        def reveal_rail(t):
            # These pieces entered through separate animations, so remove
            # their actual scene identities as well as the logical container.
            self.remove(dot_equation,*dot_equation)
            self.add(rail_active)
            self.play(FadeIn(approx_note),run_time=t)
        def refine_approximation(t):
            self.play(delta.animate.set_value(delta_max/2),run_time=t,rate_func=smooth)
        self.beat("small_turn",[(0.2,anim(Transform(focus_dot,target_dot),FadeIn(setup))),
                                (0.16,reveal_active),(0.15,explain_tangent),(0.15,explain_dot),
                                (0.13,reveal_rail),(0.08,None),(0.13,refine_approximation)],
                  anchors=["Freeze the old ruler and its perpendicular direction.",
                           "Now turn the ruler by delta radians: the arc length swept on a unit circle.",
                           "For a tiny turn, the direction changes by approximately delta times the perpendicular unit vector.",
                           "Dotting that change with our point gives delta times b.",
                           "On this enlarged coordinate rail, the exact new coordinate moves away from a.",
                           "The added distance is approximately delta times b.",
                           "Halve the angle: the remaining gap falls to roughly one quarter, so this error is second order in delta."],
                  action_caps=[1.6,1.7,0.9,1.1,0.8,0,1.2])

        # Lift the same coordinate pieces into the area construction.
        self.remove(title,active,geometry_active,rail_active,tangent,tangent_label,direction_change,
                    tangent_equation,dot_equation,*dot_equation,frozen_values)
        setup.set_opacity(0.08)
        focus_dot.set_opacity(0.08)
        area_title = self.text("Square the first-order coordinate approximation",27,INK).to_edge(UP,buff=0.32)
        area_sub = self.text("positive a and b · finite-rotation equality is NOT claimed",18,MUTED).next_to(area_title,DOWN,buff=0.15)
        area_scale = 1.02
        area_start_delta=delta.get_value()
        side = a*area_scale
        ll = np.array([-2.8,-1.4,0])
        h = lambda: approximate_gain()*area_scale
        original_square = Polygon(ll,ll+side*RIGHT,ll+side*(RIGHT+UP),ll+side*UP,
                                  fill_color=KEEP,fill_opacity=0.2,stroke_color=KEEP,stroke_width=2)
        square_label = math(r"a^2",KEEP,0.65).move_to(ll+side/2*(RIGHT+UP))
        area_bottom = Line(ll,ll+side*RIGHT,color=KEEP,stroke_width=5)
        area_left = Line(ll,ll+side*UP,color=KEEP,stroke_width=5)
        top_strip = always_redraw(lambda: Rectangle(width=side,height=max(h(),1e-4),stroke_width=0,fill_color=SECOND,fill_opacity=0.8).move_to(ll+np.array([side/2,side+h()/2,0])))
        right_strip = always_redraw(lambda: Rectangle(width=max(h(),1e-4),height=side,stroke_width=0,fill_color=SECOND,fill_opacity=0.8).move_to(ll+np.array([side+h()/2,side/2,0])))
        corner_square = always_redraw(lambda: Square(side_length=max(h(),1e-4),stroke_width=0,fill_color=LOSS,fill_opacity=0.9).move_to(ll+np.array([side+h()/2,side+h()/2,0])))
        top_label = math(r"a\delta b",SECOND,0.39).move_to(ll+np.array([side/2,side+0.53,0]))
        right_label = math(r"a\delta b",SECOND,0.39).move_to(ll+np.array([side+0.95,side/2,0]))
        corner_label = math(r"\delta^2b^2",LOSS,0.39).move_to([3.3,2.1,0])
        corner_pointer = always_redraw(lambda: Line(corner_label.get_left(),ll+np.array([side+h()/2,side+h()/2,0]),stroke_width=1.3,color=LOSS))
        side_a = math("a",KEEP,0.38).next_to(area_bottom,DOWN,buff=0.15)
        side_gain = math(r"\delta b",SECOND,0.35).move_to([1.9,-1.65,0])
        gain_copy = Line(ll+side*RIGHT,ll+(side+h())*RIGHT,color=SECOND,stroke_width=6)
        gain_copy.add_updater(lambda m:m.put_start_and_end_on(ll+side*RIGHT,ll+(side+h())*RIGHT))
        initial_outline = VGroup(top_strip.copy(),right_strip.copy(),corner_square.copy()).set_opacity(0.14)
        for piece in initial_outline.get_family():
            piece.clear_updaters()
        areas_label = self.text("one strip                 corner",18,MUTED).move_to([3.6,0.7,0])
        strip_value = DecimalNumber(a*approximate_gain(),num_decimal_places=3,mob_class=Text,font_size=27,color=SECOND).move_to([2.8,0.2,0])
        corner_value = DecimalNumber(approximate_gain()**2,num_decimal_places=4,mob_class=Text,font_size=27,color=LOSS).move_to([4.8,0.2,0])
        strip_value.add_updater(lambda m:m.set_value(a*approximate_gain()))
        corner_value.add_updater(lambda m:m.set_value(approximate_gain()**2))
        scaling_note = self.text("δ halves → strip halves\n                 corner quarters",20,MUTED).move_to([3.8,-0.8,0])
        area_equation = VGroup(math(r"a^2",KEEP,0.5),math("+",INK,0.35),math(r"2a\delta b",SECOND,0.5),
                              math("+",INK,0.35),math(r"\delta^2 b^2",LOSS,0.5)).arrange(RIGHT,buff=0.2).move_to([0,-3.05,0])
        self.add(area_title,area_sub)
        def build_area(t):
            self.play(TransformFromCopy(a_line,area_bottom),TransformFromCopy(a_line,area_left),
                      TransformFromCopy(approximate_gain_line,gain_copy),FadeIn(original_square),run_time=t)
            self.add(square_label,side_a,side_gain,top_strip,right_strip,corner_square,top_label,right_label,corner_label,corner_pointer,
                     initial_outline,areas_label,strip_value,corner_value,scaling_note)
        def assemble_area_equation(t):
            self.play(TransformFromCopy(square_label,area_equation[0]),FadeIn(area_equation[1]),
                      TransformFromCopy(VGroup(top_label,right_label),area_equation[2]),FadeIn(area_equation[3]),
                      TransformFromCopy(corner_label,area_equation[4]),run_time=t)
        self.beat("square_change",[(0.28,build_area),(0.22,assemble_area_equation),
                                   (0.25,lambda t:self.play(delta.animate.set_value(area_start_delta/2),run_time=t)),
                                   (0.25,lambda t:self.play(delta.animate.set_value(area_start_delta/4),run_time=t))],
                  anchors=["Copy those same lengths into an area diagram.","Each rectangle has area a times delta b.","Halve delta: each rectangle halves, but the corner quarters.","Halve it again."],
                  action_caps=[1.5,0.8,1.1,1.1])
        self.clear()

        # Signed components of weighted arrows. The displayed examples teach
        # the rule; every point contributes to the actual average below.
        heading = self.text("Project the average, or average the projections",28,INK).to_edge(UP,buff=0.4)
        self.add(heading)
        wo = np.array([-4.6,-0.4,0])
        weighted_scale = 0.42
        products = aa*bb
        mean_product = float(np.mean(products))
        Cu = self.cov()@u0
        assert abs(mean_product-float(v0@Cu)) < 1e-10
        w_axes = VGroup(Arrow(wo+1.9*DOWN,wo+2.6*UP,buff=0,color=SECOND,stroke_width=2),
                       Arrow(wo,wo+5.2*RIGHT,buff=0,color=MUTED,stroke_width=2))
        w_v = math(r"v_0",SECOND,0.4).next_to(w_axes[0],UP,buff=0.08)
        w_u = math(r"u_0",KEEP,0.4).next_to(w_axes[1],RIGHT,buff=0.08)
        chosen = self.track
        negative = int(np.argmin(products))
        intermediate = int(np.argsort(products)[len(products)//2])
        def weighted_end(i):
            return wo+weighted_scale*np.array([aa[i]**2,products[i],0])
        weighted_arrow = Arrow(wo,weighted_end(chosen),buff=0,color=COV,stroke_width=5)
        component = Line(wo,wo+weighted_scale*products[chosen]*UP,color=SECOND,stroke_width=7)
        component_drop = DashedLine(weighted_end(chosen),wo+weighted_scale*products[chosen]*UP,color=MUTED)
        example_title = self.text("one example",20,MUTED).move_to([-2.2,2.65,0])
        example_rule = VGroup(math(r"A_i=a_i x_i",COV,0.48),math(r"v_0\cdot A_i=a_i b_i",SECOND,0.48)).arrange(DOWN,buff=0.3).move_to([3.0,1.75,0])
        signed_number = DecimalNumber(products[chosen],num_decimal_places=3,include_sign=True,mob_class=Text,font_size=35,color=SECOND).move_to([3.0,0.7,0])
        self.add(w_axes,w_v,w_u,weighted_arrow,component,component_drop,example_title,example_rule,signed_number)
        def show_example(i):
            def animate_example(t):
                start_value=signed_number.get_value()
                target_value=float(products[i])
                # Rebuild digits from the scalar; OpenGL cannot interpolate
                # glyph families whose path topology changes between numbers.
                number_change=UpdateFromAlphaFunc(signed_number,lambda m,alpha:m.set_value(
                    (1-alpha)*start_value+alpha*target_value))
                self.play(Transform(weighted_arrow,Arrow(wo,weighted_end(i),buff=0,color=COV,stroke_width=5)),
                                      Transform(component,Line(wo,wo+weighted_scale*products[i]*UP,color=SECOND if products[i]>=0 else LOSS,stroke_width=7)),
                                      Transform(component_drop,DashedLine(weighted_end(i),wo+weighted_scale*products[i]*UP,color=MUTED)),
                                      number_change,run_time=t)
            return animate_example
        # Group by sign without discarding any observation. Cell membership
        # represents count only; the common-scale bars represent exact totals.
        aggregation_scale=4.0
        terms=products/len(points)
        positive_total=float(terms[terms>=0].sum())
        negative_total=float(terms[terms<0].sum())
        positive_count=int(np.count_nonzero(terms>=0))
        negative_count=len(points)-positive_count
        assert abs(positive_total+negative_total-mean_product)<1e-12
        membership=VGroup()
        for i,value in enumerate(terms):
            cell=Square(side_length=0.25,stroke_width=0,fill_opacity=0.8,
                        fill_color=SECOND if value>=0 else LOSS)
            cell.move_to([-5.5+(i%6)*0.32,1.35-(i//6)*0.32,0])
            membership.add(cell)
        membership_label=self.text("all 36 points",20,MUTED).move_to([-4.7,2.0,0])
        count_note=self.text("cells show membership",16,MUTED).move_to([-4.7,-0.65,0])
        baseline_y=-1.5
        positive_bar=Rectangle(width=0.62,height=aggregation_scale*positive_total,stroke_width=0,
                               fill_color=SECOND,fill_opacity=0.9).move_to([-1.45,baseline_y+aggregation_scale*positive_total/2,0])
        negative_bar=Rectangle(width=0.62,height=aggregation_scale*abs(negative_total),stroke_width=0,
                               fill_color=LOSS,fill_opacity=0.9).move_to([1.15,baseline_y+aggregation_scale*negative_total/2,0])
        positive_caption=self.text(f"{positive_count} positive",20,SECOND).move_to([-1.45,1.65,0])
        negative_caption=self.text(f"{negative_count} negative",20,LOSS).move_to([1.15,1.65,0])
        positive_value=self.text(f"+{positive_total:.3f}",27,SECOND).move_to([-1.45,1.13,0])
        negative_value=self.text(f"{negative_total:.3f}",27,LOSS).move_to([1.15,1.13,0])
        chart_baseline=Line([-2.3,baseline_y,0],[2.0,baseline_y,0],color=MUTED,stroke_width=1.2)
        scale_note=self.text("signed totals · every term already divided by 36",21,MUTED).move_to([0,-2.2,0])
        group_objects=VGroup(membership,membership_label,count_note,positive_bar,negative_bar,positive_caption,
                             negative_caption,positive_value,negative_value,chart_baseline)
        mean_origin=np.array([4.7,baseline_y,0])
        stack_positive=positive_bar.copy().set_x(mean_origin[0])
        stack_negative=negative_bar.copy().move_to(mean_origin+np.array([0,aggregation_scale*positive_total+aggregation_scale*negative_total/2,0]))
        net_bar=Rectangle(width=0.62,height=aggregation_scale*mean_product,stroke_width=0,fill_color=SECOND,fill_opacity=0.9).move_to(mean_origin+aggregation_scale*mean_product/2*UP)
        net_caption=self.text("signed mean",20,SECOND).move_to([4.7,1.65,0])
        mean_symbol=math_body(r"\frac{1}{36}\sum_i a_i b_i",SECOND,0.23).move_to([4.7,-2.1,0])
        mean_number=self.text(f"{positive_total:.3f} − {abs(negative_total):.3f} = {mean_product:.3f}",23,SECOND).move_to([-1.6,-2.15,0])
        aggregate_origin=np.array([-5.3,baseline_y,0])
        aggregate_end=aggregate_origin+aggregation_scale*np.array([float(u0@Cu),mean_product,0])
        aggregate_arrow=Arrow(aggregate_origin,aggregate_end,buff=0,color=COV,stroke_width=6)
        aggregate_projection=Line(aggregate_origin,aggregate_origin+aggregation_scale*mean_product*UP,color=SECOND,stroke_width=7)
        aggregate_drop=DashedLine(aggregate_end,aggregate_origin+aggregation_scale*mean_product*UP,color=MUTED)
        aggregate_label=math(r"Cu_0",COV,0.5).next_to(aggregate_arrow,UP,buff=0.12)
        aggregate_side_label=math(r"v_0\cdot Cu_0",SECOND,0.42).next_to(aggregate_projection,LEFT,buff=0.12)
        aligned_base=Line(aggregate_origin,mean_origin,color=MUTED,stroke_width=1,stroke_opacity=0.35)
        aligned_top=DashedLine(aggregate_origin+aggregation_scale*mean_product*UP,
                               mean_origin+aggregation_scale*mean_product*UP,color=SECOND,stroke_width=1.1,dashed_ratio=0.35)
        identity=VGroup(math_body(r"\frac{1}{36}\sum_i a_i b_i",SECOND),math_body("=",INK),
                        math_body(r"v_0\cdot\left(\frac{1}{36}\sum_i a_i x_i\right)",COV),
                        math_body("=",INK),math_body(r"v_0\cdot Cu_0",SECOND)).arrange(RIGHT,buff=0.18).move_to([0,-3.25,0])
        if identity.width>12.4:identity.scale_to_fit_width(12.4)
        def reveal_all(t):
            self.remove(example_rule,signed_number,weighted_arrow,component,component_drop,w_axes,w_v,w_u,example_title)
            self.add(scale_note)
            self.play(FadeIn(group_objects),run_time=t)
        def aggregate_all(t):
            self.add(net_caption)
            self.play(TransformFromCopy(positive_bar,stack_positive),
                      TransformFromCopy(negative_bar,stack_negative),run_time=t*0.38)
            self.play(Transform(stack_positive,net_bar),FadeOut(stack_negative),run_time=t*0.28)
            self.remove(group_objects,scale_note)
            self.add(mean_symbol,mean_number,aligned_base)
            self.play(Create(aggregate_arrow),Create(aggregate_projection),Create(aggregate_drop),
                      FadeIn(aggregate_label),FadeIn(aggregate_side_label),Create(aligned_top),run_time=t*0.34)
        def project_average(t):
            self.play(TransformFromCopy(mean_symbol,identity[0]),FadeIn(VGroup(*identity[1:4])),
                      TransformFromCopy(aggregate_side_label,identity[4]),run_time=t)
        def name_covariance(t):
            self.play(Indicate(aggregate_arrow,color=COV,scale_factor=1.035),run_time=t)
        self.beat("sideways_sum",[(0.20,None),(0.15,show_example(negative)),(0.10,reveal_all),
                                  (0.2,aggregate_all),(0.18,project_average),(0.17,name_covariance)],
                  anchors=["Now recover one weighted arrow: a times x.","Some arrows contribute negatively.","These examples show the rule, but our answer must include all thirty-six points.",
                           "Add every signed contribution and divide by thirty-six.","Averaging their sideways coordinates gives exactly the sideways coordinate of their average arrow.","That arrow is C u."],
                  action_caps=[0,1.0,1.3,2.3,0.8,0.6])
        # Keep this completed equality through the next introductory sentence.
        # Its reading time is not stolen by the next composition.

        # Compare equal finite turns from one fixed baseline. Keep all measured
        # scores on screen, so the improving sign is actually observable.
        turn_heading=self.text("Which small turn improves the score?",29,INK).to_edge(UP,buff=0.4)
        co=np.array([-2.9,-0.1,0]); display_scale=1.25
        local_points=np.column_stack((aa,bb,np.zeros(len(points))))
        cloud=VGroup(*[Dot(co+display_scale*p,radius=0.05,color=DATA) for p in local_points])
        candidate=ValueTracker(0)
        cand=lambda:np.array([np.cos(candidate.get_value()),np.sin(candidate.get_value()),0])
        base_line=Line(co-3.8*RIGHT,co+3.8*RIGHT,color=KEEP,stroke_opacity=0.25)
        live_line=always_redraw(lambda:Line(co-3.8*cand(),co+3.8*cand(),color=KEEP,stroke_width=3))
        live_feet=always_redraw(lambda:VGroup(*[Dot(co+display_scale*np.dot(p,cand())*cand(),radius=0.035,color=KEEP) for p in local_points]))
        baseline_variance=float(np.mean(aa**2));step=0.08
        plus_score=float(np.mean((aa*np.cos(step)+bb*np.sin(step))**2))
        minus_score=float(np.mean((aa*np.cos(step)-bb*np.sin(step))**2))
        assert plus_score>baseline_variance>minus_score
        old_score=self.text(f"baseline  {baseline_variance:.3f}",24,MUTED).move_to([4.25,1.5,0])
        plus_text=self.text(f"+δ turn   {plus_score:.3f}",24,SECOND).move_to([4.25,0.65,0])
        minus_text=self.text(f"−δ turn   {minus_score:.3f}",24,LOSS).move_to([4.25,-0.2,0])
        local_covariance=local_points.T@local_points/len(local_points)
        local_Cu=lambda:local_covariance@cand()
        covariance_fixed=always_redraw(lambda:Arrow(co,co+display_scale*local_Cu(),buff=0,color=COV,stroke_width=5))
        covariance_component=always_redraw(lambda:Line(co+display_scale*np.dot(cand(),local_Cu())*cand(),
                                                      co+display_scale*local_Cu()+1e-7*OUT,color=SECOND,stroke_width=5))
        causal=math(r"\Delta V\approx2\delta\,(v_0\cdot Cu_0)",SECOND,0.6).move_to([0,-2.85,0])
        comparison_objects=VGroup(turn_heading,cloud,base_line,live_line,live_feet,old_score,covariance_fixed,covariance_component,causal)
        def compare_plus(t):
            self.clear()
            self.add(comparison_objects)
            self.add(plus_text)
            self.play(candidate.animate.set_value(step),run_time=t)
        def compare_minus(t):
            self.add(minus_text)
            self.play(candidate.animate.set_value(0),run_time=t*0.35)
            self.play(candidate.animate.set_value(-step),run_time=t*0.65)
        self.beat("turn_comparison",[(0.15,None),(0.25,compare_plus),(0.25,compare_minus),
                                     (0.15,lambda t:self.play(candidate.animate.set_value(0),run_time=t)),
                                     (0.20,lambda t:self.play(candidate.animate.set_value(self.opt-reference_angle),run_time=t))],
                  anchors=["So the sign of this sideways average predicts the better small turn.","Compare equal turns from the same starting ruler: one raises the variance, the other lowers it.","the other lowers it","Return to the starting direction, then follow the improving sign.","At the maximum, that sideways advice disappears."],
                  action_caps=[0,1.1,1.2,0.8,1.5])
        self.clear()
        self.angle.set_value(self.opt)
        self.side_alpha.set_value(1)
        self.add(*preserved)

    def move_camera(self, phi=None, theta=None, run_time=1.0, added_anims=(), **kwargs):
        if config.renderer != RendererType.OPENGL:
            return super().move_camera(phi=phi,theta=theta,run_time=run_time,added_anims=added_anims,**kwargs)
        current=self.camera.euler_angles
        target_phi=current[1] if phi is None else phi
        target_theta=current[0] if theta is None else theta+PI/2
        self.play(camera_turn(self.camera,theta=target_theta,phi=target_phi),*added_anims,run_time=run_time,**kwargs)

    @staticmethod
    def text(value, size=24, color=INK):
        return Text(value, font="Arial", font_size=size, color=color, warn_missing_font=False)

    def beat(self, beat_id, steps, anchors=None, action_caps=None):
        """Quantize cumulative measured time, avoiding per-animation drift."""
        duration = 1.0 if self.fast else float(self.clock[beat_id]["duration"])
        weights = sum(weight for weight, _ in steps)
        start = self.target_seconds
        elapsed_weight = 0.0
        boundaries=None
        if anchors and not self.fast:
            row=self.clock[beat_id]
            if len(anchors)!=len(steps):
                raise ValueError("One spoken anchor is required for each proof step")
            lookup={c["phrase"]:c for c in row.get("cues",[])}
            reliable={"kokoro_phoneme_durations","supplied_word_boundaries"}
            if getattr(self,"visual_iteration_only",False):
                reliable.add("authored_visual_timing")
            if all(phrase in lookup and lookup[phrase].get("timing_basis") in reliable for phrase in anchors):
                boundaries=[max(0,float(lookup[phrase]["time"])-float(row["start"])) for phrase in anchors[1:]]+[duration]
                if any(later<=earlier for earlier,later in zip([0]+boundaries,boundaries)):
                    raise ValueError(f"Nonchronological measured proof cues: {beat_id}")
            else:
                logger.warning("%s uses estimated action weights: some requested spoken anchors lack measured timing",beat_id)
        for index,(weight, action) in enumerate(steps):
            elapsed_weight += weight
            target = round((start + (boundaries[index] if boundaries else duration * elapsed_weight / weights)) * self.fps)
            frames = target - self.elapsed_frames
            if frames <= 0:
                continue
            seconds = frames / self.fps
            if action:
                action_seconds=seconds
                if action_caps and not self.fast:
                    action_seconds=min(seconds,max(1/self.fps,action_caps[index]))
                action(action_seconds)
                remaining=target-round(self.renderer.time*self.fps)
                if remaining>0:
                    self.wait(remaining/self.fps,frozen_frame=False)
                if action_caps and not self.fast:
                    logger.info("Proof phase %s/%s: action %.2fs, completed-state hold %.2fs",beat_id,index,action_seconds,max(0,remaining/self.fps))
            else:
                self.wait(seconds, frozen_frame=False)
            self.elapsed_frames = round(self.renderer.time * self.fps)
        self.target_seconds += duration
