"""Build authored silent timing in an explicit writable output directory."""
import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True


def build(film):
    from studio.contract import validate

    errors = validate(film)
    if errors:
        raise ValueError('\n'.join(errors))
    timeline = dict(film, beats=[])
    timeline.update(visual_iteration_only=True, timing_basis='authored_visual_timing')
    cursor = 0
    for beat in film['beats']:
        duration = beat['authored_duration']
        if not math.isfinite(duration) or duration <= 0:
            raise ValueError('Every visual beat needs a finite positive authored duration')
        cues = []
        for cue in beat['cues']:
            if not 0 <= cue['fraction'] < 1:
                raise ValueError('Cue fractions must satisfy 0 <= fraction < 1')
            cues.append(dict(cue, time=cursor + cue['fraction'] * duration,
                             timing_basis='authored_visual_timing'))
        timeline['beats'].append(dict(beat, start=cursor, duration=duration,
                                     end=cursor + duration, cues=cues))
        cursor += duration
    timeline['duration'] = cursor
    return timeline


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True,
                        help='Writable workspace directory for timeline.json')
    parser.add_argument('--start', type=float, default=0,
                        help='Source-time start for an optional focus clip')
    parser.add_argument('--end', type=float,
                        help='Source-time end for an optional focus clip')
    args = parser.parse_args()
    film = json.loads(Path(__file__).with_name('film.json').read_text(encoding='utf-8'))
    timeline = build(film)
    end = timeline['duration'] if args.end is None else args.end
    if not 0 <= args.start < end <= timeline['duration']:
        parser.error('Require 0 <= start < end <= full authored duration')
    if args.start or end != timeline['duration']:
        timeline.update(source_start=args.start, duration=end - args.start,
                        proof_scope=f'Source seconds {args.start:g}–{end:g}; beat/cue clocks remain source-relative')
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'timeline.json').write_text(
        json.dumps(timeline, indent=2, ensure_ascii=False), encoding='utf-8')
    print(f'Wrote {timeline["duration"]:g} seconds of authored silent timing to {args.output}')


if __name__ == '__main__':
    main()
