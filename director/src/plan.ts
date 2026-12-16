/**
 * The film plan: the commitments the scene authors are checked against. A film is a sequence of scenes;
 * each scene is one continuously evaluated system that may contain several camera shots (cuts inside the
 * scene keep the system's state). Scenes join with a dip through the background or a cut.
 *
 * Narrated films are planned on narration beats: events, shots, labels and assertions name beats ("b2",
 * "b2.end", "b2+1.5") instead of seconds. The plan as submitted is a FilmDraft; once the narration is timed
 * (timing.ts) every scene is resolved to a numeric ScenePlan, which is what authors and critics work on.
 */
import { validateAssertion, ASSERTION_DOC } from './assertions.ts';
import type { Assertion } from './assertions.ts';
import { BEAT_ID, checkTime, estimateSeconds, resolveTime } from './timing.ts';
import type { BeatTiming, TimeRef } from './timing.ts';

/** Visual kits. Every kit but `molecular` renders in the flat schematic look; `molecular` is the opt-in
 * cinematic atomistic look (PDB structures, ambient occlusion, depth of field). */
export const KITS = ['math', 'physics', 'bio-schematic', 'general', 'molecular'] as const;
export type Kit = typeof KITS[number];
export const NARRATION_MODES = ['voice', 'captions', 'none'] as const;
/** voice: spoken narration with subtitles; captions: the same script as burned-in captions on a reading clock
 * (no audio); none: a labels-only film on numeric times. */
export type NarrationMode = typeof NARRATION_MODES[number];
export const lookFor = (kit: Kit): 'schematic' | 'cinematic' => kit === 'molecular' ? 'cinematic' : 'schematic';

export interface Claim { id: string; text: string; basis: string }
export interface Entity { id: string; meaning: string; look: string }
/** One narration beat: what is said, the silence after it, and what the picture shows meanwhile. */
export interface Beat { id: string; say: string; pauseAfter: number; focus: string }
export interface PlannedEvent<T = number> { id: string; start: T; end: T; what: string; cause: string; continues: string; actors: string[] }
export interface PlannedShot<T = number> { start: T; camera: string }
export interface PlannedLabel<T = number> { text: string; for: string; start: T; end: T }
interface SceneCore<T> {
  id: string;
  kit: Kit;
  mode: '2d' | '3d';
  purpose: string;
  setup: string;
  /** Element ids the author must create, with what they stand for. */
  entities: Entity[];
  /** Overlapping intervals are intended: they are the concurrent processes. */
  events: PlannedEvent<T>[];
  shots: PlannedShot<T>[];
  labels: PlannedLabel<T>[];
  endState: string;
  /** How this scene follows the previous one: a dip through the background, or a hard cut. */
  transition: 'fade' | 'cut';
  continuity: string;
  /** PDB structures needed (molecular kit). */
  structures?: { id: string; pdb: string; chains?: string[]; role: string }[];
}
export type DraftAssertion = { kind: string; during: [TimeRef, TimeRef]; [k: string]: unknown };
/** A scene as planned: times may be beat anchors; narrated scenes take their length from their narration. */
export interface SceneDraft extends SceneCore<TimeRef> { duration?: number; beats: Beat[]; assertions: DraftAssertion[] }
/** A scene as authored and judged: numeric times, its real duration and its timed narration. */
export interface ScenePlan extends SceneCore<number> { duration: number; beats: BeatTiming[]; assertions: Assertion[] }
interface FilmCore { title: string; topic: string; audience: string; question: string; answer: string; claims: Claim[]; narration: NarrationMode }
export interface FilmDraft extends FilmCore { scenes: SceneDraft[] }
export interface FilmPlan extends FilmCore { scenes: ScenePlan[] }

const ID = /^[a-z][a-z0-9-]{0,47}$/;

