import { attachDisplayTokens, WORD_TOKEN } from './alignment.ts';
import type { WordSpan } from './alignment.ts';
import { NarrationError } from './types.ts';
import type { Beat, BeatTime, Cue, WordTime } from './types.ts';

/** Reading clock parameters for captions-only mode (~2.7 words/s base at ~5 chars/word). */
const BASE_WORDS_PER_SEC = 2.7;
const AVERAGE_WORD_CHARS = 5;
const CHARS_PER_SEC = BASE_WORDS_PER_SEC * AVERAGE_WORD_CHARS; // 13.5 chars/s
const MIN_WORD_SEC = 0.18;
const COMMA_PAUSE_SEC = 0.15;
const SENTENCE_PAUSE_SEC = 0.3;

const MAX_LINE_CHARS = 42;
const MAX_CUE_PAUSE_EXTEND_SEC = 0.4;

function punctuationPause(gap: string): number {
  if (/[.!?…]/.test(gap)) return SENTENCE_PAUSE_SEC;
  if (/[,;:—–]/.test(gap) || /\s-\s/.test(gap)) return COMMA_PAUSE_SEC;
  return 0;
}

/**
 * Estimate word and beat timings in captions-only mode without network calls.
 * Duration scales linearly with word character count (min 0.18 s) at ~2.7 words/s base,
 * plus punctuation pauses (comma ~0.15 s, sentence end ~0.3 s).
 */
export function clockBeat(beat: Beat, offsetSec: number): { beatTime: BeatTime; displayTokens: string[] } {
  const text = beat.say.trim();
  const spans: WordSpan[] = [];
  const rawWords: string[] = [];

  for (const match of text.matchAll(WORD_TOKEN)) {
    const start = match.index!;
    spans.push({ start, end: start + match[0].length });
    rawWords.push(match[0]);
  }

  // Fallback for non-alphanumeric text that still passed non-empty validation.
  if (!rawWords.length) {
    for (const match of text.matchAll(/\S+/g)) {
      const start = match.index!;
      spans.push({ start, end: start + match[0].length });
      rawWords.push(match[0]);
    }
  }

  const words: WordTime[] = [];
  let cursor = offsetSec;
  for (let i = 0; i < rawWords.length; i++) {
    const wordText = rawWords[i]!;
    const charLen = Array.from(wordText).length;
    const duration = Math.max(MIN_WORD_SEC, charLen / CHARS_PER_SEC);
    const start = cursor;
    const end = start + duration;
    words.push({ id: `${beat.id}.w${i}`, text: wordText, start, end });
    cursor = end;
    if (i < rawWords.length - 1) {
      const gap = text.slice(spans[i]!.end, spans[i + 1]!.start);
      cursor += punctuationPause(gap);
    }
  }

  const speechEnd = words.length ? words[words.length - 1]!.end : offsetSec;
  const end = speechEnd + beat.pauseAfter;
  const displayTokens = attachDisplayTokens(text, spans, words);

  return {
    beatTime: { id: beat.id, start: offsetSec, end, speechEnd, words },
    displayTokens,
  };
}

/**
 * Wrap a sequence of word tokens into 1 or 2 lines of at most `maxLine` characters each.
 * Returns `null` if the tokens require more than 2 lines (unless it is a single overlong token).
 */
function wrapTwoLines(tokens: string[], maxLine = MAX_LINE_CHARS): string[] | null {
  if (!tokens.length) return [];
  const single = tokens.join(' ');
  if (single.length <= maxLine || tokens.length === 1) return [single];

  let bestScore = Infinity;
  let bestSplit = -1;
  for (let k = 1; k < tokens.length; k++) {
    const left = tokens.slice(0, k).join(' ');
    const right = tokens.slice(k).join(' ');
    if (left.length <= maxLine && right.length <= maxLine) {
      const imbalance = Math.abs(left.length - right.length);
      // Prefer breaking after clause or sentence punctuation, and never after a word that opens a phrase.
      const score = imbalance + [-6, -6, 0, 30][breakCost(tokens, k)]!;
      if (score < bestScore) {
        bestScore = score;
        bestSplit = k;
      }
    }
  }

  if (bestSplit > 0) {
    return [tokens.slice(0, bestSplit).join(' '), tokens.slice(bestSplit).join(' ')];
  }
  return null;
}

