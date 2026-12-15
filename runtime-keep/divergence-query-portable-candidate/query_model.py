"""Exact centered-cube measurements in one normalized stationary field."""
from itertools import product
import numpy as np

H = .8
ARROW_SCALE = .4
VISITS = (-2., -1., 1.)
DURATION = 26.

def field(p):
    x,y,z=np.asarray(p,dtype=float)
    return np.array([1+x*x,y,z])

def query(c):
    center=np.array([float(c),0.,0.]); half=H/2
    lower=center-half;upper=center+half
    faces=[]
    for axis in range(3):
        for sign in (-1,1):
            normal=np.eye(3)[axis]*sign
            point=center+half*normal
            # Distinct actual samples on each face expose parallel shafts.
            if axis==0:point+=np.array([0,sign*.20,sign*.15])
            if axis==1:point+=np.array([-sign*.20,0,-sign*.10])
            if axis==2:point+=np.array([sign*.15,-sign*.10,0])
            value=field(point)
            component=value[axis]*np.eye(3)[axis]
            signed=float(np.dot(value,normal))
            faces.append(dict(axis=axis,sign=sign,normal=normal,point=point,
                              vector=value,component=component,
                              endpoint=point+ARROW_SCALE*component,
                              area=H*H,flux=signed*H*H,signed=signed))
    pairs=np.array([sum(f['flux'] for f in faces if f['axis']==a)/H**3 for a in range(3)])
    edges=[]
    for axis in range(3):
        other=[i for i in range(3) if i!=axis]
        for bits in product((0,1),repeat=2):
            a=lower.copy();b=a.copy();b[axis]=upper[axis]
            for i,bit in zip(other,bits):a[i]=b[i]=(lower,upper)[bit][i]
            edges.append((a,b,axis))
    return dict(c=float(c),center=center,lower=lower,upper=upper,faces=faces,
                edges=edges,pairs=pairs,total=float(sum(pairs)),volume=H**3)

def check():
    max_error=0.
    for c in np.linspace(-2,1,601):
        s=query(c)
        assert np.allclose(s['pairs'],[2*c,1,1],atol=1e-12)
        max_error=max(max_error,abs(s['total']-(2*c+2)))
        for f in s['faces']:
            assert f['area']>0 and np.all(f['point']>=s['lower']) and np.all(f['point']<=s['upper'])
            assert np.allclose(f['endpoint']-f['point'],ARROW_SCALE*f['component'])
            assert np.isclose(np.dot(f['point']-s['center'],f['normal']),H/2)
    return dict(samples=601,max_total_error=max_error,h=H,area=H**2,volume=H**3,
                arrow_scale=ARROW_SCALE,visits=[dict(c=c,pairs=query(c)['pairs'].tolist(),total=query(c)['total']) for c in VISITS],
                duration=DURATION,frames=round(DURATION*60),meaning='Moving measurement query, not particles',
                equality_scope='Exact finite-cube center equality for this specific field only')

if __name__=='__main__':
    import json
    print(json.dumps(check(),indent=2))
