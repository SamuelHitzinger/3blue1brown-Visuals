/**
 * Beat-anchored time. A narrated plan places events, shots, labels and assertions on its narration beats
 * ("b2" = when beat b2 starts being spoken, "b2.end" = when its speech ends, "b2@tangent" = when the word
 * "tangent" in b2 starts being spoken, "b2+1.5", "end-0.8"); once the
 * narration exists (voice: measured from the synthesized audio; captions: a reading clock) the host resolves
 * every anchor to seconds. The scene author never reconciles two clocks: it receives numeric times and a
 * read-only `__narration` object in the scene source.
 */
export type TimeRef = number | string;

/** Silence before the first beat (the picture establishes first) and after the last one (room for the dip fade). */
export const LEAD_IN = 0.8;
export const TAIL = 1.2;
/** Silence after a scene's last words: its last pause already holds the picture, so the tail only tops it up to TAIL. */
export const tailAfter = (beats: { pauseAfter: number }[]) => Math.max(0, TAIL - (beats.at(-1)?.pauseAfter ?? 0));
/** Planning estimate of speaking rate (words per second) — only for length budgeting before any audio exists. */
export const ESTIMATE_WPS = 2.6;

export interface BeatTiming {
  id: string; say: string; focus?: string;
  /** Speech starts / ends; `end` includes the pause after it (= the next beat's start). */
  start: number; speechEnd: number; end: number;
  words: { id: string; text: string; start: number; end: number }[];
}

/** Beat ids: a letter, then letters or digits (no hyphens, so "b2-1" always means one second before b2). */
/** Bottom band of the frame (fraction of its height) where subtitles go: burned in for captions, a soft track for voice. Labels stay above. */
export const CAPTION_BAND = 0.18;
export const BEAT_ID = /^[a-z][a-z0-9]{0,15}$/;
/** The one anchor grammar: validation, resolution and the sandbox prelude all use this source. */
// Groups: 1 start|end, 2 beat id, 3 ".end", 4 spoken word (no hyphen, so "b2@two-1" is an offset), 5 sign, 6 seconds.
const ANCHOR_SOURCE = String.raw`^(?:(start|end)|([a-z][a-z0-9]{0,15})(?:(\.end)|@([\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*(?:[.,]\p{N}+|-\p{L}[\p{L}\p{N}\p{M}'’]*)*))?)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$`;
const ANCHOR = new RegExp(ANCHOR_SOURCE, 'u');
/** One word normalisation for plans, resolution and the prelude: case, curly apostrophes and edge punctuation ignored. */
// A possessive matches its noun: "b2@height" finds "height’s".
const NORM_JS = String.raw`w => String(w).toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu, '').replace(/[^\p{L}\p{N}\p{M}'.,-]+/gu, '').replace(/'s$/u, '')`;
export const normWord = new Function(`return ${NORM_JS}`)() as (w: string) => string;
const spoken = (say: string) => say.split(/\s+/).map(normWord).filter(Boolean);
export interface Anchor { base: 'start' | 'end' | 'beat'; beat?: string; speechEnd: boolean; word?: string; offset: number }
export function parseAnchor(v: string): Anchor | undefined {
  const m = ANCHOR.exec(v.trim());
  if (!m) return undefined;
  const offset = m[5] ? (m[5] === '-' ? -1 : 1) * Number(m[6]) : 0;
  return m[1] ? { base: m[1] as 'start' | 'end', speechEnd: false, offset } : { base: 'beat', beat: m[2], speechEnd: Boolean(m[3]), ...(m[4] ? { word: m[4] } : {}), offset };
}

/** Checks a time reference before any narration exists: numbers in [0, duration], anchors that name a beat. */
export function checkTime(v: unknown, path: string, ctx: { beats?: Set<string>; says?: Map<string, string>; duration?: number; narrated: boolean }): TimeRef {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) throw new Error(`${path} must be ≥ 0.`);
    if (ctx.narrated && v !== 0) throw new Error(`${path} is ${v}: narrated scenes place everything on their beats — use "b2", "b2@word", "b2.end", "b2+1.5", "start" or "end" (only 0 may be a number).`);
    if (ctx.duration !== undefined && v > ctx.duration + 1e-9) throw new Error(`${path} (${v}) is after the scene ends (${ctx.duration} s).`);
    return v;
  }
  if (typeof v !== 'string') throw new Error(`${path} must be a time: seconds${ctx.narrated ? ' (only 0) or a beat anchor like "b2", "b2.end", "b2+1.5", "end-1"' : ''}.`);
  if (!ctx.narrated) throw new Error(`${path} must be a number of seconds (this film has no narration beats).`);
  const a = parseAnchor(v);
  if (!a) throw new Error(`${path} "${v}" is not a time anchor: use "<beatId>", "<beatId>@<spoken word>", "<beatId>.end", optionally "+1.5" / "-0.5", or "start" / "end".`);
  if (a.base === 'beat' && !ctx.beats?.has(a.beat!)) throw new Error(`${path} "${v}" names no beat of this scene (beats: ${[...(ctx.beats ?? [])].join(', ')}).`);
  if (a.word !== undefined && ctx.says) {
    const say = ctx.says.get(a.beat!) ?? '';
    if (!spoken(say).includes(normWord(a.word))) throw new Error(`${path} "${v}": "${a.word}" is not a word of ${a.beat} ("${say}").`);
  }
  return v.trim();
}

