/**
 * The film plan: the commitments the scene authors are checked against. A film is a sequence of scenes;
 * each scene is one continuously evaluated system (a "sequence" in film terms) that may contain several
 * camera shots (cuts inside the scene keep the system's state). Scenes join with a fade or a cut.
 */
import { validateAssertion, ASSERTION_DOC } from './assertions.ts';
import type { Assertion } from './assertions.ts';

export const KITS = ['molecular', 'math', 'physics', 'general'] as const;
export type Kit = typeof KITS[number];

export interface Claim { id: string; text: string; basis: string }
export interface Entity { id: string; meaning: string; look: string }
export interface PlannedEvent { id: string; start: number; end: number; what: string; cause: string; continues: string; actors: string[] }
export interface PlannedShot { start: number; camera: string }
export interface PlannedLabel { text: string; for: string; start: number; end: number }
export interface ScenePlan {
  id: string;
  kit: Kit;
  mode: '2d' | '3d';
  duration: number;
  purpose: string;
  setup: string;
  /** Element ids the author must create, with what they stand for. */
  entities: Entity[];
  /** Overlapping intervals are intended: they are the concurrent processes. */
  events: PlannedEvent[];
  shots: PlannedShot[];
  labels: PlannedLabel[];
  endState: string;
  /** How this scene follows the previous one. */
  transition: 'fade' | 'cut';
  continuity: string;
  assertions: Assertion[];
  /** PDB structures needed (molecular kit). */
  structures?: { id: string; pdb: string; chains?: string[]; role: string }[];
}
export interface FilmPlan {
  title: string;
  topic: string;
  audience: string;
  question: string;
  answer: string;
  claims: Claim[];
  scenes: ScenePlan[];
}

const ID = /^[a-z][a-z0-9-]{0,47}$/;

export function validatePlan(value: unknown, limits = { minScenes: 1, maxScenes: 8, maxSeconds: 300 }): FilmPlan {
  const o = obj(value, 'plan');
  const plan: FilmPlan = {
    title: text(o.title, 'title', 120), topic: text(o.topic, 'topic', 400), audience: text(o.audience, 'audience', 400),
    question: text(o.question, 'question', 400), answer: text(o.answer, 'answer', 800),
    claims: list(o.claims, 'claims', 1, 30).map((c, i) => { const x = obj(c, `claims[${i}]`); return { id: id(x.id, `claims[${i}].id`), text: text(x.text, `claims[${i}].text`, 600), basis: text(x.basis, `claims[${i}].basis`, 600) }; }),
    scenes: list(o.scenes, 'scenes', limits.minScenes, limits.maxScenes).map((s, i) => scene(s, `scenes[${i}]`)),
  };
  unique(plan.claims.map(c => c.id), 'claim ids');
  unique(plan.scenes.map(s => s.id), 'scene ids');
  const total = plan.scenes.reduce((n, s) => n + s.duration, 0);
  if (total > limits.maxSeconds) throw new Error(`The scenes add up to ${total} s; the limit is ${limits.maxSeconds} s.`);
  return plan;
}

