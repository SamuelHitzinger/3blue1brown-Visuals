"""Decode every delivery frame and record exact media evidence."""
import av
import hashlib
import json
import sys
from pathlib import Path
import numpy as np

root = Path(__file__).absolute().parents[2]
targets = sys.argv[1:] or ['output/sine-retry/film.mp4']
for target in targets:
    path = root / target
    c = av.open(str(path))
    assert len(c.streams.video) == 1 and not c.streams.audio
    v = c.streams.video[0]
    assert (v.width, v.height, v.average_rate) == (1280, 720, 30)
    count = 0
    for count, frame in enumerate(c.decode(video=0), 1):
        assert abs(float(frame.pts * frame.time_base) - (count - 1) / 30) < 1e-8
        assert np.std(frame.to_ndarray(format='rgb24')) > 8
    assert count == 900
    assert float(v.duration * v.time_base) == 30
    report = dict(status='passed', frames=count, duration_seconds=30,
                  width=1280, height=720, fps=30, audio_streams=0,
                  every_frame_decoded=True, every_timestamp_verified=True,
                  sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    path.with_name('media-verification.json').write_text(json.dumps(report, indent=2))
    print(path, json.dumps(report))
