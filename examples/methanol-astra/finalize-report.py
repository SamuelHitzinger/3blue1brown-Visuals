"""Attest delivery against current sources, reviewed renders and chemical checks."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/methanol-astra'
PROJECT = ROOT / 'examples/methanol-astra'
read = lambda p: json.loads(p.read_text())
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
media = read(OUT / 'media-verification.json')
chemistry = read(OUT / 'chemistry-verification.json')
boundaries = read(OUT / 'boundary-verification.json')
manifest = read(PROJECT / 'generated/manifest.json')
integrated = read(OUT / 'final-review.json')
assert media['status'] == chemistry['status'] == boundaries['status'] == 'passed'
assert chemistry['complete'] and len(manifest) == 3
assert media['film_sha256'] == sha(OUT / 'film.mp4') == integrated['film_sha256']
assert media['frames'] == 3600 and media['duration_seconds'] == 120
assert all(v == 'ready' for v in integrated['verdicts'].values())
assert not integrated['unresolved_material_findings']
current_sources = []
reviews = []
for entry in manifest:
    scene = OUT / 'scenes' / entry['id']
    review = read(scene / 'independent-review.json')
    source_hash = sha(PROJECT / 'generated' / entry['file'])
    assert source_hash == entry['source_sha256'] == review['source_sha256']
    assert review['film_sha256'] == sha(scene / 'film.mp4')
    assert all(v == 'ready' for v in review['verdicts'].values())
    attestation = next(r for r in integrated['scene_reviews'] if r['scene'] == entry['id'])
    assert attestation['review_sha256'] == sha(scene / 'independent-review.json')
    assert attestation['source_sha256'] == source_hash
    current_sources.append({'id': entry['id'], 'sha256': source_hash})
    reviews.append({'id': entry['id'], 'source_sha256': source_hash, 'verdicts': review['verdicts']})
assert chemistry['source_hashes'] == boundaries['source_hashes'] == current_sources
report = {'status': 'verified within disclosed review modality', 'film': media,
          'scenes': reviews, 'chemistry_checks': chemistry['records'],
          'native_boundaries_passed': len(boundaries['boundaries']),
          'integrated_review': integrated['verdicts'], 'full_film_review_count': integrated['review_number'],
          'limits': integrated['limits'],
          'implementation': 'Unmodified updated native animlib, real 3D geometry and depth testing, native GPU PNG export then FFmpeg encoding.'}
(OUT / 'delivery-verification.json').write_text(json.dumps(report, indent=2))
(OUT / 'VERIFICATION.md').write_text(f'''# Methanol combustion in 3D

Playable film: **120 seconds, 1920×1080, 30 fps, silent**.

Fresh Astra high orchestrator used supplied ANI1 and ORCH1 skills, with three separate scene authors and independent parent review.

- All 3,600 encoded frames decode at correct timestamps; no audio stream.
- Both native scene handoffs preserve persistent objects and camera.
- Chemical checks verify conserved 18-atom inventory, stable element colors, final bent water and linear carbon dioxide; detailed sample coverage is in `chemistry-verification.json`.
- Current scene source hashes match chemical checks, accepted renders and independent reviews.
- Updated library: `shared/animlib`, commit `9acab7cf13327071d871ed1c46d464e3bcf4b8b0`. The requested former `frontend/animlib` location moved in this revision.
- Film SHA256: `{media['film_sha256']}`.

The overall atom rearrangement is schematic, not a single elementary collision or molecular-dynamics simulation. Selected intermediates omit partners and branches. Energy diagrams are qualitative. See `examples/methanol-astra/scientific-sources.md` for scientific sources and assumptions.

**Review limit:** independent review used ordered native and encoded frames. Continuous normal-speed perceptual playback remains unverified. Full decoding is technical evidence and does not certify every intermediate image's visual quality.

`methanol-combustion-editable.zip` includes scene sources, supplied skills, current native library snapshot, timing, runtime manifest and evidence. Installed dependencies, dense native frames and encoded media are excluded. See the source README for reproduction details.
''', encoding='utf-8')
print(json.dumps({'status': report['status'], 'film_sha256': media['film_sha256'], 'scenes': len(reviews)}))
