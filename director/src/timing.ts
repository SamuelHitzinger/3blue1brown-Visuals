/**
 * Beat-anchored time. A narrated plan places events, shots, labels and assertions on its narration beats
 * ("b2" = when beat b2 starts being spoken, "b2.end" = when its speech ends, "b2+1.5", "end-0.8"); once the
 * narration exists (voice: measured from the synthesized audio; captions: a reading clock) the host resolves
 * every anchor to seconds. The scene author never reconciles two clocks: it receives numeric times and a
 * read-only `__narration` object in the scene source.
 */
export type TimeRef = number | string;

/** Silence before the first beat (the picture establishes first) and after the last one (room for the dip fade). */
export const LEAD_IN = 0.8;
export const TAIL = 1.2;
/** Planning estimate of speaking rate (words per second) — only for length budgeting before any audio exists. */
export const ESTIMATE_WPS = 2.6;

export interface BeatTiming {
  id: string; say: string; focus?: string;
  /** Speech starts / ends; `end` includes the pause after it (= the next beat's start). */
  start: number; speechEnd: number; end: number;
  words: { id: string; text: string; start: number; end: number }[];
}

const ANCHOR = /^(start|end|[a-z][a-z0-9-]{0,47}(?:\.end)?)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/;

/** Checks a time reference before any narration exists: numbers in [0, duration], anchors that name a beat. */
export function checkTime(v: unknown, path: string, ctx: { beats?: Set<string>; duration?: number; narrated: boolean }): TimeRef {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) throw new Error(`${path} must be ≥ 0.`);
    if (ctx.narrated && v !== 0) throw new Error(`${path} is ${v}: narrated scenes place everything on their beats — use "b2", "b2.end", "b2+1.5", "start" or "end" (only 0 may be a number).`);
    if (ctx.duration !== undefined && v > ctx.duration + 1e-9) throw new Error(`${path} (${v}) is after the scene ends (${ctx.duration} s).`);
    return v;
  }
  if (typeof v !== 'string') throw new Error(`${path} must be a time: seconds${ctx.narrated ? ' (only 0) or a beat anchor like "b2", "b2.end", "b2+1.5", "end-1"' : ''}.`);
  if (!ctx.narrated) throw new Error(`${path} must be a number of seconds (this film has no narration beats).`);
  const m = ANCHOR.exec(v.trim());
  if (!m) throw new Error(`${path} "${v}" is not a time anchor: use "<beatId>", "<beatId>.end", optionally "+1.5" / "-0.5", or "start" / "end".`);
  const base = m[1].replace(/\.end$/, '');
  if (base !== 'start' && base !== 'end' && !ctx.beats?.has(base)) throw new Error(`${path} "${v}" names no beat of this scene (beats: ${[...(ctx.beats ?? [])].join(', ')}).`);
  return v.trim();
}

/** Seconds for a time reference, given the scene's resolved beats and duration. */
export function resolveTime(v: TimeRef, beats: Map<string, BeatTiming>, duration: number): number {
  if (typeof v === 'number') return v;
  const m = ANCHOR.exec(v);
  if (!m) throw new Error(`Bad time anchor "${v}".`);
  let t: number;
  if (m[1] === 'start') t = 0;
  else if (m[1] === 'end') t = duration;
  else {
    const end = m[1].endsWith('.end'), b = beats.get(m[1].replace(/\.end$/, ''));
    if (!b) throw new Error(`Time anchor "${v}" names no beat.`);
    t = end ? b.speechEnd : b.start;
  }
  if (m[2]) t += (m[2] === '-' ? -1 : 1) * Number(m[3]);
  return t;
}

export const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Planning estimate of a narrated scene's length (before audio): lead-in, speech at ESTIMATE_WPS, pauses, tail. */
export function estimateSeconds(beats: { say: string; pauseAfter: number }[]): number {
  return LEAD_IN + beats.reduce((n, b) => n + words(b.say) / ESTIMATE_WPS + b.pauseAfter, 0) + TAIL;
}

/**
 * The read-only narration object prepended to a scene's source (one line, so line numbers in compile errors
 * stay those of the author's source):
 *   __narration.duration
 *   __narration.at("b2") / at("b2.end") / at("b2+0.5") / at("end-1")   → seconds
 *   __narration.word("b2", "derivative")                              → when that word starts being spoken
 *   __narration.beats                                                 → [{ id, say, start, speechEnd, end }]
 */
export function narrationPrelude(beats: BeatTiming[], duration: number): string {
  if (!beats.length) return '';
  const r = (t: number) => Math.round(t * 1000) / 1000;
  const data = { duration: r(duration), beats: beats.map(b => ({ id: b.id, say: b.say, start: r(b.start), speechEnd: r(b.speechEnd), end: r(b.end), words: b.words.map(w => [w.text, r(w.start), r(w.end)]) })) };
  return `const __narration = (() => { const d = ${JSON.stringify(data)}; const byId = Object.fromEntries(d.beats.map(b => [b.id, b])); `
    + `const norm = w => String(w).toLowerCase().replace(/[^\\p{L}\\p{N}'-]+/gu, ''); `
    + `const at = ref => { if (typeof ref === 'number') return ref; const m = /^(start|end|[a-z][a-z0-9-]*(?:\\.end)?)\\s*(?:([+-])\\s*(\\d+(?:\\.\\d+)?))?$/.exec(String(ref).trim()); if (!m) throw new Error('__narration.at: bad anchor ' + ref); `
    + `let t; if (m[1] === 'start') t = 0; else if (m[1] === 'end') t = d.duration; else { const b = byId[m[1].replace(/\\.end$/, '')]; if (!b) throw new Error('__narration.at: no beat ' + m[1]); t = m[1].endsWith('.end') ? b.speechEnd : b.start; } `
    + `return m[2] ? t + (m[2] === '-' ? -1 : 1) * Number(m[3]) : t; }; `
    + `const word = (beat, w) => { const b = byId[beat]; if (!b) throw new Error('__narration.word: no beat ' + beat); const x = b.words.find(v => norm(v[0]) === norm(w)); if (!x) throw new Error('__narration.word: "' + w + '" is not spoken in ' + beat); return x[1]; }; `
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
