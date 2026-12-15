import tempfile
import unittest
import json
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path
from studio.narration import effective_settings
from studio.local_voice import synthesize_local


class LocalVoiceTests(unittest.TestCase):
    def test_nonlocal_providers_disclose_local_only_controls(self):
        for provider in ("edge", "openai", "elevenlabs"):
            settings, unsupported = effective_settings({"provider": provider, "voice": "voice", "speed": "0.8", "voice_data": "voices.bin"})
            self.assertIn("speed", unsupported)
            self.assertIn("voice_data", unsupported)
            self.assertNotIn("speed", settings)
            self.assertNotIn("voice_data", settings)

    def test_synthesis_saves_real_timed_phonemes(self):
        import numpy as np
        class Engine:
            def create(self, *args, **kwargs):
                return np.zeros(24000), 24000
            def create_timed(self, *args, **kwargs):
                return np.zeros(24000), 24000, [SimpleNamespace(phoneme="a", start=0.1, end=0.5)]
        settings = {"model": "m", "voice_data": "v", "model_sha256": "mhash", "voices_sha256": "vhash", "voice": "stock", "speed": 0.92}
        with tempfile.TemporaryDirectory() as directory, patch("studio.local_voice.runtime", return_value=Engine()):
            path = Path(directory) / "speech.mp3"
            synthesize_local("A", path, settings)
            self.assertTrue(path.with_suffix(".phonemes.json").exists())
            data=json.loads(path.with_suffix(".phonemes.json").read_text())
            self.assertEqual(data["phonemes"], [{"phoneme":"a","start":0.1,"end":0.5}])
    def test_local_voice_resolves_files_and_hashes_model_content(self):
        with tempfile.TemporaryDirectory() as directory:
            model, voices = Path(directory) / "model.onnx", Path(directory) / "voices.bin"
            model.write_bytes(b"model-one"); voices.write_bytes(b"stock-voices")
            config = {"provider": "kokoro", "model": str(model), "voice_data": str(voices), "voice": "af_heart"}
            first, unsupported = effective_settings(config)
            model.write_bytes(b"model-two")
            second, _ = effective_settings(config)
            self.assertNotEqual(first["model_sha256"], second["model_sha256"])
            self.assertEqual(first["speed"], 0.92)
            self.assertIn("instructions", unsupported)

    def test_local_voice_rejects_missing_files_and_invalid_speed(self):
        with self.assertRaises((ValueError, FileNotFoundError)):
            effective_settings({"provider": "kokoro", "model": "does-not-exist.onnx", "speed": "nan"})
