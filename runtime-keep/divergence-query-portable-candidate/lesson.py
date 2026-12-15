"""Remaining original lesson, isolated while the mechanism study is reviewed.

BoundaryFocus is an authored native focus, not a claim of full-film integration.
"""
from scene import *
from lesson_parts import (lattice,graph_geometry,tangent_staircase,
    sphere_point,sphere_grid,radial_sphere_geometry)
from model import tilted_patch,sphere_patches,local_cell


class BoundaryFocus(DivergenceMechanism):
    def reset_stage(self):
        self.clear();self.caption_objects=[];self.header=None

    def init_lesson(self,start):
        if config.renderer!=RendererType.OPENGL:raise RuntimeError('OpenGL required')
        manifest=json.loads(Path(os.environ['EXPLANATION_TIMELINE']).read_text(encoding='utf-8'))
        assert manifest.get('visual_iteration_only') is True
        assert all(c['timing_basis']=='authored_visual_timing' for r in manifest['beats'] for c in r['cues'])
        self.rows={r['id']:r for r in manifest['beats']};self.focus_start=start
        self.camera.background_color=BG;self.renderer.background_color=BG;config.background_color=BG
        self.camera.set_euler_angles(theta=-52*DEGREES,phi=68*DEGREES,gamma=0)
        self.camera.set_width(14.22222222);self.camera.focal_distance=1_000_000
        self.world_offset=np.asarray(self.camera.inverse_rotation_matrix).T@np.array([-1.65,.2,0.])
        self.model_center=np.array([.5,.5,1.4]);self.display_scale=3.2
        self.caption_objects=[];self.header=None

    def finish_clock(self,first,last):
        expected=round((self.rows[last]['end']-self.focus_start)*config.frame_rate)
        actual=round(self.renderer.time*config.frame_rate);assert actual==expected,(actual,expected)
        (Path(config.media_dir)/'focus-clock.json').write_text(json.dumps(dict(
            scope=('full silent lesson; whole-file visual review pending' if first=='enclosed-question' and last=='reconstruct-and-limits'
                   else 'bounded silent focus; full-film integration review remains separate'),
            first=first,last=last,source_start=self.focus_start,source_end=self.rows[last]['end'],
            expected_frames=expected,renderer_frames=actual,fps=config.frame_rate),indent=2),encoding='utf-8')

    def construct(self):
        manifest=json.loads(Path(os.environ['EXPLANATION_TIMELINE']).read_text(encoding='utf-8'))
        self.init_lesson(next(row['start'] for row in manifest['beats'] if row['id']=='smooth-boundary'))
        self.boundary_bridge();self.theorem();self.radial_example();self.sphere_surface();self.sphere_volume();self.reconstruct()
        self.finish_clock('smooth-boundary','reconstruct-and-limits')

    def boundary_bridge(self):
        self.reset_stage();self.heading('From coordinate faces to a tilted boundary patch')
        # Same inspection framing in the isolated focus and the full lesson.
        self.world_offset=np.asarray(self.camera.inverse_rotation_matrix).T@np.array([-1.65,.2,0.])
        self.model_center=np.array([.5,.5,1.4]);self.display_scale=3.2
        self.overlay('Geometric proof outline',4.4,2.8,18,MUTED)
        self.caption('A finite staircase is not the smooth boundary.',
                     'Inspect a local tangent patch; coordinate faces approximate its orientation.')
        plane=lambda u,v:np.array([u,v,1+.3*u+.5*v])
        self.tangent=lattice(plane,self.world,lines=5,color=INK)
        self.steps,self.step_area=tangent_staircase(2,self.world)
        self.add(self.tangent,*self.steps)
        # Every displayed component is area times signed unit normal. The
        # common 0.8 world scale applies to all these area-vector arrows.
        anchor=np.array([.5,.5,1.42]);vector_scale=.8
        self.area_anchor=anchor
        _,target,components=tilted_patch()
        self.area_target=target
        self.normal_sum=tube(self.world(anchor),self.world(anchor+vector_scale*target),INK,.016,arrow=True)
        self.target_label=self.world_label('A n',anchor+vector_scale*target+[-.05,-.1,.06],INK,20)
        self.stair_sum=None;self.component_arrows=[];self.area_rows=[]
        def finite(t):
            self.play(*[Indicate(g,color=GOLD) for g in self.steps],run_time=t)
        def weights(t):
            self.caption('Add area-weighted normals, not unweighted unit arrows.',
                         'eₓ, eᵧ, e_z are positive coordinate unit vectors; Aₓ, Aᵧ, A_z are positive family areas.')
            start=anchor.copy()
            for axis,color in enumerate([GREEN,VIOLET,GOLD]):
                component=np.eye(3)[axis]*self.step_area[axis]
                arrow=tube(self.world(start),self.world(start+vector_scale*component),color,.02,arrow=True)
                row=self.fixed_formula([r'A_x(-e_x)',r'A_y(-e_y)',r'A_z e_z'][axis],4.4,1.7-.75*axis,color,.25)
                row.set_opacity(0);self.area_rows.append(row);self.component_arrows.append(arrow)
                self.play(FadeIn(arrow),row.animate.set_opacity(1),Indicate(self.steps[axis],color=color),run_time=t/3)
                start+=vector_scale*component
            self.stair_sum=tube(self.world(anchor),self.world(anchor+vector_scale*self.step_area),CYAN,.018,arrow=True)
            self.add(self.stair_sum,self.normal_sum,self.target_label)
        def refine(t):
            self.caption('Refine the coordinate faces: their weighted sum approaches A n.',
                         'The cyan finite sum and white target still differ; no finite equality is claimed.')
            self.remove(*self.component_arrows,*self.area_rows)
            self.area_relation=self.fixed_formula(r'\sum_j A_j n_j\ \longrightarrow\ A n',4.3,.8,INK,.22)
            for n in [4,8]:
                new,area=tangent_staircase(n,self.world)
                arrow=tube(self.world(anchor),self.world(anchor+vector_scale*area),CYAN,.018,arrow=True)
                self.play(*[ReplacementTransform(old,fresh) for old,fresh in zip(self.steps,new)],
                          ReplacementTransform(self.stair_sum,arrow),run_time=t/2)
                self.steps=new;self.stair_sum=arrow
        def local_limit(t):
            self.caption('On a sufficiently small smooth patch, F and n vary little.',
                         'Then the area-vector relation carries the local flux; the exact theorem uses a limit.')
            self.remove(self.area_relation)
            self.local_flux=self.fixed_formula(r'\sum_j F(p)\cdot(A_j n_j)\ \longrightarrow\ F(p)\cdot(A n)',4.25,.55,CYAN,.145)
            curve=graph_geometry(1.,self.world,MUTED)
            # A curved patch is shown with its tangent approximation; the
            # differing heights remain visible before the patch shrinks.
            self.play(FadeIn(curve),run_time=t*.4)
            small_curve=graph_geometry(.4,self.world,MUTED)
            small_plane=lattice(lambda u,v:plane(.4*u,.4*v),self.world,lines=5,color=INK)
            local_vector=tube(self.world([0,0,1]),self.world([.4,0,1.4]),CYAN,.018,arrow=True)
            # Recompute the graph on the smaller domain, not a uniform visual
            # shrink: curvature departure is O(h²), tangent size is O(h).
            self.play(ReplacementTransform(curve,small_curve),ReplacementTransform(self.tangent,small_plane),
                      *[FadeOut(g) for g in self.steps],FadeOut(self.stair_sum),FadeOut(self.normal_sum),
                      FadeOut(self.target_label),FadeIn(local_vector),run_time=t*.6)
            self.curve=small_curve;self.tangent=small_plane
        self.beat('smooth-boundary',[(0,finite,2.),(1,weights,4.5),(2,refine,5.),(3,local_limit,4.)])

    def theorem(self):
        self.reset_stage();self.heading('Local contributions and the complete boundary')
        self.model_center=np.ones(3);self.display_scale=1.8
        self.theorem_cube=self.wire(Cell((0,0,0),(2,2,2),'D'),GOLD,.016)
        cells=partition(2);self.theorem_cells=Group(*[self.wire(c,EDGE,.007) for c in cells]);self.add(self.theorem_cube,self.theorem_cells)
        self.caption('For a closed piecewise-smooth boundary S of D, oriented outward,',
                     'and a continuously differentiable field on a neighborhood of D:')
        def volume(t):
            samples=Group(*[sphere(self.world(c.lower),GREEN,.055) for c in cells])
            self.volume_side=self.fixed_formula(r'\iiint_D \nabla\cdot F\,dV',4.4,1.35,GREEN,.26)
            self.volume_side.set_opacity(0)
            self.play(FadeIn(samples),self.volume_side.animate.set_opacity(1),run_time=t)
            self.theorem_samples=samples
        def surface(t):
            self.surface_side=self.fixed_formula(r'\iint_S F\cdot n\,dS',4.4,-.55,GOLD,.26)
            self.surface_side.set_opacity(0)
            self.play(Indicate(self.theorem_cube,color=GOLD),self.surface_side.animate.set_opacity(1),run_time=t)
        def equality(t):
            self.equal=self.fixed_formula('=',4.4,.4,INK,.35);self.equal.set_opacity(0)
            self.caption('Every interior interface cancels; the limiting local sum remains.',
                         'The divergence theorem relates the entire volume to its entire outward boundary.')
            self.play(self.equal.animate.set_opacity(1),run_time=t)
        self.beat('theorem',[(0,volume,2.5),(1,surface,2.5),(2,equality,2.)])

    def radial_example(self):
        self.reset_stage();self.heading('An exact check: a radial field on a sphere')
        self.model_center=np.zeros(3);self.display_scale=1.7;self.radius=1.3
        self.sphere_meshes,self.sphere_records=radial_sphere_geometry(self.radius,np.zeros(3),self.world)
        self.sphere_lines=sphere_grid(self.radius,np.zeros(3),self.world)
        self.add(self.sphere_lines)
        # A sparse genuine radial field. All arrows use the same .45 scale.
        self.radial_arrows=Group(*[tube(self.world(r['center']),self.world(1.45*r['center']),CYAN,.015,arrow=True)
            for i,r in enumerate(self.sphere_records) if i%16 in [1,5,9,13] and i//16 in [1,3,5,6]])
        self.radial_definition=self.fixed_formula(r'F=(x,y,z)=r',4.45,2.3,CYAN,.27)
        self.sphere_radius_title=self.overlay('Sphere radius a > 0',4.4,2.87,21,MUTED)
        self.radial_scale_label=self.overlay('Field and normal arrows ×0.45',4.4,1.77,18,MUTED)
        # Front-visible but oblique: a maximal facing dot would foreshorten
        # the radius and both collinear vectors almost to a point.
        view=np.asarray(self.camera.inverse_rotation_matrix)
        target=np.array([.7,.35,.6]);target/=np.linalg.norm(target)
        self.selected_index=min(range(len(self.sphere_records)),
            key=lambda i:float(np.linalg.norm(view@self.sphere_records[i]['normal']-target)))
        selected=self.sphere_records[self.selected_index];p=selected['center'];n=selected['normal']
        projected=view@n
        assert projected[2]>.25 and np.linalg.norm(projected[:2])>.65
        perpendicular=np.array([-projected[1],projected[0],0.]);perpendicular/=np.linalg.norm(perpendicular)
        label_offset=view.T@perpendicular*.20/self.display_scale
        self.radius_line=tube(self.world([0,0,0]),self.world(p),GOLD,.012)
        self.radius_label=self.world_label('a',p*.55+label_offset,GOLD,25)
        self.selected_dot=sphere(self.world(p),GOLD,.045)
        self.normal=tube(self.world(p),self.world(p+.45*n),VIOLET,.022,arrow=True)
        self.n_label=self.world_label('n',p+.45*n+label_offset,VIOLET,24)
        self.selected_field=tube(self.world(p),self.world(1.45*p),CYAN,.012,arrow=True)
        self.f_label=self.world_label('F',1.45*p-label_offset,CYAN,24)
        self.caption('Change the example explicitly: F is now the radial position vector.',
                     'The stationary sphere has radius a. All displayed field lengths share one scale.')
        def field_reveal(t):self.play(FadeIn(self.radial_arrows),run_time=t)
        def radius_normal(t):
            self.caption('At the boundary, r = a n and the outward n has unit length.',
                         'The field is parallel to the normal, with magnitude a everywhere on the sphere.')
            self.dot_formula=self.fixed_formula(r'F\cdot n=(a n)\cdot n=a',4.4,.7,INK,.225)
            self.dot_formula.set_opacity(0)
            self.play(FadeIn(self.radius_line),FadeIn(self.radius_label),FadeIn(self.selected_dot),FadeIn(self.selected_field),FadeIn(self.normal),
                      FadeIn(self.n_label),FadeIn(self.f_label),self.dot_formula.animate.set_opacity(1),run_time=t)
        def everywhere(t):
            self.caption('The same a applies to every surface patch.',
                         'Only the patch area changes its contribution to flux.')
            self.play(Indicate(self.radial_arrows,color=CYAN),run_time=t)
        self.beat('radial-example',[(0,field_reveal,3.),(1,radius_normal,5.),(2,everywhere,3.)])

    def sphere_surface(self):
        self.heading('Add the actual curved surface weights')
        record=self.sphere_records[self.selected_index];lo,hi=record['mu_range'];left,right=record['phi_range']
        selected=lattice(lambda u,v:sphere_point(self.radius,lo+(hi-lo)*u,left+(right-left)*v),self.world,lines=4,color=GOLD,stroke_width=2.2)
        self.selected_patch=selected
        def patch(t):
            self.caption('This actual patch contributes a ΔA; a is retained from the dot product.',
                         'Uniform-height bands and equal longitudes give equal curved areas here.')
            self.patch_formula=self.fixed_formula(r'a\,\Delta A',4.45,-.35,GOLD,.31)
            self.patch_formula.set_opacity(0)
            self.patch_weight=self.fixed_formula(r'\Delta A=\frac{\pi a^2}{32}',4.45,-1.12,GOLD,.25)
            self.patch_weight.set_opacity(0)
            self.play(FadeIn(selected),self.patch_formula.animate.set_opacity(1),self.patch_weight.animate.set_opacity(1),run_time=t)
        def collect(t):
            self.remove(self.normal,self.n_label,self.f_label,self.dot_formula,self.patch_weight,self.patch_formula)
            self.caption('Sixteen actual patches per band: 16 × πa²/32 = πa²/2.',
                         'Collect all eight equal-height bands, retaining every area weight.')
            self.band_unit=self.fixed_formula(r'16\cdot\frac{\pi a^2}{32}=\frac{\pi a^2}{2}',4.4,1.25,GOLD,.23)
            self.band_terms=[]
            for band in range(8):
                patches=Group(*[lattice(lambda u,v,r=r:sphere_point(self.radius,r['mu_range'][0]+u*(r['mu_range'][1]-r['mu_range'][0]),
                    r['phi_range'][0]+v*(r['phi_range'][1]-r['phi_range'][0])),self.world,lines=2,color=GOLD,stroke_width=1.8)
                    for r in self.sphere_records[16*band:16*(band+1)]])
                term=formula(r'\frac{\pi a^2}{2}',GOLD,.17).move_to([3.4+1.95*(band//4),.45-.54*(band%4),0]);term.fix_in_frame()
                self.band_terms.append(term)
                # Transfer a matching area label, never morph surface curves
                # into an unrelated fraction's glyph outlines.
                band_mu=-1+(band+.5)/4
                label=formula(r'\frac{\pi a^2}{2}',GOLD,.17)
                label.move_to(self.world(sphere_point(self.radius,band_mu,-np.pi/3)))
                face_camera_label(label,self.camera)
                self.play(FadeIn(patches),FadeIn(label),run_time=t/32)
                self.play(TransformFromCopy(label,term),run_time=t/16)
                self.play(FadeOut(patches),FadeOut(label),run_time=t/32)
        def area_total(t):
            self.caption('The collected curved area is 8 × (πa²/2) = 4πa².',
                         'Multiply the whole area by the same retained normal component a.')
            self.remove(*self.band_terms,self.band_unit)
            self.area_total_formula=self.fixed_formula(r'\sum\Delta A=8\frac{\pi a^2}{2}=4\pi a^2',4.35,.55,GOLD,.22)
            self.surface_result=self.fixed_formula(r'\Phi_S=a(4\pi a^2)=4\pi a^3',4.3,-.55,GOLD,.23)
            self.surface_result.set_opacity(0)
            self.play(self.surface_result.animate.set_opacity(1),Indicate(self.selected_patch,color=GOLD),run_time=t)
        self.beat('sphere-surface',[(0,patch,3.),(1,collect,7.5),(2,area_total,4.)])

    def sphere_volume(self):
        self.heading('Compute the interior independently; retain the surface result')
        self.remove(self.area_total_formula,self.radius_line,self.radius_label,self.selected_dot,self.selected_patch)
        self.remove(self.sphere_radius_title,self.radial_scale_label)
        self.surface_result.move_to([4.25,2.75,0])
        self.remove(self.radial_definition)
        def derivative(t):
            self.caption('For F = (x, y, z), the three coordinate derivatives are 1, 1, and 1.',
                         'The divergence is the constant 3 throughout the sphere.')
            self.divergence_formula=self.fixed_formula(r'\nabla\cdot F=1+1+1=3',4.3,1.4,GREEN,.24)
            self.divergence_formula.set_opacity(0)
            dots=Group(*[sphere(self.world(np.array(p)*self.radius*.45),GREEN,.035) for p in product([-1,0,1],repeat=3)])
            self.play(FadeIn(dots),self.divergence_formula.animate.set_opacity(1),run_time=t);self.interior_dots=dots
        def volume(t):
            self.caption('Use the known sphere volume: 4πa³/3.',
                         'A constant divergence factors out of the volume integral.')
            self.volume_formula=self.fixed_formula(r'\iiint_D 3\,dV=3\left(\frac{4\pi a^3}{3}\right)',4.3,.2,GREEN,.22)
            self.volume_formula.set_opacity(0)
            self.play(self.volume_formula.animate.set_opacity(1),Indicate(self.interior_dots,color=GREEN),run_time=t)
        def compare(t):
            self.volume_result=self.fixed_formula(r'\Phi_D=4\pi a^3',4.3,-1.,GREEN,.3);self.volume_result.set_opacity(0)
            self.caption('Both independently computed sides give 4πa³.',
                         'A check of the theorem in this example, not a proof for every field or region.')
            self.play(self.volume_result.animate.set_opacity(1),Indicate(self.surface_result,color=GOLD),run_time=t)
        self.beat('sphere-volume',[(0,derivative,3.),(1,volume,4.),(2,compare,3.)])

    def reconstruct(self):
        self.reset_stage();self.heading('What made the equality work?')
        self.model_center=np.array([1.,.5,.5]);self.display_scale=2.3
        A=Cell((0,0,0),(1,1,1),'A');B=Cell((1,0,0),(2,1,1),'B')
        wa=self.wire(A,GREEN,.011);wb=self.wire(B,VIOLET,.011);self.add(wb)
        pair,_=interfaces([A,B]);fa,fb=pair[0]
        def local(t):
            self.caption('Opposite-face differences become local derivatives after division by volume.',
                         'Divergence is the sum of the three coordinate contributions.')
            self.local_recall=self.fixed_formula(r'\nabla\cdot F=M_x+N_y+P_z',4.3,.9,INK,.23)
            self.play(Indicate(wb,color=GOLD),run_time=t)
        def shared(t):
            self.caption('The same interface is counted with opposite outward normals.',
                         'Its signed terms cancel; only the complete exterior remains.')
            self.recall_normals=Group(self.normal_arrow(fa,GREEN),self.normal_arrow(fb,VIOLET))
            self.play(FadeIn(wa),FadeIn(self.recall_normals),run_time=t)
        def limits(t):
            self.caption('An open boundary is missing flux; a singular field needs separate analysis.',
                         'Do not apply the closed smooth-field theorem without its hypotheses.')
            # Remove one actual exterior face perimeter from a separate closed
            # boundary illustration; the omission is explicitly named.
            self.remove(wa,wb,self.recall_normals);self.open_demo=Group(*[self.patch(f,GOLD,lattice=True) for f in B.faces() if not(f.axis==2 and f.sign==1)])
            self.add(self.open_demo);self.remove(self.local_recall)
            self.warning=self.overlay('Missing top face: not closed',4.3,.8,25,GOLD)
            self.play(Indicate(self.open_demo,color=GOLD),run_time=t)
        def restore(t):
            self.remove(self.warning)
            face=next(f for f in B.faces() if f.axis==2 and f.sign==1)
            self.caption('Closed boundary, outward orientation, regular field: local sums equal boundary flux.',
                         'Further notes: cubic sphere, closing a paraboloid cap, and the formal graph-surface proof.')
            self.final_formula=self.fixed_formula(r'\iiint_D\nabla\cdot F\,dV=\iint_S F\cdot n\,dS',4.2,.8,INK,.20)
            self.play(FadeIn(self.patch(face,GOLD,lattice=True)),run_time=t)
        self.beat('reconstruct-and-limits',[(0,local,2.),(1,shared,3.),(2,limits,3.),(3,restore,2.5)])
