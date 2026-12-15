"""Isolated continuous local query; never edits the accepted lesson."""
import json,os
from pathlib import Path
import numpy as np
from manim import *
from tqdm import tqdm
from studio.math_labels import math_label
from studio.spatial_meshes import tube,sphere
from query_model import H,ARROW_SCALE,DURATION,field,query

BG='#101922';INK='#E9EFF3';MUTED='#8194A2';CYAN='#65CEE2'
XCOLOR='#F4CD73';YCOLOR='#80C7A3';ZCOLOR='#BAA0E3'
COLORS=(XCOLOR,YCOLOR,ZCOLOR)

def formula(expr,color=INK,size=.27):
    ref=math_label('x',height=None)
    return math_label(expr,height=None).scale(size/ref.height).set_color(color)

def baseline_offset(expr,size):
    """Locate the common MathText numeral baseline with an appended zero.

    The final SVG path is the probe zero (one compound glyph), verified against
    a separately typeset zero. Fractions/descenders must not define the baseline.
    """
    probe=formula(expr+r'\,0',size=size)
    zero=probe[-1];visible=VGroup(*probe.submobjects[:-1])
    assert np.isclose(zero.height,formula('0',size=size).height)
    return float(zero.get_bottom()[1]-visible.get_bottom()[1])

