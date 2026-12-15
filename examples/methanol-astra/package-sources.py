"""Package editable source and current evidence without dependency junctions/media."""
from pathlib import Path
import hashlib
import json
import zipfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/methanol-astra'
paths = list((ROOT / 'examples/methanol-astra').rglob('*'))
paths += list((OUT / 'vendor/shared/animlib').rglob('*'))
paths += list((OUT / 'vendor').glob('*.*'))
paths += list(OUT.glob('*.json')) + list(OUT.glob('*.md'))
for scene in sorted((OUT / 'scenes').glob('s??')):
    paths += list(scene.glob('*.json'))
    paths += [scene / 'initial.png', scene / 'endpoint.png']
paths += list((OUT / 'proof/scenes/proof').glob('*.json'))
archive = OUT / 'methanol-combustion-editable.zip'
entries = []
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for path in sorted(set(paths)):
        if not path.is_file() or path.is_symlink() or '__pycache__' in path.parts:
            continue
        if path.name == 'source-package-manifest.json':
            continue
        relative = path.relative_to(ROOT).as_posix()
        data = path.read_bytes()
        z.writestr(relative, data)
        entries.append({'path': relative, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    z.writestr('source-package-contents.json', json.dumps(entries, indent=2))
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    for entry in entries:
        assert hashlib.sha256(z.read(entry['path'])).hexdigest() == entry['sha256']
report = {'status': 'passed', 'file': str(archive), 'bytes': archive.stat().st_size,
          'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'files': len(entries),
          'contents': entries, 'exclusions': ['Node dependency junction', 'Python environment', 'encoded media', 'dense review images'],
          'portability': 'Source archive preserves project paths; install dependencies listed in runtime-manifest.json on another machine.'}
(OUT / 'source-package-manifest.json').write_text(json.dumps(report, indent=2))
print(json.dumps({k: v for k, v in report.items() if k != 'contents'}))
