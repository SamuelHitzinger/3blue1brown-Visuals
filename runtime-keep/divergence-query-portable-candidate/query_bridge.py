"""Continuous same-world query insertion; original B remains a distinct cell."""
from prelude import *
from query_view import LocalQuery,formula as qformula
from query_model import query,H,ARROW_SCALE


class QueryBridgeMixin:
    # Reuse the accepted query geometry and measured typography, not its clock.
    geometry=LocalQuery.geometry
    pair_outline=LocalQuery.pair_outline
    fixed=LocalQuery.fixed
    guard=LocalQuery.guard
    text=LocalQuery.text
    decimal=LocalQuery.decimal
    setup_readouts=LocalQuery.setup_readouts
    place_readouts=LocalQuery.place_readouts
    reveal=LocalQuery.reveal
    update_query=LocalQuery.update_query
    callout_leader=LocalQuery.callout_leader

    def screen(self,p):return np.asarray(self.camera.inverse_rotation_matrix)@self.world(p)

    def query_caption(self,first,second=''):
        self.remove(*self.caption_objects)
        self.caption_objects=[self.text(first,0,-3.25,25)]
        if second:self.caption_objects.append(self.text(second,0,-3.65,18,MUTED))

    def query_hold(self,source_time):self.hold_until(source_time-self.focus_start)

    def query_wire(self):
        state=query(1)
        return Group(*[tube(self.world(a),self.world(b),GOLD,.014) for a,b,_ in state['edges']])

    def transition_geometry(self,show_query=True):
        p=np.array([1.,0.,0.])
        # Coordinates live left of the complete projected wire envelope. Keep
        # glyphs camera-facing and attach a leader to the actual corner point.
        view=np.asarray(self.camera.inverse_rotation_matrix)
        vertices=[corner for f in self.original_B.faces() for corner in f.corners()]
        if show_query:vertices.extend(point for a,b,_ in query(1)['edges'] for point in (a,b))
        left=min((view@self.world(v))[0] for v in vertices)-.025
        anchor=view@self.world(p)
        label=Text('p = (1, 0, 0)',font='Arial',font_size=20,color=INK)
        width=label.width
        screen_center=np.array([left-.25-width/2,anchor[1],anchor[2]])
        label.move_to(view.T@screen_center);face_camera_label(label,self.camera)
        end=screen_center+np.array([width/2+.08,0.,0.])
        leader=Line(self.world(p),view.T@end,color=INK,stroke_width=1.2)
        annotation=Group(label,leader)
        bodies=[self.wire(self.original_B,VIOLET,.013),
                self.world_label('B',self.original_B.center+[.08,-.30,-.05],VIOLET,29),
                sphere(self.world(p),INK,.05),
                annotation]
        if show_query:
            bodies.extend([self.query_wire(),self.world_label('Q',p+[0.,.52,.50],GOLD,25)])
        return Group(*bodies)

    def set_query_view(self,alpha):
        """One continuous parameter for camera and all mathematical geometry."""
        theta=(-38+3*alpha)*DEGREES;phi=(65+15*alpha)*DEGREES
        self.camera.set_euler_angles(theta=theta,phi=phi,gamma=0)
        self.model_center=(1-alpha)*np.array([1.,.5,.5])+alpha*np.array([-.5,0.,0.])
        self.display_scale=2.45-.05*alpha
        screen_offset=(1-alpha)*np.array([-1.8,.30,0.])+alpha*np.array([0.,.25,0.])
        self.world_offset=np.asarray(self.camera.inverse_rotation_matrix).T@screen_offset

    def reframe_query(self,forward,run_time,show_query=True):
        def frame(mob,a):
            self.set_query_view(a if forward else 1-a)
            mob.become(self.transition_geometry(show_query))
        self.play(UpdateFromAlphaFunc(self.transition,frame),run_time=run_time,rate_func=smooth)
        frame(self.transition,1.)

    def query_scaffold(self):
        objects=[]
        for x in [-2.3,-1.1,.1,1.3]:
            for y,z in [(-.62,-.20),(.62,.20)]:
                p=np.array([x,y,z])
                arrow=tube(self.world(p),self.world(p+ARROW_SCALE*field(p)),CYAN,.009,arrow=True)
                dot=sphere(self.world(p),CYAN,.022)
                arrow.set_opacity(.34);dot.set_opacity(.34);objects.extend([arrow,dot])
        return Group(*objects)

    def query_record(self,c,value):
        point=self.screen([c,0,0])
        marker=sphere(self.world([c,0,0]),MUTED,.035)
        label=qformula(rf'c={int(c)}:\quad {int(value)}',INK,.14).move_to([point[0],2.65,0])
        for old in self.history_labels:
            gap=max(label.get_left()[0]-old.get_right()[0],old.get_left()[0]-label.get_right()[0])
            assert gap>.12
        self.history_labels.append(label);self.records.extend([marker,label])
        self.add(marker);self.fixed(label)

    def meaning_query(self):
        start=self.rows['meaning-and-units']['start'];assert start==154
        self.query_hold(start)
        self.original_B=Cell((1.,0.,0.),(2.,1.,1.),'B')
        # Retain actual accepted B handles; remove only the completed explanation.
        for obj in list(self.mobjects):
            if obj not in [self.b_wire,self.b_name]:self.remove(obj)
        self.caption_objects=[];self.header=None
        self.heading('A new measuring cube around the same point')
        self.transition=self.transition_geometry(True)
        self.remove(self.b_wire,self.b_name);self.add(self.transition)
        self.query_caption('The corner p has divergence 4. Center a separate cube Q there.',
                           'B and Q are different measuring regions.')
        self.query_hold(156)
        self.query_caption('Widen the view; keep the same point.')
        self.reframe_query(True,4)
        self.query_hold(160)
        self.remove(self.transition,self.header,*self.caption_objects)
        self.header=None;self.caption_objects=[]
        self.records=[];self.history_labels=[]
        self.query_legend=[self.text('One field. Move the measuring cube Q.',0,3.72,25),
            self.fixed(qformula(r'F=(1+x^2,y,z)',CYAN,.25).move_to([0,3.22,0])),
            self.text('Settled divergence',-5.65,2.65,16,MUTED),
            self.text('center = (c, 0, 0)',-5.2,3.58,16,MUTED),
            self.text('h = 0.8; V = h³',-5.2,3.25,17,MUTED),
            self.text('Cyan: full field',5.2,3.35,16,CYAN),
            self.text('Colors: face components',5.2,3.02,16,MUTED),
            self.text('Now: all arrows ×0.4',5.2,2.69,16,MUTED)]
        self.scaffold=self.query_scaffold();self.add(self.scaffold)
        self.c=ValueTracker(1);self.setup_readouts();self.last_c=None
        self.live=self.geometry(query(1));self.place_readouts(query(1))
        self.live.add_updater(self.update_query);self.add(self.c,self.live)
        self.reveal(self.c_prefix,self.c_value,self.y_record,self.z_record)
        self.query_caption('Q measures around p; it does not follow a fluid parcel.',
                           'The two transverse pairs still contribute +1 each.')
        self.query_hold(162)
        outlines=self.pair_outline(query(1),0);self.add(outlines)
        self.query_caption('At c = 1, more leaves along x than enters.',
                           'The x pair contributes +2. Together: 2 + 1 + 1 = 4.')
        self.reveal(self.x_prefix,self.x_value)
        self.query_hold(163.5)
        self.reveal(self.total_prefix,self.total_value)
        self.query_hold(165);self.remove(outlines)
        self.query_caption('Same cube, a different neighborhood.',
                           'The field stays in place while we move the query.')
        self.play(self.c.animate.set_value(-2),run_time=5,rate_func=smooth)
        self.query_caption('More enters along x: -4 + 1 + 1 = -2.')
        self.query_hold(173);self.query_record(-2,-2)
        self.query_caption('Move the query toward a balance.')
        self.play(self.c.animate.set_value(-1),run_time=3,rate_func=smooth)
        self.query_caption('The field is not zero. Its signed balance is.',
                           'Extra x inflow balances extra y and z outflow: -2 + 1 + 1 = 0.')
        self.query_hold(179);self.query_record(-1,0)
        self.query_caption('Return to the original point p = (1, 0, 0).')
        self.play(self.c.animate.set_value(1),run_time=4,rate_func=smooth)
        self.query_record(1,4)
        self.query_caption('For this field, Q’s finite flux / volume equals divergence at its center.',
                           'In general, the local definition requires the shrinking-volume limit.')
        self.query_hold(188)
        self.live.clear_updaters()
        # Qualification captions refer to a conditional physical interpretation;
        # the displayed stationary Q is not animated as a material volume.
        self.query_caption('If F is velocity, divergence has inverse-time units.',
                           'It is the instantaneous fractional expansion rate of a tiny material volume.')
        self.query_hold(194)
        self.query_caption('Velocity divergence alone does not mean mass creation.',
                           'Density and storage enter mass balance. Q is a measuring region, not a material parcel.')
        boundary_cue=self.query_wire();self.add(boundary_cue)
        self.play(Indicate(boundary_cue,color=GOLD,scale_factor=1),run_time=1.2)
        self.remove(boundary_cue)
        self.query_hold(200)
        # Clear every Q answer before B becomes the sole measuring region.
        for obj in list(self.mobjects):self.remove(obj)
        self.caption_objects=[];self.header=None
        self.heading('Return to the original cell B')
        self.transition=self.transition_geometry(True);self.add(self.transition)
        self.query_caption('Q was centered on p. B is the original unit cell.',
                           'Use B again to inspect a shared face with its neighbor.')
        self.query_hold(201.5)
        self.play(FadeOut(self.transition[4]),FadeOut(self.transition[5]),run_time=.5)
        self.remove(self.transition)
        self.transition=self.transition_geometry(False);self.add(self.transition)
        self.reframe_query(False,3,show_query=False)
        self.query_hold(205)
        self.remove(self.transition)
        self.b_wire=self.wire(self.original_B,VIOLET,.013)
        self.b_name=self.world_label('B',self.original_B.center+[.08,-.30,-.05],VIOLET,29)
        self.add(self.b_wire,self.b_name)
        assert np.allclose(self.model_center,[1,.5,.5]) and self.display_scale==2.45
        assert np.allclose(query(1)['lower'],[.6,-.4,-.4])
        assert next(f for f in self.original_B.faces() if f.axis==0 and f.sign==-1).flux()==-2
        self.query_hold(206)


class IntegratedLesson(QueryBridgeMixin,OpeningMixin,BoundaryFocus):
    def construct(self):
        self.init_lesson(0.)
        self.opening();self.run_mechanism()
        self.boundary_bridge();self.theorem();self.radial_example()
        self.sphere_surface();self.sphere_volume();self.reconstruct()
        self.finish_clock('enclosed-question','reconstruct-and-limits')


class IntegrationFocus(IntegratedLesson):
    def begin_definition_focus(self):
        # This hook precedes the original .5-second finite-B restoration.
        # OpenGL's caching decorator restores _original_skipping_status for
        # every play, so both fields must change at the source-time boundary.
        assert round(self.renderer.time*60)==128*60
        self.renderer.skip_animations=False
        self.renderer._original_skipping_status=False
        self.renderer.time=0.;self.focus_start=128.

    def construct(self):
        self.init_lesson(0.);self.renderer.skip_animations=True
        self.renderer._original_skipping_status=True
        self.opening();self.run_mechanism(stop_after='shared-face')
        self.finish_clock('three-pairs','shared-face')
