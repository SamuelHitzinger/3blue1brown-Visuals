"""Validate pedagogical contracts; compute reproducible audio clocks.

These checks establish structural consistency, not explanation quality.
"""
import hashlib
import json
import math
import re


def cache_key(text, settings):
    payload = json.dumps({"text": text, "settings": settings}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()[:24]


def validate(film):
    errors = []
    if not isinstance(film, dict):
        return ["film must be an object"]
    for key in ("title", "audience", "assumed", "sources", "concepts", "beats"):
        if key not in film:
            errors.append(f"Missing {key}")
    if errors:
        return errors
    for key in ("title", "audience"):
        if not isinstance(film[key], str) or not film[key].strip():
            errors.append(f"{key} must be nonempty text")
    for key in ("assumed", "sources", "concepts", "beats"):
        if not isinstance(film[key], list):
            errors.append(f"{key} must be an array")
    if errors:
        return errors
    # Check every nested type before set operations, iteration, or string methods.
    def text_value(value, path, empty=False):
        if not isinstance(value, str) or (not empty and not value.strip()):
            errors.append(f"{path} must be {'text' if empty else 'nonempty text'}")

    def text_array(value, path):
        if not isinstance(value, list):
            errors.append(f"{path} must be an array of text")
            return
        for i, item in enumerate(value):
            text_value(item, f"{path}[{i}]")

    text_array(film["assumed"], "assumed")
    for collection, arrays in (("concepts", ("requires",)), ("sources", ("coverage",)),
                               ("beats", ("objects", "teaches", "requires"))):
        for i, item in enumerate(film[collection]):
            path = f"{collection}[{i}]"
            if not isinstance(item, dict):
                errors.append(f"{path} must be an object")
                continue
            text_value(item.get("id"), path + ".id")
            for field in arrays:
                text_array(item.get(field, []), path + "." + field)
            if collection != "beats":
                continue
            for field in ("narration", "visual", "dimension"):
                text_value(item.get(field), path + "." + field)
            text_value(item.get("delivery", ""), path + ".delivery", empty=True)
            cues = item.get("cues", [])
            if not isinstance(cues, list):
                errors.append(f"{path}.cues must be an array")
                continue
            for j, cue in enumerate(cues):
                cue_path = f"{path}.cues[{j}]"
                if not isinstance(cue, dict):
                    errors.append(f"{cue_path} must be an object")
                    continue
                for field in ("action", "phrase"):
                    text_value(cue.get(field), cue_path + "." + field)
    if errors:
        return errors
    if not film["beats"]:
        errors.append("Film needs beats")
    known = set(film["assumed"])
    declared = {c.get("id") for c in film["concepts"]}
    if len(declared) != len(film["concepts"]):
        errors.append("Duplicate concept id")
    taught, ids = set(), set()
    requirements = {c.get("id"): c.get("requires", []) for c in film["concepts"]}
    for beat in film["beats"]:
        bid = beat.get("id", "")
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", bid) or bid in ids:
            errors.append(f"Unsafe or duplicate beat id: {bid}")
        ids.add(bid)
        for key in ("narration", "visual", "objects", "teaches", "requires", "dimension", "cues"):
            if key not in beat:
                errors.append(f"{bid}: missing {key}")
        if not beat.get("narration", "").strip() or not beat.get("visual", "").strip():
            errors.append(f"{bid}: narration and visual evidence must be nonempty")
        if not beat.get("objects"):
            errors.append(f"{bid}: needs persistent semantic objects")
        if beat.get("dimension") not in ("2d", "3d", "high-d", "physical", "diagram"):
            errors.append(f"{bid}: invalid dimension")
        needs = set(beat.get("requires", []))
        for concept in beat.get("teaches", []):
            if concept not in declared:
                errors.append(f"{bid}: undeclared concept {concept}")
            needs.update(requirements.get(concept, []))
        for missing in sorted(needs - known):
            errors.append(f"{bid}: unexplained prerequisite {missing}")
        taught.update(beat.get("teaches", []))
        known.update(beat.get("teaches", []))
        pause = beat.get("pause_after", 0.4)
        if type(pause) not in (int, float) or not math.isfinite(pause) or pause < 0:
            errors.append(f"{bid}: pause_after must be finite and nonnegative")
        last = -1
        for cue in beat.get("cues", []):
            value = cue.get("fraction")
            if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= 1:
                errors.append(f"{bid}: cue fraction must lie in [0,1]")
                continue
            if value < last:
                errors.append(f"{bid}: cues must be chronological")
            last = value
            if not cue.get("action") or not cue.get("phrase"):
                errors.append(f"{bid}: cue needs phrase and action")
            elif cue["phrase"].casefold() not in beat.get("narration", "").casefold():
                errors.append(f"{bid}: cue phrase absent from narration: {cue['phrase']}")
    for source in film["sources"]:
        for missing in set(source.get("coverage", [])) - taught:
            errors.append(f"Source {source.get('id')}: uncovered concept {missing}")
    for missing in declared - taught:
        errors.append(f"Untaught declared concept {missing}")
    return errors


def timed_beats(beats, durations):
    if len(beats) != len(durations):
        raise ValueError("Exactly one measured duration required per beat")
    result, cursor = [], 0.0
    for beat, duration in zip(beats, durations):
        if type(duration) not in (int, float) or not math.isfinite(duration) or duration <= 0:
            raise ValueError("Audio duration must be positive and finite")
        pause = beat.get("pause_after", 0.4)
        if type(pause) not in (int, float) or not math.isfinite(pause) or pause < 0:
            raise ValueError("Pause must be finite and nonnegative")
        row = dict(beat, start=round(cursor, 6), speech_duration=duration,
                   duration=duration + pause, end=round(cursor + duration + pause, 6))
        row["cues"] = [dict(c, time=round(cursor + c["fraction"] * duration, 6),
                            timing_basis="estimated_fraction") for c in beat.get("cues", [])]
        result.append(row)
        cursor += duration + pause
    return result