export interface PlanLimits { minScenes: number; maxScenes: number; maxSeconds: number }
/** Validates a submitted plan before any narration exists. `narration` comes from the request, not the model. */
export function validateDraft(value: unknown, narration: NarrationMode, limits: PlanLimits = { minScenes: 1, maxScenes: 8, maxSeconds: 300 }): FilmDraft {
  const o = obj(value, 'plan');
  const plan: FilmDraft = {
    title: text(o.title, 'title', 120), topic: text(o.topic, 'topic', 400), audience: text(o.audience, 'audience', 800),
    question: text(o.question, 'question', 400), answer: text(o.answer, 'answer', 800),
    claims: list(o.claims, 'claims', 1, 30).map((c, i) => { const x = obj(c, `claims[${i}]`); return { id: id(x.id, `claims[${i}].id`), text: text(x.text, `claims[${i}].text`, 600), basis: text(x.basis, `claims[${i}].basis`, 600) }; }),
    narration,
    scenes: list(o.scenes, 'scenes', limits.minScenes, limits.maxScenes).map((s, i) => scene(s, `scenes[${i}]`, narration !== 'none')),
  };
  unique(plan.claims.map(c => c.id), 'claim ids');
  unique(plan.scenes.map(s => s.id), 'scene ids');
  const total = draftSeconds(plan);
  if (total > limits.maxSeconds) throw new Error(`The scenes add up to ${total.toFixed(0)} s${narration !== 'none' ? ' (estimated from the narration at about 2.6 words per second plus pauses)' : ''}; the limit is ${limits.maxSeconds.toFixed(0)} s.`);
  return plan;
}
/**
 * Rules for a new plan, not for one already approved: every beat is whole sentences. A sentence split across beats
 * reads as a flash cue ("It brings" | "phenylalanine.") and a break in the voice.
 */
