/**
 * Targets: versioned descriptions of a shot to produce — what must be shown (roles, events, intent), what is
 * machine-checked (assertion templates over roles and events) and what needs a visual reviewer. A scene's
 * `shot.json` binds the roles to its element ids / atom selections and the events to its times; the check then
 * runs the target's assertions on the scene. A machine pass never means "accepted": review stays separate.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validateAssertion } from '../verify/assertions.js';
import type { Assertion, AssertionResult } from '../verify/assertions.js';
import { InputError, resolveEventTime } from './config.js';
import type { ShotConfig } from './config.js';

export interface TargetRequirement { id: string; required: boolean; why?: string; assertion: Record<string, unknown> }
export interface Target {
  schemaVersion: 'animlib.target/1';
  id: string; revision: number; title: string;
  reference?: { film?: string; start?: string; end?: string; source?: string };
  intent: string;
  /** What a viewer must be able to see — the visual reviewer's checklist. */
  mustShow: string[];
  /** Library capabilities the shot depends on and how complete they are today. */
  capabilities?: { id: string; status: 'available' | 'partial' | 'missing'; note?: string }[];
  /** Hand-made scenes that already cover (part of) this target, for orientation — never evidence by themselves. */
  coverage?: { file: string; note: string }[];
  /** Roles to bind; element roles must be distinct elements unless `shared`. */
  roles: Record<string, { description: string; kind?: 'element' | 'selection'; shared?: boolean }>;
  events: Record<string, { description: string; minSeconds?: number; after?: string }>;
  duration?: [number, number];
  assets?: { id: string; source: string; note?: string }[];
  machineRequirements: TargetRequirement[];
  visualRequirements: { id: string; question: string }[];
  recipes?: string[];
}

const TARGET_KEYS = ['schemaVersion', 'id', 'revision', 'title', 'reference', 'intent', 'mustShow', 'capabilities', 'coverage', 'roles', 'events', 'duration', 'assets', 'machineRequirements', 'visualRequirements', 'recipes'];

