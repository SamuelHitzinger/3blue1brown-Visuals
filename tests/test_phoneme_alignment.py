"""Exact provider-phoneme alignment, never character-fraction timing."""
import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from studio import alignment
from studio.narration import narrate
from test_regressions import film, write_wav


def phonemes(text, start=0.1, step=0.1):
    return [{"phoneme": c, "start": round(start + i * step, 6),
             "end": round(start + (i + 1) * step, 6)} for i, c in enumerate(text)]


class PhonemeAlignmentTests(unittest.TestCase):
    def align(self, rows, records, pronounce):
        self.assertTrue(hasattr(alignment, "align_phoneme_beats"), "Need phoneme timing alignment")
        return alignment.align_phoneme_beats(rows, {"b": records}, pronounce)

    def beat(self, phrase="dot product", **cue):
        return [{"id": "b", "start": 10, "speech_duration": 4, "narration": "The dot product.",
                 "cues": [{"phrase": phrase, "time": 13.2, "fraction": 0.8, **cue}]}]

    def test_exact_phrase_uses_actual_phoneme_start_and_end(self):
        words = {"dot product": "dɑt pɹɑdʌkt", "The dot product.": "ðə dɑt pɹɑdʌkt."}
        original = self.beat()
        rows, warnings = self.align(original, phonemes("ðə dɑt pɹɑdʌkt."), words.__getitem__)
        self.assertEqual(warnings, [])
        self.assertEqual(rows[0]["cues"][0]["time"], 10.4)
        self.assertEqual(rows[0]["cues"][0]["end_time"], 11.5)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "kokoro_phoneme_durations")
        self.assertEqual(original[0]["cues"][0]["time"], 13.2)

    def test_substring_inside_word_does_not_match(self):
        rows, warnings = self.align(self.beat("duct"), phonemes("pɹɑdʌkt"), lambda s: "dʌkt" if s == "duct" else "pɹɑdʌkt")
        self.assertEqual(rows[0]["cues"][0]["time"], 13.2)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unmatched_estimate")
        self.assertTrue(warnings)

    def test_context_pronunciation_mismatch_is_not_fuzzily_aligned(self):
        rows, warnings = self.align(self.beat("the"), phonemes("ði dɑt"), lambda s: "ðə" if s == "the" else "ði dɑt")
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unmatched_estimate")
        self.assertTrue(warnings)

    def test_repeated_phonetic_match_requires_explicit_occurrence(self):
        pronounce = lambda s: "dɑt" if s == "dot" else "dɑt dɑt"
        rows, warnings = self.align(self.beat("dot"), phonemes("dɑt dɑt"), pronounce)
        self.assertEqual(rows[0]["cues"][0]["timing_basis"], "unmatched_estimate")
        rows, _ = self.align(self.beat("dot", occurrence=2), phonemes("dɑt dɑt"), pronounce)
        self.assertEqual(rows[0]["cues"][0]["time"], 10.5)

    def test_sentence_captions_require_exact_full_sequence(self):
        rows = self.beat("dot"); rows[0]["narration"] = "A dot. A line."
        mapping = {"dot": "dɑt", "A dot.": "ə dɑt.", "A line.": "ə laɪn."}
        result, _ = self.align(rows, phonemes("ə dɑt. ə laɪn."), mapping.__getitem__)
        self.assertEqual([p["text"] for p in result[0]["phrases"]], ["A dot.", "A line."])
        self.assertEqual(result[0]["phrases"][1]["start"], 0.8)
        mismatch = dict(mapping, **{"A line.": "ə liːn."})
        result, warnings = self.align(rows, phonemes("ə dɑt. ə laɪn."), mismatch.__getitem__)
        self.assertFalse(result[0].get("phrases"))
        self.assertTrue(warnings)

    def test_bad_times_are_rejected(self):
        for records in [[{"phoneme": "a", "start": -0.1, "end": 0.2}],
                        [{"phoneme": "a", "start": 0.1, "end": 9}],
                        [{"phoneme": "a", "start": True, "end": 1}]]:
            with self.subTest(records=records):
                self.assertTrue(hasattr(alignment, "align_phoneme_beats"))
                with self.assertRaises(ValueError):
                    alignment.align_phoneme_beats(self.beat(), {"b": records}, lambda s: "a")


class PhonemeCacheTests(unittest.IsolatedAsyncioTestCase):
    async def test_model_without_timings_reports_estimates_not_timed_alignment(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); model=root/'model.onnx'; voices=root/'voices.bin'
            model.write_bytes(b'model'); voices.write_bytes(b'voices')
            async def synth(text,path,settings):
                write_wav(path,2)
                path.with_suffix('.phonemes.json').write_text(json.dumps({"schema":1,"language":"en-us","phonemes":[]}))
            import shutil
            with patch('studio.narration.synthesize',side_effect=synth), patch('studio.narration.to_pcm',side_effect=shutil.copyfile), patch('studio.local_voice.phonemize_local',return_value='pɹədʒɛkʃən'):
                result=await narrate(film(),root/'out',{"provider":"kokoro","model":str(model),"voice_data":str(voices)})
            self.assertEqual(result['cue_alignment'], 'estimated; model supplied no phoneme timings')
            self.assertEqual(result['phoneme_alignment']['matched_cues'],0)

    async def test_timing_sidecar_survives_cache_and_new_cue_alignment(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); model=root/'model.onnx'; voices=root/'voices.bin'
            model.write_bytes(b'model'); voices.write_bytes(b'voices')
            settings={"provider":"kokoro","model":str(model),"voice_data":str(voices)}
            data=film(); data['beats'][0]['narration']='Watch projection.'
            data['beats'][0]['cues']=[{"phrase":"projection","fraction":0.1,"action":"show"}]
            async def synth(text,path,settings):
                write_wav(path,2)
                path.with_suffix('.phonemes.json').write_text(json.dumps({
                    "schema":1,"language":"en-us","phonemes":phonemes('wɑtʃ pɹədʒɛkʃən.',step=0.08)}))
            def pronounce(text, settings):
                return {'projection':'pɹədʒɛkʃən','Watch projection.':'wɑtʃ pɹədʒɛkʃən.','Watch':'wɑtʃ'}[text]
            import shutil
            with patch('studio.narration.synthesize',side_effect=synth), patch('studio.narration.to_pcm',side_effect=shutil.copyfile), patch('studio.local_voice.phonemize_local',side_effect=pronounce,create=True):
                one=await narrate(data,root/'out',settings)
                self.assertEqual(one['beats'][0]['cues'][0]['time'],0.5)
                audio=root/'out'/one['beats'][0]['audio']
                self.assertTrue(audio.with_suffix('.phonemes.json').exists())
                data['beats'][0]['cues'][0]['phrase']='Watch'
                with patch('studio.narration.synthesize',side_effect=AssertionError('Cache miss')):
                    two=await narrate(data,root/'out',settings)
                self.assertEqual(two['beats'][0]['cues'][0]['time'],0.1)
                self.assertEqual(one['beats'][0]['audio'],two['beats'][0]['audio'])
                self.assertIn('phoneme',two['cue_alignment'])


if __name__ == '__main__':
    unittest.main()