export function checkNewPlan(plan: FilmDraft): void {
  for (const [i, s] of plan.scenes.entries()) for (const [j, b] of s.beats.entries()) {
    if (!/[.!?…:]["'”’)\]]*$/.test(b.say.trim())) throw new Error(`scenes[${i}].beats[${j}].say ends mid-sentence ("${b.say.trim().slice(-40)}"): a beat is one or two whole sentences. To time a change to one word, keep the sentence whole and anchor the change with "${b.id}@word".`);
  }
}

/** Planned length: the given durations, or for narrated scenes the estimate from their beats. */
export const sceneSeconds = (s: SceneDraft) => s.duration ?? estimateSeconds(s.beats);
export const draftSeconds = (p: FilmDraft) => p.scenes.reduce((n, s) => n + sceneSeconds(s), 0);

function scene(value: unknown, path: string, narrated: boolean): SceneDraft {
  const o = obj(value, path);
  const kit = o.kit as Kit;
  if (!KITS.includes(kit)) throw new Error(`${path}.kit must be one of ${KITS.join(', ')}.`);
  if (o.mode !== '2d' && o.mode !== '3d') throw new Error(`${path}.mode must be "2d" or "3d".`);
  const beats = narrated ? list(o.beats, `${path}.beats`, 1, 16).map((b, i) => {
    const p = `${path}.beats[${i}]`, x = obj(b, p);
    if (typeof x.id !== 'string' || !BEAT_ID.test(x.id) || x.id === 'start' || x.id === 'end') throw new Error(`${p}.id must be a short beat id of letters and digits, like "b3" (no hyphens; not "start" or "end").`);
    return { id: x.id, say: text(x.say, `${p}.say`, 420), pauseAfter: num(x.pauseAfter ?? 0, `${p}.pauseAfter`, 0, 8), focus: text(x.focus, `${p}.focus`, 600) };
  }) : [];
  unique(beats.map(b => b.id), `${path} beat ids`);
  if (beats.some(b => b.id === 'start' || b.id === 'end')) throw new Error(`${path}: "start" and "end" are reserved; name beats like "b1".`);
  const duration = narrated ? undefined : num(o.duration, `${path}.duration`, 4, 120);
  if (narrated) { const est = estimateSeconds(beats); if (est > 45) throw new Error(`${path}: its narration runs about ${est.toFixed(0)} s; a scene is one sub-idea of 15–40 s — split it into scenes that hand over their state.`); }
  const ctx = { beats: new Set(beats.map(b => b.id)), says: new Map(beats.map(b => [b.id, b.say])), duration, narrated };
  const time = (v: unknown, p: string) => checkTime(v, p, ctx);
  const entities = list(o.entities, `${path}.entities`, 1, 24).map((e, i) => { const x = obj(e, `${path}.entities[${i}]`); return { id: elementId(x.id, `${path}.entities[${i}].id`), meaning: text(x.meaning, `${path}.entities[${i}].meaning`, 600), look: text(x.look, `${path}.entities[${i}].look`, 600) }; });
  unique(entities.map(e => e.id), `${path} entity ids`);
  const known = new Set(entities.map(e => e.id));
  const ref = (v: unknown, p: string) => { const s = elementId(v, p); if (!known.has(s)) throw new Error(`${p} "${s}" is not one of this scene's entities (${[...known].join(', ')}).`); return s; };
  const ordered = (a: TimeRef, b: TimeRef, p: string) => { if (typeof a === 'number' && typeof b === 'number' && b < a) throw new Error(`${p}: end (${b}) is before start (${a}).`); };
  const events = list(o.events, `${path}.events`, 1, 14).map((e, i) => {
    const p = `${path}.events[${i}]`, x = obj(e, p), start = time(x.start, `${p}.start`), end = time(x.end, `${p}.end`);
    ordered(start, end, p);
    return { id: id(x.id, `${p}.id`), start, end, what: text(x.what, `${p}.what`, 1000), cause: text(x.cause, `${p}.cause`, 600), continues: text(x.continues, `${p}.continues`, 600), actors: list(x.actors, `${p}.actors`, 1, 12).map((a, j) => ref(a, `${p}.actors[${j}]`)) };
  });
  const shots = list(o.shots, `${path}.shots`, 1, 8).map((v, i) => { const p = `${path}.shots[${i}]`, x = obj(v, p); return { start: time(x.start, `${p}.start`), camera: text(x.camera, `${p}.camera`, 400) }; });
  if (shots[0].start !== 0 && shots[0].start !== 'start') throw new Error(`${path}.shots[0].start must be 0.`);
  const labels = list(o.labels ?? [], `${path}.labels`, 0, 10).map((v, i) => {
    const p = `${path}.labels[${i}]`, x = obj(v, p), start = time(x.start, `${p}.start`), end = time(x.end, `${p}.end`);
    ordered(start, end, p);
    const label = text(x.text, `${p}.text`, 80);
    if (label.split(/\s+/).length > 8) throw new Error(`${p}.text must be a short label (≤ 8 words; an equation counts as one).`);
    if (typeof start === 'number' && typeof end === 'number') { const need = readTime(label); if (end - start < need) throw new Error(`${p} is on screen for ${(end - start).toFixed(1)} s; give it at least ${need.toFixed(1)} s to be read.`); }
    if (typeof x.for !== 'string') throw new Error(`${p}.for must name an entity.`);
    checkRef(x.for, known, `${p}.for`);
    return { text: label, for: x.for, start, end };
  });
  const assertions = list(o.assertions, `${path}.assertions`, 1, 30).map((a, i) => {
    const p = `${path}.assertions[${i}]`, x = obj(a, p);
    if (!Array.isArray(x.during) || x.during.length !== 2) throw new Error(`${p}.during must be [start, end].`);
    const during: [TimeRef, TimeRef] = [time(x.during[0], `${p}.during[0]`), time(x.during[1], `${p}.during[1]`)];
    ordered(during[0], during[1], `${p}.during`);
    validateAssertion({ ...x, during: [0, 0] }, p); // shape and parameters; times are checked above and resolved later
    const y = { ...x, during } as DraftAssertion;
    for (const k of ['id', 'a', 'b'] as const) if (typeof y[k] === 'string') checkRef(y[k] as string, known, `${p}.${k}`);
    if (Array.isArray(y.ids)) (y.ids as string[]).forEach((v, j) => checkRef(v, known, `${p}.ids[${j}]`));
    return y;
  });
  const structures = o.structures === undefined ? undefined : list(o.structures, `${path}.structures`, 0, 12).map((v, i) => {
    const p = `${path}.structures[${i}]`, x = obj(v, p);
    if (typeof x.pdb !== 'string' || !/^[0-9][A-Za-z0-9]{3}$/.test(x.pdb)) throw new Error(`${p}.pdb must be a 4-character PDB ID.`);
    return { id: id(x.id, `${p}.id`), pdb: x.pdb.toUpperCase(), ...(x.chains !== undefined ? { chains: list(x.chains, `${p}.chains`, 1, 32).map(c => { if (typeof c !== 'string' || !/^[A-Za-z0-9]{1,4}$/.test(c)) throw new Error(`${p}.chains entries are chain IDs.`); return c; }) } : {}), role: text(x.role, `${p}.role`, 800) };
  });
  if (o.transition !== 'fade' && o.transition !== 'cut') throw new Error(`${path}.transition must be "fade" or "cut".`);
  return { id: id(o.id, `${path}.id`), kit, mode: o.mode, ...(duration !== undefined ? { duration } : {}), beats, purpose: text(o.purpose, `${path}.purpose`, 1500), setup: text(o.setup, `${path}.setup`, 2000),
    entities, events, shots, labels, endState: text(o.endState, `${path}.endState`, 1200), transition: o.transition, continuity: text(o.continuity, `${path}.continuity`, 1200), assertions,
    ...(structures ? { structures } : {}) };
}

/** Seconds a label needs on screen to be read. */
export const readTime = (label: string) => Math.min(2, 0.5 + label.split(/\s+/).length * 0.35);

/**
 * Numeric scene from a draft and its timed narration (or, without narration, its planned duration). Never
 * fails on timing after narration has been paid for: times are clamped into the scene, inverted intervals
 * collapse, and labels are extended to their reading time; each adjustment is reported.
 */
export function resolveScene(draft: SceneDraft, timing: { beats: BeatTiming[]; duration: number }): { scene: ScenePlan; adjustments: string[] } {
  const duration = timing.duration, beats = new Map(timing.beats.map(b => [b.id, b])), adjustments: string[] = [];
  const at = (v: TimeRef, p: string) => {
    const t = resolveTime(v, beats, duration), c = Math.max(0, Math.min(duration, t));
    if (Math.abs(c - t) > 0.05) adjustments.push(`${p} "${v}" = ${t.toFixed(2)} s lies outside the scene (0–${duration.toFixed(2)} s); clamped to ${c.toFixed(2)} s.`);
    return Math.round(c * 1000) / 1000;
  };
  const span = (a: TimeRef, b: TimeRef, p: string): [number, number] => {
    const s = at(a, `${p}.start`), e = at(b, `${p}.end`);
    if (e < s) { adjustments.push(`${p}: "${b}" (${e.toFixed(2)} s) is before "${a}" (${s.toFixed(2)} s); collapsed to ${s.toFixed(2)} s.`); return [s, s]; }
    return [s, e];
  };
  const events = draft.events.map(e => { const [start, end] = span(e.start, e.end, `events.${e.id}`); return { ...e, start, end }; });
  const shots = draft.shots.map((s, i) => ({ ...s, start: i === 0 ? 0 : at(s.start, `shots[${i}].start`) })).sort((a, b) => a.start - b.start);
  const labels = draft.labels.map((l, i) => {
    let [start, end] = span(l.start, l.end, `labels[${i}]`);
    const need = readTime(l.text);
    if (end - start < need - 1e-6) { const e2 = Math.min(duration, start + need), s2 = Math.max(0, e2 - need); adjustments.push(`labels[${i}] "${l.text}" extended to ${(e2 - s2).toFixed(1)} s so it can be read.`); start = s2; end = e2; }
    return { ...l, start, end };
  });
  const assertions = draft.assertions.map((a, i) => validateAssertion({ ...a, during: span(a.during[0], a.during[1], `assertions[${i}].during`) }, `${draft.id}.assertions[${i}]`));
  const { duration: _planned, beats: _beats, ...rest } = draft;
  return { scene: { ...rest, duration, beats: timing.beats, events, shots, labels, assertions }, adjustments };
}

/** Assertion targets may name an entity or a helper-created child ("plane/square"). */
function checkRef(v: string, known: Set<string>, p: string) {
  const root = v.split('/')[0].split('@')[0];
  if (!known.has(root)) throw new Error(`${p} "${v}" does not name an entity of this scene (or a child "entity/part").`);
}

function obj(v: unknown, p: string): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${p} must be an object.`); return v as Record<string, unknown>; }
function text(v: unknown, p: string, max: number): string { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error(`${p} must be nonempty text of at most ${max} characters.`); return v.trim(); }
function num(v: unknown, p: string, min = -Infinity, max = Infinity): number { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`${p} must be a number in [${min}, ${max}].`); return v; }
function list(v: unknown, p: string, min: number, max: number): unknown[] { if (!Array.isArray(v) || v.length < min || v.length > max) throw new Error(`${p} must be an array of ${min}–${max} entries.`); return v; }
function id(v: unknown, p: string): string { if (typeof v !== 'string' || !ID.test(v)) throw new Error(`${p} must be a lowercase id (letters, digits, hyphens).`); return v; }
function elementId(v: unknown, p: string): string { if (typeof v !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(v)) throw new Error(`${p} must be an element id (letters, digits, _ or -).`); return v; }
function unique(values: string[], what: string) { const seen = new Set<string>(); for (const v of values) { if (seen.has(v)) throw new Error(`Duplicate ${what}: ${v}.`); seen.add(v); } }

/** The submit_plan contract the planner reads, for the film's narration mode. */
export function planContract(narration: NarrationMode): string {
  const narrated = narration !== 'none';
  const t = (beat: string, n: string) => narrated ? `"${beat}"` : n;
  return `Return the plan by calling submit_plan with one JSON object:
{
  "title": "film title", "topic": "the topic as asked", "audience": "who watches and what they already know",
  "question": "the question the film answers", "answer": "the observation on screen that answers it",
  "claims": [{"id": "claim-id", "text": "a fact the film shows", "basis": "where it comes from: source, textbook result, or derivation"}],
  "scenes": [{
    "id": "scene-id", "kit": "math" | "physics" | "bio-schematic" | "general" | "molecular", "mode": "2d" | "3d",${narrated ? '' : ' "duration": seconds (4–120),'}
${narrated ? `    "beats": [{"id": "b1", "say": "one or two spoken sentences", "pauseAfter": seconds of silence after it (0–8), "focus": "what the picture shows and where the eye should be while this is said"}],
` : ''}    "purpose": "what this scene makes visible",
    "setup": "the state at t = 0: what is on screen and already moving",
    "entities": [{"id": "elementId", "meaning": "what it stands for", "look": "how it looks"}],
    "events": [{"id": "event-id", "start": ${t('b1', 's')}, "end": ${t('b2.end', 's')}, "what": "what changes", "cause": "what causes it", "continues": "what keeps moving meanwhile", "actors": ["elementId"]}],
    "shots": [{"start": 0, "camera": "framing and camera move"}, {"start": ${t('b3', 's')}, "camera": "cut to …"}],
    "labels": [{"text": "short label or equation", "for": "elementId", "start": ${t('b2@radius', 's')}, "end": ${t('b4', 's')}}],
    "endState": "the state at the end", "transition": "fade" | "cut", "continuity": "what carries over from the previous scene (or 'opening')",
    "assertions": [ … see below; "during": [${t('b1', 't0')}, ${t('end', 't1')}] … ],
    "structures": [{"id": "asset-id", "pdb": "1ABC", "chains": ["A"], "role": "which entity uses it"}]   // molecular kit only
  }]
}
${narrated ? `Times in a narrated film are beat anchors, never seconds: "b2" (beat b2 starts being spoken), "b2@radius" (the
word "radius" of b2 starts being spoken — use this whenever something should appear or change as a word is said;
never guess offsets into a beat), "b2.end" (its words are finished), with an optional offset ("b2@radius+0.3",
"b3.end-0.4", "b2+1.5" for timing a pause), "start" / 0 and "end" (the scene's end). The scene's
length is its narration: a ${0.8} s lead-in, every beat's speech and pause, then a hold of ${1.2} s after the last words (the last pause counts toward it). The host times the narration
and converts every anchor to seconds before the scene is animated.
` : ''}${ASSERTION_DOC}
Rules the host enforces: entity ids are the element ids the scene must create; assertion and label targets name entities
(or a helper child "entity/part"); times lie inside the scene; labels are short with time to read them; the film's
length is about the requested length (±25%${narrated ? ', estimated at 2.6 spoken words per second plus pauses' : ''}).`;
}
