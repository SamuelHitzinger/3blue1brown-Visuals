"""Regression cases from independent helper review. No network calls."""
import copy
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch
import wave

from studio.contract import validate
from studio.media import assemble_audio, wav_duration
from studio.narration import narrate


def film():
    return {"title": "Test", "audience": "Novice", "assumed": ["vector"],
            "sources": [{"id": "notes", "coverage": ["projection"]}],
            "concepts": [{"id": "projection", "requires": ["vector"]}],
            "beats": [{"id": "b1", "narration": "Watch projection.", "visual": "Project point.",
                       "objects": ["point", "line"], "teaches": ["projection"],
                       "requires": ["vector"], "dimension": "2d", "pause_after": 0,
                       "cues": [{"phrase": "projection", "action": "project", "fraction": 0.5}]}]}


def write_wav(path, seconds=1.0):
    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
        stream.writeframes(b"\x01\x00" * round(seconds * 24000))


class ShapeRegressionTests(unittest.TestCase):
    def test_malformed_nested_shapes_return_diagnostics(self):
        cases = [None, [], "film"]
        for key, value in [("concepts", [None]), ("sources", [None]), ("beats", [None]),
                           ("assumed", [{}]), ("concepts", [{"id": []}])]:
            data = film(); data[key] = value; cases.append(data)
        for key, value in [("narration", 4), ("visual", None), ("cues", None), ("cues", [None]),
                           ("requires", [{}]), ("teaches", "projection"), ("objects", "point"),
                           ("id", []), ("delivery", []), ("pause_after", True)]:
            data = film(); data["beats"][0][key] = value; cases.append(data)
        for value in cases:
            with self.subTest(value=value):
                try:
                    errors = validate(value)
                except Exception as exc:
                    self.fail(f"Expected validation diagnostic, got {type(exc).__name__}: {exc}")
                self.assertTrue(errors)


class PCMRegressionTests(unittest.TestCase):
    def test_truncated_payload_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "bad.wav"; write_wav(path)
            path.write_bytes(path.read_bytes()[:44 + 24000])
            with self.assertRaises(ValueError):
                wav_duration(path)

    def test_failed_assembly_preserves_previous_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, out = Path(tmp) / "a.wav", Path(tmp) / "out.wav"
            write_wav(path); write_wav(out, 0.5); previous = out.read_bytes()
            with self.assertRaises(ValueError):
                assemble_audio([path], [-1], out)
            self.assertEqual(out.read_bytes(), previous)

    def test_assembly_rejects_output_aliasing_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "a.wav"; write_wav(path); previous = path.read_bytes()
            with self.assertRaises(ValueError):
                assemble_audio([path], [0], path)
            self.assertEqual(path.read_bytes(), previous)

    def test_failed_atomic_replace_preserves_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, out = Path(tmp) / "a.wav", Path(tmp) / "out.wav"
            write_wav(path); write_wav(out, 0.5); previous = out.read_bytes()
            with patch("os.replace", side_effect=OSError("write denied")):
                with self.assertRaises(OSError):
                    assemble_audio([path], [0], out)
            self.assertEqual(out.read_bytes(), previous)


class NarrationRegressionTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        # Only external speech and format conversion replaced; real caching,
        # PCM validation, timeline, assembly, and manifest all exercised.
        async def local_speech(text, path, settings):
            voice = settings.get("voice") or os.environ.get("ELEVENLABS_VOICE_ID")
            write_wav(path, 0.8 if voice == "voice_B" else 1.0)
        self.speech = patch("studio.narration.synthesize", side_effect=local_speech)
        self.convert = patch("studio.narration.to_pcm", side_effect=shutil.copyfile)
        self.speech.start(); self.convert.start()
        self.addCleanup(self.speech.stop); self.addCleanup(self.convert.stop)

    async def test_recorded_and_generated_audio_keep_separate_provenance(self):
        rec = self.root / "rec"; rec.mkdir(); write_wav(rec / "b1.wav", 0.6)
        settings = {"provider": "openai"}; out = self.root / "out"
        human = await narrate(film(), out, settings, rec)
        generated = await narrate(film(), out, settings)
        self.assertEqual(generated["beats"][0]["speech_duration"], 1.0)
        self.assertNotEqual(human["beats"][0]["audio"], generated["beats"][0]["audio"])
        self.assertEqual(human["beats"][0]["provenance"]["origin"], "recorded")
        self.assertEqual(generated["beats"][0]["provenance"]["origin"], "synthesized")
        again = await narrate(film(), out, settings, rec)
        self.assertEqual(again["beats"][0]["speech_duration"], 0.6)
        self.assertEqual(wav_duration(out / generated["beats"][0]["audio"]), 1.0)

    async def test_environment_voice_change_changes_audio_and_manifest(self):
        out = self.root / "out"
        with patch.dict(os.environ, {"ELEVENLABS_VOICE_ID": "voice_A"}):
            first = await narrate(film(), out, {"provider": "elevenlabs"})
            os.environ["ELEVENLABS_VOICE_ID"] = "voice_B"
            second = await narrate(film(), out, {"provider": "elevenlabs"})
        self.assertEqual(first["beats"][0]["speech_duration"], 1.0)
        self.assertEqual(second["beats"][0]["speech_duration"], 0.8)
        self.assertEqual(second["settings"]["voice"], "voice_B")

    async def test_changed_recording_content_changes_identity(self):
        rec = self.root / "rec"; rec.mkdir(); write_wav(rec / "b1.wav", 0.6)
        first = await narrate(film(), self.root / "out", {"provider": "openai"}, rec)
        write_wav(rec / "b1.wav", 0.7)
        second = await narrate(film(), self.root / "out", {"provider": "openai"}, rec)
        self.assertNotEqual(first["beats"][0]["audio"], second["beats"][0]["audio"])
        self.assertEqual(second["beats"][0]["speech_duration"], 0.7)

    async def test_unsupported_controls_are_disclosed_without_changing_cache(self):
        for provider in ("edge", "elevenlabs"):
            with self.subTest(provider=provider):
                data = film(); data["beats"][0]["delivery"] = "Pause before conclusion."
                settings = {"provider": provider, "voice": "voice_A", "instructions": "Warm."}
                one = await narrate(data, self.root / provider, settings)
                data["beats"][0]["delivery"] = "Emphasize conclusion."
                two = await narrate(data, self.root / provider, settings)
                self.assertIn("instructions", two.get("unsupported_controls", []))
                self.assertIn("delivery", two["beats"][0].get("unsupported_controls", []))
                self.assertNotIn("instructions", two["settings"])
                self.assertEqual(one["beats"][0]["audio"], two["beats"][0]["audio"])

    async def test_corrupt_cache_fails_before_overwriting_previous_assembly(self):
        out = self.root / "out"
        result = await narrate(film(), out, {"provider": "openai"})
        previous = (out / "narration.wav").read_bytes()
        cached = out / result["beats"][0]["audio"]
        cached.write_bytes(cached.read_bytes()[:44 + 24000])
        with self.assertRaises(ValueError):
            await narrate(film(), out, {"provider": "openai"})
        self.assertEqual((out / "narration.wav").read_bytes(), previous)


if __name__ == "__main__":
    unittest.main()
