"""Silent spatial craft proof: render with OpenGL at 1920x1080, 60 fps.

This is a geometric review clip, not a narrated explanation or finished film.
"""
import json
import os
from pathlib import Path
import numpy as np
from manim import *
from manim.mobject.opengl.opengl_surface import OpenGLSurface
from studio.math_labels import math_label
from studio.spatial import camera_turn, face_camera_label

BG = '#10141E'
INK = '#E8EDF5'
MUTED = '#66758C'
DATA = '#59BBD9'
GOLD = '#F5CE6B'
PLANE = '#284C46'
KEEP = '#78C7A0'
LOSS = '#EC8F98'


def spatial_data():
    rng = np.random.default_rng(32)
    raw = rng.normal(size=(12, 3))
    raw = np.vstack((raw, -raw))
    eigenvalues, eigenvectors = np.linalg.eigh(raw.T @ raw / len(raw))
    raw = raw @ eigenvectors @ np.diag(1 / np.sqrt(eigenvalues)) @ eigenvectors.T
    alpha, beta = np.deg2rad([28, 34])
    e1 = np.array([np.cos(alpha), np.sin(alpha), 0.0])
    e2 = np.array([-np.sin(alpha)*np.cos(beta), np.cos(alpha)*np.cos(beta), np.sin(beta)])
    normal = np.cross(e1, e2)
    points = raw @ np.diag([1.35, 0.8, 0.48]) @ np.array([e1, e2, normal])
    projector = np.outer(e1, e1) + np.outer(e2, e2)
    feet = points @ projector
    errors = points-feet
    covariance = points.T @ points / len(points)
    report = {
        'point_count': len(points),
        'dimension': 3,
        'projector_rank': int(np.linalg.matrix_rank(projector)),
        'projector_idempotence_error': float(np.linalg.norm(projector@projector-projector)),
        'projector_symmetry_error': float(np.linalg.norm(projector-projector.T)),
        'projected_plane_error': float(np.max(np.abs(feet@normal))),
        'residual_dot_first_axis': float(np.max(np.abs(errors@e1))),
        'residual_dot_second_axis': float(np.max(np.abs(errors@e2))),
        'reconstruction_identity_error': float(np.max(np.abs(feet+errors-points))),
        'mean_squared_reconstruction_error': float(np.mean(np.sum(errors**2,axis=1))),
        'discarded_eigenvalue': float(np.linalg.eigvalsh(covariance)[0]),
        'positive_depth_points': int(np.sum(points@normal>0)),
        'negative_depth_points': int(np.sum(points@normal<0)),
        'depth_range': [float(np.min(points@normal)),float(np.max(points@normal))],
    }
    for key in ['projector_idempotence_error','projector_symmetry_error','projected_plane_error',
                'residual_dot_first_axis','residual_dot_second_axis','reconstruction_identity_error']:
        assert report[key] < 1e-10, (key,report[key])
    assert abs(report['mean_squared_reconstruction_error']-report['discarded_eigenvalue']) < 1e-10
    assert report['positive_depth_points'] > 0 and report['negative_depth_points'] > 0
    return points,feet,e1,e2,normal,report


