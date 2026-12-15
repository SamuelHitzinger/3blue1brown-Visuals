"""Attest final delivery against current source, media and independent reviews."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/matrix-astra'
PROJECT = ROOT / 'examples/matrix-astra'
read = lambda p: json.loads(p.read_text())
media = read(OUT / 'media-verification.json')
math = read(OUT / 'math-verification.json')
boundaries = read(OUT / 'boundary-verification.json')
manifest = read(PROJECT / 'generated/manifest.json')
integrated = read(OUT / 'final-review.json')
assert media['status'] == math['status'] == boundaries['status'] == 'passed'
assert media['film_sha256'] == hashlib.sha256((OUT / 'film.mp4').read_bytes()).hexdigest()
assert media['frames'] == 6720 and media['duration_seconds'] == 224
assert integrated['film_sha256'] == media['film_sha256']
assert all(v == 'ready' for v in integrated['verdicts'].values())
assert not integrated['unresolved_material_findings']
scenes = []
offset = 0
for entry, math_scene in zip(manifest, math['scenes'], strict=True):
    review = read(OUT / 'scenes' / entry['id'] / 'independent-review.json')
    source_hash = hashlib.sha256((PROJECT / 'generated' / entry['file']).read_bytes()).hexdigest()
    assert source_hash == entry['source_sha256'] == math_scene['source_sha256'] == review['source_sha256']
    assert all(v == 'ready' for v in review['verdicts'].values())
    integrated_scene = next(s for s in integrated['scene_reviews'] if s['scene'] == entry['id'])
    assert integrated_scene['source_sha256'] == source_hash
    assert integrated_scene['review_sha256'] == hashlib.sha256((OUT / 'scenes' / entry['id'] / 'independent-review.json').read_bytes()).hexdigest()
    scenes.append({'id': entry['id'], 'start': offset, 'end': offset + entry['duration'],
                   'source_sha256': source_hash, 'review': review['verdicts'], 'math_errors': math_scene['error_count']})
    offset += entry['duration']
report = {'status': 'rendered and verified with disclosed perceptual modality limit',
          'film': media, 'scenes': scenes, 'integrated_review': integrated['verdicts'], 'full_film_review_count': integrated['review_number'], 'native_boundaries_passed': len(boundaries['boundaries']),
          'maximum_geometry_error_pixels': max(s['max_error_pixels'] for s in math['scenes']),
          'mathematical_tests': ['Shared basis origin at every frame timestamp', 'Visible v = 1.5 e1 + 0.75 e2',
                                  'All endpoint matrices', 'Both commuting maps equal 2R', 'Every visible figure vertex follows its current basis map'],
          'source_authorship': 'Seven separately delegated scene authors; reviewer independent of scene authors and orchestrator',
          'known_remaining_limit': 'Continuous normal-speed perceptual playback unavailable to agents. Ordered native and encoded samples were reviewed; complete stream decoding does not substitute for watching every intermediate frame.',
          'implementation': 'Current requested animlib native QuickJS + MathJax + CanvasRenderer + Dawn WebGPU D3D12; no Manim or source-video raster reuse'}
(OUT / 'delivery-verification.json').write_text(json.dumps(report, indent=2))
text = f'''# Matrix multiplication is composition

Completed playable film: **224 seconds (3:44), 1920 × 1080, 30 fps, silent**.

All seven supplied scenes are present in order with their original durations and fixed geometry/formula-panel layout. Seven separate scene authors implemented the modules; an independent reviewer inspected native and encoded samples and issued separate reasoning, readability, reference-style and technical verdicts.

- Every one of the 6,720 encoded frames decoded successfully, with correct timestamps and no audio stream.
- All six native scene boundaries preserve inherited objects and camera at tolerance 1e-7.
- Every-frame mathematical checks pass; maximum tested geometry error is {report['maximum_geometry_error_pixels']:.3g} pixels. The commuting example yields 2R in both orders; all visible final figure vertices follow the same map as their basis vectors.
- Current generated-source hashes match accepted scene reviews and mathematical checks. The actual requested library snapshot is commit 1d4aa2faded5e3420f623173a72ce6606edefc36; its 20 source/config/documentation hashes were verified.
- Film SHA256: `{media['film_sha256']}`.

Editable modules, supplied inputs, generated native scenes, renderer/build/verification scripts and the actual library snapshot are included in `matrix-composition-editable.zip`. Dependencies and encoded media are excluded; see `examples/matrix-astra/README.md` for reproduction details.

**Review limit:** Agents could inspect ordered native and encoded frames but had no continuous normal-speed video playback inspection tool. That review modality remains unverified. Full decoding is technical evidence, not a claim of continuous perceptual review. No material defect was identified in the sampled review.

Detailed evidence: `delivery-verification.json`, `media-verification.json`, `math-verification.json`, `boundary-verification.json`, scene `independent-review.json` records, final integrated review, and `source-package-manifest.json`.
'''
(OUT / 'VERIFICATION.md').write_text(text, encoding='utf-8')
print(json.dumps({'status': report['status'], 'film_sha256': media['film_sha256'], 'scenes': len(scenes)}))
