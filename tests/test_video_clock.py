"""Real encoded probes for bounded concat-clock recovery; no GPU or audio."""
from fractions import Fraction
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import av
import numpy as np

from studio.media import prepare_video_clock


def encoded_clip(path, frames=60):
    with av.open(str(path), 'w') as output:
        stream=output.add_stream('libx264',rate=60)
        stream.width=64;stream.height=48;stream.pix_fmt='yuv420p'
        for i in range(frames):
            frame=av.VideoFrame.from_ndarray(np.full((48,64,3),i*3%256,dtype=np.uint8),format='rgb24')
            for packet in stream.encode(frame):output.mux(packet)
        for packet in stream.encode():output.mux(packet)


def shifted_clip(source,target,shift):
    with av.open(str(source)) as inp,av.open(str(target),'w') as out:
        stream=out.add_stream_from_template(inp.streams.video[0]);stream.time_base=Fraction(1,60000)
        for packet in inp.demux(video=0):
            if not packet.size:continue
            pts=round(packet.pts*packet.time_base*60);dts=round(packet.dts*packet.time_base*60)
            packet.pts=pts*1000+shift(pts);packet.dts=dts*1000+shift(dts)
            packet.duration=1000;packet.time_base=Fraction(1,60000);packet.stream=stream
            out.mux(packet)


class VideoClockTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.raw=self.root/'raw.mp4';self.target=self.root/'target.mp4'
        self.base=self.root/'base.mp4';encoded_clip(self.base)

    def prepare(self,path=None,duration=1):
        return prepare_video_clock(path or self.raw,self.target,fps=60,duration=duration,width=64,height=48)

    def test_exact_clock_needs_no_output(self):
        report=self.prepare(self.base)
        self.assertFalse(report['repaired']);self.assertFalse(self.target.exists())

    def test_concat_drift_is_losslessly_repaired_with_raw_preserved(self):
        shifted_clip(self.base,self.raw,lambda i:max(0,i//17)*20)
        before=self.raw.read_bytes();report=self.prepare()
        self.assertTrue(report['repaired']);self.assertEqual(report['frames'],60)
        self.assertGreater(report['max_grid_drift_seconds'],0)
        self.assertTrue(report['compressed_packets_identical'])
        self.assertEqual(before,self.raw.read_bytes())
        self.assertFalse(prepare_video_clock(self.target,self.root/'unused.mp4',
                         fps=60,duration=1,width=64,height=48)['repaired'])
        def pixels(path):
            with av.open(str(path)) as c:
                return [hashlib.sha256(f.to_ndarray(format='yuv420p').tobytes()).hexdigest() for f in c.decode(video=0)]
        self.assertEqual(pixels(self.raw),pixels(self.target))

    def test_missing_or_extra_frames_rejected(self):
        for duration in [59/60,61/60]:
            with self.subTest(duration=duration),self.assertRaisesRegex(ValueError,'frame count'):
                self.prepare(self.base,duration)
        self.assertFalse(self.target.exists())

    def test_half_frame_and_wrong_nearest_index_rejected(self):
        for ticks in [500,1000]:
            with self.subTest(ticks=ticks):
                shifted_clip(self.base,self.raw,lambda i:ticks if i>=17 else 0)
                with self.assertRaisesRegex(ValueError,'frame grid'):
                    self.prepare()
        self.assertFalse(self.target.exists())

    def test_dimensions_rejected(self):
        with self.assertRaisesRegex(ValueError,'dimensions'):
            prepare_video_clock(self.base,self.target,fps=60,duration=1,width=65,height=48)

    def test_failed_verification_preserves_existing_destination(self):
        shifted_clip(self.base,self.raw,lambda i:max(0,i//17)*20)
        self.target.write_bytes(b'previous')
        from studio import media
        original=media._inspect_video_clock
        calls=0
        def fail_output(*args,**kwargs):
            nonlocal calls
            calls+=1
            if calls==2:raise ValueError('verification failed')
            return original(*args,**kwargs)
        with patch('studio.media._inspect_video_clock',side_effect=fail_output):
            with self.assertRaisesRegex(ValueError,'verification failed'):self.prepare()
        self.assertEqual(self.target.read_bytes(),b'previous')
        self.assertEqual(sorted(p.name for p in self.root.iterdir()),['base.mp4','raw.mp4','target.mp4'])

    def test_alias_input_rejected(self):
        with self.assertRaisesRegex(ValueError,'alias'):
            prepare_video_clock(self.base,self.base,fps=60,duration=1,width=64,height=48)

    def test_packet_verification_failure_preserves_destination(self):
        shifted_clip(self.base,self.raw,lambda i:max(0,i//17)*20)
        self.target.write_bytes(b'previous')
        from studio import media
        signature=media._packet_signature(self.raw)
        changed=(signature[0],'different payload digest',signature[2])
        with patch('studio.media._packet_signature',side_effect=[signature,changed]):
            with self.assertRaisesRegex(ValueError,'packet payload'):
                self.prepare()
        self.assertEqual(self.target.read_bytes(),b'previous')


if __name__=='__main__':unittest.main()