class GridPlane(OpenGLSurface):
    """World-coordinate lattice in the plane material, without depth overlap."""
    def __init__(self,axis_u,axis_v,**kwargs):
        import hashlib
        from manim.renderer.shader import get_shader_code_from_file, SHADER_FOLDER
        e1,e2=np.asarray(axis_u),np.asarray(axis_v)
        vertex=get_shader_code_from_file(SHADER_FOLDER/'surface/vert.glsl')
        fragment=get_shader_code_from_file(SHADER_FOLDER/'surface/frag.glsl')
        vertex=vertex.replace('out vec3 xyz_coords;','out vec3 xyz_coords;\nout vec3 world_coords;')
        vertex=vertex.replace('xyz_coords = position_point_into_frame(point);','world_coords = point;\n    xyz_coords = position_point_into_frame(point);')
        fragment=fragment.replace('in vec3 xyz_coords;','in vec3 xyz_coords;\nin vec3 world_coords;')
        lattice=(f"vec2 uv=vec2(dot(world_coords,vec3({e1[0]},{e1[1]},{e1[2]})),"
                 f"dot(world_coords,vec3({e2[0]},{e2[1]},{e2[2]})));"
                 "vec2 dist=abs(fract(uv/0.5-0.5)-0.5)*0.5;"
                 "float edge=1.0-smoothstep(0.0,max(fwidth(uv.x),fwidth(uv.y))*1.2,min(dist.x,dist.y));"
                 "color.rgb=mix(color.rgb,vec3(0.47,0.78,0.63),0.6*edge);")
        fragment=fragment.replace('///// INSERT COLOR FUNCTION HERE /////',lattice)
        # CE's renderer selects shader files by folder, ignoring in-memory
        # wrapper edits. Cache explicit shader files in the output workspace.
        digest=hashlib.sha256((vertex+fragment).encode()).hexdigest()[:16]
        root=Path(os.environ.get('SPATIAL_NUMERICS','output/spatial-proof/numerics.json')).parent
        folder=(root/'shader-cache'/digest).resolve()
        folder.mkdir(parents=True,exist_ok=True)
        (folder/'vert.glsl').write_text(vertex,encoding='utf-8')
        (folder/'frag.glsl').write_text(fragment,encoding='utf-8')
        self.__class__.shader_folder=str(folder)
        super().__init__(lambda u,v:u*e1+v*e2,**kwargs)


