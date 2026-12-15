"""Opening local-flux construction; joins the retained cell to the mechanism."""
from lesson import *


class OpeningMixin:
    def opening(self):
        self.model_center=np.array([1.,0.,0.]);self.display_scale=1.8
        self.heading('Can the interior predict the net outward boundary flux?')
        center=np.array([1.,0.,0.]);radius=1.35
        shell=sphere_grid(radius,center,self.world,bands=6,longitudes=12)
        samples=[center+radius*sphere_point(1.,mu,phi) for mu in [-.5,.2,.65] for phi in np.arange(6)*np.pi/3]
        arrows=Group(*[tube(self.world(p),self.world(p+.25*field(p)),CYAN,.018,arrow=True) for p in samples])
        # Common field scale .25; these anchored arrows never masquerade as
        # trajectories or per-arrow normalized direction symbols.
        self.add(shell)
        self.caption('A field gives a vector at each fixed position.',
                     'These arrows are values, not particle paths. Field arrows share scale ×0.25.')
        self.region_label=self.world_label('D',center,INK,30)
        self.boundary_label=self.world_label('S',center+np.array([-.3,-1.,.75]),GOLD,29)
        def values(t):self.play(FadeIn(arrows),FadeIn(self.region_label),FadeIn(self.boundary_label),run_time=t)
        def closed(t):
            self.caption('S is the entire closed boundary: front, back, and every side.',
                         'Outward flux means signed passage through that complete boundary.')
            self.play(camera_turn(self.camera,theta=-38*DEGREES,phi=65*DEGREES),run_time=t)
        self.beat('enclosed-question',[(0,values,3.),(1,closed,4.)])

        self.heading('Area stays positive; the normal chooses orientation')
        self.remove(arrows,self.region_label,self.boundary_label)
        p=center+np.array([0.,-radius,0.]);normal=np.array([0.,-1.,0.])
        # A visible flat test patch tangent to the curved boundary. Its product
        # is exact for a constant test vector; generic curved flux is approximate.
        patch=lattice(lambda u,v:p+np.array([.65*(u-.5),0.,.65*(v-.5)]),self.world,lines=4,color=GOLD)
        normal_obj=tube(self.world(p),self.world(p+normal),VIOLET,.023,arrow=True)
        point=sphere(self.world(p),GOLD,.05)
        def area(t):
            self.caption('Select a small boundary patch. Its area ΔA is positive.',
                         'The flat tangent patch is our local approximation to the curved surface.')
            self.area_label=self.fixed_formula(r'\Delta A>0',4.4,1.65,GOLD,.3)
            self.play(FadeIn(patch),FadeIn(point),
                      *[curve.animate.set_stroke(opacity=.28).set_fill(opacity=0) for curve in shell],run_time=t)
        def outward(t):
            self.caption('The outward unit normal n is perpendicular to the patch.',
                         'Its length is one; it encodes orientation, not area.')
            self.normal_label=self.fixed_formula(r'\|n\|=1',4.4,.55,VIOLET,.3)
            self.play(FadeIn(normal_obj),run_time=t)
        def reverse(t):
            nonlocal normal_obj
            inward=tube(self.world(p),self.world(p-normal),VIOLET,.023,arrow=True)
            fresh_outward=tube(self.world(p),self.world(p+normal),VIOLET,.023,arrow=True)
            self.caption('Reversing n reverses the sign convention; it does not make area negative.',
                         'Return to the outward convention for the closed boundary.')
            self.play(ReplacementTransform(normal_obj,inward),run_time=t*.45)
            self.play(ReplacementTransform(inward,fresh_outward),run_time=t*.55)
            normal_obj=fresh_outward
        self.beat('outward-patch',[(0,area,2.5),(1,outward,3.),(2,reverse,4.)])

        self.heading('Only the normal component contributes')
        self.remove(self.normal_label)
        self.test_scale=self.overlay('Test vector and projection arrows ×0.65',4.4,1.05,17,MUTED)
        self.test_arrow=None;self.projection_arrow=None;self.value_formula=None
        def test(vector,caption,expression,t):
            self.caption('Turn the test vector; read its normal component after it settles.',
                         'Keep the same outward normal and positive patch area.')
            arrow=tube(self.world(p),self.world(p+.65*np.array(vector)),CYAN,.021,arrow=True)
            component=float(np.dot(vector,normal))
            projection=tube(self.world(p),self.world(p+.65*component*normal),GREEN,.014,arrow=True) if component else sphere(self.world(p),GREEN,.055)
            if self.value_formula:self.remove(self.value_formula)
            if self.test_arrow:self.play(ReplacementTransform(self.test_arrow,arrow),ReplacementTransform(self.projection_arrow,projection),run_time=t*.65)
            else:self.play(FadeIn(arrow),FadeIn(projection),run_time=t*.65)
            self.value_formula=self.fixed_formula(expression,4.4,.3,GREEN,.29)
            self.caption(caption,'A constant test vector on the flat patch; keep its positive area fixed.')
            self.wait(t*.35,frozen_frame=False)
            self.test_arrow=arrow;self.projection_arrow=projection
        def outward_test(t):test([.8,-1.,.35],'An outward component contributes positively.',r'F\cdot n=+1',t)
        def tangent_test(t):test([1.,0.,.35],'A tangent vector has zero normal component.',r'F\cdot n=0',t)
        def inward_test(t):test([.8,1.,.35],'An inward component contributes negatively.',r'F\cdot n=-1',t)
        def product_rule(t):
            self.caption('Signed flux is normal component times positive area.',
                         'For a small curved patch with varying F or n, this is an approximation.')
            self.patch_flux=self.fixed_formula(r'\Delta\Phi\approx(F\cdot n)\Delta A',4.35,-.85,INK,.24)
            self.patch_flux.set_opacity(0);self.play(self.patch_flux.animate.set_opacity(1),run_time=t)
        self.beat('signed-flux',[(0,outward_test,3.),(1,tangent_test,2.5),(2,inward_test,2.5),(3,product_rule,3.)])

        self.reset_stage();self.heading('Measure a fixed box: all six faces count')
        self.camera.set_euler_angles(theta=-38*DEGREES,phi=65*DEGREES,gamma=0)
        self.world_offset=np.asarray(self.camera.inverse_rotation_matrix).T@np.array([-1.8,.30,0.])
        self.model_center=np.array([1.,.5,.5]);self.display_scale=1.85
        self.current_cell=local_cell(1.);self.b_wire=self.wire(self.current_cell,VIOLET,.013)
        self.b_name=self.world_label('B',self.current_cell.center+[.08,-.3,-.05],VIOLET,29)
        self.add(self.b_wire,self.b_name)
        self.cell_normals=Group(*[self.normal_arrow(f,GOLD) for f in self.current_cell.faces()])
        self.caption('Replace the curved patch by a stationary coordinate box B.',
                     'For the worked construction, all three positive side lengths will be h.')
        def six(t):self.play(FadeIn(self.cell_normals),run_time=t)
        def opposite(t):
            self.caption('The left and right x faces have opposite outward normals.',
                         'Their areas are both h²; the volume is h³.')
            self.remove(self.cell_normals)
            self.xnormals=Group(self.cell_normals[0],self.cell_normals[1]);self.add(self.xnormals)
            factor=2.45/self.display_scale;self.display_scale=2.45
            name=self.world_label('B',self.current_cell.center+[.08,-.3,-.05],VIOLET,29)
            # Reframe the entire remaining world uniformly after the tall six-
            # normal envelope is gone; the normals remain true unit vectors.
            self.play(self.b_wire.animate.scale(factor,about_point=self.world_offset),
                      self.xnormals.animate.scale(factor,about_point=self.world_offset),
                      ReplacementTransform(self.b_name,name),run_time=t)
            self.b_name=name
        def volume(t):
            self.volume_label=self.fixed_formula(r'\Delta V=h\cdot h\cdot h=h^3',4.35,1.4,VIOLET,.25)
            self.face_area_label=self.fixed_formula(r'\Delta A=h^2',4.35,.25,GOLD,.28)
            self.caption('The volume is a product of three positive lengths.',
                         'This is a measuring region, not a particle or a deforming material parcel.')
            self.play(Indicate(self.b_wire,color=VIOLET),run_time=t)
        self.beat('measuring-cell',[(0,six,3.),(1,opposite,3.),(2,volume,3.)])

        self.heading('More x flow leaves than enters — without a radial source picture')
        self.remove(self.volume_label,self.face_area_label)
        self.local_ui=[];self.face_vectors=Group();self.face_patches=Group()
        def field_definition(t):
            self.field_label=Group(formula(r'F=(M,N,P)',CYAN,.205).move_to([4.3,2.5,0]),
                                   formula(r'=(1+x^2,y,z)',CYAN,.205).move_to([4.3,1.92,0]))
            self.checked_fixed(self.field_label,'two-line field/component definition')
            self.m_label=self.fixed_formula(r'M(x)=1+x^2',4.35,1.15,CYAN,.27)
            self.caption('Use normalized coordinates and the field F = (1 + x², y, z).',
                         'Highlight its x component M; the full vector also has y and z components.')
            self.play(Indicate(self.m_label,color=CYAN),run_time=t)
        def face_vectors(t):
            faces=[f for f in self.current_cell.faces() if f.axis==0]
            vectors=[]
            for f in faces:
                p=f.center;vectors.append(tube(self.world(p),self.world(p+.25*np.array([1+p[0]**2,0,0])),CYAN,.018,arrow=True))
            self.face_vectors=Group(*vectors);self.face_patches=Group(*[self.patch(f,GOLD,lattice=True) for f in faces])
            self.caption('Both x components point right; their shared visual scale is ×0.25.',
                         'The left outward normal points left, so that face contributes negatively.')
            self.play(FadeIn(self.face_vectors),FadeIn(self.face_patches),run_time=t)
        def signs(t):
            self.sign_record=Group(formula(r'\Phi_x=-M(x)h^2',GOLD,.205).move_to([4.3,.05,0]),
                                   formula(r'{}+M(x+h)h^2',GOLD,.205).move_to([4.3,-.6,0]))
            self.checked_fixed(self.sign_record,'two-line signed x-face contributions')
            self.sign_record.set_opacity(0)
            self.caption('For this field, M is constant across each x face: these products are exact.',
                         'The minus sign comes from the left normal, never from a negative area.')
            self.play(self.sign_record.animate.set_opacity(1),run_time=t)
        def difference(t):
            self.difference_record=self.fixed_formula(r'\Phi_x=[M(x+h)-M(x)]h^2',4.15,-1.55,GOLD,.205)
            self.difference_record.set_opacity(0)
            self.caption('Subtract entry from exit while both physical components stay visible.',
                         'At the selected corner x = 1, this difference will become a derivative.')
            self.play(self.difference_record.animate.set_opacity(1),run_time=t)
        self.beat('opposite-faces',[(0,field_definition,3.),(1,face_vectors,4.),(2,signs,4.),(3,difference,3.)])

        self.heading('Divide by volume, then shrink the measuring box')
        self.remove(self.sign_record,self.difference_record)
        def quotient(t):
            self.quotient_record=self.fixed_formula(r'\frac{\Phi_x}{h^3}=\frac{[M(x+h)-M(x)]h^2}{h^3}',4.3,.25,GOLD,.18)
            self.quotient_simplified=self.fixed_formula(r'=\frac{M(x+h)-M(x)}{h}',4.3,-.8,GOLD,.24)
            self.quotient_simplified.set_opacity(0)
            self.caption('Flux per volume cancels the matching positive area factor.',
                         'This quotient uses only the selected x pair, not the total divergence.')
            self.play(self.quotient_simplified.animate.set_opacity(1),run_time=t)
        self.quotient_value=None
        def resize_cell(h,t):
            new_cell=local_cell(h);new_wire=self.wire(new_cell,VIOLET,.013)
            new_faces=[f for f in new_cell.faces() if f.axis==0]
            new_normals=Group(*[self.normal_arrow(f,GOLD) for f in new_faces])
            new_patches=Group(*[self.patch(f,GOLD,lattice=True) for f in new_faces])
            new_vectors=Group(*[tube(self.world(f.center),self.world(f.center+.25*np.array([1+f.center[0]**2,0,0])),CYAN,.018,arrow=True) for f in new_faces])
            name=self.world_label('B',new_cell.center+[.08,-.3,-.05],VIOLET,29)
            if self.quotient_value:self.remove(self.quotient_value)
            self.remove(self.face_vectors)
            # During a change of measuring size, suppress exact value claims
            # and nonlinear field-arrow interpolation. The cube/face centers
            # interpolate linearly; exact arrows and values return at rest.
            self.play(ReplacementTransform(self.b_wire,new_wire),ReplacementTransform(self.xnormals,new_normals),
                      ReplacementTransform(self.face_patches,new_patches),ReplacementTransform(self.b_name,name),run_time=t*.65)
            self.add(new_vectors)
            self.quotient_value=self.fixed_formula(rf'h={h:g}:\quad\Phi_x/h^3={2+h:g}',4.3,-1.8,GREEN,.23)
            self.wait(t*.35,frozen_frame=False)
            self.b_wire=new_wire;self.b_name=name;self.xnormals=new_normals;self.face_vectors=new_vectors;self.face_patches=new_patches;self.current_cell=new_cell
        def finite(t):
            self.caption('For M = 1 + x² at x = 1, the finite quotient is exactly 2 + h.',
                         'At h = 0.8 it is 2.8; the limiting derivative is 2.')
            resize_cell(.8,t)
        def shrink(t):
            self.caption('Shrink the same box at the same fixed corner x = 1.',
                         'Read the settled endpoints: 2.4, 2.2, 2.1 — approaching 2.')
            for h in [.4,.2,.1]:resize_cell(h,t/3)
        def derivative(t):
            self.remove(self.quotient_record,self.quotient_simplified)
            self.derivative_limit=self.fixed_formula(r'\lim_{h\to0}\Phi_x/h^3=M_x=2',4.3,.0,INK,.23)
            self.derivative_limit.set_opacity(0)
            self.caption('The x contribution tends to the partial derivative Mx = 2.',
                         'Our drawn box is still finite. The equality to the derivative is a limit.')
            self.play(self.derivative_limit.animate.set_opacity(1),run_time=t)
        self.beat('local-quotient',[(0,quotient,4.),(1,finite,3.),(2,shrink,8.),(3,derivative,4.)])

        self.heading('Add the other two face pairs')
        self.remove(self.derivative_limit,self.quotient_value,self.xnormals,self.face_patches,self.face_vectors)
        # Explicit restoration is a new finite measuring box at the same
        # corner, not a reversed physical trajectory.
        self.caption('Restore the same measuring box B to h = 1 for a readable view.',
                     'This is a change of measurement scale, not physical backward flow.')
        restored=local_cell(1.);wire=self.wire(restored,VIOLET,.013);name=self.world_label('B',restored.center+[.08,-.3,-.05],VIOLET,29)
        self.play(ReplacementTransform(self.b_wire,wire),ReplacementTransform(self.b_name,name),run_time=.5)
        self.b_wire=wire;self.b_name=name;self.current_cell=restored
        self.pair_rows=[]
        def pair(axis,t):
            faces=[f for f in restored.faces() if f.axis==axis]
            patches=Group(*[self.patch(f,GOLD,lattice=True) for f in faces])
            text=[r'\Phi_y/h^3\ \longrightarrow\ N_y=1',r'\Phi_z/h^3\ \longrightarrow\ P_z=1'][axis-1]
            row=self.fixed_formula(text,4.3,.5-(axis-1)*.9,GREEN,.23);self.pair_rows.append(row)
            self.caption(f'The {"yz"[axis-1]} pair repeats the same outward-minus-inward calculation.',
                         'Positive face area cancels against volume before taking the local limit.')
            self.play(FadeIn(patches),run_time=t*.55);self.play(FadeOut(patches),run_time=t*.45)
        def all_pairs(t):
            self.caption('Add all three limiting face-pair contributions: 2 + 1 + 1 = 4.',
                         'For F = (1 + x², y, z), the general local sum is 2x + 2.')
            self.total_local=self.fixed_formula(r'2+1+1=4',4.3,-1.35,INK,.29)
            self.total_local.set_opacity(0);self.play(self.total_local.animate.set_opacity(1),run_time=t)
        def name_divergence(t):
            self.remove(*self.pair_rows,self.total_local,self.m_label)
            self.div_label=Group(formula(r'\nabla\cdot F=M_x+N_y+P_z',GREEN,.2).move_to([4.3,.25,0]),
                                 formula(r'=2x+2',GREEN,.2).move_to([4.3,-.55,0]))
            self.checked_fixed(self.div_label,'two-line divergence definition')
            self.caption('This scalar is divergence: net outward flux per volume in the local limit.',
                         'At our selected corner x = 1, divergence is 4, not the x-only value 2.')
            self.play(Indicate(self.div_label,color=GREEN),run_time=t)
        self.beat('three-pairs',[(0,lambda t:pair(1,t),3.),(1,lambda t:pair(2,t),3.),(2,all_pairs,3.),(3,name_divergence,3.)])

        self.heading('What the scalar means — and what it does not')
        def scalar(t):
            samples=[[1.2,.2,.2],[1.35,.7,.35],[1.5,.3,.7]]
            self.meaning_arrows=Group(*[tube(self.world(p),self.world(np.array(p)+.25*field(p)),CYAN,.018,arrow=True) for p in samples])
            self.caption('The arrows are the field; divergence is a scalar derived from nearby values.',
                         'Actual field samples use scale ×0.25; positive divergence need not look radial.')
            self.play(FadeIn(self.meaning_arrows),Indicate(self.div_label,color=GREEN),run_time=t)
        def units(t):
            self.caption('If F is velocity, divergence has units of inverse time.',
                         'It is the instantaneous fractional expansion rate of a tiny material volume.')
            self.units_label=self.fixed_formula(r'[\nabla\cdot v]=T^{-1}',4.3,-1.5,INK,.25)
            self.units_label.set_opacity(0);self.play(self.units_label.animate.set_opacity(1),run_time=t)
        def qualification(t):
            self.caption('Velocity divergence alone is not a claim of mass creation.',
                         'Density change and storage belong in a separate mass-balance statement.')
            self.play(Indicate(self.b_wire,color=VIOLET),run_time=t)
        self.beat('meaning-and-units',[(0,scalar,3.),(1,units,3.),(2,qualification,3.)])
        # The same B wire and name survive into the shared-face sequence.
        retained=[self.b_wire,self.b_name]
        for obj in list(self.mobjects):
            if obj not in retained:self.remove(obj)
        self.caption_objects=[];self.header=None
