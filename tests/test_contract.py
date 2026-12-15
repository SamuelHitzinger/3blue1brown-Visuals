import copy
import unittest
from studio.contract import validate, cache_key, timed_beats


def sample():
    return {"title": "Projection", "audience": "Vectors known", "assumed": ["vector"],
            "sources": [{"id": "notes", "coverage": ["projection"]}],
            "concepts": [{"id": "projection", "requires": ["vector"]}],
            "beats": [{"id": "b1", "narration": "Watch this point fall onto the line.",
                       "teaches": ["projection"], "requires": ["vector"],
                       "visual": "Perpendicular foot tracks the rotating line", "objects": ["point", "line"],
                       "dimension": "2d", "cues": [{"phrase": "fall", "action": "project", "fraction": 0.4}],
                       "pause_after": 0.5}]}


class ContractTests(unittest.TestCase):
    def test_valid_contract(self):
        self.assertEqual(validate(sample()), [])

    def test_missing_prerequisite_rejected(self):
        data = sample(); data["beats"][0]["requires"] = ["eigenvector"]
        self.assertTrue(any("eigenvector" in e for e in validate(data)))

    def test_uncovered_source_concept_rejected(self):
        data = sample(); data["sources"][0]["coverage"].append("variance")
        self.assertTrue(any("variance" in e for e in validate(data)))

    def test_cue_outside_clip_rejected(self):
        data = sample(); data["beats"][0]["cues"][0]["fraction"] = 1.2
        self.assertTrue(any("fraction" in e for e in validate(data)))

    def test_undeclared_concept_rejected(self):
        data = sample(); data["beats"][0]["teaches"].append("mystery")
        self.assertTrue(any("mystery" in e for e in validate(data)))

    def test_nonfinite_or_negative_pause_rejected(self):
        for value in [-1, float("nan")]:
            data = sample(); data["beats"][0]["pause_after"] = value
            self.assertTrue(validate(data))

    def test_cache_changes_with_voice_or_direction(self):
        base = cache_key("hello", {"voice": "cedar", "instructions": "calm"})
        self.assertNotEqual(base, cache_key("hello", {"voice": "marin", "instructions": "calm"}))
        self.assertNotEqual(base, cache_key("hello", {"voice": "cedar", "instructions": "bright"}))

    def test_audio_clock_accumulates_pauses(self):
        beats = sample()["beats"] * 2
        result = timed_beats(beats, [2.25, 3.0])
        self.assertEqual(result[1]["start"], 2.75)
        self.assertEqual(result[1]["end"], 6.25)
        self.assertAlmostEqual(result[0]["cues"][0]["time"], 0.9)

    def test_duration_count_mismatch_rejected(self):
        with self.assertRaises(ValueError):
            timed_beats(sample()["beats"], [])


if __name__ == "__main__":
    unittest.main()
