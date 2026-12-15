"""Numerical/source checks, not an artistic or encoded-film verdict."""
import argparse,hashlib,json,sys
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output',type=Path,help='Optional JSON report file in a writable workspace; default: stdout only')
args=parser.parse_args()
sys.dont_write_bytecode=True
import numpy as np
from model import *
from build_timeline import build
import query_model

ROOT=Path(__file__).resolve().parent
film=json.loads((ROOT/'film.json').read_text(encoding='utf-8'))
timeline=build(film)
authored_duration=sum(b['authored_duration'] for b in film['beats'])
assert timeline['visual_iteration_only'] and timeline['duration']==authored_duration
assert all(c['timing_basis']=='authored_visual_timing' for b in timeline['beats'] for c in b['cues'])
assert all(b['start']<=c['time']<b['end'] for b in timeline['beats'] for c in b['cues'])

local=[]
for h in [.8,.4,.2,.1,.05]:
    cell=local_cell(h);pair=sum(f.flux() for f in cell.faces() if f.axis==0)
    quotient=pair/cell.volume
    assert np.isclose(quotient,2+h)
    assert np.isclose(cell.exact_flux()/cell.volume,4+h)
    local.append(dict(h=h,x_pair_flux=pair,volume=cell.volume,finite_x_quotient=quotient,x_derivative=2.,total_divergence_at_corner=4.))

A=Cell((0.,0.,0.),(1.,1.,1.),'A');B=local_cell(1.)
inside,outer=interfaces([A,B]);assert len(inside)==1
fa,fb=inside[0];assert np.allclose(fa.normal,-fb.normal) and np.allclose(fa.center,fb.center)
assert np.isclose(fa.area,1.) and np.isclose(fa.flux(),2.) and np.isclose(fb.flux(),-2.)
assert np.isclose(A.exact_flux(),3.) and np.isclose(B.exact_flux(),5.)

refinement=[];max_cancel=0.
for n in [1,2,4,8]:
    cells=partition(n);inside,outer=interfaces(cells)
    assert len(inside)==3*(n-1)*n*n and len(outer)==6*n*n
    for pair in inside:
        assert np.allclose(pair[0].normal,-pair[1].normal) and np.isclose(pair[0].area,pair[1].area)
        assert np.allclose(field(pair[0].center),field(pair[1].center))
        max_cancel=max(max_cancel,abs(sum(f.flux() for f in pair)))
    for cell in cells:
        assert cell.volume>0 and np.isclose(cell.exact_flux(),cell.integrated_divergence())
        for f in cell.faces():
            corners=f.corners();assert f.area>0 and np.dot(np.cross(corners[1]-corners[0],corners[2]-corners[0]),f.normal)>0
    record=refinement_record(n)
    assert np.isclose(record['boundary_flux'],32) and np.isclose(record['exact_cell_sum'],32)
    assert np.isclose(record['lower_corner_sum'],32-16/n)
    refinement.append(record)
assert max_cancel<1e-12
assert any(np.allclose(c.lower,B.lower) and np.allclose(c.upper,B.upper) for c in partition(2))

spheres=[]
for a in [.7,1.,1.5,2.]:
    patches=sphere_patches(a);area=sum(p['area'] for p in patches);flux=sum(p['flux'] for p in patches)
    assert np.isclose(area,4*np.pi*a*a) and np.isclose(flux,4*np.pi*a**3)
    assert all(np.isclose(np.linalg.norm(p['normal']),1) and np.isclose(p['center']@p['normal'],a) for p in patches)
    spheres.append(dict(radius=a,patch_count=len(patches),area=area,boundary_flux=flux,volume_integral=3*4*np.pi*a**3/3,
        weights='analytic curved area a² Δcos(theta) Δphi'))

for h in [1.,.5,.1]:
    vertices,vector,components=tilted_patch(h)
    assert np.allclose(vector,np.array([-.3,-.5,1])*h*h)
    assert np.allclose(sum(components),vector)
    F0=field(np.mean(vertices,axis=0))
    assert np.isclose(F0@vector,sum(F0@c for c in components))

# Independently check omitted source examples; these checks do not claim teaching.
nodes,weights=np.polynomial.legendre.leggauss(24)
omitted=[]
for a in [1.,1.7]:
    rho=(nodes+1)*a/2
    shell=np.sum(weights*(12*np.pi*rho**4))*a/2
    expected=12*np.pi*a**5/5
    assert np.isclose(shell,expected)
    omitted.append(dict(example=2,radius=a,shell_integral=float(shell),exact=float(expected)))
disk_xy=0.;cap_flux=0.
for r,w in zip((nodes+1)/2,weights/2):
    angles=(np.arange(64)+.5)*2*np.pi/64
    x,y=r*np.cos(angles),r*np.sin(angles);z=1-r*r
    disk_xy+=w*r*np.sum(x*y)*2*np.pi/64
    cap_flux+=w*r*np.sum(x*y*(4*z+1))*2*np.pi/64
assert abs(disk_xy)<1e-12 and abs(cap_flux)<1e-12

# The query model retains metadata for its original standalone 26-second study.
# Use its numerical checks, then report this assembly's actual contract clock.
query_evidence=query_model.check()
query_evidence.pop('duration');query_evidence.pop('frames');query_evidence.pop('visits')
query_evidence['visit_order']=[1.,-2.,-1.,1.]
query_evidence['visits']=[dict(c=c,pairs=query_model.query(c)['pairs'].tolist(),
                             total=query_model.query(c)['total']) for c in query_evidence['visit_order']]
q=query_model.query(1.)
assert np.allclose(q['lower'],[.6,-.4,-.4]) and np.allclose(q['upper'],[1.4,.4,.4])
assert np.isclose(q['total'],4.) and np.isclose(B.exact_flux()/B.volume,5.)
assert np.isclose(2*B.lower[0]+2,4.) and np.isclose(2*B.center[0]+2,5.)
query_evidence['B_vs_Q']=dict(B_lower=list(B.lower),B_upper=list(B.upper),
    B_corner_divergence=4.,B_center_divergence=5.,B_finite_quotient=5.,Q_center1_quotient=4.)
query_evidence['meaning_passage_duration']=next(b['authored_duration'] for b in film['beats'] if b['id']=='meaning-and-units')

report=dict(passed=True,scope='source and numerics only; encoded-film quality outside this check',duration=authored_duration,expected_frames_at60=round(authored_duration*60),
    local_query=query_evidence,local_cell=local,shared_face=dict(flux_A=fa.flux(),flux_B=fb.flux(),area=fa.area,same_field=True),
    original_cell_B_retained_in_partition=True,refinement=refinement,max_internal_cancellation_error=max_cancel,
    spheres=spheres,tilted_patch_area_vector_identity='passed',omitted_example2=omitted,
    omitted_example3=dict(upward_disk_flux=float(disk_xy),outward_cap_flux=float(cap_flux)),
    hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [ROOT/'model.py',ROOT/'query_model.py',ROOT/'film.json']},
    derived_timeline_sha256=hashlib.sha256(json.dumps(timeline,indent=2,ensure_ascii=False).encode('utf-8')).hexdigest(),
    derived_timeline_serialization='UTF-8 JSON, indent=2, ensure_ascii=False, LF separators, no trailing newline; generated in memory')
if args.output is not None:
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
