"""Build authored silent timing in a writable output directory; no audio calls."""
import argparse
import json
from pathlib import Path
from studio.contract import validate

def build(film):
    errors = validate(film)
    if errors:
        raise ValueError('\n'.join(errors))
    result = {'title': film['title'], 'visual_iteration_only': True,
              'timing_basis': 'authored_visual_timing',
              'events': film['rotation_events'], 'beats': []}
    cursor = 0.0
    for beat in film['beats']:
        duration = float(beat['authored_duration'])
        if duration <= 0:
            raise ValueError('Every visual beat needs a positive authored duration')
        cues = [dict(cue, time=cursor+cue['fraction']*duration,
                     timing_basis='authored_visual_timing') for cue in beat['cues']]
        result['beats'].append(dict(beat, start=cursor, end=cursor+duration,
                                    duration=duration, cues=cues))
        cursor += duration
    result['duration'] = cursor
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--start', type=float, default=0, help='Optional source-time start for a short proof')
    parser.add_argument('--end', type=float, help='Optional source-time end for a short proof')
    args = parser.parse_args()
    film = json.loads(Path(__file__).with_name('film.json').read_text(encoding='utf-8'))
    timeline = build(film)
    end = timeline['duration'] if args.end is None else args.end
    if not 0 <= args.start < end <= timeline['duration']:
        parser.error('Require 0 <= start < end <= full authored duration')
    if args.start or end != timeline['duration']:
        timeline.update(source_start=args.start, duration=end-args.start,
                        proof_scope=f'Source seconds {args.start:g}–{end:g}; beat/cue clocks remain source-relative')
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output/'timeline.json').write_text(json.dumps(timeline, indent=2), encoding='utf-8')
    print(f'Wrote {timeline["duration"]:g} seconds of authored silent timing to {args.output}')

if __name__ == '__main__':
    main()