class LocalQuery(ThreeDScene):
    def play(self,*animations,**kwargs):
        from manim.animation.animation import prepare_animation
        animations=[prepare_animation(a) for a in animations]
        duration=kwargs.get('run_time',max(a.run_time for a in animations))
        kwargs['run_time']=max(1,round(duration*config.frame_rate))/config.frame_rate
        return super().play(*animations,**kwargs)

    def get_time_progression(self,run_time,description,n_iterations=None,override_skip_animations=False):
        if self.renderer.skip_animations and not override_skip_animations:
            return super().get_time_progression(run_time,description,n_iterations,override_skip_animations)
        n=max(1,round(run_time*config.frame_rate))
        return tqdm(np.arange(n)/config.frame_rate,desc=description,total=n,leave=False,
                    disable=config.progress_bar=='none',ascii=True)

    def hold(self,time):
        n=round(time*config.frame_rate)-round(self.renderer.time*config.frame_rate)
        if n<0:raise RuntimeError('Authored cue exceeded')
        if n:self.wait(n/config.frame_rate,frozen_frame=False)

    def world(self,p):return 2.4*(np.asarray(p)-np.array([-.5,0,0]))+self.offset
    def screen(self,p):return self.view@self.world(p)

    def fixed(self,obj):
        self.add_fixed_in_frame_mobjects(obj)
        self.guard(obj)
        return obj

    def guard(self,obj):
        if (obj.get_left()[0]<-7.10 or obj.get_right()[0]>7.10 or obj.get_bottom()[1]<-3.98 or obj.get_top()[1]>3.98):
            raise ValueError(f'Annotation outside reserved frame: {obj.get_center()}, {obj.width}, {obj.height}')

    def text(self,text,x,y,size=23,color=INK):
        return self.fixed(Text(text,font='Arial',font_size=size,color=color).move_to([x,y,0]))

    def caption(self,line,second=''):
        self.remove(*self.captions)
        self.captions=[self.text(line,0,-3.25,25)]
        if second:self.captions.append(self.text(second,0,-3.65,18,MUTED))

    def decimal(self,value,color=INK):
        return DecimalNumber(value,num_decimal_places=2,include_sign=True,group_with_commas=False,
                             mob_class=Text,font_size=36,color=color)

    def geometry(self,state):
        wire=Group(*[tube(self.world(a),self.world(b),MUTED,.012) for a,b,_ in state['edges']])
        arrows=Group(*[tube(self.world(f['point']),self.world(f['endpoint']),COLORS[f['axis']],.023,arrow=True)
                       for f in state['faces']])
        dots=Group(*[sphere(self.world(f['point']),COLORS[f['axis']],.038) for f in state['faces']])
        center=sphere(self.world(state['center']),INK,.047)
        return Group(wire,arrows,dots,center)

    def pair_outline(self,state,axis):
        paths=[]
        for sign in (-1,1):
            center=state['center']+sign*H/2*np.eye(3)[axis]
            e1,e2=[np.eye(3)[a]*H/2 for a in range(3) if a!=axis]
            points=[center-e1-e2,center+e1-e2,center+e1+e2,center-e1+e2]
            paths.extend(tube(self.world(a),self.world(b),COLORS[axis],.026) for a,b in zip(points,points[1:]+points[:1]))
        return Group(*paths)

    def setup_readouts(self):
        self.c_prefix=formula(r'c\approx',INK,.21);self.c_value=self.decimal(-2)
        self.x_prefix=formula(r'x\ \mathrm{pair}\approx',XCOLOR,.18);self.x_value=self.decimal(-4,XCOLOR)
        self.y_record=formula(r'y\!:\ +1',YCOLOR,.23)
        self.z_record=formula(r'z\!:\ +1',ZCOLOR,.23)
        self.total_prefix=formula(r'\mathrm{net}/V\approx',INK,.23);self.total_value=self.decimal(-2)
        self.baselines=dict(c=baseline_offset(r'c\approx',.21),
            x=baseline_offset(r'x\ \mathrm{pair}\approx',.18),
            y=baseline_offset(r'y\!:\ +1',.23),z=baseline_offset(r'z\!:\ +1',.23),
            total=baseline_offset(r'\mathrm{net}/V\approx',.23))
        self.readout_objects=[self.c_prefix,self.c_value,self.x_prefix,self.x_value,self.y_record,self.z_record,
                              self.total_prefix,self.total_value]
        self.visible_readouts=set()

    def place_readouts(self,state):
        p=self.screen(state['center']);x,y=p[:2]
        self.c_value.set_value(state['c']);self.x_value.set_value(state['pairs'][0]);self.total_value.set_value(state['total'])
        # DecimalNumber replaces its glyph children. Restore their OpenGL
        # screen-space flags after every value change, not just initial add.
        for number in (self.c_value,self.x_value,self.total_value):number.fix_in_frame()
        # Actual measured widths govern spacing, including regenerated digits.
        def row(prefix,number,key):
            number.next_to(prefix,RIGHT,buff=.16,aligned_edge=DOWN)
            number.shift(UP*self.baselines[key])
            return VGroup(prefix,number)
        row(self.c_prefix,self.c_value,'c').move_to([x-.75,y+1.47,0])
        x_pair=row(self.x_prefix,self.x_value,'x')
        components=VGroup(x_pair,self.y_record,self.z_record).arrange(RIGHT,buff=.32,aligned_edge=DOWN)
        baseline=self.x_prefix.get_bottom()[1]+self.baselines['x']
        for obj,key in [(self.y_record,'y'),(self.z_record,'z')]:
            obj.shift(UP*(baseline-obj.get_bottom()[1]-self.baselines[key]))
        components.move_to([x,y-1.78,0])
        row(self.total_prefix,self.total_value,'total').move_to([x,y-2.39,0])
        for obj in self.readout_objects:
            if id(obj) in self.visible_readouts:self.guard(obj)

    def reveal(self,*objects):
        for obj in objects:
            self.visible_readouts.add(id(obj));self.fixed(obj)

    def callout_leader(self,anchor,label,color):
        """Terminate outside the measured label rectangle, never through ink."""
        start=np.array([anchor[0],anchor[1],0.]);center=label.get_center()
        delta=start-center
        limits=[(label.width/2+.08)/abs(delta[0]) if abs(delta[0])>1e-9 else np.inf,
                (label.height/2+.08)/abs(delta[1]) if abs(delta[1])>1e-9 else np.inf]
        endpoint=center+min(limits)*delta
        assert min(limits)<1,'Callout anchor must be outside the label rectangle'
        return Line(start,endpoint,color=color,stroke_width=1.4)

    def update_query(self,mob,dt=0):
        c=float(self.c.get_value())
        if getattr(self,'last_c',None)==c:return
        self.last_c=c
        state=query(c)
        mob.become(self.geometry(state))
        self.place_readouts(state)
        self.last_state=state

    def record(self,c,value):
        p=self.screen(np.array([c,0,0]))
        marker=sphere(self.world(np.array([c,0,0])),MUTED,.035)
        label=formula(rf'c={int(c)}:\quad {int(value)}',INK,.14).move_to([p[0],2.65,0])
        for previous in self.history_labels:
            assert label.get_left()[0]-previous.get_right()[0]>.12,'Retained result labels overlap'
        self.history_labels.append(label)
        self.add(marker);self.fixed(label)
        self.records.extend([marker,label])

    def construct(self):
        assert config.renderer==RendererType.OPENGL
        timing=json.loads(Path(os.environ['EXPLANATION_TIMELINE']).read_text(encoding='utf-8'))
        assert timing['visual_iteration_only'] and timing['beats'][-1]['end']==DURATION
        self.camera.background_color=BG;self.renderer.background_color=BG;config.background_color=BG
        self.camera.set_euler_angles(theta=-35*DEGREES,phi=80*DEGREES,gamma=0)
        self.camera.set_width(14.22222222);self.camera.focal_distance=1_000_000
        self.view=np.asarray(self.camera.inverse_rotation_matrix)
        self.offset=self.view.T@np.array([0,.25,0.])
        self.captions=[];self.records=[];self.history_labels=[]
        self.text('One field. Move the measuring cube.',0,3.72,25)
        self.fixed(formula(r'F=(1+x^2,y,z)',CYAN,.25).move_to([0,3.22,0]))
        self.text('Settled divergence',-5.65,2.65,16,MUTED)
        self.text('center = (c, 0, 0)',-5.2,3.58,16,MUTED)
        self.text('h = 0.8; V = h³',-5.2,3.25,17,MUTED)
        self.text('Cyan: full field',5.2,3.35,16,CYAN)
        self.text('Colors: face components',5.2,3.02,16,MUTED)
        self.text('All arrows ×0.4',5.2,2.69,16,MUTED)
        # Stationary actual full-field scaffold, same arrow scale as the query.
        scaffold=[]
        for x in [-2.3,-1.1,.1,1.3]:
            for y,z in [(-.62,-.20),(.62,.20)]:
                p=np.array([x,y,z]);arrow=tube(self.world(p),self.world(p+ARROW_SCALE*field(p)),CYAN,.009,arrow=True)
                arrow.set_opacity(.34);scaffold.append(arrow)
                dot=sphere(self.world(p),CYAN,.022);dot.set_opacity(.34);scaffold.append(dot)
        self.add(*scaffold)
        self.c=ValueTracker(-2);self.setup_readouts()
        state=query(-2);self.live=self.geometry(state);self.place_readouts(state)
        self.live.add_updater(self.update_query);self.add(self.c,self.live)
        self.reveal(self.c_prefix,self.c_value)
        self.caption('Move the query, not the fluid.')
        self.hold(2)
        for axis,name,record,start in [(1,'y',self.y_record,2),(2,'z',self.z_record,5)]:
            outlines=self.pair_outline(state,axis);self.add(outlines)
            endpoints=[]
            for f in state['faces']:
                if f['axis']!=axis:continue
                anchor=self.screen(f['endpoint'])
                shift=(np.array([-.78,0,0]) if axis==1 else
                       np.array([1.65,.10,0]) if f['sign']==1 else np.array([-1.10,-.10,0]))
                label=self.fixed(formula(f'{f["component"][axis]:+.1f}',COLORS[axis],.20).move_to([*(anchor[:2]+shift[:2]),0]))
                leader=self.callout_leader(anchor,label,COLORS[axis])
                self.fixed(leader);endpoints.extend([label,leader])
            earned=self.fixed(formula(r'\frac{0.4-(-0.4)}{0.8}=1',COLORS[axis],.25).move_to([.30,-1.0,0]))
            self.caption(f'The {name} components point out of both faces.',
                         'Positive area h²; divide the pair’s outward flux by volume h³.')
            self.hold(start+2)
            self.reveal(record);self.play(FadeIn(record),run_time=.35)
            self.hold(start+3)
            self.remove(earned,outlines,*endpoints)
        xoutlines=self.pair_outline(state,0);self.add(xoutlines)
        face_values=self.fixed(formula(r'\frac{-6.76+3.56}{0.8}=-4',XCOLOR,.25).move_to([-.25,-1.20,0]))
        self.caption('Rightward on both x faces — but more enters than leaves.',
                     'Left: negative. Right: positive. Add the two +1 contributions.')
        self.hold(9.5);self.remove(face_values,xoutlines)
        self.reveal(self.x_prefix,self.x_value,self.total_prefix,self.total_value)
        self.hold(11);self.record(-2,-2)
        self.caption('Same cube, new neighborhood.',
                     'Watch the changing imbalance.')
        self.play(self.c.animate.set_value(-1),run_time=3,rate_func=smooth)
        self.caption('More enters along x.',
                     'Equal extra flow leaves through y and z: net zero.')
        self.hold(17);self.record(-1,0)
        self.caption('Keep the earlier answers. Query farther right.')
        self.play(self.c.animate.set_value(1),run_time=4,rate_func=smooth)
        self.record(1,4)
        self.caption('Three local answers from one field.',
                     'Here, finite-cube flux / volume equals divergence at the center.')
        self.hold(26)
        self.live.clear_updaters()
        assert np.isclose(self.c.get_value(),1)
        report=dict(renderer_frames=round(self.renderer.time*60),expected_frames=1560,duration=DURATION,
                    final_center=[1,0,0],final_lower=query(1)['lower'].tolist(),final_upper=query(1)['upper'].tolist(),
                    scope='Centered query cube, not the earlier accepted B bounds',silent=True)
        assert report['renderer_frames']==1560
        (Path(config.media_dir)/'clock.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
