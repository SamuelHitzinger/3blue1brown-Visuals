import { NarrationError } from './types.ts';
import type { Alignment, WordTime } from './types.ts';

/** Matches spoken word tokens (letters, numbers, combining marks, internal apostrophes/hyphens, and the . or , inside a number: 3.14, 1,000). */
export const WORD_TOKEN = /[\p{L}\p{N}\p{M}]+(?:(?:['’\-]|(?<=\p{N})[.,](?=\p{N}))[\p{L}\p{N}\p{M}]+)*/gu;

export interface WordSpan {
  start: number;
  end: number;
}

export interface AlignedBeat {
  text: string;
  words: WordTime[];
  displayTokens: string[];
  speechEnd: number;
}

/**
 * Validate provider character-level alignment against PCM duration (ported from main's alignment.ts).
 * Rejects missing, non-monotonic, or out-of-range timestamps rather than silently guessing.
 */
export function validateAlignment(value: unknown, duration: number): asserts value is Alignment {
  const a = value as Alignment | undefined;
  function fail(): never {
    throw new NarrationError(
      'ALIGNMENT_INVALID',
      'Speech returned missing or invalid character alignment; timestamps were not estimated.',
    );
  }
  if (
    !a ||
    !Array.isArray(a.characters) ||
    !a.characters.length ||
    a.characters.length > 100_000 ||
    !Array.isArray(a.character_start_times_seconds) ||
    !Array.isArray(a.character_end_times_seconds) ||
    a.characters.length !== a.character_start_times_seconds.length ||
    a.characters.length !== a.character_end_times_seconds.length
  ) {
    return fail();
  }
  let prevStart = 0;
  let prevEnd = 0;
  for (let i = 0; i < a.characters.length; i++) {
    const char = a.characters[i];
    const s = a.character_start_times_seconds[i];
    const e = a.character_end_times_seconds[i];
    // Provider timestamps are rounded to milliseconds; sample-accurate PCM duration is not.
    if (
      typeof char !== 'string' ||
      !char.length ||
      typeof s !== 'number' ||
      typeof e !== 'number' ||
      !Number.isFinite(s) ||
      !Number.isFinite(e) ||
      s < prevStart ||
      e < prevEnd ||
      e < s ||
      e > duration + 0.001
    ) {
      fail();
    }
    prevStart = s;
    prevEnd = e;
  }
  if (!a.characters.join('').trim()) fail();
}

/**
 * Map each matched word span 1-to-1 to a display token that retains surrounding punctuation from `text`,
 * so caption cues preserve punctuation while staying bound to exact WordTime boundaries.
 */
export function attachDisplayTokens(text: string, spans: WordSpan[], words: WordTime[]): string[] {
  if (!words.length) return [];
  const tokens = words.map(w => w.text);

  const leading = text.slice(0, spans[0]!.start).trim();
  if (leading) tokens[0] = `${leading}${tokens[0]}`;

  for (let i = 0; i < spans.length - 1; i++) {
    const gap = text.slice(spans[i]!.end, spans[i + 1]!.start);
    if (!gap) continue;
    const firstWs = gap.search(/\s/);
    if (firstWs < 0) {
      // No whitespace between words (e.g. em-dash "one—two"): attach to preceding token.
      tokens[i] = `${tokens[i]}${gap}`;
      continue;
    }
    const lastWs = gap.search(/\s\S*$/);
    const trailingPunct = gap.slice(0, firstWs);
    const middlePunct = gap.slice(firstWs, lastWs).trim();
    const leadingPunct = gap.slice(lastWs + 1);
    if (trailingPunct) tokens[i] = `${tokens[i]}${trailingPunct}`;
    if (middlePunct) tokens[i] = `${tokens[i]} ${middlePunct}`;
    if (leadingPunct) tokens[i + 1] = `${leadingPunct}${tokens[i + 1]}`;
  }

  const trailing = text.slice(spans[spans.length - 1]!.end).trim();
  if (trailing) tokens[tokens.length - 1] = `${tokens[tokens.length - 1]}${trailing}`;

  return tokens;
}

/**
 * Group character-level alignment into spoken words with 0-based IDs `${beatId}.w${n}`,
 * stripping punctuation-only tokens and offsetting all timestamps into scene seconds.
 */
export function alignWords(a: Alignment, beatId: string, offsetSec: number, durationSec = Infinity): AlignedBeat {
  const text = a.characters.join('');
  const charOffsets: number[] = [];
  let utf16Offset = 0;
  for (const ch of a.characters) {
    charOffsets.push(utf16Offset);
    utf16Offset += ch.length;
  }

  const words: WordTime[] = [];
  const spans: WordSpan[] = [];
  let charCursor = 0;

  for (const match of text.matchAll(WORD_TOKEN)) {
    const start = match.index!;
    const end = start + match[0].length;
    while (charCursor + 1 < charOffsets.length && charOffsets[charCursor + 1]! <= start) charCursor++;
    const first = charCursor;
    while (charCursor + 1 < charOffsets.length && charOffsets[charCursor + 1]! < end) charCursor++;

    const wordStart = offsetSec + Math.min(durationSec, a.character_start_times_seconds[first]!);
    const wordEnd = offsetSec + Math.min(durationSec, a.character_end_times_seconds[charCursor]!);
    words.push({
      id: `${beatId}.w${words.length}`,
      text: match[0],
      start: wordStart,
      end: wordEnd,
    });
    spans.push({ start, end });
  }

  if (!words.length) {
    throw new NarrationError('ALIGNMENT_INVALID', `Speech alignment for beat "${beatId}" contains no spoken words.`);
  }

  const lastCharEnd = a.character_end_times_seconds[a.character_end_times_seconds.length - 1]!;
  const speechEnd = offsetSec + Math.min(durationSec, lastCharEnd);
  const displayTokens = attachDisplayTokens(text, spans, words);
  return { text, words, displayTokens, speechEnd };
}
