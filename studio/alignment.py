"""Match semantic phrase cues to supplied, measured word boundaries.

Provider timestamps or a forced aligner can supply boundaries. This module does
not infer acoustic timing from character count and does not certify ASR accuracy.
"""
import copy
import math
import re
import unicodedata


def _normalized_phonemes(text):
    # Preserve IPA/stress/length markers; punctuation and whitespace delimit
    # phrases but do not count as spoken phonemes. No fuzzy pronunciation match.
    return " ".join("".join(" " if c.isspace() or unicodedata.category(c).startswith("P") else c
                            for c in unicodedata.normalize("NFD", text)).split())


def _indexed_phonemes(records, duration):
    if not isinstance(records, list):
        raise ValueError("Phoneme timings must be an array")
    words = []
    for record in records:
        if not isinstance(record, dict) or not isinstance(record.get("phoneme"), str) or not record["phoneme"]:
            raise ValueError("Phoneme timing needs phoneme, start and end")
        words.append(dict(record, text=record["phoneme"]))
    validate_words(words, duration)
    characters, indices = [], []
    for i, record in enumerate(records):
        for char in unicodedata.normalize("NFD", record["phoneme"]):
            char = " " if char.isspace() or unicodedata.category(char).startswith("P") else char
            if char == " " and (not characters or characters[-1] == " "):
                continue
            characters.append(char)
            indices.append(i)
    if characters and characters[-1] == " ":
        characters.pop(); indices.pop()
    return "".join(characters), indices


def _phrase_matches(sequence, phrase):
    if not phrase:
        return []
    return [i for i in range(len(sequence) - len(phrase) + 1)
            if sequence[i:i+len(phrase)] == phrase
            and (i == 0 or sequence[i-1] == " ")
            and (i+len(phrase) == len(sequence) or sequence[i+len(phrase)] == " ")]


def align_phoneme_beats(beats, phoneme_map, phonemize):
    """Align exact normalized IPA phrases to model-provided phoneme intervals.

    Context-dependent pronunciation differences remain unmatched. Ambiguous
    matches require an explicit occurrence. Sentence captions are emitted only
    when independently phonemized sentences reproduce the entire timed stream.
    No mapping between text-word counts and phoneme-space counts is assumed.
    """
    result, warnings = copy.deepcopy(beats), []
    for beat in result:
        records = phoneme_map.get(beat["id"], [])
        sequence, indices = _indexed_phonemes(records, beat["speech_duration"])
        pronunciation_cache = {}
        def pronunciation(text):
            if text not in pronunciation_cache:
                pronunciation_cache[text] = _normalized_phonemes(phonemize(text))
            return pronunciation_cache[text]
        for cue in beat.get("cues", []):
            phrase = pronunciation(cue["phrase"])
            matches = _phrase_matches(sequence, phrase)
            occurrence = cue.get("occurrence")
            if occurrence is not None and (type(occurrence) is not int or occurrence < 1):
                raise ValueError("Cue occurrence must be a positive integer")
            chosen = (matches[0] if len(matches) == 1 and occurrence is None else
                      matches[occurrence-1] if occurrence is not None and len(matches) >= occurrence else None)
            if chosen is None:
                cue["timing_basis"] = "unmatched_estimate"
                cue.pop("end_time", None)
                reason = "ambiguous phoneme match; specify occurrence" if len(matches) > 1 else "no exact phoneme match"
                warnings.append(f"{beat['id']}: {reason} for {cue['phrase']!r}")
                continue
            first, last = records[indices[chosen]], records[indices[chosen + len(phrase) - 1]]
            cue.update(time=round(beat["start"] + first["start"], 6),
                       end_time=round(beat["start"] + last["end"], 6),
                       timing_basis="kokoro_phoneme_durations", phoneme_match=phrase)
        # Conservative sentence segmentation; abbreviations/context differences
        # simply fail this exact full-stream check and keep beat-level captions.
        sentences = [s.strip() for s in re.findall(r"[^.!?]+(?:[.!?]+|$)", beat.get("narration", "")) if s.strip()]
        sentence_ipa = [pronunciation(s) for s in sentences]
        if sequence and sentence_ipa and all(sentence_ipa) and " ".join(sentence_ipa) == sequence:
            phrases, cursor = [], 0
            for sentence, ipa in zip(sentences, sentence_ipa):
                first, last = records[indices[cursor]], records[indices[cursor + len(ipa) - 1]]
                phrases.append({"text": sentence, "start": first["start"], "end": last["end"],
                                "timing_basis": "kokoro_phoneme_durations"})
                cursor += len(ipa) + 1
            beat["phrases"] = phrases
            beat["caption_timing_basis"] = "kokoro_phoneme_durations"
        else:
            beat.pop("phrases", None)
            beat["caption_timing_basis"] = "estimated_beat"
            warnings.append(f"{beat['id']}: sentence pronunciation does not exactly cover timed phonemes; captions use beat estimate")
        beat["phoneme_timing_count"] = len(records)
    return result, warnings


