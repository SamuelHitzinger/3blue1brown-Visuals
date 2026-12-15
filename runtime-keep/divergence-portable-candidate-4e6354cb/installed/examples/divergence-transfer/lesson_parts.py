"""Remaining lesson geometry, separate from the frozen reviewed mechanism.

Curved areas are analytic model quantities. Rendered meshes approximate the
curved surfaces and never supply the exact mathematical area weights.
"""
import numpy as np
from manim import Group,ParametricFunction
from manim.mobject.opengl.opengl_surface import OpenGLSurface
from studio.spatial_meshes import tube
from model import field,sphere_patches


def graph_height(x,y):return 1+.3*x+.5*y+.2*(x*x+y*y)


def graph_area_vector(h):
    """Integral of upward n dS over [0,h]², not a unit normal."""
    return np.array([-.3*h*h-.2*h**3,-.5*h*h-.2*h**3,h*h])


def graph_flux(h):
    """Exact flux of F=(1+x²,y,z) through the upward curved graph patch."""
    return .7*h*h-.05*h**3-.1*h**4-.1*h**5


def graph_projection_point(axis,u,v,h):
    """True coordinate projection of the graph patch, with positive area.

    The x/y projections are curved-edged coordinate-plane patches, not
    fictitious rectangles with identical dimensions. Outward area-vector
    signs are supplied independently by graph_area_vector.
    """
    x,y=h*u,h*v
    if axis==0:
        return np.array([0.,y,(1-u)*graph_height(0,y)+u*graph_height(h,y)])
    if axis==1:
        return np.array([x,0.,(1-v)*graph_height(x,0)+v*graph_height(x,h)])
    return np.array([x,y,0.])


def lattice(mapping,world,*,lines=5,color='#F4CD73',stroke_width=1.5):
    """Actual parametric surface grid without an occluding filled sheet."""
    curves=[]
    for q in np.linspace(0,1,lines):
        curves.append(ParametricFunction(lambda t,q=q:world(mapping(q,t)),t_range=[0,1,.025],color=color,stroke_width=stroke_width))
        curves.append(ParametricFunction(lambda t,q=q:world(mapping(t,q)),t_range=[0,1,.025],color=color,stroke_width=stroke_width))
    return Group(*curves)


def graph_geometry(h,world,color='#F4CD73'):
    return lattice(lambda u,v:np.array([h*u,h*v,graph_height(h*u,h*v)]),world,color=color)


def projected_area_geometry(axis,h,world,color):
    return lattice(lambda u,v:graph_projection_point(axis,u,v,h),world,color=color,lines=4,stroke_width=1.2)


def sphere_point(radius,mu,phi):
    mu=np.clip(mu,-1,1)
    return radius*np.array([np.sqrt(max(0,1-mu*mu))*np.cos(phi),np.sqrt(max(0,1-mu*mu))*np.sin(phi),mu])


def radial_sphere_geometry(radius,center,world,*,bands=8,longitudes=16):
    """Return visible curved patches and the exact corresponding area records."""
    records=sphere_patches(radius,bands,longitudes);meshes=[]
    for index,record in enumerate(records):
        lo,hi=record['mu_range'];left,right=record['phi_range']
        color='#547487' if (index//longitudes)%2==0 else '#638695'
        patch=OpenGLSurface(lambda u,v:world(np.asarray(center)+sphere_point(radius,u,v)),
            u_range=[lo,hi],v_range=[left,right],resolution=(5,6),color=color,
            opacity=.16,depth_test=True,gloss=.05,shadow=.2)
        meshes.append(patch)
    return meshes,records


def sphere_grid(radius,center,world,*,bands=8,longitudes=16,color='#6E8B9D'):
    curves=[]
    for mu in np.linspace(-1,1,bands+1)[1:-1]:
        curves.append(ParametricFunction(lambda t,mu=mu:world(np.asarray(center)+sphere_point(radius,mu,t)),
            t_range=[0,2*np.pi,np.pi/80],color=color,stroke_width=1.4))
    for phi in np.linspace(0,2*np.pi,longitudes,endpoint=False):
        curves.append(ParametricFunction(lambda t,phi=phi:world(np.asarray(center)+sphere_point(radius,np.cos(t),phi)),
            t_range=[0,np.pi,np.pi/80],color=color,stroke_width=1.1))
    return Group(*curves)


def tangent_staircase(n,world,h=1.):
    """Upper-corner staircase for z=1+.3x+.5y, with actual oriented areas.

    Interior risers omit a boundary strip at finite n. Consequently their
    area-vector sum differs from the tilted patch, tending to it as n grows.
    That finite discrepancy is deliberate and remains visible in the film.
    """
    step=h/n;families=[[],[],[]];areas=np.zeros(3)
    def quad(origin,u,v,axis,sign):
        points=[origin,origin+u,origin+u+v,origin+v]
        families[axis].append(Group(*[tube(world(a),world(b),['#80C7A3','#BAA0E3','#F4CD73'][axis],.005)
            for a,b in zip(points,points[1:]+points[:1])]))
        areas[axis]+=sign*np.linalg.norm(np.cross(u,v))
    for i in range(n):
        for j in range(n):
            x,y=i*step,j*step;z=1+.3*(x+step)+.5*(y+step)
            quad(np.array([x,y,z]),np.array([step,0.,0.]),np.array([0.,step,0.]),2,1)
            if i:
                quad(np.array([x,y,z-.3*step]),np.array([0.,step,0.]),np.array([0.,0.,.3*step]),0,-1)
            if j:
                quad(np.array([x,y,z-.5*step]),np.array([step,0.,0.]),np.array([0.,0.,.5*step]),1,-1)
    expected=np.array([-.3*(1-1/n),-.5*(1-1/n),1.])*h*h
    assert np.allclose(areas,expected)
    return [Group(*f) for f in families],areas


def verify_remaining_geometry():
    """Independent analytic/finite-quadrature checks before any new rendering."""
    nodes,weights=np.polynomial.legendre.leggauss(20)
    evidence=[]
    for h in [1.,.5,.25,.125]:
        computed=np.zeros(3);flux=0.
        for a,wa in zip((nodes+1)*h/2,weights*h/2):
            for b,wb in zip((nodes+1)*h/2,weights*h/2):
                oriented=np.array([-(.3+.4*a),-(.5+.4*b),1.])
                computed+=wa*wb*oriented
                flux+=wa*wb*(field([a,b,graph_height(a,b)])@oriented)
        assert np.allclose(computed,graph_area_vector(h),atol=1e-12)
        assert np.isclose(flux,graph_flux(h),atol=1e-12)
        F0=field([0,0,1]);constant_field_flux=float(F0@computed)
        evidence.append(dict(h=h,oriented_area=computed.tolist(),exact_field_flux=flux,
            constant_field_approximation=constant_field_flux,
            normalized_exact=flux/(h*h),normalized_approximation=constant_field_flux/(h*h)))
    for radius in [1.,1.5]:
        records=sphere_patches(radius)
        for band in range(8):
            selected=records[band*16:(band+1)*16]
            assert np.isclose(sum(r['area'] for r in selected),np.pi*radius*radius/2)
            assert np.isclose(sum(r['flux'] for r in selected),np.pi*radius**3/2)
            for record in selected:
                for mu in record['mu_range']:
                    for phi in record['phi_range']:assert np.isclose(np.linalg.norm(sphere_point(radius,mu,phi)),radius)
    return evidence
