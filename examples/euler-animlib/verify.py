"""Verify delivery metadata, every decoded frame, and the archived library identity."""
from pathlib import Path
import hashlib
import json
import re
import zipfile
import av
import numpy as np

ROOT = Path(__file__).absolute().parents[2]
OUT = ROOT / 'output/euler-animlib-0030-0100'
film = OUT / 'film.mp4'
container = av.open(str(film))
assert len(container.streams.video) == 1 and len(container.streams.audio) == 0
stream = container.streams.video[0]
assert (stream.width, stream.height) == (1280, 720)
assert stream.average_rate == 30
count = 0
for count, frame in enumerate(container.decode(video=0), 1):
    assert abs(float(frame.pts * frame.time_base) - (count - 1) / 30) < 1e-8
    image = frame.to_ndarray(format='rgb24')
    assert np.std(image) > 8, f'Unexpected blank image at frame {count}'
assert count == 900
assert float(stream.duration * stream.time_base) == 30

verified_library_files = 0
with zipfile.ZipFile(OUT / 'main-source.zip') as archive:
    for name in archive.namelist():
        if name.startswith('frontend/animlib/src/') and not name.endswith('/'):
            assert archive.read(name) == (OUT / 'vendor' / name).read_bytes(), name
            verified_library_files += 1
assert verified_library_files > 10

source = (ROOT / 'examples/euler-animlib/scene.js').read_text(encoding='utf8')
assert not re.search(r'\b(import|fetch|ImageMobject|VideoMobject|Image|video)\s*\(', source)
cues = [int(n) for n in re.findall(r'\b(?:hold|animate)\((\d+)', source)]
expected = [87,117,211,241,312,352,454,484,544,576,595,666,711,807,834,868,888,900]
assert cues == expected, cues
report = {
    'status': 'passed', 'duration_seconds': 30, 'frames': count,
    'width': 1280, 'height': 720, 'fps': 30, 'audio_streams': 0,
    'every_frame_decoded': True, 'every_timestamp_on_30fps_grid': True,
    'native_library_source_files_identical_to_main_archive': verified_library_files,
    'same_event_frame_numbers_as_approved_variation': cues,
    'scene_contains_only_authored_native_geometry_and_text': True,
    'film_sha256': hashlib.sha256(film.read_bytes()).hexdigest(),
    'source_sha256': hashlib.sha256(source.encode()).hexdigest(),
}
(OUT / 'verification.json').write_text(json.dumps(report, indent=2), encoding='utf8')
print(json.dumps(report, indent=2))
