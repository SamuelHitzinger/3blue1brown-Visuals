import asyncio
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from studio.narration import synthesize


class EdgeBoundaryTests(unittest.TestCase):
    def test_edge_requests_and_saves_word_boundaries(self):
        calls = {}
        class FakeCommunicator:
            def __init__(self, text, voice, **kwargs):
                calls.update(kwargs)
            async def save(self, audio, metadata=None):
                Path(audio).write_bytes(b"test")
                if metadata:
                    Path(metadata).write_text(json.dumps({"type": "WordBoundary", "text": "Watch", "offset": 1000000, "duration": 2000000}) + "\n")
        with tempfile.TemporaryDirectory() as d, patch("edge_tts.Communicate", FakeCommunicator):
            path = Path(d) / "speech.mp3"
            asyncio.run(synthesize("Watch", path, {"provider": "edge", "voice": "test", "rate": "-8%"}))
            self.assertEqual(calls.get("boundary"), "WordBoundary")
            self.assertTrue(path.with_suffix(".boundaries.jsonl").is_file())
