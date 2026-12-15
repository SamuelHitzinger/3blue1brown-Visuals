"""Measured PCM assembly, captions, and FFmpeg access."""
import math
import hashlib
from fractions import Fraction
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave


def ffmpeg():
    binary = os.environ.get("FFMPEG_BINARY") or shutil.which("ffmpeg")
    if binary:
        return binary
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def run_ffmpeg(*args):
    result = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", *map(str, args)],
                            capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(f"FFmpeg failed: {result.stderr[-3000:]}")


def _file_sha256(path):
    with open(path, "rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def _inspect_video_clock(path, fps, expected_frames, width, height):
    """Decode only a candidate for bounded concat-clock recovery."""
    import av
    max_drift = Fraction(0)
    count = 0
    with av.open(str(path)) as container:
        if len(container.streams) != 1 or len(container.streams.video) != 1:
            raise ValueError("Clock recovery requires one video stream and no other streams")
        stream = container.streams.video[0]
        if (stream.width, stream.height) != (width, height):
            raise ValueError("Clock recovery cannot change dimensions")
        rate = stream.average_rate
        for index, frame in enumerate(container.decode(video=0)):
            if frame.pts is None or frame.time_base is None:
                raise ValueError("Missing decoded timestamp; cannot prove frame grid")
            position = frame.pts * frame.time_base * fps
            drift = abs(position - index)
            if round(position) != index or drift >= Fraction(1, 2):
                raise ValueError(f"Decoded frame {index} does not match requested frame grid")
            max_drift = max(max_drift, drift / fps)
            count += 1
        if count != expected_frames:
            raise ValueError(f"Decoded frame count {count} differs from expected {expected_frames}")
    return {"frames": count, "average_rate": str(rate),
            "max_grid_drift_seconds": float(max_drift),
            "exact": max_drift == 0 and rate == fps}


def _packet_signature(path):
    import av
    digest = hashlib.sha256()
    count = 0
    with av.open(str(path)) as container:
        stream = container.streams.video[0]
        codec = (stream.codec_context.name, stream.codec_context.extradata, stream.width, stream.height)
        for packet in container.demux(stream):
            if not packet.size:
                continue  # Decoder flush sentinel, not a compressed packet.
            payload = bytes(packet)
            digest.update(len(payload).to_bytes(8, "big"))
            digest.update(payload)
            count += 1
    return count, digest.hexdigest(), codec


def prepare_video_clock(source, destination, *, fps, duration, width, height):
    """Losslessly recover small Manim concat rounding drift, or fail closed.

    Call only after render dimensions/duration pass and average_rate differs
    from the requested rate. Raw input and existing destination survive failure.
    """
    import av
    source, destination = Path(source).resolve(), Path(destination).resolve()
    if source == destination or (destination.exists() and source.samefile(destination)):
        raise ValueError("Clock recovery destination must not alias its source")
    fps = Fraction(str(fps))
    if fps <= 0 or not math.isfinite(duration) or duration <= 0:
        raise ValueError("Clock recovery needs a positive rate and duration")
    expected_frames = round(Fraction(str(duration)) * fps)
    if expected_frames < 1:
        raise ValueError("Clock recovery needs at least one expected frame")
    before_hash = _file_sha256(source)
    before = _inspect_video_clock(source, fps, expected_frames, width, height)
    if before["exact"]:
        return dict(before, repaired=False)
    original_signature = _packet_signature(source)
    if original_signature[0] != expected_frames:
        raise ValueError("Compressed packet count differs from expected frame count")
    with tempfile.NamedTemporaryFile(dir=destination.parent, suffix=".mp4", delete=False) as temp:
        staged = Path(temp.name)
    try:
        with av.open(str(source)) as inp, av.open(str(staged), "w", options={"movflags": "+faststart"}) as out:
            stream = out.add_stream_from_template(inp.streams.video[0])
            stream.time_base = 1 / fps
            stream.codec_context.framerate = fps
            seen_pts = set()
            previous_dts = None
            for packet in inp.demux(video=0):
                if not packet.size:
                    continue
                if packet.pts is None or packet.dts is None or packet.time_base is None:
                    raise ValueError("Missing packet timestamp; cannot prove frame grid")
                pts, dts = packet.pts * packet.time_base * fps, packet.dts * packet.time_base * fps
                if any(abs(value - round(value)) >= Fraction(1, 2) for value in (pts, dts)):
                    raise ValueError("Packet timestamp drift reaches half a frame")
                pts, dts = round(pts), round(dts)
                if pts in seen_pts or not 0 <= pts < expected_frames:
                    raise ValueError("Packet presentation indices do not match frame grid")
                if previous_dts is not None and dts != previous_dts + 1:
                    raise ValueError("Packet decode indices are not consecutive")
                seen_pts.add(pts)
                previous_dts = dts
                packet.pts, packet.dts = pts, dts
                packet.duration, packet.time_base, packet.stream = 1, 1 / fps, stream
                out.mux(packet)
            if len(seen_pts) != expected_frames:
                raise ValueError("Remux packet count differs from expected frame count")
        after = _inspect_video_clock(staged, fps, expected_frames, width, height)
        if not after["exact"]:
            raise ValueError("Remux did not establish the exact requested frame grid")
        if _packet_signature(staged) != original_signature:
            raise ValueError("Remux changed compressed packet payload, order or codec parameters")
        if _file_sha256(source) != before_hash:
            raise ValueError("Raw render changed during clock recovery")
        report = dict(before, repaired=True, raw_path=str(source), raw_sha256=before_hash,
                      normalized_sha256=_file_sha256(staged), requested_fps=str(fps),
                      method="lossless packet PTS/DTS rounding; no reencode, dropped or duplicated frames",
                      packet_sequence_sha256=original_signature[1], compressed_packets_identical=True,
                      source_raw_preserved=True, delivery_clock=after)
        os.replace(staged, destination)
        return report
    finally:
        staged.unlink(missing_ok=True)


def to_pcm(source, destination):
    run_ffmpeg("-i", source, "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", destination)


def wav_duration(path):
    frames, rate = _validated_pcm(path)
    return frames / rate


def _validated_pcm(path, output=None, require_studio_format=False):
    """Verify actual PCM bytes, not just header claims; optionally copy frames."""
    try:
        with wave.open(str(path), "rb") as stream:
            channels, width, rate = stream.getnchannels(), stream.getsampwidth(), stream.getframerate()
            if require_studio_format and (channels, width, rate) != (1, 2, 24000):
                raise ValueError(f"Expected mono 24kHz PCM16: {path}")
            frames = stream.getnframes()
            remaining = frames
            while remaining:
                count = min(remaining, 65536)
                data = stream.readframes(count)
                if len(data) != count * channels * width:
                    raise ValueError(f"Truncated PCM payload: {path}")
                if output is not None:
                    output.writeframesraw(data)
                remaining -= count
            return frames, rate
    except (wave.Error, EOFError) as exc:
        raise ValueError(f"Invalid PCM WAV: {path}: {exc}") from exc


def assemble_audio(paths, pauses, destination):
    if not paths or len(paths) != len(pauses):
        raise ValueError("Need one pause per nonempty audio list")
    destination = Path(destination).resolve()
    paths = [Path(path).resolve() for path in paths]
    expected_frames = 0
    for path, pause in zip(paths, pauses):
        if not path.is_file():
            raise FileNotFoundError(path)
        if path == destination or (destination.exists() and path.samefile(destination)):
            raise ValueError("Audio destination must not alias an input")
        if type(pause) not in (int, float) or not math.isfinite(pause) or pause < 0:
            raise ValueError("Pause must be finite and nonnegative")
        frames, _ = _validated_pcm(path, require_studio_format=True)
        expected_frames += frames + round(pause * 24000)
    # Close the temporary handle before wave opens it (required on Windows).
    with tempfile.NamedTemporaryFile(dir=destination.parent, suffix=".wav", delete=False) as temp:
        staged = Path(temp.name)
    try:
        with wave.open(str(staged), "wb") as out:
            out.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
            for path, pause in zip(paths, pauses):
                _validated_pcm(path, output=out, require_studio_format=True)
                silence = round(pause * 24000)
                while silence:
                    count = min(silence, 65536)
                    out.writeframesraw(b"\0\0" * count)
                    silence -= count
        actual_frames, _ = _validated_pcm(staged, require_studio_format=True)
        if actual_frames != expected_frames:
            raise ValueError("Audio inputs changed during assembly; rerun with stable inputs")
        os.replace(staged, destination)
    finally:
        staged.unlink(missing_ok=True)


def timestamp(seconds):
    ms = round(seconds * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def srt_text(beats):
    return "\n\n".join(f"{i}\n{timestamp(b['start'])} --> "
                         f"{timestamp(b['start'] + b['speech_duration'])}\n{b['narration']}"
                         for i, b in enumerate(beats, 1)) + "\n"
