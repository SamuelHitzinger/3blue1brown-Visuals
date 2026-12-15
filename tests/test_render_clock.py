"""Recovery integration gates and atomic delivery, independent of Manim rendering."""
import argparse
import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from manim.constants import QUALITIES
from studio.cli import render


class RenderClockTests(unittest.TestCase):
    def exercise(self,rate=59.998,width=1920,recovery_error=None,export_error=False):
        with tempfile.TemporaryDirectory() as name:
            root=Path(name);(root/'timeline.json').write_text('{"duration":1,"visual_iteration_only":true}')
            final=root/'film.mp4';final.write_bytes(b'old delivery')
            raw=[]
            def render_stub(command,**kwargs):
                media=Path(command[command.index('--media_dir')+1]);movie=media/'videos/scene/1080p60/Film.mp4'
                movie.parent.mkdir(parents=True);movie.write_bytes(b'raw');raw.append(movie)
            def recovery_stub(source,destination,**kwargs):
                self.assertEqual(source,raw[0]);self.assertEqual(kwargs['fps'],60)
                if recovery_error:raise recovery_error
                destination.write_bytes(b'recovered')
                return {'repaired':True,'raw_sha256':'raw-proof','compressed_packets_identical':True}
            def export_stub(*command):
                if export_error:raise RuntimeError('export failed')
                self.assertEqual(Path(command[command.index('-i')+1]).read_bytes(),b'recovered' if rate!=60 else b'raw')
                Path(command[-1]).write_bytes(b'new delivery')
            info={'duration':1,'streams':[{'type':'video','width':width,'height':1080,'fps':rate}]}
            correct={'duration':1,'streams':[{'type':'video','width':1920,'height':1080,'fps':60}]}
            args=argparse.Namespace(output=name,scene='scene.py',class_name='Film',quality='h',silent=True)
            with patch('studio.cli.ffmpeg',return_value='ffmpeg'),patch('studio.cli.subprocess.run',side_effect=render_stub), \
                 patch('studio.cli.media_info',side_effect=[info,correct,correct]), \
                 patch('studio.cli.prepare_video_clock',side_effect=recovery_stub) as recovery, \
                 patch('studio.cli.run_ffmpeg',side_effect=export_stub),contextlib.redirect_stdout(io.StringIO()):
                if recovery_error or width!=1920 or export_error:
                    with self.assertRaises((ValueError,RuntimeError)):render(args)
                    self.assertEqual(final.read_bytes(),b'old delivery')
                else:
                    render(args);self.assertEqual(final.read_bytes(),b'new delivery')
                    report=json.loads((root/'render-report.json').read_text())
                    self.assertEqual(report['timestamp_recovery'] is not None,rate!=60)
                self.assertEqual(recovery.call_count,int(rate!=60 and width==1920))
            self.assertEqual(raw[0].read_bytes(),b'raw')
            self.assertFalse(list(root.glob('mux-*')))

    def test_rate_mismatch_invokes_recovery_and_records_provenance(self):self.exercise()
    def test_exact_rate_preserves_fast_path(self):self.exercise(rate=60)
    def test_dimension_mismatch_never_tries_recovery(self):self.exercise(width=854)
    def test_recovery_rejection_preserves_old_delivery(self):self.exercise(recovery_error=ValueError('wrong grid'))
    def test_export_failure_after_recovery_preserves_old_delivery(self):self.exercise(export_error=True)


if __name__=='__main__':unittest.main()