function scene(value: unknown, path: string): ScenePlan {
  const o = obj(value, path);
  const kit = o.kit as Kit;
  if (!KITS.includes(kit)) throw new Error(`${path}.kit must be one of ${KITS.join(', ')}.`);
  if (o.mode !== '2d' && o.mode !== '3d') throw new Error(`${path}.mode must be "2d" or "3d".`);
  const duration = num(o.duration, `${path}.duration`, 4, 120);
  const within = (t: number, p: string) => { if (t > duration + 1e-9) throw new Error(`${p} (${t}) is after the scene ends (${duration} s).`); return t; };
  const entities = list(o.entities, `${path}.entities`, 1, 40).map((e, i) => { const x = obj(e, `${path}.entities[${i}]`); return { id: elementId(x.id, `${path}.entities[${i}].id`), meaning: text(x.meaning, `${path}.entities[${i}].meaning`, 600), look: text(x.look, `${path}.entities[${i}].look`, 600) }; });
  unique(entities.map(e => e.id), `${path} entity ids`);
  const known = new Set(entities.map(e => e.id));
  const ref = (v: unknown, p: string) => { const s = elementId(v, p); if (!known.has(s)) throw new Error(`${p} "${s}" is not one of this scene's entities (${[...known].join(', ')}).`); return s; };
  const events = list(o.events, `${path}.events`, 1, 30).map((e, i) => {
    const p = `${path}.events[${i}]`, x = obj(e, p), start = within(num(x.start, `${p}.start`, 0), `${p}.start`), end = within(num(x.end, `${p}.end`, start), `${p}.end`);
    return { id: id(x.id, `${p}.id`), start, end, what: text(x.what, `${p}.what`, 1000), cause: text(x.cause, `${p}.cause`, 600), continues: text(x.continues, `${p}.continues`, 600), actors: list(x.actors, `${p}.actors`, 1, 12).map((a, j) => ref(a, `${p}.actors[${j}]`)) };
  });
  const shots = list(o.shots, `${path}.shots`, 1, 8).map((v, i) => { const p = `${path}.shots[${i}]`, x = obj(v, p); return { start: within(num(x.start, `${p}.start`, 0), `${p}.start`), camera: text(x.camera, `${p}.camera`, 400) }; });
  if (shots[0].start !== 0) throw new Error(`${path}.shots[0].start must be 0.`);
  const labels = list(o.labels ?? [], `${path}.labels`, 0, 20).map((v, i) => {
    const p = `${path}.labels[${i}]`, x = obj(v, p), start = within(num(x.start, `${p}.start`, 0), `${p}.start`), end = within(num(x.end, `${p}.end`, start), `${p}.end`);
    const label = text(x.text, `${p}.text`, 60);
    if (label.split(/\s+/).length > 6) throw new Error(`${p}.text must be a short label (≤ 6 words).`);
    if (end - start < Math.min(2, 0.5 + label.split(/\s+/).length * 0.35)) throw new Error(`${p} is on screen for ${(end - start).toFixed(1)} s; give it at least ${Math.min(2, 0.5 + label.split(/\s+/).length * 0.35).toFixed(1)} s to be read.`);
    if (typeof x.for !== 'string') throw new Error(`${p}.for must name an entity.`);
    checkRef(x.for, known, `${p}.for`);
    return { text: label, for: x.for, start, end };
  });
  const assertions = list(o.assertions, `${path}.assertions`, 1, 30).map((a, i) => {
    const p = `${path}.assertions[${i}]`, x = validateAssertion(a, p);
    within(x.during[1], `${p}.during[1]`);
    for (const k of ['id', 'a', 'b'] as const) if (k in x && typeof (x as Record<string, unknown>)[k] === 'string') checkRef((x as Record<string, unknown>)[k] as string, known, `${p}.${k}`);
    if ('ids' in x && x.ids) x.ids.forEach((v, j) => checkRef(v, known, `${p}.ids[${j}]`));
    return x;
  });
  const structures = o.structures === undefined ? undefined : list(o.structures, `${path}.structures`, 0, 12).map((v, i) => {
    const p = `${path}.structures[${i}]`, x = obj(v, p);
    if (typeof x.pdb !== 'string' || !/^[0-9][A-Za-z0-9]{3}$/.test(x.pdb)) throw new Error(`${p}.pdb must be a 4-character PDB ID.`);
    return { id: id(x.id, `${p}.id`), pdb: x.pdb.toUpperCase(), ...(x.chains !== undefined ? { chains: list(x.chains, `${p}.chains`, 1, 32).map(c => { if (typeof c !== 'string' || !/^[A-Za-z0-9]{1,4}$/.test(c)) throw new Error(`${p}.chains entries are chain IDs.`); return c; }) } : {}), role: text(x.role, `${p}.role`, 800) };
  });
  if (o.transition !== 'fade' && o.transition !== 'cut') throw new Error(`${path}.transition must be "fade" or "cut".`);
  return { id: id(o.id, `${path}.id`), kit, mode: o.mode, duration, purpose: text(o.purpose, `${path}.purpose`, 1500), setup: text(o.setup, `${path}.setup`, 2000),
    entities, events, shots, labels, endState: text(o.endState, `${path}.endState`, 1200), transition: o.transition, continuity: text(o.continuity, `${path}.continuity`, 1200), assertions,
    ...(structures ? { structures } : {}) };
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

export const PLAN_CONTRACT = `Return the plan by calling submit_plan with one JSON object:
{
  "title": "film title", "topic": "the topic as asked", "audience": "who watches and what they already know",
  "question": "the question the film answers", "answer": "the observation on screen that answers it",
  "claims": [{"id": "claim-id", "text": "a fact the film shows", "basis": "where it comes from: source, textbook result, or derivation"}],
  "scenes": [{
    "id": "scene-id", "kit": "molecular" | "math" | "physics" | "general", "mode": "2d" | "3d", "duration": seconds (4–120),
    "purpose": "what this scene makes visible",
    "setup": "the state at t = 0: what is on screen and already moving",
    "entities": [{"id": "elementId", "meaning": "what it stands for", "look": "how it looks"}],
    "events": [{"id": "event-id", "start": s, "end": s, "what": "what changes", "cause": "what causes it", "continues": "what keeps moving meanwhile", "actors": ["elementId"]}],
    "shots": [{"start": 0, "camera": "framing and camera move"}, {"start": s, "camera": "cut to …"}],
    "labels": [{"text": "short label", "for": "elementId", "start": s, "end": s}],
    "endState": "the state at the end", "transition": "fade" | "cut", "continuity": "what carries over from the previous scene (or 'opening')",
    "assertions": [ … see below … ],
    "structures": [{"id": "asset-id", "pdb": "1ABC", "chains": ["A"], "role": "which entity uses it"}]   // molecular kit only
  }]
}
${ASSERTION_DOC}
Rules the host enforces: entity ids are the element ids the scene must create; assertion and label targets name entities
(or a helper child "entity/part"); times lie inside the scene; labels ≤ 6 words with time to read them; scene durations
add up to the requested length.`;