export function validateTarget(raw: unknown, where: string): Target {
  const fail = (msg: string): never => { throw new InputError(`${where}: ${msg}`); };
  const t = raw as Target;
  if (!t || typeof t !== 'object') fail('target must be an object');
  const extra = Object.keys(t).filter(k => !TARGET_KEYS.includes(k)); if (extra.length) fail(`unknown keys ${extra.join(', ')}`);
  if (t.schemaVersion !== 'animlib.target/1') fail('schemaVersion must be "animlib.target/1"');
  if (typeof t.id !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(t.id)) fail('id must look like "pack/name"');
  if (!Number.isInteger(t.revision) || t.revision < 1) fail('revision must be a positive integer');
  for (const k of ['title', 'intent'] as const) if (typeof t[k] !== 'string' || !t[k]) fail(`${k} is required`);
  if (!Array.isArray(t.mustShow) || !t.mustShow.length) fail('mustShow lists what a viewer must see');
  if (!t.mustShow.every(m => typeof m === 'string' && m.trim())) fail('mustShow entries are nonempty strings');
  const plain = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!plain(t.roles)) fail('roles is required');
  for (const [id, r] of Object.entries(t.roles)) {
    if (!plain(r) || typeof r.description !== 'string' || !r.description.trim()) fail(`role ${id} needs a description`);
    if (Object.keys(r).some(k => !['description', 'kind', 'shared'].includes(k))) fail(`role ${id} has unknown keys (description, kind, shared)`);
    if (r.kind !== undefined && r.kind !== 'element' && r.kind !== 'selection') fail(`role ${id} kind must be "element" or "selection"`);
    if (r.shared !== undefined && typeof r.shared !== 'boolean') fail(`role ${id} shared must be a boolean`);
  }
  if (!plain(t.events)) fail('events is required');
  for (const [id, e] of Object.entries(t.events)) {
    if (!plain(e) || typeof e.description !== 'string' || !e.description.trim()) fail(`event ${id} needs a description`);
    if (Object.keys(e).some(k => !['description', 'minSeconds', 'after'].includes(k))) fail(`event ${id} has unknown keys (description, minSeconds, after)`);
    if (e.minSeconds !== undefined && !(typeof e.minSeconds === 'number' && Number.isFinite(e.minSeconds) && e.minSeconds >= 0)) fail(`event ${id} minSeconds must be a number ≥ 0`);
    if (e.after !== undefined && (typeof e.after !== 'string' || !t.events[e.after] || e.after === id)) fail(`event ${id} is after unknown event ${e.after}`);
  }
  if (t.duration !== undefined && !(Array.isArray(t.duration) && t.duration.length === 2 && t.duration.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0) && t.duration[0] <= t.duration[1])) fail('duration must be [min, max] seconds');
  if (!Array.isArray(t.machineRequirements) || !Array.isArray(t.visualRequirements)) fail('machineRequirements and visualRequirements are arrays');
  if (!t.visualRequirements.every(v => plain(v) && typeof v.id === 'string' && typeof v.question === 'string' && v.question.trim())) fail('visualRequirements are { id, question }');
  const ids = new Set<string>();
  for (const r of t.machineRequirements) {
    if (!plain(r) || typeof r.id !== 'string' || ids.has(r.id)) fail(`requirement ids must be unique strings (${r?.id})`); ids.add(r.id);
    // A requirement without an explicit `required` boolean would silently drop out of the mandatory gate.
    if (typeof r.required !== 'boolean') fail(`requirement ${r.id} needs "required": true or false`);
    if (Object.keys(r).some(k => !['id', 'required', 'why', 'assertion'].includes(k))) fail(`requirement ${r.id} has unknown keys (id, required, why, assertion)`);
    if (!plain(r.assertion)) fail(`requirement ${r.id} needs an assertion object`);
    for (const ref of placeholders(r.assertion)) {
      const [kind, name] = ref.split(':');
      if (kind === 'role' && !t.roles[name.split('@')[0]]) fail(`requirement ${r.id} uses unknown role ${name}`);
      if (kind === 'event' && !t.events[name]) fail(`requirement ${r.id} uses unknown event ${name}`);
    }
    // The template itself must be a valid assertion once bound: check it with representative values now, so a
    // malformed pack is an input error at load time rather than a tool failure at check time.
    const sample = (v: unknown): unknown => {
      if (typeof v === 'string') {
        if (v === '$whole') return [0, 1];
        const m = /^\$(role|event):(.+)$/.exec(v);
        if (!m) return v;
        if (m[1] === 'event') return [0, 1];
        const [role, sel] = m[2].split('@');
        return sel ? `${role}@${sel}` : t.roles[role]?.kind === 'selection' ? `${role}@strand1:0-1` : role;
      }
      if (Array.isArray(v)) return v.map(sample);
      if (plain(v)) return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, sample(x)]));
      return v;
    };
    try { validateAssertion(sample(r.assertion), `requirement ${r.id}`); } catch (e) { fail((e as Error).message); }
  }
  // Optional metadata, so a malformed pack never loads.
  const strings = (o: unknown, keys: string[], required: string[]) => plain(o) && Object.keys(o as object).every(k => keys.includes(k)) && Object.entries(o as Record<string, unknown>).every(([, v]) => typeof v === 'string') && required.every(k => typeof (o as Record<string, unknown>)[k] === 'string' && ((o as Record<string, string>)[k]).trim());
  if (t.reference !== undefined && !strings(t.reference, ['film', 'start', 'end', 'source'], [])) fail('reference is { film, start, end, source } strings');
  if (t.capabilities !== undefined && !(Array.isArray(t.capabilities) && t.capabilities.every(c => plain(c) && typeof c.id === 'string' && ['available', 'partial', 'missing'].includes(c.status) && (c.note === undefined || typeof c.note === 'string') && Object.keys(c).every(k => ['id', 'status', 'note'].includes(k))))) fail('capabilities are [{ id, status: available | partial | missing, note? }]');
  if (t.coverage !== undefined && !(Array.isArray(t.coverage) && t.coverage.every(c => strings(c, ['file', 'note'], ['file', 'note'])))) fail('coverage is [{ file, note }]');
  if (t.assets !== undefined && !(Array.isArray(t.assets) && t.assets.every(a => strings(a, ['id', 'source', 'note'], ['id', 'source'])))) fail('assets are [{ id, source, note? }]');
  if (t.recipes !== undefined && !(Array.isArray(t.recipes) && t.recipes.every(r => typeof r === 'string' && r.trim()))) fail('recipes is a list of recipe ids');
  return t;
}

/** `$role:x`, `$role:x@strand2:0-10` (selection appended to a bound element), `$event:y`, `$whole`. */
function placeholders(v: unknown): string[] {
  if (typeof v === 'string') { const m = /^\$(role|event):(.+)$/.exec(v); return m ? [`${m[1]}:${m[2]}`] : []; }
  if (Array.isArray(v)) return v.flatMap(placeholders);
  if (v && typeof v === 'object') return Object.values(v).flatMap(placeholders);
  return [];
}

