"""Run with `python -m studio --help` from the plugin root."""
import argparse
import asyncio
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from .contract import validate
from .media import ffmpeg, run_ffmpeg, wav_duration, prepare_video_clock


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def media_info(path):
    import av
    with av.open(str(path)) as container:
        return {"duration": container.duration / av.time_base if container.duration else None,
                "streams": [{"type": s.type, "codec": s.codec_context.name,
                             "width": getattr(s.codec_context, "width", None),
                             "height": getattr(s.codec_context, "height", None),
                             "fps": float(s.average_rate) if s.type == "video" and s.average_rate else None}
                            for s in container.streams]}


def render(args):
    from manim.constants import QUALITIES
    preset = next(q for q in QUALITIES.values() if q["flag"] == args.quality)
    supersample = getattr(args, "supersample", 1)
    if supersample not in (1, 2):
        raise ValueError("Supersample must be 1 or 2")
    width, height = preset["pixel_width"], preset["pixel_height"]
    output = Path(args.output).resolve()
    timeline_path = output / "timeline.json"
    timeline = read_json(timeline_path)
    silent_mode = getattr(args, "silent", False)
    if not silent_mode:
        if timeline.get("visual_iteration_only"):
            raise ValueError("Cannot narrate a visual-only timeline. Use --silent or regenerate measured narration and its timeline.")
        speech_seconds = wav_duration(output / "narration.wav")
        if abs(speech_seconds - timeline["duration"]) > 0.05:
            raise ValueError(f"Narration/timeline mismatch: audio={speech_seconds} timeline={timeline['duration']}. Regenerate the matching timeline/audio.")
    env = dict(os.environ, EXPLANATION_TIMELINE=str(timeline_path))
    env["EXPLANATION_MATH_CACHE"] = str(output / "math-labels")
    env["EXPLANATION_SHADER_CACHE"] = str(output / "spatial-shaders")
    env["EXPLANATION_RENDER_SCALE"] = str(supersample)
    env["MPLCONFIGDIR"] = str(output / "math-labels" / "mplconfig")
    env["PATH"] = str(Path(ffmpeg()).parent) + os.pathsep + env.get("PATH", "")
    env["FFMPEG_BINARY"] = ffmpeg()
    source = Path(args.scene).resolve()
    render_parent = output / "manim"
    render_parent.mkdir(parents=True, exist_ok=True)
    # A zero-exit empty scene can produce no MP4. Search only this invocation's
    # output so a previous successful movie cannot masquerade as the new render.
    render_root = Path(tempfile.mkdtemp(prefix="render-", dir=render_parent))
    command = [sys.executable, "-m", "manim", "render", str(source), args.class_name,
               "--media_dir", str(render_root), "--format", "mp4", "--write_to_movie", "--disable_caching", "-q" + args.quality]
    renderer = getattr(args, "renderer", "cairo")
    command.extend(["--renderer", renderer])
    if supersample != 1:
        command.extend(["--resolution", f"{width*supersample},{height*supersample}"])
    subprocess.run(command, check=True, env=env)
    candidates = list(render_root.glob(f"videos/{source.stem}/**/{args.class_name}.mp4"))
    if not candidates:
        raise FileNotFoundError("Manim produced no expected video")
    silent = max(candidates, key=lambda p: p.stat().st_mtime_ns)
    info = media_info(silent)
    videos = [s for s in info["streams"] if s["type"] == "video"]
    expected = {"width": width*supersample, "height": height*supersample, "fps": preset["frame_rate"]}
    if len(videos) != 1 or any(videos[0].get(key) != expected[key] for key in ("width", "height")):
        raise ValueError(f"Encoded video quality does not match requested -q{args.quality}: {videos}. Check scene config overrides.")
    if info["duration"] is None or abs(info["duration"] - timeline["duration"]) > 0.35:
        raise ValueError(f"Animation/timeline mismatch: video={info['duration']} timeline={timeline['duration']}. Fix scene clock.")
    final = output / "film.mp4"
    clock_recovery = None
    with tempfile.TemporaryDirectory(prefix="mux-", dir=output) as staging:
        # Preserve the established fast path. Only the proven concat symptom
        # (correct dimensions/duration, inexact rate) enters full clock audit.
        if videos[0].get("fps") != expected["fps"]:
            recovered = Path(staging) / "clock-recovered.mp4"
            try:
                clock_recovery = prepare_video_clock(silent, recovered, fps=expected["fps"],
                                                     duration=timeline["duration"],
                                                     width=expected["width"], height=expected["height"])
            except ValueError as exc:
                raise ValueError(f"Encoded video quality does not match requested -q{args.quality}: {exc}") from exc
            if clock_recovery["repaired"]:
                silent = recovered
            recovered_info = media_info(silent)
            recovered_videos = [s for s in recovered_info["streams"] if s["type"] == "video"]
            if len(recovered_videos) != 1 or any(recovered_videos[0].get(k) != v for k, v in expected.items()):
                raise ValueError("Clock recovery did not restore requested video quality; previous film preserved")
        staged = Path(staging) / "film.mp4"
        video_options = ["-c:v", "copy"] if supersample == 1 else [
            "-vf", f"scale={width}:{height}:flags=lanczos", "-c:v", "libx264",
            "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p"]
        if silent_mode:
            run_ffmpeg("-i", silent, "-map", "0:v:0", *video_options, "-an", "-movflags", "+faststart", staged)
        else:
            run_ffmpeg("-i", silent, "-i", output / "narration.wav", "-map", "0:v:0", "-map", "1:a:0",
                       *video_options, "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                       "-movflags", "+faststart", staged)
        final_info = media_info(staged)
        if silent_mode and any(s['type'] == 'audio' for s in final_info['streams']):
            raise ValueError("Silent delivery contains audio; previous film preserved")
        if final_info["duration"] is None or abs(final_info["duration"] - timeline["duration"]) > 0.35:
            raise ValueError("Final mux duration does not match measured timeline; previous film preserved")
        final_videos = [s for s in final_info["streams"] if s["type"] == "video"]
        delivery = {"width": width, "height": height, "fps": preset["frame_rate"]}
        if len(final_videos) != 1 or any(final_videos[0].get(key) != value for key, value in delivery.items()):
            raise ValueError("Final video quality does not match requested delivery; previous film preserved")
        os.replace(staged, final)
    report = {"film": str(final), "media": final_info, "expected_duration": timeline["duration"],
              "requested_renderer": renderer,
              "requested_quality": args.quality, "supersample": supersample, "render_media": info,
              "timestamp_recovery": clock_recovery,
              "silent_visual_iteration": silent_mode,
              "voice_review": "not applicable: silent visual draft" if silent_mode else "pending",
              "visual_review": "pending", "similarity_verdict": "not evaluated"}
    (output / "render-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


def evidence(args):
    from PIL import Image, ImageDraw
    output = Path(args.output).resolve()
    timeline = read_json(output / "timeline.json")
    frames = output / "review-frames"
    frames.mkdir(exist_ok=True)
    tiles = []
    for i, beat in enumerate(timeline["beats"]):
        at = beat["start"] + max(0, min(beat.get("speech_duration", beat["duration"]) * 0.55, beat["duration"] - 0.1))
        target = frames / f"{i:02d}-{beat['id']}.jpg"
        run_ffmpeg("-ss", f"{at:.3f}", "-i", output / "film.mp4", "-frames:v", "1", "-vf", "scale=640:-1", target)
        with Image.open(target) as img:
            tile = Image.new("RGB", (640, 390), "#10151d")
            tile.paste(img, (0, 30))
        ImageDraw.Draw(tile).text((10, 8), f"{at:.1f}s | {beat['id']}", fill="white")
        tiles.append(tile)
    for offset in range(0, len(tiles), 12):
        subset = tiles[offset:offset+12]
        sheet = Image.new("RGB", (1280, 390 * ((len(subset) + 1) // 2)), "#10151d")
        for i, tile in enumerate(subset):
            sheet.paste(tile, ((i % 2) * 640, (i // 2) * 390))
        sheet.save(output / f"contact-sheet-{offset//12+1}.jpg")
    print(f"Extracted {len(tiles)} evidence frames. Review moving film and audio separately.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Explanation Studio production helpers")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("validate", help="Check concept coverage and film contract")
    check.add_argument("film")
    speech = commands.add_parser("narrate", help="Generate measured, cached beat narration")
    speech.add_argument("film"); speech.add_argument("--output", required=True)
    speech.add_argument("--provider", choices=["edge", "openai", "elevenlabs", "kokoro", "qwen"], default="openai")
    speech.add_argument("--voice"); speech.add_argument("--model"); speech.add_argument("--rate")
    speech.add_argument("--voice-data", dest="voice_data", help="Kokoro stock voice data file")
    speech.add_argument("--speed", help="Kokoro speech speed, 0.5 to 2 (default 0.92)")
    speech.add_argument("--instructions", help="Delivery instructions for providers that support them")
    for key in ("qwen-python", "qwen-runtime", "qwen-aligner-python", "qwen-aligner-runtime", "aligner-model",
                "seed", "max-new-tokens", "attention"):
        speech.add_argument("--" + key, help="Optional isolated Qwen setting; see references/local-qwen.md")
    speech.add_argument("--recordings", help="Import <beat-id>.wav files instead of synthesizing")
    video = commands.add_parser("render", help="Render Manim scene and mux measured narration")
    video.add_argument("scene"); video.add_argument("class_name"); video.add_argument("--output", required=True)
    video.add_argument("--silent", action="store_true", help="Export a silent visual draft using timeline.json; never read or mux narration")
    video.add_argument("--quality", choices=list("lmhp k".replace(" ", "")), default="h")
    video.add_argument("--renderer", choices=["cairo", "opengl"], default="cairo", help="Manim backend; validate scene compatibility and depth behavior before final export")
    video.add_argument("--supersample", choices=[1, 2], type=int, default=1,
                       help="Render at 2x delivery dimensions then downsample with Lanczos; preserves fps, costs more render time")
    inspect = commands.add_parser("evidence", help="Extract timecoded review frames")
    inspect.add_argument("--output", required=True)
    ingest = commands.add_parser("ingest", help="Extract plain text from notes; retain page boundaries")
    ingest.add_argument("source"); ingest.add_argument("--output", required=True)
    alignment = commands.add_parser("align", help="Refine phrase cues/captions from supplied word boundaries")
    alignment.add_argument("boundaries", help="JSON mapping beat IDs to lists of text/start/end word records")
    alignment.add_argument("--output", required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "validate":
            errors = validate(read_json(args.film))
            print("\n".join(errors) if errors else "Contract structurally valid; content quality still needs review.")
            return 1 if errors else 0
        if args.command == "narrate":
            from .narration import narrate
            settings = {k: v for k, v in vars(args).items() if k in (
                "provider", "voice", "model", "rate", "voice_data", "speed", "instructions", "qwen_python", "qwen_runtime",
                "qwen_aligner_python", "qwen_aligner_runtime", "aligner_model", "seed", "max_new_tokens", "attention") and v}
            result = asyncio.run(narrate(read_json(args.film), args.output, settings, args.recordings))
            print(f"Narration ready: {result['duration']:.2f}s. Voice review pending.")
        elif args.command == "render":
            render(args)
        elif args.command == "evidence":
            evidence(args)
        elif args.command == "ingest":
            path = Path(args.source)
            if path.suffix.lower() == ".pdf":
                from pypdf import PdfReader
                pages = [f"--- Page {i} ---\n{p.extract_text() or '[No text layer; OCR required]'}" for i, p in enumerate(PdfReader(path).pages, 1)]
                text = "\n\n".join(pages)
            else:
                text = path.read_text(encoding="utf-8-sig")
            Path(args.output).write_text(text, encoding="utf-8")
        elif args.command == "align":
            from .alignment import align_beats, word_captions
            from .media import srt_text
            output = Path(args.output)
            manifest = read_json(output / "timeline.json")
            rows, warnings = align_beats(manifest["beats"], read_json(args.boundaries))
            captions = []
            for row in rows:
                captions.extend(word_captions(row["words"], row["start"]) if row["words"] else [row])
            manifest["beats"] = rows
            manifest["cue_alignment"] = "supplied word boundaries; verify provider/aligner accuracy"
            manifest["alignment_warnings"] = warnings
            (output / "timeline.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
            (output / "captions.srt").write_text(srt_text(captions), encoding="utf-8")
            print("\n".join(warnings) if warnings else "Cues and phrase captions aligned to supplied boundaries.")
    except (ValueError, RuntimeError, FileNotFoundError, subprocess.CalledProcessError) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0
