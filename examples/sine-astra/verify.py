"""Decode every delivery frame and verify media and unchanged native engine source."""
from pathlib import Path
import hashlib
import json
import sys
import zipfile
import av
import numpy as np

ROOT = Path(__file__).absolute().parents[2]
OUT = ROOT / 'output/sine-astra'
proof = '--proof' in sys.argv
film = OUT / ('proof.mp4' if proof else 'film.mp4')
expected_frames = 210 if proof else 900
with av.open(str(film)) as container:
    assert len(container.streams.video) == 1
    assert len(container.streams.audio) == 0
    stream = container.streams.video[0]
    assert (stream.width, stream.height) == (1280, 720)
    assert stream.average_rate == 30
    for count, frame in enumerate(container.decode(video=0), 1):
        assert abs(float(frame.pts * frame.time_base) - (count-1)/30) < 1e-8
        pixels = frame.to_ndarray(format='rgb24')
        assert np.std(pixels) > 8, f'Unexpected blank at {count}'
    assert count == expected_frames
    duration = float(stream.duration * stream.time_base)
    assert duration == expected_frames/30

native = ROOT / 'output/euler-animlib-0030-0100'
verified_files = 0
with zipfile.ZipFile(native / 'main-source.zip') as archive:
    for name in archive.namelist():
        if name.startswith('frontend/animlib/src/') and not name.endswith('/'):
            assert archive.read(name) == (native / 'vendor' / name).read_bytes(), name
            verified_files += 1
assert verified_files > 10
source = ROOT / 'examples/sine-astra' / ('proof.scene.js' if proof else 'scene.js')
report = {
    'status': 'passed', 'file': film.name, 'duration_seconds': duration,
    'frames': count, 'width': 1280, 'height': 720, 'fps': 30,
    'audio_streams': 0, 'every_frame_decoded': True,
    'every_timestamp_on_30fps_grid': True,
    'native_source_files_identical_to_main_archive': verified_files,
    'main_commit': 'c842afa84838a72fd2f8a3acfe8b5d5db2789f97',
    'film_sha256': hashlib.sha256(film.read_bytes()).hexdigest(),
    'source_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
}
(OUT / ('proof-verification.json' if proof else 'verification.json')).write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
