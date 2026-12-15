"""Assemble only current, verified scene exports without re-encoding their frames."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/methanol-astra'
GENERATED = ROOT / 'examples/methanol-astra/generated'
manifest = json.loads((GENERATED / 'manifest.json').read_text())
assert len(manifest) == 3, 'Expected all three production scenes'
total_duration = sum(s['duration'] for s in manifest)
sources = []
entries = []
offset = 0
for scene in manifest:
    source_hash = hashlib.sha256((GENERATED / scene['file']).read_bytes()).hexdigest()
    scene_dir = OUT / 'scenes' / scene['id']
    report = json.loads((scene_dir / 'render-report.json').read_text())
    media = json.loads((scene_dir / 'media-verification.json').read_text())
    film = scene_dir / 'film.mp4'
    film_hash = hashlib.sha256(film.read_bytes()).hexdigest()
    assert report['source_sha256'] == source_hash, f"Stale source: {scene['id']}"
    assert report['dependency_sources'] == sources, f"Stale predecessor: {scene['id']}"
    assert report['film_sha256'] == media['film_sha256'] == film_hash
    assert media['status'] == 'passed'
    assert media['frames'] == round(scene['duration'] * 30)
    assert (media['width'], media['height'], media['fps'], media['audio_streams']) == (1920, 1080, 30, 0)
    sources.append({'id': scene['id'], 'sha256': source_hash})
    entries.append({'id': scene['id'], 'start': offset, 'end': offset + scene['duration'],
                    'source_sha256': source_hash, 'film_sha256': film_hash,
                    'file': str(film)})
    offset += scene['duration']
boundaries = json.loads((OUT / 'boundary-verification.json').read_text())
assert boundaries['status'] == 'passed'
assert len(boundaries['boundaries']) == len(manifest) - 1
assert boundaries['source_hashes'] == sources
concat = OUT / 'concat.txt'
concat.write_text(''.join("file '" + Path(e['file']).as_posix().replace("'", "'\\''") + "'\n" for e in entries), encoding='utf-8')
ffmpeg = ROOT / '.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
subprocess.run([str(ffmpeg), '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(concat),
                '-map', '0:v:0', '-c', 'copy', '-an', '-movflags', '+faststart', str(OUT / 'film.mp4')], check=True)
(OUT / 'assembly-manifest.json').write_text(json.dumps({'duration': offset, 'fps': 30, 'scenes': entries}, indent=2))
subprocess.run([sys.executable, str(ROOT / 'examples/methanol-astra/verify-media.py'), '--duration', str(total_duration),
                '--sample-times', ','.join(str(t) for t in [0, *[t for e in entries[1:] for t in [e['start'] - 1/30, e['start']]], total_duration - 1/30])], check=True)
