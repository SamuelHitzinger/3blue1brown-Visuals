import argparse
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from manim.constants import QUALITIES  # Import native dependencies before subprocess mocks.

from studio.cli import render
from tests.test_regressions import write_wav


class RenderEnvironmentTests(unittest.TestCase):
    def test_visual_only_clock_cannot_mux_old_audio_even_if_duration_matches(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text(json.dumps({"duration": 1, "visual_iteration_only": True}))
            write_wav(output / "narration.wav", 1)
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h")
            with patch("studio.cli.subprocess.run") as run:
                with self.assertRaisesRegex(ValueError, "visual-only timeline"):
                    render(args)
                run.assert_not_called()

    def test_silent_render_never_reads_or_muxes_audio_and_labels_report(self):
        for supersample in (1, 2):
            with self.subTest(supersample=supersample), tempfile.TemporaryDirectory() as directory:
                output = Path(directory)
                (output / "timeline.json").write_text(json.dumps({"duration": 1, "visual_iteration_only": True}))
                (output / "narration.wav").write_bytes(b"stale audio must not be read")
                def fake_render(command, **kwargs):
                    self.assertIn('--write_to_movie', command)
                    media = Path(command[command.index('--media_dir')+1])
                    movie = media / "videos/scene/1080p60/Film.mp4"
                    movie.parent.mkdir(parents=True); movie.touch()
                def fake_export(*command):
                    self.assertEqual(command.count('-i'), 1)
                    self.assertIn('-an', command)
                    self.assertNotIn('-af', command)
                    self.assertNotIn(str(output / 'narration.wav'), [str(c) for c in command])
                    Path(command[-1]).write_bytes(b'silent delivery')
                source_info = {"duration": 1, "streams": [{"type": "video", "width": 1920*supersample,
                              "height": 1080*supersample, "fps": 60}]}
                final_info = {"duration": 1, "streams": [{"type": "video", "width": 1920, "height": 1080, "fps": 60}]}
                args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h",
                                          silent=True, supersample=supersample)
                with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=fake_render), \
                     patch("studio.cli.media_info", side_effect=[source_info, final_info]), \
                     patch("studio.cli.run_ffmpeg", side_effect=fake_export), patch("studio.cli.wav_duration") as wav:
                    render(args)
                    wav.assert_not_called()
                report = json.loads((output / 'render-report.json').read_text())
                self.assertTrue(report['silent_visual_iteration'])
                self.assertEqual(report['voice_review'], 'not applicable: silent visual draft')

    def test_silent_delivery_with_audio_rejected_and_previous_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text('{"duration": 1}')
            (output / "film.mp4").write_bytes(b'previous')
            def fake_render(command, **kwargs):
                media = Path(command[command.index('--media_dir')+1])
                movie = media / "videos/scene/1080p60/Film.mp4"
                movie.parent.mkdir(parents=True); movie.touch()
            def fake_export(*command):
                Path(command[-1]).write_bytes(b'unexpected audio')
            info = {"duration": 1, "streams": [{"type": "video", "width": 1920, "height": 1080, "fps": 60}, {"type": "audio"}]}
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h", silent=True)
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=fake_render), \
                 patch("studio.cli.media_info", return_value=info), patch("studio.cli.run_ffmpeg", side_effect=fake_export):
                with self.assertRaisesRegex(ValueError, 'Silent delivery contains audio'):
                    render(args)
            self.assertEqual((output / 'film.mp4').read_bytes(), b'previous')

    def test_supersampling_renders_more_pixels_then_downsamples_delivery(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text('{"duration": 1}')
            write_wav(output / "narration.wav", 1)
            def fake_render(command, **kwargs):
                self.assertEqual(command[command.index('--resolution')+1], '3840,2160')
                media = Path(command[command.index('--media_dir')+1])
                movie = media / "videos/scene/2160p60/Film.mp4"
                movie.parent.mkdir(parents=True); movie.write_bytes(b'render')
            def fake_mux(*command):
                self.assertEqual(command[command.index('-vf')+1], 'scale=1920:1080:flags=lanczos')
                self.assertEqual(command[command.index('-c:v')+1], 'libx264')
                Path(command[-1]).write_bytes(b'delivery')
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h", supersample=2)
            source_info = {"duration": 1, "streams": [{"type": "video", "width": 3840, "height": 2160, "fps": 60}]}
            final_info = {"duration": 1, "streams": [{"type": "video", "width": 1920, "height": 1080, "fps": 60}]}
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=fake_render), \
                 patch("studio.cli.media_info", side_effect=[source_info, final_info]), patch("studio.cli.run_ffmpeg", side_effect=fake_mux):
                render(args)
            self.assertEqual((output / 'film.mp4').read_bytes(), b'delivery')
            report = json.loads((output / 'render-report.json').read_text())
            self.assertEqual(report['supersample'], 2)
            self.assertEqual(report['render_media']['streams'][0]['width'], 3840)

    def test_empty_successful_render_cannot_reuse_previous_movie(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text('{"duration": 1}')
            write_wav(output / "narration.wav", 1)
            old = output / "manim/videos/scene/1080p60/Film.mp4"
            old.parent.mkdir(parents=True); old.write_bytes(b'old movie')
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h")
            info = {"duration": 1, "streams": [{"type": "video", "width": 1920, "height": 1080, "fps": 60}]}
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run"), \
                 patch("studio.cli.media_info", return_value=info), patch("studio.cli.run_ffmpeg") as mux:
                with self.assertRaisesRegex(FileNotFoundError, "Manim produced no expected video"):
                    render(args)
                mux.assert_not_called()
            self.assertEqual(old.read_bytes(), b'old movie')

    def test_failed_downsample_preserves_previous_delivery(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text('{"duration": 1}')
            write_wav(output / "narration.wav", 1)
            (output / "film.mp4").write_bytes(b'previous delivery')
            def fake_render(command, **kwargs):
                media = Path(command[command.index('--media_dir')+1])
                movie = media / "videos/scene/2160p60/Film.mp4"
                movie.parent.mkdir(parents=True); movie.touch()
            def fake_mux(*command):
                Path(command[-1]).write_bytes(b'wrong dimensions')
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h", supersample=2)
            wrong_delivery = {"duration": 1, "streams": [{"type": "video", "width": 3840, "height": 2160, "fps": 60}]}
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=fake_render), \
                 patch("studio.cli.media_info", return_value=wrong_delivery), patch("studio.cli.run_ffmpeg", side_effect=fake_mux):
                with self.assertRaisesRegex(ValueError, 'Final video quality'):
                    render(args)
            self.assertEqual((output / 'film.mp4').read_bytes(), b'previous delivery')

    def test_audio_timeline_mismatch_fails_before_render(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text('{"duration": 2}')
            write_wav(output / "narration.wav", 5)
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h")
            with patch("studio.cli.subprocess.run") as run:
                with self.assertRaisesRegex(ValueError, "Narration/timeline mismatch"):
                    render(args)
                run.assert_not_called()

    def test_delivery_preset_checks_encoded_resolution_and_frame_rate(self):
        for width, height, fps in [(854, 480, 15), (1920, 1080, 15)]:
            with self.subTest(width=width, fps=fps), tempfile.TemporaryDirectory() as directory:
                output = Path(directory)
                (output / "timeline.json").write_text('{"duration": 1}', encoding="utf-8")
                write_wav(output / "narration.wav", 1)
                def fake_render(command, **kwargs):
                    media = Path(command[command.index('--media_dir')+1])
                    movie = media / "videos/scene/1080p60/Film.mp4"
                    movie.parent.mkdir(parents=True); movie.touch()
                args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h")
                info = {"duration": 1, "streams": [{"type": "video", "width": width, "height": height, "fps": fps}]}
                with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=fake_render), \
                     patch("studio.cli.media_info", return_value=info), patch("studio.cli.run_ffmpeg") as mux:
                    with self.assertRaisesRegex(ValueError, "Encoded video quality"):
                        render(args)
                    mux.assert_not_called()

    def test_requested_gpu_renderer_is_forwarded_to_manim(self):
        with tempfile.TemporaryDirectory() as directory:
            (Path(directory) / "timeline.json").write_text('{"duration": 1}', encoding="utf-8")
            write_wav(Path(directory) / "narration.wav", 1)
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="h", renderer="opengl")
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=RuntimeError("stop before renderer")) as run:
                with self.assertRaisesRegex(RuntimeError, "stop before renderer"):
                    render(args)
            command = run.call_args.args[0]
            self.assertIn("--renderer", command)
            self.assertEqual(command[command.index("--renderer") + 1], "opengl")

    def test_math_cache_lives_with_output_not_installed_plugin(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / "timeline.json").write_text(json.dumps({"duration": 1}), encoding="utf-8")
            write_wav(output / "narration.wav", 1)
            args = argparse.Namespace(output=directory, scene="scene.py", class_name="Film", quality="l")
            with patch("studio.cli.ffmpeg", return_value="ffmpeg"), patch("studio.cli.subprocess.run", side_effect=RuntimeError("stop before renderer")) as run:
                with self.assertRaisesRegex(RuntimeError, "stop before renderer"):
                    render(args)
            environment = run.call_args.kwargs["env"]
            self.assertEqual(Path(environment["EXPLANATION_MATH_CACHE"]), output / "math-labels")
            self.assertEqual(Path(environment["MPLCONFIGDIR"]), output / "math-labels" / "mplconfig")
            self.assertEqual(Path(environment["EXPLANATION_SHADER_CACHE"]), output / "spatial-shaders")
