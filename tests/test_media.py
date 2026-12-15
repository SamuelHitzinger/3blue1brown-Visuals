import tempfile
import unittest
import wave
from pathlib import Path
from studio.media import assemble_audio, wav_duration, srt_text


def wav(path, seconds):
    with wave.open(str(path), "wb") as f:
        f.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
        f.writeframes(b"\x00\x00" * int(seconds * 24000))


class MediaTests(unittest.TestCase):
    def test_assembly_preserves_speech_and_inserts_exact_pauses(self):
        with tempfile.TemporaryDirectory() as d:
            a, b, out = [Path(d) / x for x in ("a.wav", "b.wav", "out.wav")]
            wav(a, 0.25); wav(b, 0.75)
            assemble_audio([a, b], [0.5, 0.25], out)
            self.assertAlmostEqual(wav_duration(out), 1.75)

    def test_caption_clock_carries_minutes(self):
        text = srt_text([{"start": 59.9996, "speech_duration": 2, "narration": "A test."}])
        self.assertIn("00:01:00,000 --> 00:01:02,000", text)

    def test_missing_audio_is_not_silently_replaced(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(FileNotFoundError):
                assemble_audio([Path(d) / "missing.wav"], [0], Path(d) / "out.wav")


if __name__ == "__main__":
    unittest.main()
