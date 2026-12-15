"""Extract encoded-frame evidence and validate the delivery clock, after rendering."""
import json
import os
from pathlib import Path
import shutil
import av

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('VOLUME_OUTPUT', str(ROOT/'output/volume-transfer-study')))
duration = json.loads(Path(__file__).with_name('film.json').read_text(encoding='utf-8'))['duration_seconds']
source = OUT/'media/videos/scene/1080p60/VolumeTransfer.mp4'
target = OUT/'film.mp4'
shutil.copyfile(source, target)
times = [.9, 3.5, 6, 9, 11.9, 12.8, 13.5, 14.4, 15.2, 15.8, 16.6,
         17.5, 18, 18.5, 19, 19.5, 20, 20.5, 21, 21.5, 22.5, 23.5,
         24.75, 24.9, 25.65, 26.5, 27.5, 28.5, 29.7, 30.3, 30.8, 32.4, 35.4]
destination = OUT/'frames'
destination.mkdir(exist_ok=True)
with av.open(str(target)) as video:
    stream = video.streams.video[0]
    metadata = dict(width=stream.width, height=stream.height, fps=str(stream.average_rate),
                    frames_reported=stream.frames, duration=float(stream.duration*stream.time_base),
                    audio_streams=len(video.streams.audio))
    assert (stream.width, stream.height) == (1920, 1080)
    assert stream.average_rate == 60
    assert not video.streams.audio
    chosen = {round(t*60):t for t in times}
    count = 0
    pts = []
    for index, frame in enumerate(video.decode(video=0)):
        count += 1
        pts.append(float(frame.pts*frame.time_base))
        if index in chosen:
            frame.to_image().save(destination/f'{chosen[index]:05.2f}.png')
    assert count == round(duration*60), count
    assert all(abs((b-a)-1/60) < 1e-9 for a,b in zip(pts,pts[1:]))
    assert abs(pts[-1]-(duration-1/60)) < 1e-9
metadata.update(frames_decoded=count, requested_duration=duration, first_pts=pts[0], last_pts=pts[-1],
                all_frame_intervals_are_1_over_60=True, timestamp_samples=times,
                silent_visual_only=True, independent_visual_review='pending',
                claim_limit='Encoded clock and sampled stills do not establish continuous motion quality.')
(OUT/'encoded-video-report.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
print(json.dumps(metadata,indent=2))