const SENTENCE_END_TOKEN = /[.!?…]["'”’)\]]*$/;
const CLAUSE_END_TOKEN = /[,;:—–]["'”’)\]]*$/;
/** Words a cue should not end on: the phrase they open continues on the next cue. */
const WEAK_END = new Set([
  'a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'from', 'with', 'into', 'onto', 'over', 'under',
  'and', 'or', 'but', 'nor', 'so', 'as', 'than', 'that', 'which', 'who', 'its', 'their', 'his', 'her', 'our',
  'your', 'my', 'this', 'these', 'those', 'is', 'are', 'was', 'were', 'be', 'if', 'when', 'where', 'while',
  'no', 'not', 'each', 'every', 'per', 'how', 'what', 'why', 'whether', 'between', 'about', 'across', 'along',
  'around', 'through', 'toward', 'towards', 'within', 'without', 'after', 'before', 'during', 'via', 'like',
]);

/** Cost of ending a cue after `tokens[k - 1]`: sentence end best, clause punctuation next, a function word worst. */
function breakCost(tokens: string[], k: number): 0 | 1 | 2 | 3 {
  const last = tokens[k - 1]!;
  if (SENTENCE_END_TOKEN.test(last)) return 0;
  if (CLAUSE_END_TOKEN.test(last)) return 1;
  if (WEAK_END.has(last.toLowerCase().replace(/[^\p{L}']/gu, ''))) return 3;
  return 2;
}

/**
 * Split beats into caption cues of at most ~42 chars per line and max 2 lines, breaking at word boundaries.
 * Cues are derived directly from `WordTime[]`, and each cue's end may extend into the following pause
 * by up to +0.4 s without ever crossing the next cue's start or the scene duration.
 */
export function buildCues(
  beats: Array<{ words: WordTime[]; displayTokens?: string[] }>,
  sceneDuration: number,
): Cue[] {
  const cues: Cue[] = [];

  for (const beat of beats) {
    const { words } = beat;
    if (!words.length) continue;
    const tokens = beat.displayTokens && beat.displayTokens.length === words.length
      ? beat.displayTokens
      : words.map(w => w.text);

    let i = 0;
    while (i < words.length) {
      // Find the widest slice starting at `i` that fits within 2 lines of MAX_LINE_CHARS.
      let j = i + 1;
      while (j < words.length && wrapTwoLines(tokens.slice(i, j + 1)) !== null) {
        j++;
      }

      // A slice whose only two-line wrap ends a line on a word that opens a phrase ("…a peptide bond between /
      // them.") ends instead at its last sentence end or clause punctuation, if one leaves at least three words.
      const wrapped = wrapTwoLines(tokens.slice(i, j));
      if (wrapped?.length === 2 && breakCost(wrapped[0]!.split(' '), wrapped[0]!.split(' ').length) === 3) {
        for (let k = j - 1; k >= i + 3; k--) if (breakCost(tokens, k) <= 1) { j = k; break; }
      }

      // If more words remain in this beat, break at the best phrase boundary in the latter part of the slice:
      // a sentence end, else clause punctuation, else any word that does not open a phrase.
      if (j < words.length && j - i >= 2) {
        const span = j - i;
        const floors = [0.4, 0.5, 0.6];
        let best = j;
        for (let cost = 0; cost <= 2; cost++) {
          const minSplit = i + Math.max(1, Math.floor(span * floors[cost]!));
          const k = [...Array(j - minSplit + 1).keys()].map(d => j - d).find(k => breakCost(tokens, k) <= cost);
          if (k !== undefined) { best = k; break; }
        }
        j = best;
      }

      // Never strand one or two words of a beat on a cue of their own: split the rest near the middle instead,
      // at the best phrase boundary there.
      const rest = words.length - j;
      if (rest > 0 && rest < 3) {
        const total = words.length - i;
        let bestK = -1;
        let bestScore = Infinity;
        for (let k = i + 1; k < words.length; k++) {
          const minSide = total >= 6 ? 3 : 2;
          if (k - i < minSide || words.length - k < minSide) continue;
          if (wrapTwoLines(tokens.slice(i, k)) === null || wrapTwoLines(tokens.slice(k)) === null) continue;
          const score = Math.abs((k - i) / total - 0.5) * 10 + breakCost(tokens, k) * 1.5;
          if (score < bestScore) { bestScore = score; bestK = k; }
        }
        if (bestK > 0) j = bestK;
      }

      const lines = wrapTwoLines(tokens.slice(i, j)) ?? [tokens.slice(i, j).join(' ')];
      cues.push({
        start: words[i]!.start,
        end: words[j - 1]!.end,
        text: lines.join('\n'),
      });
      i = j;
    }
  }

  // Extend each cue's end into following silence up to +0.4 s, never past the next cue's start or scene end.
  // A question stays up through the thinking pause after it, until the next words begin (or, closing the scene,
  // until just before its last 0.4 s, where the picture may dip out).
  for (let idx = 0; idx < cues.length; idx++) {
    const cue = cues[idx]!;
    const nextStart = idx + 1 < cues.length ? cues[idx + 1]!.start : sceneDuration;
    const cap = Math.min(nextStart, sceneDuration);
    const question = /\?["'”’)\]]*$/.test(cue.text);
    const until = question ? (idx + 1 < cues.length ? cap : Math.min(cap, sceneDuration - MAX_CUE_PAUSE_EXTEND_SEC)) : Math.min(cue.end + MAX_CUE_PAUSE_EXTEND_SEC, cap);
    cue.end = Math.max(cue.end, until);
  }

  return cues;
}

function formatSrtTime(seconds: number): string {
  const totalMs = Math.round(Math.max(0, seconds) * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hrs = Math.floor(totalMin / 60);
  return `${String(hrs).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/** Format caption cues as SubRip (.srt) text, adding `offset` seconds to every cue timestamp. */
export function srt(cues: Cue[], offset = 0): string {
  if (!Number.isFinite(offset)) {
    throw new NarrationError('INVALID_INPUT', 'SRT offset must be a finite number.');
  }
  if (!cues.length) return '';
  const blocks = cues.map((cue, index) => {
    const start = formatSrtTime(cue.start + offset);
    const end = formatSrtTime(cue.end + offset);
    return `${index + 1}\n${start} --> ${end}\n${cue.text}`;
  });
  return `${blocks.join('\n\n')}\n`;
}