/** Seconds for a time reference, given the scene's resolved beats and duration. */
export function resolveTime(v: TimeRef, beats: Map<string, BeatTiming>, duration: number): number {
  if (typeof v === 'number') return v;
  const a = parseAnchor(v);
  if (!a) throw new Error(`Bad time anchor "${v}".`);
  if (a.base === 'start') return a.offset;
  if (a.base === 'end') return duration + a.offset;
  const b = beats.get(a.beat!);
  if (!b) throw new Error(`Time anchor "${v}" names no beat.`);
  if (a.word !== undefined) return wordStart(b, a.word) + a.offset;
  return (a.speechEnd ? b.speechEnd : b.start) + a.offset;
}

/** When a word of the beat starts being spoken (first occurrence); if the narration's words differ from the script, by its position in the text. */
export function wordStart(b: BeatTiming, word: string): number {
  const w = normWord(word), hit = b.words.find(x => normWord(x.text) === w);
  if (hit) return hit.start;
  const tokens = spoken(b.say), i = tokens.indexOf(w);
  if (i < 0) throw new Error(`"${word}" is not spoken in ${b.id}.`);
  return b.start + (b.speechEnd - b.start) * i / Math.max(1, tokens.length);
}

export const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Planning estimate of a narrated scene's length (before audio): lead-in, speech at ESTIMATE_WPS, pauses, tail. */
export function estimateSeconds(beats: { say: string; pauseAfter: number }[]): number {
  return LEAD_IN + beats.reduce((n, b) => n + words(b.say) / ESTIMATE_WPS + b.pauseAfter, 0) + tailAfter(beats);
}

/**
 * The read-only narration object prepended to a scene's source (one line, so line numbers in compile errors
 * stay those of the author's source):
 *   __narration.duration
 *   __narration.at("b2") / at("b2@tangent") / at("b2.end") / at("b2+0.5") / at("end-1")   → seconds
 *   __narration.word("b2", "derivative")                              → when that word starts being spoken
 *   __narration.beats                                                 → [{ id, say, start, speechEnd, end }]
 */
export function narrationPrelude(beats: BeatTiming[], duration: number): string {
  if (!beats.length) return '';
  const r = (t: number) => Math.round(t * 1000) / 1000;
  const data = { duration: r(duration), beats: beats.map(b => ({ id: b.id, say: b.say, start: r(b.start), speechEnd: r(b.speechEnd), end: r(b.end), words: b.words.map(w => [w.text, r(w.start), r(w.end)]) })) };
  return `const __narration = (() => { const d = ${JSON.stringify(data)}; const byId = new Map(d.beats.map(b => [b.id, b])); `
    + `const norm = ${NORM_JS}; `
    + `const at = ref => { if (typeof ref === 'number') return ref; const m = new RegExp(${JSON.stringify(ANCHOR_SOURCE)}, 'u').exec(String(ref).trim()); if (!m) throw new Error('__narration.at: bad anchor ' + ref); `
    + `let t; if (m[1] === 'start') t = 0; else if (m[1] === 'end') t = d.duration; else { const b = byId.get(m[2]); if (!b) throw new Error('__narration.at: no beat ' + m[2]); t = m[4] ? word(m[2], m[4]) : m[3] ? b.speechEnd : b.start; } `
    + `return m[5] ? t + (m[5] === '-' ? -1 : 1) * Number(m[6]) : t; }; `
    + `const word = (beat, w) => { const b = byId.get(beat); if (!b) throw new Error('__narration.word: no beat ' + beat); const x = b.words.find(v => norm(v[0]) === norm(w)); if (x) return x[1]; const toks = b.say.split(/\\s+/).map(norm).filter(Boolean), i = toks.indexOf(norm(w)); if (i < 0) throw new Error('__narration.word: "' + w + '" is not spoken in ' + beat); return b.start + (b.speechEnd - b.start) * i / Math.max(1, toks.length); }; `
    + `return Object.freeze({ duration: d.duration, beats: Object.freeze(d.beats.map(b => Object.freeze({ id: b.id, say: b.say, start: b.start, speechEnd: b.speechEnd, end: b.end }))), at, word }); })(); `;
}

/** The scene source as compiled, checked and rendered: the narration prelude (if any) on the author's first line. */
export function withNarration(source: string, scene: { beats: BeatTiming[]; duration: number }): string {
  return narrationPrelude(scene.beats, scene.duration) + source;
}

/** The beat being spoken (or the pause after it) at time t; undefined in the lead-in. */
export function beatAt(beats: BeatTiming[], t: number): BeatTiming | undefined {
  return beats.find(b => t >= b.start && t < b.end) ?? (beats.length && t >= beats[beats.length - 1].end ? beats[beats.length - 1] : undefined);
}
