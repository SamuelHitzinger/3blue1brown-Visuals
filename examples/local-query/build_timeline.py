"""Build this example's complete authored silent timeline in a writable directory."""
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
    if not film.get('visual_iteration_only') or film.get('timing_basis') != 'authored_visual_timing':
        raise ValueError('This example requires authored silent visual timing')
    timeline = dict(title=film['title'], visual_iteration_only=True,
                    timing_basis='authored_visual_timing', beats=[])
    cursor = 0.0
    for beat in film['beats']:
        duration = beat.get('duration')
        if type(duration) not in (int, float) or not math.isfinite(duration) or duration <= 0:
            raise ValueError('Every beat needs a finite positive authored duration')
        if beat.get('pause_after', 0) != 0:
            raise ValueError('This scene includes holds inside its authored durations')
        cues = [dict(time=cursor + cue['fraction'] * duration,
                     phrase=cue['phrase'], action=cue['action'],
                     timing_basis='authored_visual_timing') for cue in beat['cues']]
        timeline['beats'].append(dict(id=beat['id'], start=cursor, end=cursor + duration,
                                     duration=duration, narration=beat['narration'], cues=cues))
        cursor += duration
    timeline['duration'] = cursor
    return timeline


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True,
                        help='Writable workspace directory for timeline.json')
    args = parser.parse_args()
    film = json.loads(Path(__file__).with_name('film.json').read_text(encoding='utf-8'))
    timeline = build(film)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'timeline.json').write_text(json.dumps(timeline, indent=2), encoding='utf-8')
    print(f'Wrote {timeline["duration"]:g} seconds of authored silent timing to {args.output}')


if __name__ == '__main__':
    main()
