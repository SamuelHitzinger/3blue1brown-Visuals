"""Extract the requested silent interval and verify every decoded pixel."""
from pathlib import Path
from fractions import Fraction
from itertools import zip_longest
import hashlib
import json
import subprocess
import sys

import av
import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1])
DEST = ROOT / "output" / "euler-exact-0400-1000"
DEST.mkdir(parents=True, exist_ok=True)
OUTPUT = DEST / "Euler_04m00s-10m00s_silent_lossless.mp4"
START, END = Fraction(240), Fraction(600)

command = [
    imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-loglevel", "warning", "-y",
    "-i", str(SOURCE), "-map", "0:v:0", "-an", "-sn", "-dn",
    "-vf", "trim=start=240:end=600,setpts=PTS-STARTPTS", "-t", "360",
    "-c:v", "libx264", "-preset", "fast", "-qp", "0",
    "-pix_fmt", "yuv420p", "-r", "30", "-fps_mode", "cfr",
    "-color_range", "tv", "-color_primaries", "bt709",
    "-color_trc", "bt709", "-colorspace", "bt709",
    "-map_metadata", "-1", "-movflags", "+faststart", str(OUTPUT),
]
print("Encoding lossless silent interval", flush=True)
with (DEST / "encode.log").open("w", encoding="utf-8") as log:
    subprocess.run(command, stdout=log, stderr=log, check=True)

print("Comparing every decoded source/output frame", flush=True)
original = av.open(str(SOURCE))
result = av.open(str(OUTPUT))
sv = original.streams.video[0]
ov = result.streams.video[0]
original.seek(int(START / sv.time_base), stream=sv, backward=True)

def source_frames():
    for frame in original.decode(sv):
        timestamp = frame.pts * frame.time_base
        if timestamp < START:
            continue
        if timestamp >= END:
            break
        yield frame

assert len(result.streams.video) == 1
assert len(result.streams.audio) == 0
assert (sv.width, sv.height) == (ov.width, ov.height) == (1280, 720)
assert sv.average_rate == ov.average_rate == 30
color_keys = ("color_range", "color_primaries", "color_trc", "colorspace")
source_color = {k: getattr(sv.codec_context, k) for k in color_keys}
output_color = {k: getattr(ov.codec_context, k) for k in color_keys}
assert source_color == output_color
source_hash, output_hash = hashlib.sha256(), hashlib.sha256()
count = 0
first_source_time = None
for a, b in zip_longest(source_frames(), result.decode(ov)):
    assert a is not None and b is not None, "Frame count differs"
    assert a.format.name == b.format.name == "yuv420p"
    source_time = a.pts * a.time_base
    output_time = b.pts * b.time_base
    if first_source_time is None:
        first_source_time = source_time
    assert source_time == START + Fraction(count, 30), (count, source_time)
    assert output_time == Fraction(count, 30), (count, output_time)
    aa, bb = a.to_ndarray(), b.to_ndarray()
    assert np.array_equal(aa, bb), f"Pixel mismatch at frame {count}"
    source_hash.update(aa.tobytes())
    output_hash.update(bb.tobytes())
    if count == 300:
        b.to_image().save(DEST / "preview.png")
    count += 1
    if count % 1800 == 0:
        print(f"Verified {count}/10800 frames", flush=True)

assert count == 10800, count
assert ov.duration * ov.time_base == 360
assert source_hash.hexdigest() == output_hash.hexdigest()
report = {
    "source": str(SOURCE), "output": str(OUTPUT),
    "interval_seconds": {"start_inclusive": 240, "end_exclusive": 600},
    "duration_seconds": 360, "width": 1280, "height": 720, "fps": 30,
    "frames_compared": count, "pixel_mismatches": 0,
    "audio_streams": 0, "pixel_format": "yuv420p",
    "color_metadata": output_color,
    "source_decoded_pixels_sha256": source_hash.hexdigest(),
    "output_decoded_pixels_sha256": output_hash.hexdigest(),
    "verification": "Every decoded Y, U, and V sample is identical; all frame timestamps checked; color metadata matches.",
    "provenance": "Lossless excerpt of user-supplied original footage, not newly generated animation.",
    "size_bytes": OUTPUT.stat().st_size,
}
(DEST / "verification.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
original.close()
result.close()
print(json.dumps(report, indent=2), flush=True)