export async function loadPack(dir: string): Promise<Target[]> {
  const files = (await readdir(dir).catch(() => { throw new InputError(`No target pack at ${dir}`); })).filter(f => f.endsWith('.json')).sort();
  return Promise.all(files.map(async f => validateTarget(JSON.parse(await readFile(join(dir, f), 'utf8')), join(dir, f))));
}
export async function loadTargets(root: string): Promise<Target[]> {
  const packs = (await readdir(root, { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory()).map(d => d.name).sort();
  return (await Promise.all(packs.map(p => loadPack(join(root, p))))).flat();
}

/** Binds a target's assertion templates to a scene's roles and events; every problem is an input error. */
export function bindTarget(t: Target, config: ShotConfig, duration: number, marks: Record<string, number> = {}): { id: string; required: boolean; why?: string; assertion: Assertion }[] {
  const problems: string[] = [];
  const byElement = new Map<string, string>();
  for (const [role, spec] of Object.entries(t.roles)) {
    const bound = config.roles[role];
    if (!bound) { problems.push(`role "${role}" (${spec.description}) is not bound in shot.json roles`); continue; }
    if (/^TODO:/.test(bound)) { problems.push(`role "${role}" (${spec.description}) is still a placeholder ("${bound}")`); continue; }
    // Role kinds are part of a check's meaning: a selection role takes an atom selection, an element role an id.
    if (spec.kind === 'selection' && !bound.includes('@')) problems.push(`role "${role}" needs an atom selection such as "dna@strand1:0-159" (${spec.description}), not the element "${bound}"`);
    if (spec.kind !== 'selection' && bound.includes('@')) problems.push(`role "${role}" needs an element id (${spec.description}), not the selection "${bound}"`);
    // Distinct roles name distinct elements (three fibres are three elements), unless the target marks one shared.
    if (spec.kind !== 'selection' && !spec.shared) {
      const other = byElement.get(bound);
      if (other) problems.push(`roles "${other}" and "${role}" are both bound to "${bound}"; they must be different elements`);
      else byElement.set(bound, role);
    }
  }
  // Event spans resolved to seconds (marks recorded by the scene with s.mark, "end", or numbers).
  const spans: Record<string, [number, number]> = {};
  for (const [id, e] of Object.entries(t.events)) {
    const raw = config.events[id];
    if (!raw) { problems.push(`event "${id}" (${e.description}) is not bound in shot.json events`); continue; }
    const r = raw.map(v => resolveEventTime(v, marks, duration));
    if (r.some(v => v === undefined)) { problems.push(`event "${id}" refers to ${raw.filter((_, i) => r[i] === undefined).join(', ')}, which the scene does not define (marks: ${Object.keys(marks).join(', ') || 'none — record one with s.mark(name)'})`); continue; }
    const span = r as [number, number];
    if (!(span[1] > span[0])) { problems.push(`event "${id}" resolves to [${span[0].toFixed(2)}, ${span[1].toFixed(2)}] s, which is empty`); continue; }
    spans[id] = span;
    if (span[0] < 0 || span[1] > duration + 1e-6) problems.push(`event "${id}" [${span[0]}, ${span[1]}] lies outside the scene (0–${duration.toFixed(2)} s)`);
    if (e.minSeconds !== undefined && span[1] - span[0] < e.minSeconds - 1e-6) problems.push(`event "${id}" lasts ${(span[1] - span[0]).toFixed(2)} s; the target needs at least ${e.minSeconds} s`);
  }
  // Ordering in a second pass, once every span is resolved (independent of the order events are listed in).
  for (const [id, e] of Object.entries(t.events)) if (e.after && spans[id] && spans[e.after] && spans[id][0] < spans[e.after][0]) problems.push(`event "${id}" must start after "${e.after}"`);
  if (t.duration && (duration < t.duration[0] - 1e-6 || duration > t.duration[1] + 1e-6)) problems.push(`scene lasts ${duration.toFixed(2)} s; the target asks for ${t.duration[0]}–${t.duration[1]} s`);
  if (problems.length) throw new InputError(`Target ${t.id} cannot be checked:\n- ${problems.join('\n- ')}`);
  const fill = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (v === '$whole') return [0, duration];
      const m = /^\$(role|event):(.+)$/.exec(v);
      if (!m) return v;
      if (m[1] === 'event') return spans[m[2]];
      const [role, sel] = m[2].split('@'), bound = config.roles[role];
      return sel ? `${bound.split('@')[0]}@${sel}` : bound;
    }
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
    return v;
  };
  return t.machineRequirements.map(r => {
    // A binding that yields an invalid assertion is an input problem (the shot's bindings or the target), not a tool defect.
    try { return { id: r.id, required: r.required, ...(r.why ? { why: r.why } : {}), assertion: validateAssertion(fill(r.assertion), `${t.id}#${r.id}`) }; }
    catch (e) { throw new InputError(`Target ${t.id} requirement ${r.id} does not bind to a valid assertion: ${(e as Error).message}`); }
  });
}

export type Verdict = 'pass' | 'fail' | 'unknown';
/** Failure outranks unknown; only required requirements decide the machine verdict. */
export function machineVerdict(results: { required: boolean; result: AssertionResult }[]): Verdict {
  const req = results.filter(r => r.required);
  if (req.some(r => r.result.status === 'fail')) return 'fail';
  if (req.some(r => r.result.status !== 'pass')) return 'unknown';
  return 'pass';
}
