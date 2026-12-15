"""Check source numerics and authored timing; print evidence or write --output FILE."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from build_timeline import build
from model import DURATION, check as check_model


def check():
    source = Path(__file__).resolve().parent
    film = json.loads((source / 'film.json').read_text(encoding='utf-8'))
    timeline = build(film)
    report = check_model()
    assert timeline['duration'] == DURATION == 26
    assert report['frames'] == round(timeline['duration'] * 60) == 1560
    canonical = json.dumps(timeline, sort_keys=True, separators=(',', ':'), ensure_ascii=False)
    report.update(passed=True, scope='Source and numerical checks; encoded-film quality is reviewed separately',
                  authored_visual_timing=True,
                  source_sha256={name: hashlib.sha256((source / name).read_bytes()).hexdigest()
                                 for name in ['scene.py', 'model.py', 'film.json']},
                  derived_timeline_sha256=hashlib.sha256(canonical.encode('utf-8')).hexdigest(),
                  timeline_hash_basis='Canonical UTF-8 JSON with sorted keys and compact separators')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='Explicit writable evidence file; default is stdout')
    args = parser.parse_args()
    payload = json.dumps(check(), indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(payload, encoding='utf-8')
    else:
        print(payload)


if __name__ == '__main__':
    main()
