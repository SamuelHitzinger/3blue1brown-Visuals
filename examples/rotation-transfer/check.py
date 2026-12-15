"""Check analytic rotations and the authored film contract without rendering."""
import ast
import json
import sys
from pathlib import Path
sys.dont_write_bytecode = True
from model import verify
from build_timeline import build

root = Path(__file__).resolve().parent
film = json.loads((root/'film.json').read_text(encoding='utf-8'))
timeline = build(film)
math = verify()
assert timeline['duration'] == 60
assert timeline['events'] == {'left_first': [16, 21], 'left_second': [25, 30],
                               'right_first': [34, 39], 'right_second': [43, 48]}
assert all(beat['start'] < beat['end'] for beat in timeline['beats'])
for name in ['scene.py', 'model.py', 'build_timeline.py']:
    ast.parse((root/name).read_text(encoding='utf-8'), filename=name)
print(json.dumps({'contract': 'passed', 'duration': timeline['duration'],
                  'analytic_geometry': math, 'render_and_visual_review': 'required separately'}, indent=2))
