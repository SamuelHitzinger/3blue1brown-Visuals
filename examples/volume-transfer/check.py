"""Numerical and native object construction checks. Does NOT instantiate a renderer."""
import importlib.util
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)
OUT = Path(os.environ.get('VOLUME_OUTPUT', str(ROOT/'output/volume-transfer-study')))
OUT.mkdir(parents=True, exist_ok=True)
os.environ['EXPLANATION_MATH_CACHE'] = str(OUT/'math-cache')
from manim import config, RendererType
config.renderer = RendererType.OPENGL
config.media_dir = str(OUT/'construction-cache')
import numpy as np
spec = importlib.util.spec_from_file_location('volume_transfer_scene', Path(__file__).with_name('scene.py'))
scene = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scene)

rows = []
points = np.array(list(scene.PARTICLES.values()))
assert len(scene.PARTICLES) == 27
for t in [0, .02, .1, .4, .8]:
    deformed = scene.flow(points, t)
    side_lengths = np.ptp(deformed, axis=0)
    jacobian = np.diag(scene.scales(t))
    determinant = np.linalg.det(jacobian)
    observed_volume_ratio = np.prod(side_lengths)/(2*scene.HALF)**3
    epsilon = 1e-6
    velocity_error = np.max(np.abs((scene.flow(points, t+epsilon)-scene.flow(points, t-epsilon))/(2*epsilon)-deformed*scene.RATES))
    assert abs(observed_volume_ratio-scene.ratio(t)) < 1e-12
    assert abs(determinant-scene.ratio(t)) < 1e-12
    assert velocity_error < 1e-9
    rows.append(dict(t=t, scales=scene.scales(t).tolist(), side_lengths=side_lengths.tolist(),
                     jacobian=jacobian.tolist(), determinant=float(determinant),
                     observed_volume_ratio=float(observed_volume_ratio),
                     velocity_error=float(velocity_error), fractional_secant=scene.finite_rate(t)))
assert abs(scene.RATES.sum()-.6) < 1e-12
assert abs(scene.finite_rate(1e-6)-.6) < 2e-7
assert scene.scales(.8)[1] < 1 and scene.scales(.8)[0] > 1 and scene.scales(.8)[2] > 1

box, particles = scene.make_material_box()
assert len(particles.by_id) == 27
native_meshes = [m for m in box.get_family() if isinstance(m, scene.OpenGLSurface)]
assert len(native_meshes) == 63  # 24 face strips, 12 edge tubes, 27 tracer spheres.
assert all(m.depth_test for m in native_meshes)
assert all(np.isfinite(m.points).all() for m in native_meshes)
particle_centers = {key: marker.get_center().copy() for key, marker in particles.by_id.items()}
original = [(m, m.points.copy()) for m in box.get_family() if m.has_points()]
for m, pts in original:
    m.set_points(pts*scene.scales(.8))
center_error = max(np.linalg.norm(particles.by_id[key].get_center()-center*scene.scales(.8)) for key, center in particle_centers.items())
assert center_error < 1e-12

expressions = [r'\mathbf{v}(x,y,z)=(0.8x,\,-0.5y,\,0.3z)',
               r'L_x/L_{x0}=e^{0.8t}', r'L_y/L_{y0}=e^{-0.5t}', r'L_z/L_{z0}=e^{0.3t}',
               r'\frac{V(t)}{V_0}=e^{0.8t}\,e^{-0.5t}\,e^{0.3t}=e^{0.6t}',
               r'\frac{V(h)/V_0-1}{h}=', r'\longrightarrow\ 0.6',
               r'\left.\frac{1}{V}\frac{dV}{dt}\right|_{t=0}=0.8-0.5+0.3=\nabla\!\cdot\!\mathbf{v}=0.6']
label_sizes=[]
for expression in expressions:
    label = scene.math_body(expression, size=.225)
    label.fix_in_frame()
    assert np.isfinite(label.get_all_points()).all()
    assert label.width < 13.7, (expression, label.width)
    label_sizes.append(dict(expression=expression,width=float(label.width),height=float(label.height)))
from studio.contract import validate
film=json.loads(Path(__file__).with_name('film.json').read_text(encoding='utf-8'))
errors=validate(film)
assert not errors, errors
assert film['duration_seconds'] == scene.DURATION
report=dict(status='passed: numerical and API construction only; no render performed',
            scope='constant diagonal linear field, not a general nonlinear proof',
            trace=float(scene.RATES.sum()), particles=27, native_depth_tested_surfaces=len(native_meshes),
            persistent_marker_center_error=float(center_error), frames_requested_at_60fps=scene.DURATION*60,
            measurements=rows, label_sizes=label_sizes, contract_errors=errors,
            unresolved=['actual encoded timing','motion clarity','occlusion and glyph layout',
                        'independent visual similarity review'])
(OUT/'numerics-and-api.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
