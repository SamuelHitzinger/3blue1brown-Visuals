"""Verify every encoded frame, clock, stream and snapshotted native source hash."""
from pathlib import Path
import argparse
import hashlib
import json
import av

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/matrix-astra'
parser = argparse.ArgumentParser()
parser.add_argument('--file', type=Path, default=OUT / 'film.mp4')
parser.add_argument('--duration', type=float, required=True)
parser.add_argument('--width', type=int, default=1920)
parser.add_argument('--height', type=int, default=1080)
parser.add_argument('--sample-times', default='')
args = parser.parse_args()
film = args.file.resolve()
expected_frames = round(args.duration * 30)
assert abs(expected_frames / 30 - args.duration) < 1e-8
samples = {round(float(t) * 30) for t in args.sample_times.split(',') if t.strip()}
if samples:
    sample_dir = film.parent / 'encoded-review'
    sample_dir.mkdir(exist_ok=True)
count = 0
with av.open(str(film)) as container:
    assert len(container.streams.video) == 1
    assert len(container.streams.audio) == 0, 'Film must be silent'
    stream = container.streams.video[0]
    assert (stream.width, stream.height) == (args.width, args.height)
    assert stream.average_rate == 30
    for index, frame in enumerate(container.decode(video=0)):
        assert frame.pts is not None
        assert abs(float(frame.pts * frame.time_base) - index / 30) < 1e-8, index
        assert (frame.width, frame.height) == (args.width, args.height)
        if index in samples:
            frame.to_image().save(sample_dir / f'frame-{index / 30:08.3f}.png')
        count += 1
    assert count == expected_frames, (count, expected_frames)
    duration = float(stream.duration * stream.time_base)
    assert abs(duration - args.duration) < 1e-8, duration

manifest = json.loads((OUT / 'vendor/source-manifest.json').read_text())
for entry in manifest['files']:
    source = OUT / 'vendor/frontend/animlib' / entry['path']
    assert hashlib.sha256(source.read_bytes()).hexdigest() == entry['sha256'], source
report = {
    'status': 'passed', 'file': str(film), 'duration_seconds': duration,
    'frames': count, 'width': args.width, 'height': args.height,
    'fps': 30, 'audio_streams': 0, 'every_frame_decoded': True,
    'every_timestamp_on_30fps_grid': True,
    'source_files_match_snapshot_manifest': len(manifest['files']),
    'library_commit': manifest['commit'],
    'film_sha256': hashlib.sha256(film.read_bytes()).hexdigest(),
    'encoded_sample_times': sorted(i / 30 for i in samples if i < count),
    'perceptual_review': 'Separate from stream verification; decoding is not a visual quality judgment.'
}
(film.parent / 'media-verification.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