def tokens(text):
    return re.findall(r"\w+", text.casefold())


def validate_words(words, duration):
    previous = 0.0
    for word in words:
        if not isinstance(word, dict) or not isinstance(word.get("text"), str):
            raise ValueError("Word boundary needs text, start and end")
        start, end = word.get("start"), word.get("end")
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for v in (start, end)):
            raise ValueError("Boundary times must be finite numbers")
        if not 0 <= start <= end <= duration + 0.05 or start < previous:
            raise ValueError("Word boundaries must be chronological and inside measured speech")
        previous = start


def align_beats(beats, boundary_map):
    result = copy.deepcopy(beats)
    warnings = []
    for beat in result:
        words = boundary_map.get(beat["id"], [])
        validate_words(words, beat["speech_duration"])
        flat = [(token, word) for word in words for token in tokens(word["text"])]
        sequence = [item[0] for item in flat]
        for cue in beat.get("cues", []):
            phrase = tokens(cue["phrase"])
            matches = [i for i in range(len(sequence) - len(phrase) + 1)
                       if phrase and sequence[i:i+len(phrase)] == phrase]
            occurrence = cue.get("occurrence")
            if occurrence is not None and (type(occurrence) is not int or occurrence < 1):
                raise ValueError("Cue occurrence must be a positive integer")
            chosen = (matches[0] if len(matches) == 1 and occurrence is None else
                      matches[occurrence-1] if occurrence is not None and len(matches) >= occurrence else None)
            if chosen is None:
                cue["timing_basis"] = "unmatched_estimate"
                cue.pop("end_time", None)
                reason = "ambiguous boundary match; specify occurrence" if len(matches) > 1 else "no boundary match"
                warnings.append(f"{beat['id']}: {reason} for {cue['phrase']!r}")
                continue
            span = [entry[1] for entry in flat[chosen:chosen + len(phrase)]]
            if any(word.get("repaired", False) for word in span):
                cue["timing_basis"] = "repaired_boundary_estimate"
                cue.pop("end_time", None)
                warnings.append(f"{beat['id']}: repaired boundary needs review for {cue['phrase']!r}")
                continue
            if any(word.get("usable_for_cue") is False or word["end"] <= word["start"] for word in span):
                cue["timing_basis"] = "unusable_boundary_estimate"
                cue.pop("end_time", None)
                warnings.append(f"{beat['id']}: unusable or zero-duration boundary for {cue['phrase']!r}")
                continue
            cue.update(time=round(beat["start"] + span[0]["start"], 6),
                       end_time=round(beat["start"] + span[-1]["end"], 6),
                       timing_basis="supplied_word_boundaries")
        beat["words"] = words
    return result, warnings


def word_captions(words, offset=0, max_chars=42, max_words=7):
    captions, group = [], []
    def emit():
        if group:
            captions.append({"start": offset + group[0]["start"],
                             "speech_duration": group[-1]["end"] - group[0]["start"],
                             "narration": " ".join(w["text"] for w in group)})
    for word in words:
        candidate = " ".join(w["text"] for w in [*group, word])
        if group and (len(candidate) > max_chars or len(group) >= max_words):
            emit(); group = []
        group.append(word)
        if word["text"].rstrip().endswith((".", "?", "!", ";")):
            emit(); group = []
    emit()
    return captions
