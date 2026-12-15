"""Native OpenGL meshes proven by the reviewed spatial craft sample.

These require --renderer opengl. GridPlane caches generated native shader files
under a caller-selected writable output directory, never in the installation.
"""
import os
from pathlib import Path
import numpy as np
from manim import TAU,PI,OUT,RIGHT,Group
from manim.mobject.opengl.opengl_surface import OpenGLSurface

class GridPlane(OpenGLSurface):
    """World-coordinate lattice in the plane material, without depth overlap."""
    def __init__(self,axis_u,axis_v,cache_dir=None,pixel_scale=None,**kwargs):
        import hashlib
        from manim.renderer.shader import get_shader_code_from_file, SHADER_FOLDER
        pixel_scale=float(os.environ.get("EXPLANATION_RENDER_SCALE","1") if pixel_scale is None else pixel_scale)
        if not np.isfinite(pixel_scale) or pixel_scale<=0:
            raise ValueError("GridPlane pixel_scale must be positive and finite")
        e1,e2=np.asarray(axis_u),np.asarray(axis_v)
        vertex=get_shader_code_from_file(SHADER_FOLDER/'surface/vert.glsl')
        fragment=get_shader_code_from_file(SHADER_FOLDER/'surface/frag.glsl')
        vertex=vertex.replace('out vec3 xyz_coords;','out vec3 xyz_coords;\nout vec3 world_coords;')
        vertex=vertex.replace('xyz_coords = position_point_into_frame(point);','world_coords = point;\n    xyz_coords = position_point_into_frame(point);')
        fragment=fragment.replace('in vec3 xyz_coords;','in vec3 xyz_coords;\nin vec3 world_coords;')
        lattice=(f"vec2 uv=vec2(dot(world_coords,vec3({e1[0]},{e1[1]},{e1[2]})),"
                 f"dot(world_coords,vec3({e2[0]},{e2[1]},{e2[2]})));"
                 "vec2 dist=abs(fract(uv/0.5-0.5)-0.5)*0.5;"
                 f"float edge=1.0-smoothstep(0.0,max(fwidth(uv.x),fwidth(uv.y))*1.2*{pixel_scale},min(dist.x,dist.y));"
                 "color.rgb=mix(color.rgb,vec3(0.47,0.78,0.63),0.6*edge);")
        fragment=fragment.replace('///// INSERT COLOR FUNCTION HERE /////',lattice)
        # CE's renderer selects shader files by folder, ignoring in-memory
        # wrapper edits. Cache explicit shader files in the output workspace.
        digest=hashlib.sha256((vertex+fragment).encode()).hexdigest()[:16]
        root=Path(cache_dir or os.environ.get('EXPLANATION_SHADER_CACHE','.runtime/spatial-shaders'))
        folder=(root/digest).resolve()
        folder.mkdir(parents=True,exist_ok=True)
        (folder/'vert.glsl').write_text(vertex,encoding='utf-8')
        (folder/'frag.glsl').write_text(fragment,encoding='utf-8')
        self.grid_shader_folder=str(folder)
        super().__init__(lambda u,v:u*e1+v*e2,**kwargs)

    def get_shader_wrapper(self):
        # CE 0.21 rebuilds wrappers from a class attribute on every frame.
        # Select our instance's material explicitly so a second plane cannot
        # silently replace the first plane's coordinate basis or pixel scale.
        from manim.renderer.shader_wrapper import ShaderWrapper
        self.shader_wrapper=ShaderWrapper(
            vert_data=self.get_shader_data(),vert_indices=self.get_shader_vert_indices(),
            uniforms=self.get_shader_uniforms(),depth_test=self.depth_test,
            texture_paths=self.texture_paths,render_primitive=self.render_primitive,
            shader_folder=self.grid_shader_folder)
        return self.shader_wrapper


def sphere(point,color="#59BBD9",radius=0.085):
    return OpenGLSurface(lambda u,v:point+radius*np.array([np.cos(u)*np.sin(v),np.sin(u)*np.sin(v),-np.cos(v)]),
                         u_range=[0,TAU],v_range=[0.001,PI-0.001],resolution=(32,20),color=color,
                         gloss=0.35,shadow=0.55,depth_test=True)
def tube(a,b,color="#66758C",radius=0.015,arrow=False):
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
