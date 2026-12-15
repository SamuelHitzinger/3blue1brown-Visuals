"""Preserve isolated voice provenance and alignment through narration caching."""
import json
from pathlib import Path
import shutil
import tempfile
from unittest.mock import patch
import unittest
from studio.narration import narrate
from tests.test_regressions import film, write_wav


class QwenPipelineTests(unittest.IsolatedAsyncioTestCase):
    async def test_unbound_word_sidecar_cannot_create_false_alignment(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            async def synth(text, path, settings):
                write_wav(path, 2)
                path.with_suffix('.qwen.json').write_text('{"offline":true}')
            with patch('studio.narration.effective_settings', return_value=({'provider': 'qwen', 'voice': 'Ryan'}, [])), \
                 patch('studio.narration.synthesize', side_effect=synth), \
                 patch('studio.narration.to_pcm', side_effect=shutil.copyfile):
                result = await narrate(film(), output, {'provider': 'qwen'})
                cached = output / result['beats'][0]['audio']
                cached.with_suffix('.words.json').write_text('[{"text":"projection","start":0.7,"end":1.7}]')
                with self.assertRaisesRegex(ValueError, 'Qwen cache sidecar'):
                    await narrate(film(), output, {'provider': 'qwen'})

    async def test_sidecars_survive_cache_and_corrupt_alignment_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            async def synth(text, path, settings):
                write_wav(path, 2)
                path.with_suffix('.qwen.json').write_text(json.dumps({'voice': 'Ryan', 'offline': True}))
                path.with_suffix('.words.json').write_text(json.dumps([
                    {'text': 'Watch', 'start': 0.1, 'end': 0.4},
                    {'text': 'projection', 'start': 0.7, 'end': 1.7, 'repaired': False}]))
                path.with_suffix('.alignment.json').write_text(json.dumps({'model_resolution_seconds': 0.08}))
            with patch('studio.narration.effective_settings', return_value=({'provider': 'qwen', 'voice': 'Ryan'}, [])), \
                 patch('studio.narration.synthesize', side_effect=synth), \
                 patch('studio.narration.to_pcm', side_effect=shutil.copyfile):
                result = await narrate(film(), output, {'provider': 'qwen'})
                beat = result['beats'][0]
                self.assertEqual(beat['cues'][0]['time'], 0.7)
                cached = output / beat['audio']
                self.assertTrue(cached.with_suffix('.qwen.json').is_file())
                self.assertTrue(cached.with_suffix('.alignment.json').is_file())
                with patch('studio.narration.synthesize', side_effect=AssertionError('unexpected cache miss')):
                    repeat = await narrate(film(), output, {'provider': 'qwen'})
                    self.assertEqual(repeat['beats'][0]['cues'][0]['time'], 0.7)
                    cached.with_suffix('.words.json').write_text('[]')
                    with self.assertRaisesRegex(ValueError, 'Qwen cache sidecar'):
                        await narrate(film(), output, {'provider': 'qwen'})
