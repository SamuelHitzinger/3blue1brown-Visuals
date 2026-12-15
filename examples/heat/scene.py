"""Original heat-ring film. Measured narration controls production duration.

HEAT_FAST=1 is a silent one-second-per-beat geometry test, never a final film.
HeatMechanism renders only the central argument for focused inspection.
"""
import json
import os
from pathlib import Path

import numpy as np
from manim import *
from studio.math_labels import math_label as _math_label

def math_label(expression, height=.5, color="#E8EDF5"):
    return _math_label(expression, height=height, color=color).set_color(color)

BG = "#10141E"
INK = "#E8EDF5"
MUTED = "#8291A8"
COOL = "#58B7D3"
WARM = "#F4CA64"
LOSS = "#E7868B"
MARK = "#CE91E3"


class HeatFilm(ThreeDScene):
    def setup_clock(self):
        self.camera.background_color = BG
        self.set_camera_orientation(phi=0, theta=-PI / 2)
        self.fast = os.environ.get("HEAT_FAST") == "1"
        path = os.environ.get("EXPLANATION_TIMELINE")
        if not path and not self.fast:
            raise RuntimeError("EXPLANATION_TIMELINE must name measured narration")
        manifest = json.loads(Path(path).read_text(encoding="utf-8")) if path else {"beats": []}
        self.clock = {b["id"]: b for b in manifest["beats"]}
        self.elapsed_frames = 0
        self.target_seconds = 0.0
        self.fps = float(config.frame_rate)
        self.timing_evidence = []
        self.caption = VGroup()
        self.formula = VGroup()
        if self.fast:
            self.watermark = self.txt("SILENT GEOMETRY TEST · 1 SECOND / BEAT", 15, MUTED).to_corner(UL, buff=.15)
            self.add_fixed_in_frame_mobjects(self.watermark)

    @staticmethod
    def txt(s, size=25, color=INK):
        return Text(s, font="Arial", font_size=size, color=color, warn_missing_font=False)

    def title(self, s):
        self.drop(self.caption)
        self.caption = self.txt(s, 27).move_to([0, 3.22, 0])
        self.add(self.caption)

    def equation(self, *terms):
        self.drop(self.formula)
        # One font scale across ordinary symbols, fractions and limits; fitting
        # each term to its own height made operators dwarf nearby numerators.
        reference = math_label("x", height=None)
        self.formula = VGroup(*[math_label(s, height=None, color=c).scale(.30/reference.height)
                               for s, c in terms]).arrange(RIGHT, buff=.14)
        if self.formula.width > 12.5:
            self.formula.scale_to_fit_width(12.5)
        self.formula.move_to([0, -3.12, 0])
        self.add(self.formula)
        return self.formula

    def drop(self, *objects):
        self.remove(*[item for obj in objects for item in obj.get_family()])

    def beat(self, ident, steps, anchors=None, caps=None):
        duration = 1.0 if self.fast else float(self.clock[ident]["duration"])
        # Anchor the meaning-bearing operation to its measured spoken phrase.
        # Unmatched/estimated cues keep the explicit initial weighting.
        cue_step = {"ring-question":2,"neighbor-exchange":1,"mean-stays":0,
                    "seam-test":1,"slope-tool":1,"flux-tool":2,"curvature-tool":3,
                    "name-equation":1,"shifted-waves":1,"small-angle":2,
                    "square-bridge":2,"decay-law":0,"exponential":0,
                    "name-mode":0,"sum-law":0,"fourier-recipe":0,
                    "solve-profile":0,"limits":0,"answer":1}.get(ident)
        cues=self.clock.get(ident,{}).get("cues",[])
        matched=next((c for c in cues if c.get("timing_basis")=="kokoro_phoneme_durations"),None)
        if not self.fast and not anchors and matched and cue_step is not None:
            anchor=max(0,min(float(matched["time"])-float(self.clock[ident]["start"]),duration-1/self.fps))
            before,after=steps[:cue_step],steps[cue_step:]
            before_sum=sum(w for w,_ in before)
            after_sum=sum(w for w,_ in after)
            steps=([(anchor*w/before_sum,a) for w,a in before] if before else [(anchor,None)])
            steps += [((duration-anchor)*w/after_sum,a) for w,a in after]
        total = sum(w for w, _ in steps)
        used = 0.0
        boundaries = None
        if anchors and not self.fast:
            row = self.clock[ident]
            lookup = {c["phrase"]: c for c in row.get("cues", [])}
            if len(anchors) != len(steps):
                raise ValueError("Each step needs one phrase anchor")
            local_starts = []
            for phrase in anchors:
                cue = lookup.get(phrase)
                if not cue or cue.get("timing_basis") not in {"kokoro_phoneme_durations", "supplied_word_boundaries"}:
                    raise ValueError(f"Missing measured cue for {ident}: {phrase}")
                local_starts.append(float(cue["time"]) - float(row["start"]))
            boundaries = local_starts[1:] + [duration]
            if any(b <= a for a,b in zip([0] + boundaries, boundaries)):
                raise ValueError(f"Unordered measured cues for {ident}")
        for index, (weight, action) in enumerate(steps):
            used += weight
            boundary = boundaries[index] if boundaries else duration * used / total
            target = round((self.target_seconds + boundary) * self.fps)
            current = round(self.renderer.time * self.fps)
            frames = target - current
            if frames <= 0:
                continue
            start_time = self.renderer.time
            action_frames = frames
            if caps and not self.fast and action:
                action_frames = min(frames, max(1, round(caps[index] * self.fps)))
            if action:
                action(action_frames / self.fps)
            action_end = self.renderer.time
            # Compare to actual renderer time: nested Manim actions can round
            # their own durations. Never accumulate an assumed target clock.
            remaining = target - round(self.renderer.time * self.fps)
            if remaining > 0:
                self.wait(remaining / self.fps, frozen_frame=False)
            self.elapsed_frames = round(self.renderer.time * self.fps)
            if anchors:
                self.timing_evidence.append({"beat": ident, "phrase": anchors[index],
                    "start": start_time, "action_end": action_end,
                    "end": self.renderer.time, "completed_hold": self.renderer.time-action_end})
        self.target_seconds += duration

    def construct(self):
        self.setup_clock()
        self.opening()
        self.local_balance()
        self.sine_geometry()
        self.evolution()

    def opening(self):
        self.tau = ValueTracker(0)
        self.theta = ValueTracker(.6)
        self.ring_center = np.array([-3.7, .35, 0])
        self.ring_radius = 1.9
        self.axes = Axes(x_range=[0, TAU, PI / 2], y_range=[10, 30, 5], x_length=6.8, y_length=3.5,
                         tips=False, axis_config={"color": MUTED, "include_ticks": True}).move_to([2.6, .25, 0])
        self.temp = lambda theta: 20 + 6 * np.exp(-self.tau.get_value()) * np.cos(theta) + 2 * np.exp(-16*self.tau.get_value()) * np.sin(4*theta)
        ring = VGroup()
        for j in range(96):
            a, b = TAU*j/96, TAU*(j+1)/96
            arc = Arc(radius=self.ring_radius, start_angle=a, angle=b-a+.004, arc_center=self.ring_center, stroke_width=13)
            arc.add_updater(lambda m, th=(a+b)/2: m.set_color(interpolate_color(ManimColor(COOL), ManimColor(LOSS), np.clip((self.temp(th)-12)/16, 0, 1))))
            ring.add(arc)
        self.ring = ring
        self.profile = always_redraw(lambda: self.axes.plot(self.temp, x_range=[0, TAU, .03], color=INK, stroke_width=3))
        self.mean = Line(self.axes.c2p(0,20), self.axes.c2p(TAU,20), color=MUTED, stroke_opacity=.6)
        marker = always_redraw(lambda: Dot(self.ring_center+self.ring_radius*np.array([np.cos(self.theta.get_value()),np.sin(self.theta.get_value()),0]), color=MARK, radius=.11))
        graph_marker = always_redraw(lambda: Dot(self.axes.c2p(self.theta.get_value(),self.temp(self.theta.get_value())),color=MARK,radius=.085))
        self.marker, self.graph_marker = marker, graph_marker
        labels = VGroup(self.txt("physical metal ring", 21).move_to([-3.7,-2.15,0]),
                        self.txt("temperature", 20).next_to(self.axes, UP),
                        self.txt("angle around ring", 20).next_to(self.axes, DOWN),
                        self.txt("20° mean", 18, MUTED).move_to(self.axes.c2p(5.65,21.2)))
        self.world_labels = labels
        self.title("Which temperature details disappear first?")
        self.set_camera_orientation(phi=48*DEGREES,theta=-70*DEGREES)
        # The initial camera exposes a genuine plane in 3D, then settles into
        # the unambiguous coordinate view used for mathematical reasoning.
        self.add(ring,marker)
        unwrapped=VGroup(*[Line(self.axes.c2p(TAU*j/96,10),self.axes.c2p(TAU*(j+1)/96,10),stroke_width=8,color=ring[j].get_color()) for j in range(96)])
        graph_segments=VGroup(*[Line(self.axes.c2p(TAU*j/96,self.temp(TAU*j/96)),self.axes.c2p(TAU*(j+1)/96,self.temp(TAU*(j+1)/96)),stroke_width=4,color=ring[j].get_color()) for j in range(96)])
        self.beat("ring-question", [(.25,lambda t:self.move_camera(phi=0,theta=-PI/2,run_time=t)),
                                    (.25,(lambda seconds: self.play(Create(self.axes),TransformFromCopy(ring,unwrapped),run_time=seconds))),
                                    (.25,(lambda seconds: self.play(Transform(unwrapped,graph_segments),FadeIn(self.mean),FadeIn(labels),FadeIn(graph_marker),run_time=seconds))),
                                    (.25,(lambda seconds: self.play(self.theta.animate.set_value(4.8),run_time=seconds)))])
        self.drop(unwrapped);self.add(self.profile)
        self.title("Neighboring pieces exchange heat")
        sample_angles=[.3,.6,.9]
        cell_dots=VGroup(*[Dot(self.ring_center+self.ring_radius*np.array([np.cos(a),np.sin(a),0]),radius=.15,color=WARM) for a in sample_angles])
        flow=VGroup(*[Arrow(cell_dots[i].get_center(),cell_dots[i+1].get_center(),buff=.15,color=WARM,stroke_width=5) for i in range(2)])
        self.beat("neighbor-exchange",[(.35,(lambda seconds: self.play(FadeIn(cell_dots),run_time=seconds))),(.35,(lambda seconds: self.play(GrowArrow(flow[0]),GrowArrow(flow[1]),run_time=seconds))),(.3,(lambda seconds: self.play(Indicate(graph_marker,color=MARK),run_time=seconds)))])
        self.title("Every internal loss is another piece's gain")
        self.equation((r"\overline{T}=20",INK))
        self.beat("mean-stays",[(.65,(lambda seconds: self.play(self.tau.animate.set_value(.22),run_time=seconds))),(.35,(lambda seconds: self.play(Indicate(self.mean,color=WARM),run_time=seconds)))])
        self.drop(cell_dots,flow)
        self.tau.set_value(0)
        self.title("Cutting the picture does not cut the ring")
        seam_a=Dot(self.axes.c2p(0,self.temp(0)),color=MARK,radius=.1)
        seam_b=Dot(self.axes.c2p(TAU,self.temp(TAU)),color=MARK,radius=.1)
        periodic=VGroup(seam_a,seam_b)
        self.equation((r"T(0)=T(2\pi)\,;",MARK),(r"T_\theta(0)=T_\theta(2\pi)",INK))
        bad=self.axes.plot(lambda th:20+4*np.sin(1.5*th),x_range=[0,TAU,.025],color=LOSS)
        tangents=VGroup(Line(self.axes.c2p(0,20),self.axes.c2p(.45,22.7),color=LOSS,stroke_width=5),Line(self.axes.c2p(TAU-.45,22.7),self.axes.c2p(TAU,20),color=LOSS,stroke_width=5))
        bad_label=self.txt("1.5 cycles: same value, opposite slope",18,LOSS).move_to([2.7,-2.55,0])
        self.beat("seam-test",[(.3,(lambda seconds: self.play(self.theta.animate.set_value(0),FadeIn(periodic),run_time=seconds))),(.25,(lambda seconds: self.play(self.theta.animate.set_value(TAU),run_time=seconds))),(.3,(lambda seconds: self.play(Create(bad),Create(tangents),FadeIn(bad_label),run_time=seconds))),(.15,None)])
        self.drop(bad,tangents,bad_label)
        self.drop(periodic)
        self.world=VGroup(ring,marker,graph_marker,self.axes,self.profile,self.mean,labels)
        # Preserve the original sample as the bridge into a magnified local view.
        self.local_seed=graph_marker.copy().clear_updaters()
        self.add(self.local_seed)
        self.world.set_opacity(.12)

    def local_balance(self):
        self.title("Zoom in: temperature change per distance")
        if hasattr(self,"world"):
            self.drop(self.world)
        axes=Axes(x_range=[-3,3,1],y_range=[-2,3,1],x_length=10.8,y_length=4.3,tips=False,
                  axis_config={"color":MUTED,"include_ticks":False}).move_to([0,.25,0])
        temps=[ValueTracker(v) for v in [1.3,1.,-.1]]
        xs=[-1.6,0,1.6]
        spacing=ValueTracker(1.6)
        dots=VGroup(*[always_redraw(lambda i=i:Dot(axes.c2p((i-1)*spacing.get_value(),temps[i].get_value()),radius=.11,color=[COOL,MARK,WARM][i])) for i in range(3)])
        segments=VGroup(*[always_redraw(lambda i=i:Line(dots[i].get_center(),dots[i+1].get_center(),color=[COOL,WARM][i],stroke_width=5)) for i in range(2)])
        names=VGroup(*[self.txt(s,24,c) for s,c in [("left",COOL),("center",MARK),("right",WARM)]])
        for name,dot in zip(names,dots):name.add_updater(lambda m,d=dot:m.next_to(d,UP,buff=.2))
        ruler=VGroup(*[always_redraw(lambda i=i:Line(axes.c2p((i-1)*spacing.get_value(),-1.2),axes.c2p(i*spacing.get_value(),-1.2),color=[COOL,WARM][i],stroke_width=4)) for i in range(2)])
        hs=VGroup(*[math_label("h",height=.34,color=c).next_to(r,DOWN) for r,c in zip(ruler,[COOL,WARM])])
        for label,r in zip(hs,ruler):label.add_updater(lambda m,r=r:m.next_to(r,DOWN))
        self.add(axes)
        if hasattr(self,"local_seed"):
            self.local_seed.clear_updaters()
            self.local_seed.move_to(dots[1])
            self.drop(self.local_seed)
        self.equation((r"\mathrm{slope}=",INK),(r"\frac{T_R-T_C}{h}",WARM))
        position=ValueTracker(-1.8);span=ValueTracker(.7)
        basefun=lambda x:1-.6*x-.2*x*x
        basecurve=axes.plot(basefun,x_range=[-2.8,2.2,.03],color=MUTED)
        secant=always_redraw(lambda:Line(axes.c2p(position.get_value()-span.get_value(),basefun(position.get_value()-span.get_value())),axes.c2p(position.get_value()+span.get_value(),basefun(position.get_value()+span.get_value())),color=WARM,stroke_width=6))
        moving=always_redraw(lambda:Dot(axes.c2p(position.get_value(),basefun(position.get_value())),radius=.11,color=MARK))
        self.add(basecurve,secant,moving)
        self.beat("slope-tool",[(.4,(lambda seconds: self.play(position.animate.set_value(.3),run_time=seconds))),(.25,(lambda seconds: self.play(span.animate.set_value(.15),run_time=seconds))),(.35,(lambda seconds: self.play(FadeOut(basecurve),FadeOut(secant),FadeOut(moving),FadeIn(dots),Create(segments),FadeIn(names),Create(ruler),FadeIn(hs),run_time=seconds)))])
        self.drop(basecurve,secant,moving)
        self.title("The center warms only when more heat enters than leaves")
        flux_y=-.65
        def flux(i):
            difference=temps[i].get_value()-temps[i+1].get_value()
            length=max(.035,abs(difference)*1.35)
            center=axes.c2p((i-.5)*spacing.get_value(),flux_y)
            direction=RIGHT if difference>=0 else LEFT
            return Arrow(center-direction*length/2,center+direction*length/2,buff=0,color=[COOL,WARM][i],stroke_width=7)
        flows=VGroup(*[always_redraw(lambda i=i:flux(i)) for i in range(2)])
        flux_labels=VGroup(self.txt("in",23,COOL).move_to([-1.45,-2.05,0]),self.txt("out",23,WARM).move_to([1.45,-2.05,0]))
        self.equation((r"\frac{\Delta T_C}{\Delta t}\;\propto",MARK),(r"\frac{1}{h}",INK),
                      (r"[\frac{T_L-T_C}{h}",COOL),(r"-\frac{T_C-T_R}{h}]",WARM))
        self.beat("flux-tool",[(.35,(lambda seconds: self.play(FadeIn(flows),FadeIn(flux_labels),run_time=seconds))),(.4,(lambda seconds: self.play(temps[2].animate.set_value(-.7),run_time=seconds))),(.25,(lambda seconds: self.play(Indicate(hs,color=INK),run_time=seconds)))])
        self.drop(flux_labels)
        self.title("Same rule: peak cools · valley warms · straight slope balances")
        result=DecimalNumber(0,num_decimal_places=2,mob_class=Text,font_size=32,color=MARK).move_to([4.5,2.5,0])
        result.add_updater(lambda m:m.set_value(temps[0].get_value()-2*temps[1].get_value()+temps[2].get_value()))
        result_label=self.txt("neighbor sum − 2 × center",19,MUTED).move_to([3,2.9,0])
        self.add(result,result_label)
        self.equation((r"\frac{T_L}{h^2}",COOL),(r"-\frac{2T_C}{h^2}",MARK),(r"+\frac{T_R}{h^2}",WARM))
        self.beat("curvature-tool",[(.12,(lambda seconds: self.play(*[TransformFromCopy(names[i],self.formula[i]) for i in range(3)],run_time=seconds))),(.25,(lambda seconds: self.play(temps[0].animate.set_value(0),temps[1].animate.set_value(1.5),temps[2].animate.set_value(0),run_time=seconds))),
                                    (.25,(lambda seconds: self.play(temps[1].animate.set_value(-1),run_time=seconds))),
                                    (.28,(lambda seconds: self.play(temps[0].animate.set_value(-1),temps[1].animate.set_value(0),temps[2].animate.set_value(1),run_time=seconds))),(.1,None)])
        self.title("Shrink the spacing: the local rule becomes curvature")
        self.equation((r"\frac{\partial T}{\partial t}",MARK),(r"=\kappa",INK),(r"\lim_{h\to0}\frac{T(x-h)-2T(x)+T(x+h)}{h^2}",COOL),
                      (r"=\kappa\frac{\partial^2T}{\partial x^2}",INK))
        fixed_curve=axes.plot(lambda x:1-.25*x*x,x_range=[-2.8,2.8,.03],color=MUTED,stroke_opacity=.7)
        for i,tr in enumerate(temps):
            tr.add_updater(lambda m,i=i:m.set_value(1-.25*((i-1)*spacing.get_value())**2))
        self.add(*temps)
        self.beat("name-equation",[(.2,(lambda seconds: self.play(Create(fixed_curve),FadeOut(names),run_time=seconds))),(.65,(lambda seconds: self.play(spacing.animate.set_value(.24),run_time=seconds))),(.15,None)])
        self.local_objects=Group(axes,dots,segments,names,ruler,hs,flows,result,result_label,fixed_curve,*temps,spacing)

    def sine_geometry(self):
        self.drop(self.local_objects)
        self.title("A sine wave is the height of a rotating unit vector")
        center=np.array([-2.5,.3,0]);radius=2.05;a=PI/3
        delta=ValueTracker(.65)
        circle=Circle(radius=radius,color=MUTED).move_to(center)
        baseline=Line(center+LEFT*2.4,center+RIGHT*2.4,color=MUTED)
        pos=lambda angle:center+radius*np.array([np.cos(angle),np.sin(angle),0])
        main=Arrow(center,pos(a),buff=0,color=MARK,stroke_width=5)
        minus=always_redraw(lambda:Arrow(center,pos(a-delta.get_value()),buff=0,color=COOL,stroke_width=5))
        plus=always_redraw(lambda:Arrow(center,pos(a+delta.get_value()),buff=0,color=WARM,stroke_width=5))
        chord=always_redraw(lambda:Line(pos(a-delta.get_value()),pos(a+delta.get_value()),color=INK,stroke_width=4))
        midpoint=always_redraw(lambda:Dot((pos(a-delta.get_value())+pos(a+delta.get_value()))/2,color=INK,radius=.085))
        average=always_redraw(lambda:Arrow(center,(pos(a-delta.get_value())+pos(a+delta.get_value()))/2,buff=0,color=INK,stroke_width=7))
        rails=VGroup()
        for x,angle,color in [(1.4,lambda:a-delta.get_value(),COOL),(2.6,lambda:a,MARK),(3.8,lambda:a+delta.get_value(),WARM)]:
            rails.add(always_redraw(lambda x=x,angle=angle,color=color:Line([x,.3,0],[x,.3+radius*np.sin(angle()),0],color=color,stroke_width=9)))
        rail_base=Line([.6,.3,0],[5,.3,0],color=MUTED)
        rail_labels=VGroup(*[math_label(s,height=.3,color=c).move_to([x,-.2,0]) for x,s,c in [(1.4,r"\sin(a-\delta)",COOL),(2.6,r"\sin a",MARK),(3.8,r"\sin(a+\delta)",WARM)]])
        # The symmetric chord bisects at the projection onto the central
        # radius. A unit hypotenuse makes that projection cos(delta).
        foot=lambda:(pos(a-delta.get_value())+pos(a+delta.get_value()))/2
        right_angle=always_redraw(lambda:RightAngle(Line(foot(),center),Line(foot(),pos(a+delta.get_value())),length=.17,color=INK))
        projected_label=math_label(r"\cos\delta",height=.32,color=INK)
        projected_label.move_to([-4.9,.7,0])
        projection_leader=always_redraw(lambda:Line(projected_label.get_right()+RIGHT*.1,(center+foot())/2,color=INK,stroke_opacity=.5))
        unit_label=math_label("1",height=.32,color=WARM)
        unit_label.add_updater(lambda m:m.move_to((center+pos(a+delta.get_value()))/2+LEFT*.65))
        angle_arc=always_redraw(lambda:Arc(radius=.65,start_angle=a,angle=delta.get_value(),arc_center=center,color=WARM))
        delta_label=math_label(r"\delta",height=.28,color=WARM)
        delta_label.add_updater(lambda m:m.move_to(center+.85*np.array([np.cos(a+delta.get_value()/2),np.sin(a+delta.get_value()/2),0])))
        avg_height=always_redraw(lambda:Line([4.8,.3,0],[4.8,foot()[1],0],color=INK,stroke_width=8))
        avg_guide=always_redraw(lambda:DashedLine(foot(),[4.8,foot()[1],0],color=INK,stroke_opacity=.4))
        avg_label=math_label(r"\sin a\cos\delta",height=.3,color=INK).move_to([4.8,2.55,0])
        projection_proof=VGroup(right_angle,projected_label,projection_leader,unit_label,angle_arc,delta_label,avg_height,avg_guide,avg_label)
        self.equation((r"\sin(a-\delta)",COOL),(r"+\sin(a+\delta)",WARM),(r"=2\sin(a)\cos(\delta)",INK))
        stacked=VGroup()
        def stack_heights(seconds):
            avg_height.set_opacity(.45);avg_label.set_opacity(.45);avg_guide.set_opacity(.3)
            origin=np.array([5.5,-1.7,0])
            lower=Line(origin,origin+UP*rails[0].get_length(),color=COOL,stroke_width=8)
            upper=Line(lower.get_end(),lower.get_end()+UP*rails[2].get_length(),color=WARM,stroke_width=8)
            avg_length=avg_height.get_length()
            avg_first=Line(origin+RIGHT*.75,origin+RIGHT*.75+UP*avg_length,color=INK,stroke_width=4)
            avg_second=Line(avg_first.get_end(),avg_first.get_end()+UP*avg_length,color=INK,stroke_width=4)
            join=Dot(avg_first.get_end(),radius=.045,color=MARK)
            label=self.txt("2 × average height",17,INK).move_to([5.1,-2.15,0])
            stacked.add(lower,upper,avg_first,avg_second,join,label)
            self.play(TransformFromCopy(rails[0],lower),TransformFromCopy(rails[2],upper),
                      TransformFromCopy(avg_height,avg_first),TransformFromCopy(avg_height,avg_second),
                      FadeIn(join),FadeIn(label),run_time=seconds)
        self.beat("shifted-waves",[
            (.25,lambda seconds:self.play(Create(circle),Create(baseline),GrowArrow(main),run_time=seconds)),
            (.2,lambda seconds:self.play(FadeIn(rails[1]),FadeIn(rail_base),FadeIn(rail_labels[1]),run_time=seconds)),
            (.3,lambda seconds:self.play(FadeIn(minus),FadeIn(plus),FadeIn(chord),FadeIn(midpoint),FadeIn(average),
                 FadeIn(rails[0]),FadeIn(rails[2]),FadeIn(rail_labels[0]),FadeIn(rail_labels[2]),
                 FadeIn(projection_proof),delta.animate.set_value(.35),run_time=seconds)),
            (.25,stack_heights)],
            anchors=["Now isolate one sine-shaped temperature difference.",
                     "Represent sine as the vertical coordinate of a point moving around a unit circle.",
                     "Turn that point by equal small angles in opposite directions.",
                     "The two vertical coordinates add to twice the original sine height, multiplied by the cosine of that small angle."],
            caps=[1.6,1.1,2.3,2.0])
        identity_geometry=VGroup(circle,baseline,main,minus,plus,chord,midpoint,average,rails,rail_base,rail_labels,projection_proof,stacked)
        self.drop(identity_geometry)
        self.title("Why the small difference is quadratic")
        center=np.array([-2.1,.25,0]);radius=2.1
        delta.set_value(.8)
        pos=lambda angle:center+radius*np.array([np.cos(angle),np.sin(angle),0])
        circle=Circle(radius=radius,color=MUTED).move_to(center)
        start=Dot(pos(0),color=MARK,radius=.09)
        end=always_redraw(lambda:Dot(pos(delta.get_value()),color=WARM,radius=.09))
        chord=always_redraw(lambda:Line(pos(0),pos(delta.get_value()),color=COOL,stroke_width=7))
        arc=always_redraw(lambda:Arc(radius=radius,start_angle=0,angle=delta.get_value(),arc_center=center,color=WARM,stroke_width=5))
        horizontal=always_redraw(lambda:Line(pos(0),center+radius*np.array([np.cos(delta.get_value()),0,0]),color=MARK,stroke_width=4))
        vertical=always_redraw(lambda:Line(center+radius*np.array([np.cos(delta.get_value()),0,0]),pos(delta.get_value()),color=INK,stroke_width=4))
        radii=always_redraw(lambda:VGroup(Line(center,pos(0),color=MUTED),Line(center,pos(delta.get_value()),color=MUTED)))
        gaplabels=VGroup(math_label(r"1-\cos\delta",height=.35,color=MARK).move_to([2.5,1.8,0]),math_label(r"\sin\delta",height=.35,color=INK).move_to([2.5,1.1,0]))
        ratio_label=self.txt("chord / arc",21).move_to([4.3,.6,0])
        ratio=DecimalNumber(0,num_decimal_places=5,mob_class=Text,font_size=38,color=COOL).move_to([4.3,.05,0])
        ratio.add_updater(lambda m:m.set_value(2*np.sin(delta.get_value()/2)/delta.get_value()))
        value=DecimalNumber(.8,num_decimal_places=2,mob_class=Text,font_size=25,color=WARM).move_to([4.3,-.6,0])
        value.add_updater(lambda m:m.set_value(delta.get_value()))
        valabel=math_label(r"\delta=",height=.35,color=WARM).next_to(value,LEFT)
        self.equation((r"\mathrm{chord}^2=(1-\cos\delta)^2+\sin^2\delta",INK),(r"=2(1-\cos\delta)",COOL),(r"\approx\delta^2",WARM))
        zoom_origin=np.array([1.5,-1.6,0])
        zoom_arc=always_redraw(lambda:ParametricFunction(lambda q:zoom_origin+2.6*np.array([(np.cos(q*delta.get_value())-1)/delta.get_value(),np.sin(q*delta.get_value())/delta.get_value(),0]),t_range=[0,1,.02],color=WARM,stroke_width=5))
        zoom_chord=always_redraw(lambda:Line(zoom_origin,zoom_origin+2.6*np.array([(np.cos(delta.get_value())-1)/delta.get_value(),np.sin(delta.get_value())/delta.get_value(),0]),color=COOL,stroke_width=4))
        zoom_label=self.txt("magnified by 1 / δ",18,MUTED).move_to([2,-2.2,0])
        small=VGroup(circle,start,end,chord,arc,horizontal,vertical,radii,gaplabels,ratio_label,ratio,value,valabel,zoom_arc,zoom_chord,zoom_label)
        self.add(small)
        self.beat("small-angle",[(.25,None),(.25,(lambda seconds: self.play(delta.animate.set_value(.4),run_time=seconds))),(.25,(lambda seconds: self.play(delta.animate.set_value(.2),run_time=seconds))),(.25,(lambda seconds: self.play(delta.animate.set_value(.1),run_time=seconds)))])
        self.drop(small)
        self.title("Same height, tighter wave: four times the curvature")
        ax=Axes(x_range=[-3,3,1],y_range=[-1.5,1.5,.5],x_length=7.5,y_length=4,tips=False,axis_config={"color":MUTED}).move_to([-1.8,.2,0])
        n=ValueTracker(1);h=ValueTracker(.5);phase=PI/3
        f=lambda x:np.sin(n.get_value()*x+phase)
        wave=always_redraw(lambda:ax.plot(f,x_range=[-3,3,.025],color=INK))
        center_dot=Dot(ax.c2p(0,np.sin(phase)),radius=.11,color=MARK)
        neighbors=VGroup(*[always_redraw(lambda sign=sign,color=color:Dot(ax.c2p(sign*h.get_value(),f(sign*h.get_value())),radius=.1,color=color)) for sign,color in [(-1,COOL),(1,WARM)]])
        neighbor_chord=always_redraw(lambda:Line(neighbors[0].get_center(),neighbors[1].get_center(),color=COOL,stroke_width=4))
        gap=always_redraw(lambda:Line(ax.c2p(0,np.sin(phase)),ax.c2p(0,(f(-h.get_value())+f(h.get_value()))/2),color=LOSS,stroke_width=9))
        rulers=always_redraw(lambda:VGroup(Line(ax.c2p(-h.get_value(),-1.25),ax.c2p(0,-1.25),color=COOL,stroke_width=4),Line(ax.c2p(0,-1.25),ax.c2p(h.get_value(),-1.25),color=WARM,stroke_width=4)))
        numeric=DecimalNumber(0,num_decimal_places=3,mob_class=Text,font_size=29,color=LOSS).move_to([4.8,2.55,0])
        numeric.add_updater(lambda m:m.set_value((f(-h.get_value())-2*f(0)+f(h.get_value()))/h.get_value()**2))
        numlabel=self.txt("second difference / h²",19,LOSS).move_to([2.5,2.55,0])
        nvalue=DecimalNumber(1,num_decimal_places=1,mob_class=Text,font_size=26,color=WARM).move_to([-4.6,2.55,0])
        nvalue.add_updater(lambda m:m.set_value(n.get_value()))
        nlabel=math_label("n=",height=.34,color=WARM).next_to(nvalue,LEFT)
        self.equation((r"\delta=\frac{nh}{R}\,;",WARM),(r"\quad\frac{2(\cos\delta-1)}{h^2}\to",INK),(r"-\frac{n^2}{R^2}",WARM))
        rail_origin=np.array([4.5,1.5,0])
        reference=Line(rail_origin,rail_origin+DOWN*np.sin(phase)*.8,color=MUTED,stroke_width=13)
        enlarged=always_redraw(lambda:Line(rail_origin,rail_origin+UP*.8*((f(-h.get_value())-2*f(0)+f(h.get_value()))/h.get_value()**2),color=LOSS,stroke_width=7))
        railtext=self.txt("signed gap × 2 / h²",17,LOSS).move_to([4.5,-2.1,0])
        oldtext=self.txt("n = 1 retained",16,MUTED).move_to([4.5,1.9,0])
        arc_label=self.txt("arc length x · R = 1 · same central phase",18,MUTED).move_to([-1.8,-2.4,0])
        self.add(ax,wave,center_dot,neighbors,neighbor_chord,gap,rulers,numeric,numlabel,nvalue,nlabel,reference,enlarged,railtext,oldtext,arc_label)
        self.beat("square-bridge",[(.25,(lambda seconds: self.play(h.animate.set_value(.12),run_time=seconds))),(.35,(lambda seconds: self.play(n.animate.set_value(2),run_time=seconds))),(.25,(lambda seconds: self.play(h.animate.set_value(.04),run_time=seconds))),(.15,None)])
        self.curvature_geometry=VGroup(ax,wave,center_dot,neighbors,neighbor_chord,gap,rulers,numeric,numlabel,nvalue,nlabel,reference,enlarged,railtext,oldtext,arc_label)

    def evolution(self):
        self.drop(self.curvature_geometry)
        self.title("The shape stays; its amplitude shrinks")
        ax=Axes(x_range=[0,TAU,PI/2],y_range=[-1.5,1.5,.5],x_length=11,y_length=4,tips=False,axis_config={"color":MUTED}).move_to([0,.35,0])
        amplitude=ValueTracker(1)
        shift=ValueTracker(0)
        mode=always_redraw(lambda:ax.plot(lambda x:amplitude.get_value()*np.sin(2*x+shift.get_value()),x_range=[0,TAU,.025],color=WARM,stroke_width=4))
        ghost=ax.plot(lambda x:np.sin(2*x),x_range=[0,TAU,.025],color=MUTED,stroke_opacity=.35)
        stalks=always_redraw(lambda:VGroup(*[Line(ax.c2p(x,0),ax.c2p(x,amplitude.get_value()*np.sin(2*x+shift.get_value())),color=WARM,stroke_width=2) for x in np.linspace(.3,TAU-.3,16)]))
        self.add(ax,ghost,mode,stalks)
        self.equation((r"\frac{dA}{dt}=",INK),(r"-\frac{\kappa n^2}{R^2}",WARM),(r"A",MARK))
        self.beat("decay-law",[(.7,(lambda seconds: self.play(amplitude.animate.set_value(.3),run_time=seconds))),(.3,None)])
        self.title("Equal fractions, not equal degrees")
        self.drop(ax,ghost,mode,stalks)
        ax2=Axes(x_range=[0,3,1],y_range=[0,1.1,.25],x_length=10.5,y_length=4.6,tips=False,axis_config={"color":MUTED}).move_to([0,.2,0])
        exact=ax2.plot(lambda x:np.exp(-x),x_range=[0,3,.025],color=INK)
        def stair(count):
            dt=1/count
            points=[ax2.c2p(j*dt,(1-dt)**j) for j in range(3*count+1)]
            return VMobject(color=COOL,stroke_width=4).set_points_as_corners(points)
        approximate=stair(4)
        self.add(ax2)
        self.equation((r"A_{next}=A(1-\lambda\Delta t)",COOL),(r"\quad\longrightarrow\quad A_0e^{-\lambda t}",INK))
        self.beat("exponential",[(.3,(lambda seconds: self.play(Create(exact),Create(approximate),run_time=seconds))),(.25,(lambda seconds: self.play(Transform(approximate,stair(16)),run_time=seconds))),(.25,(lambda seconds: self.play(Transform(approximate,stair(64)),run_time=seconds))),(.2,None)])
        self.drop(ax2,exact,approximate)
        self.add(ax,ghost,mode,stalks);amplitude.set_value(1)
        self.title("A mode: the curvature operation returns the same shape")
        self.equation((r"L=\frac{\kappa}{R^2}\frac{\partial^2}{\partial\theta^2}\,;",INK),(r"L[\sin(n\theta)]=-\frac{\kappa n^2}{R^2}\sin(n\theta)",WARM))
        self.beat("name-mode",[(.6,(lambda seconds: self.play(shift.animate.set_value(PI/2),run_time=seconds))),(.4,None)])
        self.drop(ax,ghost,mode,stalks)
        self.title("Add the fields; their local changes add too")
        # Three linked rows show the same sample's signed contributions.
        rows=[]
        for y in [1.65,.15,-1.35]:
            row=Axes(x_range=[0,TAU,PI/2],y_range=[-1.5,1.5,1],x_length=10.5,y_length=1.25,tips=False,axis_config={"color":MUTED,"include_ticks":False}).move_to([0,y,0]);rows.append(row)
        time=ValueTracker(0);theta=ValueTracker(.6)
        fs=[lambda x:np.exp(-time.get_value())*np.cos(x),lambda x:.333333*np.exp(-16*time.get_value())*np.sin(4*x)]
        fs.append(lambda x:fs[0](x)+fs[1](x))
        curves=VGroup(*[always_redraw(lambda row=row,f=f,c=c:row.plot(f,x_range=[0,TAU,.025],color=c,stroke_width=3)) for row,f,c in zip(rows,fs,[COOL,WARM,INK])])
        points=VGroup(*[always_redraw(lambda row=row,f=f,c=c:Dot(row.c2p(theta.get_value(),f(theta.get_value())),color=c,radius=.075)) for row,f,c in zip(rows,fs,[COOL,WARM,INK])])
        connector=always_redraw(lambda:DashedLine(rows[0].c2p(theta.get_value(),1.3),rows[2].c2p(theta.get_value(),-1.3),color=MARK,stroke_opacity=.55))
        self.add(*rows,curves,points,connector)
        self.equation((r"D(f+g)",INK),(r"=Df",COOL),(r"+Dg",WARM))
        stencil=VGroup()
        readings=VGroup()
        for row,f,c in zip(rows,fs,[COOL,WARM,INK]):
            stencil.add(always_redraw(lambda row=row,f=f,c=c:VGroup(*[Dot(row.c2p(theta.get_value()+offset,f(theta.get_value()+offset)),radius=.055,color=c) for offset in [-.22,.22]])))
            reading=DecimalNumber(0,num_decimal_places=2,mob_class=Text,font_size=22,color=c).next_to(row,RIGHT,buff=.12)
            reading.add_updater(lambda m,f=f:m.set_value((f(theta.get_value()-.22)-2*f(theta.get_value())+f(theta.get_value()+.22))/.22**2))
            readings.add(reading)
        stencil_label=self.txt("same neighbor measurement in all three rows",18,MUTED).move_to([0,2.7,0])
        self.add(stencil,readings,stencil_label)
        self.beat("sum-law",[(.6,(lambda seconds: self.play(theta.animate.set_value(4.8),run_time=seconds))),(.4,(lambda seconds: self.play(time.animate.set_value(.1),run_time=seconds)))])
        self.drop(stencil,readings,stencil_label)
        self.title("This profile already gives us its two coefficients")
        self.equation((r"T(\theta,0)=20",INK),(r"+6\cos\theta",COOL),(r"+2\sin(4\theta)",WARM))
        self.beat("fourier-recipe",[(.5,(lambda seconds: self.play(time.animate.set_value(0),run_time=seconds))),(.5,(lambda seconds: self.play(theta.animate.set_value(1.8),run_time=seconds)))])
        self.drop(*rows,curves,points,connector)
        self.world.set_opacity(1);self.add(self.world);self.tau.set_value(0)
        self.title("One clock drives every view")
        self.equation((r"T=20",INK),(r"+6e^{-\tau}\cos\theta",COOL),(r"+2e^{-16\tau}\sin(4\theta)",WARM))
        clocknum=DecimalNumber(0,num_decimal_places=3,mob_class=Text,font_size=27,color=INK).move_to([4.7,2.8,0])
        clocknum.add_updater(lambda m:m.set_value(self.tau.get_value()))
        clocklabel=math_label(r"\tau=\kappa t/R^2=",height=.34).next_to(clocknum,LEFT)
        self.add(clocknum,clocklabel)
        self.beat("solve-profile",[(.75,(lambda seconds: self.play(self.tau.animate.set_value(.4),run_time=seconds))),(.25,None)])
        self.title("Twice the radius gives one quarter of the decay rate")
        self.equation((r"\lambda_n=\frac{\kappa n^2}{R^2}\,;",WARM),(r"R\to2R:\quad\lambda_n\to\lambda_n/4",INK))
        self.drop(self.world,clocknum,clocklabel)
        physical_time=ValueTracker(0)
        comparison=VGroup()
        for center,r in [(np.array([-3.2,.1,0]),1),(np.array([2.3,.1,0]),2)]:
            for j in range(72):
                angle=TAU*j/72
                arc=Arc(radius=r,start_angle=angle,angle=TAU/72+.003,arc_center=center,stroke_width=10)
                arc.add_updater(lambda m,angle=angle,r=r:m.set_color(interpolate_color(ManimColor(COOL),ManimColor(LOSS),.5+.375*np.exp(-physical_time.get_value()/r**2)*np.cos(angle))))
                comparison.add(arc)
            comparison.add(Line(center,center+RIGHT*r,color=WARM,stroke_width=3))
            comparison.add(math_label("R" if r==1 else "2R",height=.4,color=WARM).move_to(center+DOWN*2.3))
        same_clock=self.txt("same material · same elapsed physical time",22).move_to([0,2.7,0])
        self.add(comparison,same_clock)
        self.beat("limits",[(.7,(lambda seconds: self.play(physical_time.animate.set_value(2),run_time=seconds))),(.3,None)])
        self.drop(comparison,same_clock)
        self.add(self.world,clocknum,clocklabel)
        self.title("Predict, then watch: the fine ripple disappears first")
        self.tau.set_value(0)
        self.equation((r"\tau=\frac{1}{8}:\quad e^{-\tau}=0.8825\,;",COOL),(r"e^{-16\tau}=0.1353",WARM))
        self.beat("answer",[(.2,None),(.35,(lambda seconds: self.play(self.tau.animate.set_value(.125),run_time=seconds))),(.2,None),(.2,(lambda seconds: self.play(self.tau.animate.set_value(5),run_time=seconds))),(.05,None)])
        proof={"fast":self.fast,"duration":self.target_seconds,"final_tau":self.tau.get_value(),
               "ring_segment_zero_actual":self.ring[0].get_color().to_hex(),
               "ring_segment_zero_expected":interpolate_color(ManimColor(COOL),ManimColor(LOSS),np.clip((self.temp(PI/96)-12)/16,0,1)).to_hex(),
               "cue_clock":"measured phoneme cue anchors when available; smoke ignores narration",
               "quality_certified":False,"anchored_actions":self.timing_evidence}
        proof_dir = Path(os.environ["EXPLANATION_TIMELINE"]).resolve().parent if os.environ.get("EXPLANATION_TIMELINE") else Path.cwd() / ".runtime" / "heat"
        proof_dir.mkdir(parents=True, exist_ok=True)
        (proof_dir / "renderer-proof.json").write_text(json.dumps(proof,indent=2),encoding="utf-8")


class HeatMechanism(HeatFilm):
    """Focused central prototype, using the same production code as HeatFilm."""
    def construct(self):
        self.setup_clock()
        self.local_balance()
        self.sine_geometry()
