import unittest
from studio.alignment import align_beats, word_captions


class AlignmentTests(unittest.TestCase):
    def test_phrase_cue_uses_word_times_not_fraction(self):
        beats = [{"id": "b", "start": 10, "speech_duration": 3, "cues": [
            {"phrase": "dot product", "fraction": 0.8, "action": "show", "time": 12.4}]}]
        words = {"b": [{"text": "The", "start": 0.1, "end": 0.3},
                       {"text": "dot", "start": 0.4, "end": 0.7},
                       {"text": "product.", "start": 0.8, "end": 1.2}]}
        rows, warnings = align_beats(beats, words)
        self.assertEqual(warnings, [])
        self.assertEqual(rows[0]["cues"][0]["time"], 10.4)
        self.assertEqual(beats[0]["cues"][0]["time"], 12.4)

    def test_unmatched_cue_stays_explicitly_unverified(self):
        beats = [{"id": "b", "start": 0, "speech_duration": 1, "cues": [{"phrase": "absent", "time": 0}]}]
        rows, warnings = align_beats(beats, {"b": [{"text": "hello", "start": 0, "end": 0.5}]})
        self.assertTrue(warnings)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unmatched_estimate")

    def test_boundary_outside_audio_fails(self):
        with self.assertRaises(ValueError):
            align_beats([{"id": "b", "start": 0, "speech_duration": 1, "cues": []}],
                        {"b": [{"text": "hello", "start": 0, "end": 2}]})

    def test_repeated_phrase_requires_explicit_occurrence(self):
        beat = {"id": "b", "start": 0, "speech_duration": 3,
                "cues": [{"phrase": "again", "time": 0.5}]}
        words = {"b": [{"text": "again", "start": 0, "end": 0.4},
                       {"text": "again", "start": 2, "end": 2.4}]}
        rows, warnings = align_beats([beat], words)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unmatched_estimate")
        self.assertTrue(warnings)
        beat["cues"][0]["occurrence"] = 2
        rows, warnings = align_beats([beat], words)
        self.assertEqual(rows[0]["cues"][0]["time"], 2)
        self.assertEqual(rows[0]["cues"][0]["end_time"], 2.4)
        self.assertFalse(warnings)

    def test_repaired_span_cannot_certify_cue(self):
        beat = {"id": "b", "start": 0, "speech_duration": 3,
                "cues": [{"phrase": "dot product", "time": 0.5, "end_time": 2}]}
        words = {"b": [{"text": "dot", "start": 0, "end": 0.4},
                       {"text": "product", "start": 1, "end": 2, "repaired": True}]}
        rows, warnings = align_beats([beat], words)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "repaired_boundary_estimate")
        self.assertNotIn("end_time", rows[0]["cues"][0])
        self.assertEqual(rows[0]["cues"][0]["time"], 0.5)
        self.assertTrue(warnings)

    def test_unusable_or_zero_duration_span_cannot_certify_cue(self):
        beat = {"id": "b", "start": 0, "speech_duration": 3,
                "cues": [{"phrase": "dot", "time": 0.5}]}
        for word in ({"text": "dot", "start": 0, "end": 0.4, "usable_for_cue": False},
                     {"text": "dot", "start": 0.4, "end": 0.4}):
            with self.subTest(word=word):
                rows, warnings = align_beats([beat], {"b": [word]})
                self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unusable_boundary_estimate")
                self.assertEqual(rows[0]["cues"][0]["time"], 0.5)
                self.assertTrue(warnings)

    def test_captions_are_short_with_measured_boundaries(self):
        words = [{"text": "explanation", "start": i, "end": i + 0.8} for i in range(12)]
        groups = word_captions(words, 2)
        self.assertTrue(all(len(g["narration"]) <= 42 for g in groups))
        self.assertEqual(groups[0]["start"], 2)
        self.assertGreater(len(groups), 1)
