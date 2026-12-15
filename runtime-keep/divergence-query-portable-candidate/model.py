"""Dimensionless, exact field/face model for the original divergence lesson.

No animation dependencies. A field sample is not a particle trajectory.
"""
from dataclasses import dataclass
from itertools import product
import numpy as np


def field(position):
    x,y,z=np.asarray(position,dtype=float)
    return np.array([1+x*x,y,z])


def divergence(position):
    return 2*float(position[0])+2


@dataclass(frozen=True)
class Face:
    axis: int
    coordinate: float
    lower: tuple
    upper: tuple
    sign: int
    owner: str

    @property
    def area(self):
        return float(np.prod(np.array(self.upper)-np.array(self.lower)))

    @property
    def normal(self):
        return self.sign*np.eye(3)[self.axis]

    @property
    def center(self):
        result=np.zeros(3);result[self.axis]=self.coordinate
        result[[i for i in range(3) if i!=self.axis]]=(np.array(self.lower)+np.array(self.upper))/2
        return result

    @property
    def key(self):
        return (self.axis,round(self.coordinate,12),tuple(round(v,12) for v in self.lower),tuple(round(v,12) for v in self.upper))

    def flux(self):
        # Each component of this particular field is constant on its normal
        # coordinate face. Thus this product is the exact face integral.
        return float(field(self.center)@self.normal)*self.area

    def corners(self):
        free=[i for i in range(3) if i!=self.axis]
        points=[]
        for a,b in [(0,0),(1,0),(1,1),(0,1)]:
            point=np.zeros(3);point[self.axis]=self.coordinate
            point[free[0]]=(self.lower,self.upper)[a][0]
            point[free[1]]=(self.lower,self.upper)[b][1]
            points.append(point)
        # Return true outward orientation, including for the y-coordinate face.
        if np.dot(np.cross(points[1]-points[0],points[2]-points[0]),self.normal)<0:points.reverse()
        return np.array(points)


@dataclass(frozen=True)
class Cell:
    lower: tuple
    upper: tuple
    identity: str

    @property
    def volume(self):return float(np.prod(np.array(self.upper)-np.array(self.lower)))

    @property
    def center(self):return (np.array(self.lower)+np.array(self.upper))/2

    def faces(self):
        result=[]
        for axis in range(3):
            free=[i for i in range(3) if i!=axis]
            for sign,bound in [(-1,self.lower),(1,self.upper)]:
                result.append(Face(axis,bound[axis],tuple(self.lower[i] for i in free),tuple(self.upper[i] for i in free),sign,self.identity))
        return result

    def exact_flux(self):return sum(f.flux() for f in self.faces())

    def integrated_divergence(self):
        return (self.lower[0]+self.upper[0]+2)*self.volume

    def lower_corner_approximation(self):return divergence(self.lower)*self.volume


def local_cell(h):
    assert h>0
    return Cell((1.,0.,0.),(1+h,h,h),'B')


def partition(n):
    assert isinstance(n,int) and n>0
    step=2/n
    return [Cell(tuple(step*i for i in index),tuple(step*(i+1) for i in index),f'cell-{index[0]}-{index[1]}-{index[2]}')
            for index in product(range(n),repeat=3)]


def interfaces(cells):
    grouped={}
    for cell in cells:
        for face in cell.faces():grouped.setdefault(face.key,[]).append(face)
    assert all(len(faces) in [1,2] for faces in grouped.values())
    internal=[tuple(faces) for faces in grouped.values() if len(faces)==2]
    boundary=[faces[0] for faces in grouped.values() if len(faces)==1]
    return internal,boundary


def refinement_record(n):
    cells=partition(n);inside,boundary=interfaces(cells)
    return dict(n=n,cells=len(cells),internal_interfaces=len(inside),exterior_faces=len(boundary),
        exact_cell_sum=sum(c.exact_flux() for c in cells),boundary_flux=sum(f.flux() for f in boundary),
        lower_corner_sum=sum(c.lower_corner_approximation() for c in cells),
        lower_corner_error=16/n,sampling='lower corner, never midpoint')


def sphere_patches(radius=1.,latitude_bands=8,longitudes=16):
    """Equal *curved* area by uniform cos(theta), not flat triangle areas."""
    assert radius>0 and latitude_bands>0 and longitudes>0
    records=[];dphi=2*np.pi/longitudes;dmu=2/latitude_bands
    for i,j in product(range(latitude_bands),range(longitudes)):
        mu0=-1+i*dmu;mu1=mu0+dmu;phi0=j*dphi;phi1=phi0+dphi
        mu=(mu0+mu1)/2;phi=(phi0+phi1)/2
        normal=np.array([np.sqrt(1-mu*mu)*np.cos(phi),np.sqrt(1-mu*mu)*np.sin(phi),mu])
        area=radius*radius*dmu*dphi
        records.append(dict(identity=f'patch-{i}-{j}',mu_range=(mu0,mu1),phi_range=(phi0,phi1),
            center=radius*normal,normal=normal,area=area,flux=radius*area))
    return records


def tilted_patch(h=1.):
    origin=np.array([0.,0.,1.]);u=np.array([h,0.,.3*h]);v=np.array([0.,h,.5*h])
    vertices=np.array([origin,origin+u,origin+u+v,origin+v])
    area_vector=np.cross(u,v)
    components=[area_vector[i]*np.eye(3)[i] for i in range(3)]
    return vertices,area_vector,components
