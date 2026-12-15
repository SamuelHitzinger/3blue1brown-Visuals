"""Original 3D divergence lesson mechanisms; silent authored timing only.

The first class is a bounded native mechanism study, not the complete lesson.
"""
import json,os,sys
from itertools import product
from pathlib import Path
import numpy as np
from manim import *
from manim.mobject.opengl.opengl_surface import OpenGLSurface
from tqdm import tqdm

sys.path.insert(0,str(Path(__file__).resolve().parent))
from model import Cell,field,partition,interfaces,refinement_record
from studio.spatial import camera_turn,face_camera_label
from studio.spatial_meshes import tube,sphere
from studio.math_labels import math_label

BG='#101922';INK='#E9EFF3';MUTED='#8194A2';CYAN='#65CEE2'
GOLD='#F4CD73';GREEN='#80C7A3';VIOLET='#BAA0E3';EDGE='#60788B'


def formula(expression,color=INK,size=.28):
    reference=math_label('x',height=None)
    return math_label(expression,height=None).scale(size/reference.height).set_color(color)


class DivergenceMechanism(ThreeDScene):
    """Shared interface → eight cells → lower-corner volume refinement."""
    def play(self,*animations,**kwargs):
        from manim.animation.animation import prepare_animation
        animations=[prepare_animation(a) for a in animations]
        duration=kwargs.get('run_time',max(a.run_time for a in animations))
        kwargs['run_time']=max(1,round(duration*config.frame_rate))/config.frame_rate
        return super().play(*animations,**kwargs)

    def get_time_progression(self,run_time,description,n_iterations=None,override_skip_animations=False):
        if self.renderer.skip_animations and not override_skip_animations:
            return super().get_time_progression(run_time,description,n_iterations,override_skip_animations)
        count=max(1,round(run_time*config.frame_rate))
        return tqdm(np.arange(count)/config.frame_rate,desc=description,total=count,leave=False,
                    disable=config.progress_bar=='none',ascii=True)

    def world(self,p):return self.world_offset+self.display_scale*(np.asarray(p,dtype=float)-self.model_center)

    def overlay(self,text,x,y,size=24,color=INK):
        obj=Text(text,font='Arial',font_size=size,color=color).move_to([x,y,0])
        self.add_fixed_in_frame_mobjects(obj)
        return obj

    def fixed_formula(self,text,x,y,color=INK,size=.28):
        obj=formula(text,color,size).move_to([x,y,0])
        return self.checked_fixed(obj,text)

    def checked_fixed(self,obj,expression):
        """Fail on clipped fixed formulas; authors choose splits or placement."""
        left,right=float(obj.get_left()[0]),float(obj.get_right()[0])
        bottom,top=float(obj.get_bottom()[1]),float(obj.get_top()[1])
        half_width=float(config.frame_width)/2;half_height=float(config.frame_height)/2
        if not (-half_width<=left<=right<=half_width and -half_height<=bottom<=top<=half_height):
            raise ValueError(f'Fixed formula outside frame: {expression!r}; bounds={(left,right,bottom,top)}, frame={(-half_width,half_width,-half_height,half_height)}')
        self.add_fixed_in_frame_mobjects(obj);return obj

    def caption(self,first,second=''):
        self.remove(*self.caption_objects)
        self.caption_objects=[self.overlay(first,0,-3.12,25)]
        if second:self.caption_objects.append(self.overlay(second,0,-3.58,21,MUTED))

    def heading(self,text):
        if self.header:self.remove(self.header)
        self.header=self.overlay(text,0,3.62,23,MUTED)

    def world_label(self,text,position,color=INK,size=24):
        obj=Text(text,font='Arial',font_size=size,color=color).move_to(self.world(position))
        face_camera_label(obj,self.camera);return obj

    def wire(self,cell,color=EDGE,radius=.008):
        edges=[]
        for axis in range(3):
            other=[i for i in range(3) if i!=axis]
            for bits in product([0,1],repeat=2):
                a=np.array(cell.lower,dtype=float);b=a.copy();b[axis]=cell.upper[axis]
                for i,bit in zip(other,bits):a[i]=b[i]=(cell.lower,cell.upper)[bit][i]
                edges.append(tube(self.world(a),self.world(b),color,radius))
        return Group(*edges)

    def patch(self,face,color=GOLD,opacity=.22,lattice=False):
        p=face.corners();p0,p1,p2,p3=[self.world(v) for v in p]
        obj=OpenGLSurface(lambda u,v:p0+u*(p1-p0)+v*(p3-p0),u_range=[0,1],v_range=[0,1],
                          resolution=(2,2),color=color,opacity=opacity,depth_test=True,gloss=.05,shadow=.2)
        border=Group(*[tube(a,b,color,.011) for a,b in zip([p0,p1,p2,p3],[p1,p2,p3,p0])])
        if lattice:
            # A visible geometric lattice identifies the actual face without
            # a translucent depth-writing sheet hiding the field/normal shaft.
            lines=[]
            for q in [.25,.5,.75]:
                lines.append(tube(p0+q*(p1-p0),p3+q*(p2-p3),color,.004))
                lines.append(tube(p0+q*(p3-p0),p1+q*(p2-p1),color,.004))
            return Group(border,*lines)
        return Group(obj,border)

    def normal_arrow(self,face,color):
        return tube(self.world(face.center),self.world(face.center+face.normal),color,.022,arrow=True)

    def field_arrow(self,p):
        # One declared common scale. No per-vector normalization or clamp.
        return tube(self.world(p),self.world(np.asarray(p)+.4*field(p)),CYAN,.018,arrow=True)

    def hold_until(self,target):
        frames=round(target*config.frame_rate)-round(self.renderer.time*config.frame_rate)
        if frames>0:self.wait(frames/config.frame_rate,frozen_frame=False)
        elif frames<0:raise RuntimeError(f'Action exceeded cue by {-frames} frames')

    def beat(self,bid,operations):
        row=self.rows[bid]
        for index,operation,duration in operations:
            self.hold_until(row['cues'][index]['time']-self.focus_start)
            operation(duration)
        self.hold_until(row['end']-self.focus_start)

    def construct(self):
        if config.renderer!=RendererType.OPENGL:raise RuntimeError('This spatial mechanism requires OpenGL')
        manifest=json.loads(Path(os.environ['EXPLANATION_TIMELINE']).read_text(encoding='utf-8'))
        assert manifest.get('visual_iteration_only') is True
        assert all(c['timing_basis']=='authored_visual_timing' for r in manifest['beats'] for c in r['cues'])
        self.rows={r['id']:r for r in manifest['beats']}
        self.focus_start=self.rows['shared-face']['start']
        self.camera.background_color=BG;self.renderer.background_color=BG;config.background_color=BG
        self.camera.set_euler_angles(theta=-38*DEGREES,phi=65*DEGREES,gamma=0)
        self.camera.set_width(14.22222222);self.camera.focal_distance=1_000_000
        inverse_view=np.asarray(self.camera.inverse_rotation_matrix).T
        self.world_offset=inverse_view@np.array([-1.8,.30,0.])
        self.model_center=np.array([1.,.5,.5]);self.display_scale=2.45
        self.caption_objects=[];self.header=None
        self.run_mechanism()
        expected=round((self.rows['volume-sum']['end']-self.focus_start)*config.frame_rate)
        actual=round(self.renderer.time*config.frame_rate)
        assert actual==expected,(actual,expected)
        (Path(config.media_dir)/'focus-clock.json').write_text(json.dumps(dict(
            scope='three-beat mechanism only; earlier local-quotient and later smooth-boundary bridge not rendered',
            first='shared-face',last='volume-sum',source_start=self.focus_start,source_end=self.rows['volume-sum']['end'],
            expected_frames=expected,renderer_frames=actual,fps=config.frame_rate),indent=2),encoding='utf-8')

    def run_mechanism(self,stop_after=None):
        self.heading('One shared face, two signed accounts')
        self.overlay('Normalized field; arrows ×0.4',4.6,2.8,17,MUTED)
        field_definition=self.fixed_formula(r'F=(1+x^2,y,z)',4.5,2.27,CYAN,.23)
        A=Cell((0.,0.,0.),(1.,1.,1.),'A');B=Cell((1.,0.,0.),(2.,1.,1.),'B')
        self.A,self.B=A,B
        self.a_wire=self.wire(A,GREEN,.011)
        if not hasattr(self,"b_wire"):
            self.b_wire=self.wire(B,VIOLET,.013)
            self.b_name=self.world_label('B',B.center+[.08,-.30,-.05],VIOLET,29)
        self.add(self.b_wire,self.b_name)
        self.a_name=self.world_label('A',A.center+[.08,-.30,-.05],GREEN,29)
        self.caption('The same measuring cell B, restored to unit side length.',
                     'A stationary region in a field — not a moving parcel.')
        pair,_=interfaces([A,B]);self.fa,self.fb=pair[0]
        assert self.fa.flux()==2 and self.fb.flux()==-2
        self.shared=self.patch(self.fa,GOLD,lattice=True)
        self.f_arrow=self.field_arrow(self.fa.center)
        self.point=sphere(self.world(self.fa.center),CYAN,.055)
        self.nA=self.normal_arrow(self.fa,GREEN);self.nB=self.normal_arrow(self.fb,VIOLET)
        self.na_name=self.world_label('nA',self.fa.center+self.fa.normal+[0,.12,.12],GREEN,21)
        self.nb_name=self.world_label('nB',self.fb.center+self.fb.normal+[0,.12,.12],VIOLET,21)
        self.account=[]
        def neighbor(t):
            self.caption('The neighbor A shares exactly this face with B.',
                         'At each point of the interface, both cells use the same field.')
            self.play(FadeIn(self.a_wire),FadeIn(self.a_name),FadeIn(self.shared),
                      FadeIn(self.f_arrow),FadeIn(self.point),run_time=t)
        def normals(t):
            self.caption('Outward from A is the opposite direction to outward from B.',
                         'The two normals refer to one interface, not two displaced faces.')
            self.play(FadeIn(self.nA),FadeIn(self.nB),FadeIn(self.na_name),FadeIn(self.nb_name),
                      camera_turn(self.camera,theta=-52*DEGREES,phi=68*DEGREES),run_time=t)
        def records(t):
            self.caption('On this face x = 1, the normal component M is 2; area is 1.',
                         'The sign comes from the outward normal. Area stays positive.')
            self.account=[self.fixed_formula(r'\Phi_A=+2',4.5,1.2,GREEN,.33),
                          self.fixed_formula(r'\Phi_B=-2',4.5,.35,VIOLET,.33)]
            for obj in self.account:obj.set_opacity(0)
            self.play(*[obj.animate.set_opacity(1) for obj in self.account],run_time=t)
        def cancellation(t):
            self.caption('Adding the cells cancels the two signed interface terms.',
                         'The cyan field remains. This is accounting, not annihilation.')
            self.zero=self.fixed_formula(r'(+2)+(-2)=0',4.5,-.78,GOLD,.29)
            self.zero.set_opacity(0)
            self.play(self.zero.animate.set_opacity(1),Indicate(self.account[0],color=GOLD),
                      Indicate(self.account[1],color=GOLD),run_time=t)
        self.beat('shared-face',[(0,neighbor,2.2),(1,normals,3.),(2,records,1.6),(3,cancellation,2.)])
        if stop_after=="shared-face":return

        self.heading('Internal pairs cancel; the exterior survives')
        self.remove(*self.account,self.zero,self.nA,self.nB,self.na_name,self.nb_name)
        self.cell_wires=[self.a_wire,self.b_wire]
        self.other_cells=[c for c in partition(2) if not (np.allclose(c.lower,A.lower) or np.allclose(c.lower,B.lower))]
        self.all_inside,self.all_outer=interfaces(partition(2))
        def build_partition(t):
            self.caption('Widen the view; keep A and B and add six neighboring cells.',
                         'Eight actual cells form the larger combined region D.')
            self.remove(self.a_name,self.b_name)
            old_center=self.model_center.copy();new_center=np.ones(3);new_scale=1.85
            factor=new_scale/self.display_scale;shift=new_scale*(old_center-new_center)
            retained=[self.a_wire,self.b_wire,self.shared,self.f_arrow,self.point]
            self.play(*[obj.animate.scale(factor,about_point=self.world_offset).shift(shift) for obj in retained],run_time=t*.48)
            self.model_center=new_center;self.display_scale=new_scale
            self.other_wires=[self.wire(c,EDGE,.009) for c in self.other_cells]
            self.a_name=self.world_label('A',A.center+[.08,-.30,-.05],GREEN,29)
            self.b_name=self.world_label('B',B.center+[.08,-.30,-.05],VIOLET,29)
            self.play(*[FadeIn(w) for w in self.other_wires],FadeIn(self.a_name),FadeIn(self.b_name),run_time=t*.52)
            self.cell_wires+=self.other_wires
        def pair_all(t):
            self.remove(self.shared)
            self.caption('Each internal face appears twice with opposite outward normals.',
                         'Twelve shared interfaces: four in each coordinate direction.')
            self.family_records=[]
            for axis in range(3):
                family=[pair for pair in self.all_inside if pair[0].axis==axis]
                assert len(family)==4
                patches=Group(*[self.patch(pair[0],VIOLET,lattice=True) for pair in family])
                value=abs(family[0][0].flux())
                assert all(np.isclose(abs(pair[0].flux()),value) for pair in family)
                row=self.fixed_formula(rf'4\times(+{value:g}-{value:g})=0',4.5,1.2-axis*.86,VIOLET,.27)
                row.set_opacity(0);self.family_records.append(row)
                self.play(FadeIn(patches),row.animate.set_opacity(1),run_time=t/6)
                self.play(FadeOut(patches),run_time=t/6)
        def outside(t):
            self.remove(*self.family_records)
            whole=Cell((0.,0.,0.),(2.,2.,2.),'D')
            self.outer_boundary=self.wire(whole,GOLD,.016);self.add(self.outer_boundary)
            self.exterior_rows=[]
            expressions=[r'(-1)\cdot4+5\cdot4=16',r'0\cdot4+2\cdot4=8',r'0\cdot4+2\cdot4=8']
            for axis in range(3):
                faces=[f for f in whole.faces() if f.axis==axis]
                expected=[16,8,8][axis];assert np.isclose(sum(f.flux() for f in faces),expected)
                self.caption(f'The two {"xyz"[axis]} faces: signed normal components × positive area.',
                             ['−1 × 4 + 5 × 4 = 16','0 × 4 + 2 × 4 = 8','0 × 4 + 2 × 4 = 8'][axis])
                patches=Group(*[self.patch(f,GOLD,lattice=True) for f in faces])
                row=self.fixed_formula(expressions[axis],4.45,1.18-axis*.82,GOLD,.235)
                row.set_opacity(0);self.exterior_rows.append(row)
                self.play(FadeIn(patches),row.animate.set_opacity(1),run_time=(t-1.3)/6)
                self.play(FadeOut(patches),run_time=(t-1.3)/6)
            self.caption('The outside contributions add to 16 + 8 + 8 = 32.',
                         'The outer boundary stays; every internal interface has canceled.')
            self.exact=self.fixed_formula(r'\Phi_{\rm outside}=16+8+8=32',4.3,.8,GOLD,.205)
            self.exact.set_opacity(0)
            self.play(*[FadeOut(r) for r in self.exterior_rows],self.exact.animate.set_opacity(1),
                      *[w.animate.set_opacity(.36) for w in self.cell_wires],run_time=1.3)
        self.beat('partition-cancellation',[(0,build_partition,3.),(1,pair_all,8.),(2,outside,8.5)])

        self.heading('Local samples approach the exact boundary total')
        self.remove(self.a_name,self.b_name,self.shared)
        for w in self.cell_wires:w.set_opacity(.42)
        self.caption('Now sample divergence at each lower corner.',
                     'The finite-cell product is an approximation, not the exact cell flux.')
        self.sample_dots=Group(*[sphere(self.world(c.lower),GREEN,.055) for c in partition(2)])
        self.sample_label=self.overlay('lower-corner samples',4.5,-.12,21,GREEN)
        self.div_definition=self.fixed_formula(r'\nabla\cdot F=2x+2',4.5,1.6,GREEN,.23)
        self.sample_value=None;self.grid_additions=[];self.weight_tags=[];self.layer_ui=[]
        def corners(t):
            self.caption('One actual cell: divergence at its lower corner is 2.',
                         'Its volume is 1, so this sampled contribution is 2 × 1 = 2.')
            focus=self.wire(A,GREEN,.020)
            self.single_product=self.fixed_formula(r'2\times1=2',4.5,-.95,GREEN,.29)
            self.single_product.set_opacity(0)
            self.play(FadeIn(self.sample_dots),FadeIn(focus),self.single_product.animate.set_opacity(1),run_time=t*.6)
            self.play(FadeOut(focus),run_time=t*.4)
        def volume_record(n,expression):
            evidence=refinement_record(n)
            if self.sample_value:self.remove(self.sample_value)
            rows=expression if isinstance(expression,tuple) else (expression,)
            self.sample_value=Group(*[formula(text,GREEN,.205).move_to([4.3,-.85-.72*i,0]) for i,text in enumerate(rows)])
            self.add_fixed_in_frame_mobjects(self.sample_value)
            return evidence
        def coarse(t):
            self.remove(self.single_product,self.sample_label)
            self.caption('Collect all eight actual contributions, each sample times volume.',
                         'Four cells contribute 2 × 1; four contribute 4 × 1.')
            destinations=[]
            for i,cell in enumerate(partition(2)):
                value=2*cell.lower[0]+2;color=GREEN if cell.lower[0]==0 else VIOLET
                tag=formula(rf'{value:g}\cdot1',color,.17).move_to(self.world(cell.center))
                face_camera_label(tag,self.camera);self.add(tag);self.weight_tags.append(tag)
                dest=formula(rf'{value:g}\cdot1',color,.23).move_to([3.35+2.05*(i//4),-.35-.53*(i%4),0])
                dest.fix_in_frame();destinations.append(dest)
                self.play(TransformFromCopy(tag,dest),run_time=(t-1.2)/8)
            self.play(*[FadeOut(d) for d in destinations],run_time=.5)
            self.caption('4 × (2 × 1) + 4 × (4 × 1) = 24.',
                         'The coarse sampled sum differs from exact boundary flux 32.')
            volume_record(2,r'4(2\cdot1)+4(4\cdot1)=24');self.sample_value.set_opacity(0)
            self.play(self.sample_value.animate.set_opacity(1),run_time=.7)
        def wire_grid_additions(n):
            grid=[];coords=np.linspace(0,2,n+1)
            for axis in range(3):
                free=[i for i in range(3) if i!=axis]
                for iu,iv in product(range(n+1),repeat=2):
                    if iu%2==0 and iv%2==0:continue
                    u,v=coords[iu],coords[iv]
                    a=np.zeros(3);b=np.zeros(3);b[axis]=2
                    a[free]=b[free]=[u,v]
                    grid.append(tube(self.world(a),self.world(b),EDGE,.006))
            return Group(*grid)
        def refinement(t):
            self.remove(self.sample_dots,*self.weight_tags)
            for n in [4,8]:
                if self.sample_value:self.remove(self.sample_value)
                self.remove(*self.layer_ui);self.layer_ui=[]
                new_grid=wire_grid_additions(n);self.grid_additions.append(new_grid)
                evidence=refinement_record(n);volume=(2/n)**3;per_layer=n*n
                self.caption(f'Subdivide inside the same boundary: {n**3} cells, volume {volume:g} each.',
                             'Keep the same lower-corner sampling rule.')
                self.play(FadeIn(new_grid),run_time=t/8)
                values=[2*(2*i/n)+2 for i in range(n)]
                assert np.isclose(per_layer*volume*sum(values),evidence['lower_corner_sum'])
                first_example=self.fixed_formula(rf'{per_layer}\cdot\frac{{1}}{{{round(1/volume)}}}\cdot2={per_layer*volume*2:g}',4.3,-.66,GREEN,.20)
                self.layer_ui.append(first_example)
                collected=[]
                for first in range(0,len(values),4):
                    parts=[]
                    if first:parts.append(formula('+',MUTED,.20))
                    for i in range(first,min(first+4,len(values))):
                        if i>first:parts.append(formula('+',MUTED,.20))
                        term=formula(f'{per_layer*volume*values[i]:g}',GREEN,.20)
                        term.set_opacity(.18);collected.append(term);parts.append(term)
                    row=Group(*parts).arrange(RIGHT,buff=.13).move_to([4.4,-1.32-.66*(first//4),0])
                    assert row.width<4.8,row.width
                    self.add_fixed_in_frame_mobjects(row);self.layer_ui.append(row)
                self.caption(f'{per_layer} cells per x layer, each of volume {volume:g}.',
                             'Keep each weighted layer total as the corresponding layer is highlighted.')
                # Equal x layers contain identical counts and volumes. Their
                # weighted sums are a genuine aggregation of every cell.
                for i,value in enumerate(values):
                    layer=Cell((2*i/n,0.,0.),(2*(i+1)/n,2.,2.),f'layer-{i}')
                    highlight=self.wire(layer,GREEN,.014)
                    # The first layer is a readable worked example; later
                    # layers repeat it while their records remain inspectable.
                    dwell=t/4*.43 if i==0 else t/4*.57/(n-1)
                    self.play(FadeIn(highlight),collected[i].animate.set_opacity(1),run_time=dwell*.55)
                    self.play(FadeOut(highlight),run_time=dwell*.45)
                self.caption(f'{n**3} cells: sampled total {evidence["lower_corner_sum"]:g}, exact boundary total 32.',
                             'Same lower-corner rule. Refinement reduces the discrepancy.')
                self.wait(t/8,frozen_frame=False)
        def limit(t):
            self.caption('As cell size tends to zero, the volume sum approaches 32.',
                         'Finite samples stay approximate; the equality belongs to the limit.')
            self.remove(self.sample_value,*self.layer_ui)
            final=self.fixed_formula(r'\sum (\nabla\cdot F)\,\Delta V\ \longrightarrow\ 32',4.4,-1.35,GREEN,.205)
            final.set_opacity(0);self.play(final.animate.set_opacity(1),run_time=t)
        self.beat('volume-sum',[(0,corners,2.5),(1,coarse,6.),(2,refinement,14.),(3,limit,1.5)])