class SpatialProof(ThreeDScene):
    def construct(self):
        if config.renderer != RendererType.OPENGL:
            raise RuntimeError('SpatialProof requires --renderer opengl for real depth testing.')
        points, feet, e1, e2, normal, report = spatial_data()
        self.renderer.background_color = BG
        self.set_camera_orientation(phi=65*DEGREES,theta=72*DEGREES)
        self.camera.scale(1/1.12)
        self.camera.light_source.move_to([-5,-6,9])
        report.update(renderer='opengl',width=config.pixel_width,height=config.pixel_height,fps=config.frame_rate,
                      geometry_depth_test=True,review_status='silent spatial craft proof')
        report_path=Path(os.environ.get('SPATIAL_NUMERICS','output/spatial-proof/numerics.json'))
        report_path.parent.mkdir(parents=True,exist_ok=True)
        report_path.write_text(json.dumps(report,indent=2),encoding='utf-8')

        def text(content,size=29,color=INK):
            return Text(content,font='Arial',font_size=size,color=color)
        heading=text('Three coordinates. One point in space.',26).to_edge(UP,buff=0.28)
        note=text('SILENT SPATIAL STUDY',14,MUTED).to_corner(DL,buff=0.2)
        self.add_fixed_in_frame_mobjects(heading,note)
        def view(phi,theta,run_time,added_anims=(),frame_scale=1.0):
            self.play(camera_turn(self.camera,theta=theta,phi=phi,frame_scale=frame_scale),
                      *added_anims,run_time=run_time)
            assert np.allclose(self.camera.euler_angles[:2],[theta,phi])
        def change_heading(content,t=0.45):
            target=text(content,26).move_to(heading)
            target.fix_in_frame()
            self.play(Transform(heading,target),run_time=t)
        def sphere(point,color=DATA,radius=0.085):
            return OpenGLSurface(lambda u,v:point+radius*np.array([np.cos(u)*np.sin(v),np.sin(u)*np.sin(v),-np.cos(v)]),
                                 u_range=[0,TAU],v_range=[0.001,PI-0.001],resolution=(32,20),color=color,
                                 gloss=0.35,shadow=0.55,depth_test=True)
        def tube(a,b,color=MUTED,radius=0.015,arrow=False):
            a,b=np.array(a,dtype=float),np.array(b,dtype=float)
            direction=(b-a)/np.linalg.norm(b-a)
            orthogonal=np.cross(direction,OUT if abs(direction[2])<0.9 else RIGHT)
            orthogonal/=np.linalg.norm(orthogonal)
            perpendicular=np.cross(direction,orthogonal)
            length=np.linalg.norm(b-a)
            tip=min(0.16,length*0.25) if arrow else 0
            shaft=OpenGLSurface(lambda u,v:a+v*direction+radius*(np.cos(u)*orthogonal+np.sin(u)*perpendicular),
                                u_range=[0,TAU],v_range=[0,length-tip],resolution=(18,2),color=color,depth_test=True,
                                gloss=0.15,shadow=0.35)
            if not arrow:return shaft
            cone=OpenGLSurface(lambda u,v:b-tip*direction+v*direction+radius*3*(1-v/tip)*(np.cos(u)*orthogonal+np.sin(u)*perpendicular),
                               u_range=[0,TAU],v_range=[0,tip],resolution=(18,2),color=color,depth_test=True,
                               gloss=0.15,shadow=0.35)
            return Group(shaft,cone)
        def line(a,b,color=MUTED,width=1.3,opacity=1):
            return tube(a,b,color,radius=width*0.004).set_opacity(opacity)
        def label(content,point,color=INK,height=0.25):
            result=math_label(content,height=height,color=color).move_to(point)
            face_camera_label(result,self.camera)
            self.add(result)
            return result

        # Three actual world axes and a recessed floor grid anchor depth.
        axes=Group(*[tube(-2.7*v,2.7*v,MUTED,0.011,arrow=True) for v in [RIGHT,UP,OUT]])
        floor=Group(*[line(np.array([a,-3,-2.0]),np.array([a,3,-2.0]),width=1.0,opacity=0.28) for a in range(-3,4)],
                    *[line(np.array([-3,a,-2.0]),np.array([3,a,-2.0]),width=1.0,opacity=0.28) for a in range(-3,4)])
        self.add(floor,axes)
        axis_labels=[label(f'x_{i+1}',3.03*v if i<2 else 2.7*OUT+0.35*RIGHT,MUTED,0.21) for i,v in enumerate([RIGHT,UP,OUT])]
        cloud=Group(*[sphere(p) for p in points])
        self.play(LaggedStart(*[FadeIn(s) for s in cloud],lag_ratio=0.045),run_time=1.6)
        # Small initial viewpoint change establishes parallax before any plane exists.
        view(phi=61*DEGREES,theta=58*DEGREES,run_time=2.4)

        change_heading('Keep two directions. They span a plane.')
        ext1=max(abs(points@e1))+0.32
        ext2=max(abs(points@e2))+0.32
        surface=GridPlane(e1,e2,u_range=[-ext1,ext1],v_range=[-ext2,ext2],
                        resolution=(12,12),color=PLANE,opacity=1,gloss=0.15,shadow=0.25).apply_depth_test()
        plane_grid=Group(*[line(a*e1-ext2*e2+0.018*normal,a*e1+ext2*e2+0.018*normal,KEEP,1.0,0.3)
                           for a in np.arange(-np.floor(ext1),np.floor(ext1)+0.1,0.5)],
                         *[line(-ext1*e1+b*e2+0.018*normal,ext1*e1+b*e2+0.018*normal,KEEP,1.0,0.3)
                           for b in np.arange(-np.floor(ext2),np.floor(ext2)+0.1,0.5)])
        boundary=Group(*[line(a,b,KEEP,2.0,0.7) for a,b in zip(
            [-ext1*e1-ext2*e2,ext1*e1-ext2*e2,ext1*e1+ext2*e2,-ext1*e1+ext2*e2],
            [ext1*e1-ext2*e2,ext1*e1+ext2*e2,-ext1*e1+ext2*e2,-ext1*e1-ext2*e2])])
        basis=Group(*[tube(ORIGIN,1.5*v,KEEP,0.023,arrow=True) for v in [e1,e2]])
        self.play(FadeIn(surface),Create(boundary),FadeIn(basis),run_time=2.0)
        ulabels=[label(r'u_1',1.8*e1,KEEP,0.28),label(r'u_2',1.8*e2,KEEP,0.28)]
        self.bring_to_front(*axis_labels,*ulabels,heading,note)
        self.wait(0.75)

        selected=int(np.argmax(points@normal))
        point, foot=points[selected],feet[selected]
        residual=point-foot
        change_heading('The nearest point lies along the plane normal.')
        focus=sphere(point,GOLD,0.11)
        foot_dot=sphere(foot,KEEP,0.085)
        error=tube(foot,point,LOSS,0.024)
        # This right-angle marker is constructed in the real e2/normal plane.
        k=0.24
        right_angle=Group(line(foot+k*e2,foot+k*e2+k*normal,GOLD,3),
                          line(foot+k*e2+k*normal,foot+k*normal,GOLD,3))
        self.play(*[s.animate.set_opacity(0.34) for s in cloud],FadeIn(focus),run_time=0.55)
        focus_label=label('x',point+0.23*normal,GOLD,0.34)
        projected=focus.copy()
        self.add(projected)
        self.play(projected.animate.move_to(foot).set_color(KEEP),Create(error),run_time=1.65)
        self.remove(projected)
        self.add(foot_dot,right_angle)
        foot_label=label(r'\hat{x}',foot-0.36*e2,KEEP,0.34)
        error_label=label('r',(point+foot)/2+0.45*e2,LOSS,0.29)
        equation=math_label(r'\hat{x}=(x\cdot u_1)u_1+(x\cdot u_2)u_2',height=0.40,color=KEEP).to_edge(DOWN,buff=0.33)
        equation.deactivate_depth_test()
        self.add_fixed_in_frame_mobjects(equation)
        self.wait(1.35)

        change_heading('A side view exposes the lost thickness.')
        self.play(UpdateFromAlphaFunc(ulabels[0],lambda m,a:m.set_opacity(1-a)),run_time=0.25)
        self.remove(ulabels[0])
        view(phi=82*DEGREES,theta=126*DEGREES,run_time=4.0)
        self.wait(0.8)

        change_heading('Discarded thickness is reconstruction error.')
        # Remove the filled sheet to reveal points behind it; the actual plane
        # remains defined by its fixed grid, boundary and two spanning axes.
        self.play(FadeOut(surface),FadeOut(floor),UpdateFromAlphaFunc(equation,lambda m,a:m.set_opacity(1-a)),run_time=0.5)
        self.add(plane_grid)
        self.remove(equation)
        ghosts=Group(*[sphere(p,DATA,0.038).set_opacity(0.28) for p in points])
        connectors=Group(*[line(p,q,LOSS,1.5,0.55) for p,q in zip(points,feet)])
        self.add(ghosts)
        self.play(*[s.animate.set_opacity(0.9) for s in cloud],Create(connectors),run_time=0.65)
        view(phi=62*DEGREES,theta=66*DEGREES,run_time=2.5,frame_scale=1.20,
                         added_anims=[cloud[i].animate.move_to(q).set_color(KEEP) for i,q in enumerate(feet)])
        ulabels[0].set_opacity(1)
        self.add(ulabels[0])
        self.bring_to_front(*axis_labels,*ulabels,focus_label,foot_label,error_label,heading,note)
        self.wait(0.4)
        conclusion=math_label(r'x=\hat{x}+r,\qquad r=x-\hat{x}',height=0.40,color=INK).to_edge(DOWN,buff=0.28)
        conclusion.deactivate_depth_test()
        self.add_fixed_in_frame_mobjects(conclusion)
        self.wait(1.4)
