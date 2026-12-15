/**
 * Typed, interval-bound assertions evaluated on the production sampler (bindings applied at every sampled
 * time). Every result is pass | fail | unknown with the measured value, units and coverage — unknown is not
 * pass. Assertions come from the plan (planner session) and host templates, not from the shot author.
 */
import { AtomStore, atomGap, getScreenBounds, getWorldBounds, detectOverlaps, worldAtoms } from '../core.js';
import type { AssetGeometryResolver, AtomSelect, Bounds3D, CompiledScene, Frame, ElementState, Geometry, Vec3 } from '../core.js';
import { project, rotate } from '../geometry.js';
import { SpatialFrame } from '../spatial.js';

/**
 * Atom selections: `id`, `id@bp:a-b` (both DNA strands over base pairs a–b), `id@strand1:a-b`, `id@strand2:a-b`,
 * `id@chain:X` (structure chain) or `id@group:a-b` (raw group ids). Base pairs are 0-based (the stage's
 * basePair numbering, 0 … N−1); a range outside the molecule is reported, never clamped onto the other strand.
 */
const SELECTION = /^(bp|strand1|strand2|group):(\d+)-(\d+)$|^chain:([A-Za-z0-9]{1,4})$/;
export function parseTarget(target: string): { id: string; spec?: string } {
  const at = target.indexOf('@');
  if (at < 0) return { id: target };
  const spec = target.slice(at + 1);
  if (!SELECTION.test(spec)) throw new Error(`Unknown atom selection "@${spec}" (use @bp:a-b, @strand1:a-b, @strand2:a-b, @chain:X or @group:a-b).`);
  return { id: target.slice(0, at), spec };
}
function selector(frame: Frame, target: string): { id: string; select?: AtomSelect; groups?: number[]; error?: string } {
  const { id, spec } = parseTarget(target);
  if (!spec) return { id };
  const m = SELECTION.exec(spec)!;
  if (m[4]) return { id, select: (_g, chain) => chain === m[4] };
  const a = Number(m[2]), b = Number(m[3]), lo = Math.min(a, b), hi = Math.max(a, b);
  if (m[1] === 'group') return { id, select: g => g >= lo && g <= hi };
  const e = frame.elements.find(x => x.id === id), n = (e?.geometry as unknown as { source?: { params?: { basePairs?: number } } } | undefined)?.source?.params?.basePairs;
  if (!n) return { id, error: `${id} is not a DNA molecule with known base pairs` };
  if (hi >= n) return { id, error: `${target} is outside the molecule (base pairs are 0-based: 0–${n - 1})` };
  const range = (offset: number) => Array.from({ length: hi - lo + 1 }, (_, k) => offset + lo + k);
  if (m[1] === 'strand1') return { id, select: g => g >= lo && g <= hi, groups: range(0) };
  if (m[1] === 'strand2') return { id, select: g => g >= n + lo && g <= n + hi, groups: range(n) };
  return { id, select: g => (g >= lo && g <= hi) || (g >= n + lo && g <= n + hi), groups: [...range(0), ...range(n)] };
}
import { compileExpression } from './expr.js';

/** Stage metadata on a DNA element: base pairs first–last of `strand` are displayed by `element` (deposited residues). */
interface Handoff { element: string; strand: 1 | 2; from: number; to: number; first: number; last: number; stretches?: { from: number; to: number; factor: number }[] }
const handoffsOf = (e: ElementState | undefined): Handoff[] => ((e?.geometry as unknown as { handoffs?: Handoff[] } | undefined)?.handoffs) ?? [];
type Atoms = NonNullable<ReturnType<typeof worldAtoms>>;
/** Largest distance (nm) between a carried nucleotide's own (ledger) centroid and its carrier residue's centroid. */
export const HANDOFF_TOLERANCE = 0.45;
/** B-DNA rise and single-stranded DNA's maximum contour per nucleotide (nm). */
const RISE_NM = 0.338, SSDNA_MAX_RISE = 0.7;
const basePairsOf = (e: ElementState | undefined) => (e?.geometry as unknown as { source?: { params?: { basePairs?: number } } } | undefined)?.source?.params?.basePairs ?? 0;
const centroids = (W: Atoms) => {
  const sum = new Map<number, number[]>();
  for (let i = 0; i < W.count; i++) { const c = sum.get(W.groups[i]) ?? [0, 0, 0, 0]; c[0] += W.positions[3 * i]; c[1] += W.positions[3 * i + 1]; c[2] += W.positions[3 * i + 2]; c[3]++; sum.set(W.groups[i], c); }
  return new Map([...sum].map(([g, c]) => [g, [c[0] / c[3], c[1] / c[3], c[2] / c[3]]]));
};
/** A DNA element's own material (worldAtoms ledger: vacated nucleotides count as themselves, at their laid positions). */
export const ledgerAtoms = (f: Frame, id: string, select: AtomSelect | undefined, store: AtomStore) => worldAtoms(f, id, store, Infinity, select, { ledger: true });
/**
 * Hand-offs the host can confirm from the frame itself, never from the metadata alone: the carrier is visible with
 * exactly one residue per carried nucleotide; every carried nucleotide is present in the DNA's own material on the
 * declared strand; and each carrier residue lies within HANDOFF_TOLERANCE of the nucleotide it displays (residue
 * order follows the strand: 5′→3′ with base pairs on strand 1, against them on strand 2).
 */
export function verifiedHandoffs(f: Frame, id: string, store: AtomStore): { h: Handoff; ok: boolean; structural?: boolean; reason?: string; carrier?: Atoms; atomsOf?: Map<number, number[]>; step?: number }[] {
  const e = f.elements.find(x => x.id === id), n = basePairsOf(e);
  return handoffsOf(e).map(h => {
    const fail = (reason: string) => ({ h, ok: false, reason: `hand-off of ${id} base pairs ${h.first}–${h.last} to ${h.element} not verified: ${reason}` });
    if (!(n > 0 && h.first >= 0 && h.last < n && h.first <= h.last)) return fail('range outside the molecule');
    const K = worldAtoms(f, h.element, store, Infinity);
    if (!K || !K.count) return fail('carrier not visible');
    const ranks = [...new Set(K.groups)].sort((a, b) => a - b), R = h.last - h.first + 1;
    if (ranks.length !== R) return fail(`carrier shows ${ranks.length} residues for ${R} nucleotides`);
    const structural = (reason: string) => ({ ...fail(reason), structural: true });
    const off = h.strand === 2 ? n : 0, own = ledgerAtoms(f, id, g => g >= off + h.first && g <= off + h.last, store);
    const mine = own ? centroids(own) : new Map<number, number[]>(), theirs = centroids(K);
    const atomsOf = new Map<number, number[]>(), rankOf = new Map(ranks.map((g, r) => [g, r]));
    for (let i = 0; i < K.count; i++) { const b = h.strand === 1 ? h.first + rankOf.get(K.groups[i])! : h.last - rankOf.get(K.groups[i])!; const l = atomsOf.get(off + b); if (l) l.push(i); else atomsOf.set(off + b, [i]); }
    let miss = 0;
    for (let b = h.first; b <= h.last; b++) {
      const p = mine.get(off + b); if (!p) return fail(`nucleotide ${b} of strand ${h.strand} is not present`);
      const q = theirs.get(ranks[h.strand === 1 ? b - h.first : h.last - b])!;
      miss = Math.max(miss, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
    if (miss > HANDOFF_TOLERANCE) return structural(`a carrier residue lies ${miss.toFixed(2)} nm from the nucleotide it displays`);
    // The carrier's own residue spacing bounds how far the carried range may be stretched.
    let path = 0; for (let r = 1; r < R; r++) { const p = theirs.get(ranks[r - 1])!, q = theirs.get(ranks[r])!; path += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
    return { h, ok: true, structural: true, carrier: K, atomsOf, step: R > 1 ? path / (R - 1) : undefined };
  });
}
/**
 * Visible atoms of a selection for contact: the element's own present atoms plus, for verified hand-offs only, the
 * carrier residues displaying selected nucleotides (one residue per nucleotide).
 */
export function visibleAtoms(f: Frame, id: string, select: AtomSelect | undefined, store: AtomStore): Atoms | undefined {
  const own = worldAtoms(f, id, store, Infinity, select);
  if (!own) return own;
  const pos: number[] = Array.from(own.positions), rad: number[] = Array.from(own.radii), grp: number[] = Array.from(own.groups);
  for (const v of verifiedHandoffs(f, id, store)) {
    if (!v.ok) continue;
    for (const [g, list] of v.atomsOf!) {
      if (select && !select(g, undefined)) continue;
      for (const i of list) { pos.push(v.carrier!.positions[3 * i], v.carrier!.positions[3 * i + 1], v.carrier!.positions[3 * i + 2]); rad.push(v.carrier!.radii[i]); grp.push(g); }
    }
  }
  return { count: rad.length, positions: Float32Array.from(pos), radii: Float32Array.from(rad), groups: Uint32Array.from(grp) };
}

export type Interval = [number, number];
export type Assertion =
  | { kind: 'exists'; ids: string[]; during: Interval; why?: string }
  | { kind: 'onScreen'; id: string; during: Interval; minFraction?: number; why?: string }
  | { kind: 'moves'; id: string; during: Interval; minDistance: number; why?: string }
  | { kind: 'still'; id: string; during: Interval; maxDistance: number; why?: string }
  | { kind: 'near'; a: string; b: string; during: Interval; maxGap: number; why?: string }
  | { kind: 'apart'; a: string; b: string; during: Interval; minGap: number; why?: string }
  | { kind: 'smooth'; ids: string[]; during: Interval; maxSpeed: number; why?: string }
  | { kind: 'follows'; id: string; during: Interval; axis: 'x' | 'y' | 'z'; expr: string; tolerance: number; why?: string }
  | { kind: 'areaRatio'; id: string; during: Interval; expr: string; tolerance: number; why?: string }
  | { kind: 'textClear'; during: Interval; why?: string }
  | { kind: 'noOverprint'; during: Interval; maxOverlap?: number; why?: string }
  | { kind: 'contact'; a: string; b: string; during: Interval; maxGap: number; minGap?: number; why?: string }
  | { kind: 'ropeIntegrity'; id: string; during: Interval; maxStretch?: number; maxContour?: number; why?: string }
  | { kind: 'cutHolds'; ids: string[]; during: Interval; why?: string }
  | { kind: 'legible'; during: Interval; minHeight?: number; ids?: string[]; why?: string }
  | { kind: 'safeArea'; during: Interval; margin?: number; bottom?: number; ids?: string[]; why?: string }
  | { kind: 'strandIntegrity'; id: string; during: Interval; whole?: boolean; why?: string };

export const ASSERTION_KINDS = ['exists', 'onScreen', 'moves', 'still', 'near', 'apart', 'smooth', 'follows', 'areaRatio', 'textClear', 'noOverprint', 'contact', 'ropeIntegrity', 'strandIntegrity', 'cutHolds', 'legible', 'safeArea'] as const;

/** Default minimum projected glyph (em) height as a fraction of frame height (~30 px at 1080p). */
export const DEFAULT_LEGIBLE_MIN_HEIGHT = 0.028;
/** Default inset fraction on each frame edge for safeArea. */
export const DEFAULT_SAFE_AREA_MARGIN = 0.04;
/** Opacity above which a label counts as visible for safeArea, textClear and noOverprint. */
export const LABEL_VISIBLE_OPACITY = 0.05;
/** Default maximum allowed box-overlap fraction of the smaller label for noOverprint. */
export const DEFAULT_NO_OVERPRINT_MAX_OVERLAP = 0.3;

/** Host-added whole-scene label quality assertions (legible + safeArea). */
export function hostSceneAssertions(duration: number): Assertion[] {
  return [
    { kind: 'legible', during: [0, duration], why: 'host: every label is readable at delivery size' },
    { kind: 'safeArea', during: [0, duration], why: 'host: every label stays inside the safe area' },
  ];
}

/** Prompt-facing description (planner and author see the same contract). */
export const ASSERTION_DOC = `Assertions (scene-local seconds; ids are scene element ids; world units unless noted):
- {"kind":"exists","ids":[...],"during":[t0,t1]} — every id is present (created, not removed) throughout.
- {"kind":"onScreen","id","during","minFraction"?:0.6} — opacity ≥ 0.3 and ≥ minFraction of its screen box inside the frame.
- {"kind":"moves","id","during","minDistance"} — its bounds centre travels at least minDistance in total.
- {"kind":"still","id","during","maxDistance"} — its bounds centre stays within maxDistance of where it started.
- {"kind":"near","a","b","during","maxGap"} — the gap between their world bounding boxes stays ≤ maxGap (0 = touching/overlapping).
- {"kind":"apart","a","b","during","minGap"} — the gap stays ≥ minGap.
- {"kind":"smooth","ids","during","maxSpeed"} — no frame-to-frame jump faster than maxSpeed (units/s) at 30 fps.
- {"kind":"follows","id","during","axis":"x"|"y"|"z","expr","tolerance"} — bounds-centre coordinate stays within tolerance of expr(t); expr uses t (scene seconds), + - * / ^, sin cos exp sqrt abs min max clamp, pi.
- {"kind":"areaRatio","id","during","expr","tolerance"} — area of a closed path (its points, local units) divided by its area at during[0] stays within tolerance (relative) of expr(t).
- {"kind":"textClear","during"} — no two visible (opacity > 0.05) text/LaTeX labels overlap on screen, including mid-fade during transitions.
- {"kind":"noOverprint","during","maxOverlap"?:0.3} — no visible (opacity > 0.05) text/LaTeX label overprints another label (> maxOverlap of the smaller label's screen box) or performs a visible unmapped whole-expression morph on one id; fade out completely before replacing or use named \\animpart morphs.
- {"kind":"legible","during","minHeight"?:0.028,"ids"?:[...]} — every visible label's projected glyph (em) height is at least minHeight of the frame height (~30 px at 1080p; base font size scale, not the multiline/fraction box; host adds this for the whole scene); with ids, those labels must also be present, text and visible throughout (a missing title fails).
- {"kind":"safeArea","during","margin"?:0.04,"bottom"?:margin,"ids"?:[...]} — every visible (opacity > 0.05) text/LaTeX label's screen box lies inside the frame inset by margin on every side (bottom: a larger inset for the bottom edge, e.g. a subtitle band) (host adds this for the whole scene).
- {"kind":"contact","a","b","during","maxGap"} — molecular (atoms) elements: the closest atom surfaces of a and b stay within maxGap world units (molecular scenes: 1 unit = 1 nm, so 0.3 = 3 Å) — real contact, not bounding boxes; only atoms still present count. a / b may select atoms of an element: "dna@bp:40-70" (both strands), "dna@strand1:40-70", "dna@strand2:40-70", "rpa@chain:A", "x@group:a-b". "minGap" bounds interpenetration: atom surfaces may not overlap deeper than that (default -0.15: deposited complexes touch at about -0.1 with these radii; anything deeper is a clash). Sampled 10 times per second.
- {"kind":"ropeIntegrity","id","during","maxStretch"?:1.2,"maxContour"?:1.08} — two checks in one kind. With a bare id (a dynamic DNA / flexible strand): axis strain — no segment stretched beyond maxStretch × its rest length and total contour within maxContour of rest. With a strand or base-pair selection ("dna@strand2:0-219"): material — every selected nucleotide is present in the strand's own material and consecutive nucleotide centroids stay within 0.9 nm (maxStretch / maxContour do not apply). Base pairs are 0-based.
- {"kind":"strandIntegrity","id":"dna@strand1:0-159","during","whole"?:false} — the selected strand material: every selected nucleotide present in the strand's own material and consecutive nucleotide centroids within 0.9 nm (a hand-off display never stands in for material); requires a strand or base-pair selection; with whole: true the selection must cover the entire molecule.
- {"kind":"cutHolds","ids","during":[c,c]} — at a camera cut at time c: no instantaneous write, birth or removal of these entities, and their typed state (pose, scale, opacity, progress, centreline, points, vertices, instances) steps across the cut no more than 3× its neighbouring steps; a listed entity missing at the cut is unknown.`;

export interface AssertionResult {
  index: number; kind: Assertion['kind']; status: 'pass' | 'fail' | 'unknown';
  measured?: number; limit?: number; unit?: string; worstAt?: number; coverage: number; detail: string; why?: string;
}

export interface Sampler { sample(time: number): Frame; duration: number; assetGeometry?: AssetGeometryResolver; /** The compiled scene, for structural checks (cut writes, lifecycle). */ scene?: CompiledScene }

const FPS = 30;
/** Default deepest allowed atom-surface overlap for contact (nm): deposited complexes touch at about -0.1 with the rendered radii. */
export const CONTACT_MIN_GAP = -0.15;
const center = (b: Bounds3D) => b.min.map((v, i) => (v + b.max[i]) / 2);
const gap = (a: Bounds3D, b: Bounds3D) => Math.hypot(...[0, 1, 2].map(i => Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i])));
const visibleIn = (frame: Frame, id: string) => frame.elements.find(e => e.id === id);

export function validateAssertion(a: unknown, path: string): Assertion {
  if (!a || typeof a !== 'object') throw new Error(`${path} must be an object.`);
  const x = a as Record<string, unknown>;
  if (!ASSERTION_KINDS.includes(x.kind as never)) throw new Error(`${path}.kind must be one of ${ASSERTION_KINDS.join(', ')}.`);
  const during = x.during;
  if (!Array.isArray(during) || during.length !== 2 || !during.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0) || during[1] < during[0]) throw new Error(`${path}.during must be [t0, t1] with 0 ≤ t0 ≤ t1.`);
  const str = (k: string) => { if (typeof x[k] !== 'string' || !(x[k] as string).trim()) throw new Error(`${path}.${k} must be a nonempty string.`); };
  const num = (k: string, min = 0) => { if (typeof x[k] !== 'number' || !Number.isFinite(x[k] as number) || (x[k] as number) < min) throw new Error(`${path}.${k} must be a number ≥ ${min}.`); };
  switch (x.kind) {
    case 'exists': if (!Array.isArray(x.ids) || !x.ids.length || !x.ids.every(i => typeof i === 'string')) throw new Error(`${path}.ids must list element ids.`); break;
    case 'onScreen': str('id'); if (x.minFraction !== undefined) num('minFraction'); break;
    case 'moves': str('id'); num('minDistance'); break;
    case 'still': str('id'); num('maxDistance'); break;
    case 'near': str('a'); str('b'); num('maxGap'); break;
    case 'apart': str('a'); str('b'); num('minGap'); break;
    case 'smooth': if (!Array.isArray(x.ids) || !x.ids.length) throw new Error(`${path}.ids must list element ids.`); num('maxSpeed'); break;
    case 'follows': str('id'); if (!['x', 'y', 'z'].includes(x.axis as string)) throw new Error(`${path}.axis must be x, y or z.`); str('expr'); num('tolerance'); compileExpression(x.expr as string, ['t']); break;
    case 'areaRatio': str('id'); str('expr'); num('tolerance'); compileExpression(x.expr as string, ['t']); break;
    case 'textClear': break;
    case 'noOverprint': if (x.maxOverlap !== undefined) { num('maxOverlap', 0); if ((x.maxOverlap as number) > 1) throw new Error(`${path}.maxOverlap must be ≤ 1.`); } break;
    case 'contact': str('a'); str('b'); num('maxGap'); if (x.minGap !== undefined && (typeof x.minGap !== 'number' || !Number.isFinite(x.minGap))) throw new Error(`${path}.minGap must be a number (negative = allowed interpenetration).`); parseTarget(x.a as string); parseTarget(x.b as string); break;
    case 'legible': if (x.minHeight !== undefined) num('minHeight'); if (x.ids !== undefined && (!Array.isArray(x.ids) || !x.ids.length || !x.ids.every(i => typeof i === 'string' && i.trim()))) throw new Error(`${path}.ids must list label element ids.`); break;
    case 'safeArea': if (x.margin !== undefined) { num('margin', 0); if ((x.margin as number) >= 0.5) throw new Error(`${path}.margin must be < 0.5.`); } if (x.bottom !== undefined) { num('bottom', 0); if ((x.bottom as number) >= 0.5) throw new Error(`${path}.bottom must be < 0.5.`); } if (x.ids !== undefined && (!Array.isArray(x.ids) || !x.ids.length || !x.ids.every(i => typeof i === 'string' && i.trim()))) throw new Error(`${path}.ids must list label element ids.`); break;
    case 'strandIntegrity': str('id'); if (!/@(strand1|strand2|bp):\d+-\d+$/.test(x.id as string)) throw new Error(`${path}.id must select strand material, e.g. "dna@strand1:0-159" (strandIntegrity checks nucleotides, not the rope axis).`); parseTarget(x.id as string); if (x.whole !== undefined && typeof x.whole !== 'boolean') throw new Error(`${path}.whole must be a boolean.`); break;
    case 'cutHolds': if (!Array.isArray(x.ids) || !x.ids.length) throw new Error(`${path}.ids must list element ids.`); break;
    case 'ropeIntegrity': str('id'); parseTarget(x.id as string); if (x.maxStretch !== undefined) num('maxStretch', 1); if (x.maxContour !== undefined) num('maxContour', 1); break;
  }
  return x as unknown as Assertion;
}

function times([t0, t1]: Interval, duration: number, fps = FPS): number[] {
  const a = Math.max(0, Math.min(duration, t0)), b = Math.max(a, Math.min(duration, t1));
  const n = Math.max(1, Math.round((b - a) * fps));
  return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
}

/** Regular grid plus lifecycle boundaries and interior points of active tracks (catches short fades and transitions). */
function transitionTimes([t0, t1]: Interval, duration: number, fps: number, scene?: CompiledScene): number[] {
  const a = Math.max(0, Math.min(duration, t0)), b = Math.max(a, Math.min(duration, t1));
  const set = new Set<number>();
  const add = (t: number) => {
    if (t >= a - 1e-9 && t <= b + 1e-9) set.add(Math.round(Math.max(a, Math.min(b, t)) * 1e6) / 1e6);
  };
  for (const t of times([t0, t1], duration, fps)) add(t);
  if (scene) {
    for (const ev of scene.lifecycle) add(ev.time);
    for (const tr of scene.tracks) {
      if (tr.start + tr.duration < a - 1e-9 || tr.start > b + 1e-9) continue;
      for (const f of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) add(tr.start + tr.duration * f);
    }
  }
  return [...set].sort((x, y) => x - y);
}

const isLabelGeometry = (g: Geometry | undefined): boolean => g?.kind === 'text' || g?.kind === 'latex';
const isLabelElement = (e: ElementState): boolean =>
  e.morph ? (isLabelGeometry(e.morph.from) || isLabelGeometry(e.morph.to)) : isLabelGeometry(e.geometry);
const isBlankLabel = (e: ElementState): boolean => {
  const blank = (g: Geometry) => (g.kind === 'text' && !(g.text ?? '').trim()) || (g.kind === 'latex' && !(g.tex ?? '').trim());
  if (e.morph && e.morph.progress > 0 && e.morph.progress < 1) return blank(e.morph.from) && blank(e.morph.to);
  return blank(e.geometry);
};
const defaultFontSize = (g: Geometry, space: 'world' | 'screen'): number =>
  g.fontSize ?? (space === 'screen' ? (g.kind === 'text' ? 16 : 24) : (g.kind === 'text' ? 0.4 : 0.6));

/**
 * Projected glyph (1-em) height of a text or LaTeX element as a fraction of frame height.
 * Uses the base fontSize scale (not the multiline or fraction bounding box) projected through the
 * element's ancestor transform chain, billboard orientation, and active camera.
 */
export function labelGlyphHeight(frame: Frame, id: string, viewport: { width: number; height: number }): number | undefined {
  const space = new SpatialFrame(frame);
  const e = space.elements.get(id);
  if (!e || !isLabelElement(e)) return undefined;
  let em: number;
  if (e.morph && e.morph.progress > 0 && e.morph.progress < 1) {
    const { from, to, progress: t } = e.morph;
    if (from.kind === 'text' && to.kind === 'text' && (from.text ?? '') === (to.text ?? '')) {
      em = defaultFontSize(from, e.space) * (1 - t) + defaultFontSize(to, e.space) * t;
    } else {
      const sizes: number[] = [];
      if (isLabelGeometry(from)) sizes.push(defaultFontSize(from, e.space));
      if (isLabelGeometry(to)) sizes.push(defaultFontSize(to, e.space));
      if (!sizes.length) return undefined;
      em = Math.min(...sizes);
    }
  } else {
    em = defaultFontSize(e.geometry, e.space);
  }
  const chain = space.chain(id);
  const scale = chain.reduce((p, x) => p * x.scale, 1);
  if (em <= 0 || scale === 0) return 0;
  const applyTransforms = (point: Vec3): Vec3 => {
    let p = point;
    for (const state of chain) {
      p = rotate(p.map(v => v * state.scale) as Vec3, state.rotation);
      p = p.map((v, i) => v + state.position[i]) as Vec3;
    }
    return p;
  };
  if (e.space === 'screen') {
    const o = applyTransforms([0, 0, 0]), u = applyTransforms([0, 1, 0]);
    return em * Math.hypot(u[0] - o[0], u[1] - o[1]) / viewport.height;
  }
  const region = e.view === undefined ? undefined : frame.views?.find(v => v.id === e.view);
  const camera = e.view === undefined ? frame.camera : region?.camera;
  if (!camera) return undefined;
  const [, , rw, rh] = region?.rect ?? [0, 0, 1, 1];
  const viewWidth = rw * viewport.width, viewHeight = rh * viewport.height;
  if (!(viewWidth > 0 && viewHeight > 0)) return undefined;
  const world = (point: Vec3): Vec3 => {
    if (!e.billboard) return applyTransforms(point);
    const ctr = applyTransforms([0, 0, 0]);
    let local = rotate(point.map(v => v * scale) as Vec3, [0, 0, e.rotation[2]]);
    const offset = e.billboardOffset ?? [0, 0, 0];
    local = [local[0] + (offset[0] ?? 0), local[1] + (offset[1] ?? 0), local[2] + (offset[2] ?? 0)];
    local = rotate(local, [camera.pitch, camera.yaw, 0]);
    return [local[0] + ctr[0], local[1] + ctr[1], local[2] + ctr[2]];
  };
  const origin = world([0, 0, 0]);
  const p0 = project(origin, camera, viewWidth, viewHeight);
  if (!p0.visible) return undefined;
  const upWorld = world([0, 1, 0]);
  const deltaW: Vec3 = [upWorld[0] - origin[0], upWorld[1] - origin[1], upWorld[2] - origin[2]];
  const [dx, dy, dz] = rotate(rotate(deltaW, [0, -camera.yaw, 0]), [-camera.pitch, 0, 0]);
  const [cx, cy] = rotate(rotate([origin[0] - camera.target[0], origin[1] - camera.target[1], origin[2] - camera.target[2]], [0, -camera.yaw, 0]), [-camera.pitch, 0, 0]);
  const persp = Math.min(1, Math.max(0, camera.perspective));
  const divisor = (1 - persp) + persp * p0.depth / camera.distance;
  const k = persp / (camera.distance * divisor);
  const dX = (dx + cx * dz * k) * p0.scale;
  const dY = -(dy + cy * dz * k) * p0.scale;
  return em * Math.hypot(dX, dY) / viewport.height;
}

const isLatexRenderError = (error: unknown): boolean =>
  error instanceof Error && /Invalid LaTeX|vector glyph|LaTeX|numeric slot|\\animpart/i.test(error.message);

function polygonArea(points: number[][]): number {
  let s = 0;
  for (let i = 0; i < points.length; i++) { const p = points[i], q = points[(i + 1) % points.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(s) / 2;
}

/** Evaluates all assertions with one shared, cached pass over the needed sample times. */
export function evaluateAssertions(assertions: Assertion[], sampler: Sampler, viewport = { width: 1280, height: 720 }): AssertionResult[] {
  const frames = new Map<number, Frame>();
  const frameAt = (t: number) => { const key = Math.round(t * 1e6) / 1e6; let f = frames.get(key); if (!f) { f = sampler.sample(key); frames.set(key, f); } return f; };
  const opts = { assetGeometry: sampler.assetGeometry, width: viewport.width, height: viewport.height };
  const world = (f: Frame, id: string) => { try { return getWorldBounds(f, id, opts); } catch { return undefined; } };
  let store: AtomStore | undefined;
  // All present atoms (no subsampling: a minimum is not conservative under striding).
  const atoms = (f: Frame, target: string) => { const s = selector(f, target); if (s.error) throw new Error(s.error); return visibleAtoms(f, s.id, s.select, store ??= new AtomStore(sampler.assetGeometry as never)); };
  return assertions.map((a, index) => {
    const result = evaluateOne(a, index);
    // A pass only counts for the interval actually observed: a scene shorter than the interval is not evidence.
    if (result.status === 'pass' && result.coverage < 0.999) return { ...result, status: 'unknown' as const, detail: `Only ${Math.round(result.coverage * 100)}% of the interval exists (the scene ends at ${sampler.duration.toFixed(2)} s). ${result.detail}` };
    return result;
  });
  function evaluateOne(a: Assertion, index: number): AssertionResult {
    const base = { index, kind: a.kind, ...(a.why ? { why: a.why } : {}) };
    const ts = times(a.during, sampler.duration);
    // Fraction of the interval the scene actually covers; a point observation inside the scene is fully covered.
    const coverage = a.during[1] - a.during[0] < 1e-9 ? (a.during[0] <= sampler.duration + 1e-9 ? 1 : 0)
      : sampler.duration <= 0 ? 0 : Math.min(1, (Math.min(a.during[1], sampler.duration) - Math.min(a.during[0], sampler.duration)) / (a.during[1] - a.during[0]));
    if (a.during[0] > sampler.duration + 1e-6) return { ...base, status: 'unknown', coverage: 0, detail: `Interval starts after the scene ends (${sampler.duration.toFixed(2)} s).` };
    try {
      switch (a.kind) {
        case 'exists': {
          for (const t of ts) { const f = frameAt(t); const missing = a.ids.filter(id => !visibleIn(f, id)); if (missing.length) return { ...base, status: 'fail', worstAt: t, coverage, detail: `Missing at ${t.toFixed(2)} s: ${missing.join(', ')}.` }; }
          return { ...base, status: 'pass', coverage, detail: 'All present.' };
        }
        case 'onScreen': {
          const min = a.minFraction ?? 0.6; let worst = Infinity, worstAt = ts[0];
          for (const t of ts) {
            const f = frameAt(t), e = visibleIn(f, a.id);
            if (!e) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${a.id} does not exist at ${t.toFixed(2)} s.` };
            if (e.opacity < 0.3) { worst = 0; worstAt = t; break; }
            const full = getScreenBounds(f, a.id, { ...opts, clip: false }), clipped = getScreenBounds(f, a.id, { ...opts, clip: true });
            const area = (b?: { left: number; right: number; top: number; bottom: number }) => b ? Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top) : 0;
            const fraction = area(full) > 0 ? area(clipped) / area(full) : 0;
            if (fraction < worst) { worst = fraction; worstAt = t; }
          }
          return { ...base, status: worst >= min ? 'pass' : 'fail', measured: worst, limit: min, unit: 'fraction on screen', worstAt, coverage, detail: worst >= min ? 'Visible throughout.' : `Only ${(worst * 100).toFixed(0)}% on screen (or faded) at ${worstAt.toFixed(2)} s.` };
        }
        case 'moves': case 'still': {
          let travelled = 0, maxFromStart = 0, worstAt = ts[0], prev: number[] | undefined, start: number[] | undefined;
          for (const t of ts) {
            const b = world(frameAt(t), a.id); if (!b) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${a.id} has no bounds at ${t.toFixed(2)} s.` };
            const c = center(b); start ??= c;
            if (prev) travelled += Math.hypot(c[0] - prev[0], c[1] - prev[1], c[2] - prev[2]);
            const d = Math.hypot(c[0] - start[0], c[1] - start[1], c[2] - start[2]); if (d > maxFromStart) { maxFromStart = d; worstAt = t; }
            prev = c;
          }
          if (a.kind === 'moves') return { ...base, status: travelled >= a.minDistance ? 'pass' : 'fail', measured: travelled, limit: a.minDistance, unit: 'world units travelled', coverage, detail: `Travelled ${travelled.toFixed(2)}.` };
          return { ...base, status: maxFromStart <= a.maxDistance ? 'pass' : 'fail', measured: maxFromStart, limit: a.maxDistance, unit: 'world units from start', worstAt, coverage, detail: `Moved up to ${maxFromStart.toFixed(2)} from its start.` };
        }
        case 'near': case 'apart': {
          let extreme = a.kind === 'near' ? -Infinity : Infinity, worstAt = ts[0];
          for (const t of ts) {
            const f = frameAt(t), ba = world(f, a.a), bb = world(f, a.b);
            if (!ba || !bb) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${!ba ? a.a : a.b} has no bounds at ${t.toFixed(2)} s.` };
            const g = gap(ba, bb);
            if (a.kind === 'near' ? g > extreme : g < extreme) { extreme = g; worstAt = t; }
          }
          const ok = a.kind === 'near' ? extreme <= a.maxGap : extreme >= a.minGap;
          return { ...base, status: ok ? 'pass' : 'fail', measured: extreme, limit: a.kind === 'near' ? a.maxGap : a.minGap, unit: 'world-units gap', worstAt, coverage, detail: `${a.kind === 'near' ? 'Largest' : 'Smallest'} gap ${extreme.toFixed(3)} at ${worstAt.toFixed(2)} s.` };
        }
        case 'smooth': {
          let worst = 0, worstAt = ts[0], who = '';
          const prev = new Map<string, { c: number[]; t: number }>(), seen = new Set<string>();
          for (const t of times(a.during, sampler.duration, FPS)) {
            const f = frameAt(t);
            for (const id of a.ids) {
              const b = world(f, id);
              // Smoothness is claimed over the whole interval: an element that disappears is a discontinuity.
              if (!b) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${id} is absent at ${t.toFixed(2)} s (smoothness is claimed over the whole interval).` };
              seen.add(id);
              const c = center(b), p = prev.get(id);
              if (p && t > p.t) { const v = Math.hypot(c[0] - p.c[0], c[1] - p.c[1], c[2] - p.c[2]) / (t - p.t); if (v > worst) { worst = v; worstAt = t; who = id; } }
              prev.set(id, { c, t });
            }
          }
          const absent = a.ids.filter(id => !seen.has(id));
          if (absent.length) return { ...base, status: 'fail', coverage, detail: `Never present during the interval: ${absent.join(', ')}.` };
          return { ...base, status: worst <= a.maxSpeed ? 'pass' : 'fail', measured: worst, limit: a.maxSpeed, unit: 'world units/s (frame-to-frame)', worstAt, coverage, detail: worst <= a.maxSpeed ? 'No jumps.' : `${who} jumps at ${worstAt.toFixed(2)} s (${worst.toFixed(2)} units/s).` };
        }
        case 'follows': {
          const fn = compileExpression(a.expr, ['t']), axis = { x: 0, y: 1, z: 2 }[a.axis];
          let worst = 0, worstAt = ts[0];
          for (const t of ts) {
            const b = world(frameAt(t), a.id); if (!b) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${a.id} has no bounds at ${t.toFixed(2)} s.` };
            const err = Math.abs(center(b)[axis] - fn(t)); if (!(err <= worst)) { worst = err; worstAt = t; }
          }
          return { ...base, status: worst <= a.tolerance ? 'pass' : 'fail', measured: worst, limit: a.tolerance, unit: 'world units error', worstAt, coverage, detail: `Max |${a.axis} − (${a.expr})| = ${worst.toFixed(4)} at ${worstAt.toFixed(2)} s.` };
        }
        case 'areaRatio': {
          const fn = compileExpression(a.expr, ['t']);
          let base0: number | undefined, worst = 0, worstAt = ts[0];
          for (const t of ts) {
            const e = visibleIn(frameAt(t), a.id) as ElementState | undefined, pts = e?.geometry.points as number[][] | undefined;
            if (!pts || pts.length < 3) return { ...base, status: 'unknown', coverage, detail: `${a.id} is not a path with ≥ 3 points at ${t.toFixed(2)} s.` };
            const area = polygonArea(pts); base0 ??= area;
            if (!(base0 > 0)) return { ...base, status: 'unknown', coverage, detail: `${a.id} has zero area at the start.` };
            const err = Math.abs(area / base0 - fn(t)) / Math.max(1e-9, Math.abs(fn(t))); if (!(err <= worst)) { worst = err; worstAt = t; }
          }
          return { ...base, status: worst <= a.tolerance ? 'pass' : 'fail', measured: worst, limit: a.tolerance, unit: 'relative error', worstAt, coverage, detail: `Max relative area-ratio error ${worst.toFixed(4)} at ${worstAt.toFixed(2)} s.` };
        }
        case 'contact': {
          let worst = -Infinity, worstAt = ts[0], deepest = Infinity, deepestAt = ts[0];
          for (const t of times(a.during, sampler.duration, 10)) {
            const f = frameAt(t), A = atoms(f, a.a), B = atoms(f, a.b);
            const missing = !A || !A.count ? a.a : !B || !B.count ? a.b : undefined;
            if (missing) return { ...base, status: !visibleIn(f, parseTarget(missing).id) ? 'fail' : 'unknown', worstAt: t, coverage, detail: `${missing} has no present atoms at ${t.toFixed(2)} s (contact needs atoms; a selection may be empty or already removed).` };
            // Exact for every pair within the decision radius; Infinity = no atoms that close at this time.
            const g = atomGap(A!, B!, Math.max(0, a.maxGap) + 1e-6); if (g > worst) { worst = g; worstAt = t; } if (g < deepest) { deepest = g; deepestAt = t; }
          }
          // Negative gaps are interpenetration (atom spheres overlapping); minGap bounds it (a clash floor by default).
          const minGap = a.minGap ?? CONTACT_MIN_GAP, overlapOk = deepest >= minGap;
          return { ...base, status: worst <= a.maxGap && overlapOk ? 'pass' : 'fail', measured: overlapOk ? worst : deepest, limit: overlapOk ? a.maxGap : minGap, unit: 'world units between atom surfaces', worstAt: overlapOk ? worstAt : deepestAt, coverage,
            detail: `Closest-atom gap ranges ${deepest.toFixed(3)} (at ${deepestAt.toFixed(2)} s; negative = atoms interpenetrate) to ${Number.isFinite(worst) ? worst.toFixed(3) : `more than ${a.maxGap}`} (at ${worstAt.toFixed(2)} s; all present atoms, exact).` };
        }
        case 'strandIntegrity':
        case 'ropeIntegrity': {
          const maxStretch = a.kind === 'ropeIntegrity' ? a.maxStretch ?? 1.2 : 1.2, maxContour = a.kind === 'ropeIntegrity' ? a.maxContour ?? 1.08 : 1.08;
          // `whole`: the selection must cover every base pair of the molecule (a subset cannot stand in for the strand).
          if (a.kind === 'strandIntegrity' && a.whole) {
            const f0 = frameAt(ts[0]), sel = selector(f0, a.id), n = basePairsOf(f0.elements.find(x => x.id === sel.id));
            const span = /:(\d+)-(\d+)$/.exec(a.id), lo = span ? Math.min(+span[1], +span[2]) : 0, hi = span ? Math.max(+span[1], +span[2]) : -1;
            if (!sel.error && n && (lo !== 0 || hi !== n - 1)) return { ...base, status: 'fail', worstAt: ts[0], coverage, detail: `${a.id} covers base pairs ${lo}–${hi}; this check needs the whole molecule (0–${n - 1}).` };
          }
          if (parseTarget(a.id).spec) {
            // A strand selection: every selected nucleotide is present in the molecule's own material (hand-off display
            // never stands in for it) and consecutive nucleotides stay connected (centroids within 0.9 nm), at every
            // sample. Where a verified hand-off displays part of the range, the visible junctions between the carrier's
            // end residues and the nearest visible nucleotides are held to the same limit. (An unverified hand-off —
            // mid-crossfade, or fabricated — cannot add material: presence comes from the ledger alone.)
            let worstLink = 0, linkAt = ts[0];
            for (const t of ts) {
              const f = frameAt(t), sel = selector(f, a.id);
              if (sel.error || !sel.groups) return { ...base, status: 'unknown', worstAt: t, coverage, detail: sel.error ?? `${a.id}: material integrity needs a strand or base-pair selection.` };
              const st = store ??= new AtomStore(sampler.assetGeometry as never), W = ledgerAtoms(f, sel.id, sel.select, st);
              if (!W) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${sel.id} is not visible at ${t.toFixed(2)} s.` };
              const at = centroids(W), wanted = new Set(sel.groups);
              const missing = sel.groups.filter(g => !at.has(g));
              if (missing.length) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${missing.length} selected nucleotide(s) of ${a.id} are absent at ${t.toFixed(2)} s (material gone).` };
              const link = (p: number[], q: number[]) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d > worstLink) { worstLink = d; linkAt = t; } };
              const strands = [sel.groups.filter((_, k) => k < sel.groups!.length / (a.id.includes('@bp:') ? 2 : 1)), a.id.includes('@bp:') ? sel.groups.slice(sel.groups.length / 2) : []];
              for (const run of strands) for (let k = 0; k + 1 < run.length; k++) link(at.get(run[k])!, at.get(run[k + 1])!);
              const n = basePairsOf(f.elements.find(x => x.id === sel.id));
              for (const v of verifiedHandoffs(f, sel.id, st)) {
                const off = v.h.strand === 2 ? n : 0;
                if (![...Array(v.h.last - v.h.first + 1)].some((_, k) => wanted.has(off + v.h.first + k))) continue;
                if (!v.ok) continue;
                // Visible junctions: carrier end residue ↔ the nearest visible own nucleotide beyond it (within the selection).
                const visible = worldAtoms(f, sel.id, st, Infinity, g => g >= off && g < off + n && wanted.has(g)), vis = visible ? centroids(visible) : new Map<number, number[]>();
                const carrierAt = (g: number) => { const l = v.atomsOf!.get(g)!, c = [0, 0, 0]; for (const i of l) for (let d = 0; d < 3; d++) c[d] += v.carrier!.positions[3 * i + d] / l.length; return c; };
                for (const [end, dir] of [[v.h.first, -1], [v.h.last, 1]] as const) {
                  let b = end + dir; while (b >= 0 && b < n && !vis.has(off + b) && Math.abs(b - end) <= 3) b += dir;
                  if (vis.has(off + b) && wanted.has(off + end)) link(carrierAt(off + end), vis.get(off + b)!);
                }
              }
            }
            const ok = worstLink <= 0.9;
            return { ...base, status: ok ? 'pass' : 'fail', measured: worstLink, limit: 0.9, unit: 'nm between consecutive nucleotide centroids', worstAt: linkAt, coverage, detail: ok ? `All selected nucleotides present and connected (largest step ${worstLink.toFixed(3)} nm).` : `A break in ${a.id}: consecutive nucleotides ${worstLink.toFixed(3)} nm apart at ${linkAt.toFixed(2)} s.` };
          }
          let worstStretch = 0, worstContour = 1, worstAt = ts[0];
          for (const t of ts) {
            // A selection names part of a molecule; the rope is the whole molecule's material.
            const e = visibleIn(frameAt(t), parseTarget(a.id).id) as ElementState | undefined;
            const g = e?.geometry as unknown as { centerline?: number[]; axis?: number[] } | undefined;
            if (!g?.centerline || !g.axis || g.centerline.length !== g.axis.length || g.axis.length < 6) return { ...base, status: 'unknown', worstAt: t, coverage, detail: `${a.id} is not a dynamic rope (no centreline) at ${t.toFixed(2)} s; build it with st.dna(..., { dynamic }) so its material can be checked.` };
            const c = g.centerline, x = g.axis, n = x.length / 3;
            // Intended stretch (bound ssDNA in a binding-mode dock is extended to its deposited contour) is not strain.
            const bp = ((g as { source?: { params?: { basePairs?: number } } }).source?.params?.basePairs ?? n) - 1, perNode = bp / Math.max(1, n - 1);
            // Stretch toward a bound contour is exempt only for a structurally confirmed hand-off (visible carrier,
            // one residue per carried nucleotide, all of them present in the strand), and never beyond single-stranded
            // DNA's maximum contour (0.7 nm per nucleotide) or, once docked, the carrier's measured residue spacing.
            // A factor below 1 can only make the check stricter.
            const frame = frameAt(t), confirmed = verifiedHandoffs(frame, e!.id, store ??= new AtomStore(sampler.assetGeometry as never)).filter(v => v.structural);
            const cap = (v: { ok: boolean; step?: number }) => Math.min(SSDNA_MAX_RISE / RISE_NM, v.ok && v.step ? v.step / RISE_NM * 1.05 : Infinity);
            const allowed = confirmed.flatMap(v => (v.h.stretches ?? []).map(x => ({ ...x, factor: x.factor > 1 ? Math.min(x.factor, cap(v)) : x.factor })));
            const intended = (i: number) => allowed.reduce((m, x) => {
              const cover = Math.max(0, Math.min(x.to, (i + 1) * perNode) - Math.max(x.from, i * perNode)) / perNode;
              return m * (1 + (x.factor - 1) * Math.min(1, cover));
            }, 1);
            let rest = 0, bent = 0;
            for (let i = 0; i + 1 < n; i++) {
              const r = Math.hypot(x[3 * i + 3] - x[3 * i], x[3 * i + 4] - x[3 * i + 1], x[3 * i + 5] - x[3 * i + 2]) * intended(i), d = Math.hypot(c[3 * i + 3] - c[3 * i], c[3 * i + 4] - c[3 * i + 1], c[3 * i + 5] - c[3 * i + 2]);
              rest += r; bent += d;
              if (r > 0 && d / r > worstStretch) { worstStretch = d / r; worstAt = t; }
            }
            const ratio = rest > 0 ? bent / rest : 1;
            if (Math.abs(Math.log(ratio)) > Math.abs(Math.log(worstContour))) worstContour = ratio;
          }
          const ok = worstStretch <= maxStretch && Math.max(worstContour, 1 / worstContour) <= maxContour;
          return { ...base, status: ok ? 'pass' : 'fail', measured: worstStretch, limit: maxStretch, unit: 'segment length / rest length', worstAt, coverage, detail: `Rope axis strain (whole molecule): worst segment stretch ${worstStretch.toFixed(3)}×, contour ${worstContour.toFixed(3)}× of rest (limits ${maxStretch}×, ${maxContour}×).` };
        }
        case 'cutHolds': {
          // A camera cut at c: no instantaneous write or birth/removal of these entities at c, and every typed state
          // component (pose, scale, opacity, atom progress, centreline) changes across c no faster than its own
          // motion just before (3 × the step over the preceding 2ε, plus a tiny absolute tolerance).
          const c = a.during[0], eps = 1 / 240, ids = new Set(a.ids);
          const scene = sampler.scene;
          if (scene) {
            const write = scene.tracks.find(tr => tr.duration === 0 && Math.abs(tr.start - c) < 1e-6 && tr.action.type !== 'camera' && tr.action.ids.some(id => ids.has(id)));
            if (write) return { ...base, status: 'fail', worstAt: c, coverage, detail: `An instantaneous change of ${write.action.ids.filter(id => ids.has(id)).join(', ')} happens exactly at the cut (${c.toFixed(2)} s).` };
            const life = scene.lifecycle.find(ev => ev.type !== 'keep' && Math.abs(ev.time - c) < 1e-6 && ev.ids.some(id => ids.has(id)));
            if (life) return { ...base, status: 'fail', worstAt: c, coverage, detail: `${life.ids.filter(id => ids.has(id)).join(', ')} ${life.type === 'add' ? 'appear' : 'disappear'} exactly at the cut (${c.toFixed(2)} s).` };
          }
          const state = (f: Frame, id: string): number[] | undefined => {
            const e = visibleIn(f, id) as ElementState | undefined; if (!e) return undefined;
            const g = e.geometry as unknown as { progress?: Record<string, number>; centerline?: number[]; vertices?: unknown[]; points?: unknown[]; instances?: { transforms?: number[] }; seat?: number[]; vacate?: number[] };
            // Typed state: pose, scale, opacity, progress, and the geometry that can be rewritten per frame.
            const flat = (v: unknown): number[] => Array.isArray(v) ? v.flatMap(flat) : typeof v === 'number' ? [v] : [];
            return [...e.position, ...e.rotation.map(r => Math.atan2(Math.sin(r), Math.cos(r))), e.scale, e.opacity, ...Object.keys(g.progress ?? {}).sort().map(k => g.progress![k]),
              ...(g.centerline ?? []), ...flat(g.vertices), ...flat(g.points), ...(g.instances?.transforms ?? []), ...(g.seat ?? []), ...(g.vacate ?? [])];
          };
          // A discontinuity is a step across the cut far larger than the steps on either side of it; a motion that
          // merely starts or stops at the cut (a change of velocity) is not.
          const t0 = Math.max(0, c - 3 * eps), t1 = Math.max(0, c - eps), t2 = Math.min(sampler.duration, c + eps), t3 = Math.min(sampler.duration, c + 3 * eps);
          const f0 = frameAt(t0), f1 = frameAt(t1), f2 = frameAt(t2), f3 = frameAt(t3);
          let worst = 0, who = '', present = 0;
          const absent: string[] = [];
          for (const id of a.ids) {
            const s0 = state(f0, id), s1 = state(f1, id), s2 = state(f2, id), s3 = state(f3, id);
            if (!s1 && !s2) { absent.push(id); continue; }
            if (!s1 || !s2 || s1.length !== s2.length) return { ...base, status: 'fail', worstAt: c, coverage, detail: `${id} ${s1 ? 'disappears or changes shape' : 'appears'} at the cut (t=${c.toFixed(2)} s).` };
            present++;
            for (let k = 0; k < s1.length; k++) {
              const allowed = 3 * Math.max(Math.abs(s1[k] - (s0?.[k] ?? s1[k])), Math.abs((s3?.[k] ?? s2[k]) - s2[k])) + 1e-6 * (1 + Math.abs(s1[k]));
              let jump = Math.abs(s2[k] - s1[k]); if (k >= 3 && k < 6) jump = Math.abs(Math.atan2(Math.sin(s2[k] - s1[k]), Math.cos(s2[k] - s1[k])));
              const ratio = jump / allowed; if (ratio > worst) { worst = ratio; who = id; }
            }
          }
          if (absent.length) return { ...base, status: 'unknown', worstAt: c, coverage, detail: `${absent.join(', ')} ${absent.length > 1 ? 'do' : 'does'} not exist at the cut (${c.toFixed(2)} s), so ${absent.length > 1 ? 'their' : 'its'} continuity is unverified.` };
          return { ...base, status: worst <= 1 ? 'pass' : 'fail', measured: worst, limit: 1, unit: 'state change across the cut / expected from motion', worstAt: c, coverage, detail: worst <= 1 ? `State holds across the cut at ${c.toFixed(2)} s (${present} entities).` : `${who} changes ${worst.toFixed(1)}× faster across the cut than its motion just before (${c.toFixed(2)} s).` };
        }
        case 'legible': {
          // Every visible label (text / LaTeX at effective opacity ≥ 0.5) has projected glyph (em) height ≥ minHeight of the frame.
          const min = a.minHeight ?? DEFAULT_LEGIBLE_MIN_HEIGHT, small = new Map<string, number>();
          let worst = Infinity, worstAt = ts[0];
          let unmeasured = '';
          // With `ids`, those labels themselves must be visible text throughout — a missing title is not "legible".
          const named = a.ids ? new Set(a.ids) : undefined;
          for (const t of transitionTimes(a.during, sampler.duration, 8, sampler.scene)) {
            const f = frameAt(t), space = new SpatialFrame(f);
            const effOpacity = (id: string) => space.chain(id).reduce((p, x) => p * x.opacity, 1);
            for (const id of named ?? []) {
              const e = space.elements.get(id);
              if (!e || !isLabelElement(e)) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${id} is ${e ? `a ${e.geometry.kind}, not a text label` : 'not present'} at ${t.toFixed(2)} s.` };
              const op = effOpacity(id);
              if (op < 0.5) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${id} is not visible (opacity ${op.toFixed(2)}) at ${t.toFixed(2)} s.` };
            }
            for (const e of f.elements) {
              if (!isLabelElement(e) || effOpacity(e.id) < 0.5 || (named && !named.has(e.id))) continue;
              if (isBlankLabel(e) && !named) continue;
              const h = labelGlyphHeight(f, e.id, viewport);
              if (h === undefined || !Number.isFinite(h)) { unmeasured ||= `${e.id} at ${t.toFixed(2)} s`; continue; }
              if (h < worst) { worst = h; worstAt = t; }
              if (h < min && !small.has(e.id)) small.set(e.id, t);
            }
          }
          if (!small.size && unmeasured) return { ...base, status: 'unknown', coverage, detail: `A visible label could not be measured (${unmeasured}): its glyph height could not be projected — usually it is behind the camera or straddles the camera plane. Move it in front of the camera (or use a screen-space label) so its size can be checked.` };
          if (!small.size) return { ...base, status: 'pass', measured: Number.isFinite(worst) ? worst : undefined, limit: min, unit: 'glyph height / frame height', coverage, detail: 'Every visible label is readable at delivery size.' };
          return { ...base, status: 'fail', measured: worst, limit: min, unit: 'glyph height / frame height', worstAt, coverage, detail: `Glyphs too small to read at delivery size (under ${(min * 100).toFixed(1)}% of the frame height): ${[...small].slice(0, 8).map(([id, t]) => `${id} at ${t.toFixed(1)} s`).join(', ')}${small.size > 8 ? ', …' : ''}.` };
        }
        case 'safeArea': {
          const margin = a.margin ?? DEFAULT_SAFE_AREA_MARGIN;
          const named = a.ids ? new Set(a.ids) : undefined;
          const violations = new Map<string, { t: number; edge: string; clearance: number }>();
          const seenNamed = new Set<string>();
          let worst = Infinity, worstAt = ts[0], unmeasured = '';
          for (const t of transitionTimes(a.during, sampler.duration, 8, sampler.scene)) {
            const f = frameAt(t), space = new SpatialFrame(f);
            const effOpacity = (id: string) => space.chain(id).reduce((p, x) => p * x.opacity, 1);
            for (const id of named ?? []) {
              const e = space.elements.get(id);
              if (e && !isLabelElement(e)) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${id} is a ${e.geometry.kind}, not a text label at ${t.toFixed(2)} s.` };
            }
            for (const e of f.elements) {
              if (!isLabelElement(e) || effOpacity(e.id) <= LABEL_VISIBLE_OPACITY || (named && !named.has(e.id))) continue;
              if (isBlankLabel(e)) continue;
              if (named) seenNamed.add(e.id);
              let b;
              try { b = getScreenBounds(f, e.id, { ...opts, clip: false }); }
              catch (err) { if (isLatexRenderError(err)) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${e.id}: ${(err as Error).message}` }; unmeasured ||= `${e.id} at ${t.toFixed(2)} s`; continue; }
              if (!b || !(b.bottom > b.top) || !(b.right > b.left)) { unmeasured ||= `${e.id} at ${t.toFixed(2)} s`; continue; }
              const edges: [string, number][] = [
                ['left', b.left / viewport.width],
                ['right', (viewport.width - b.right) / viewport.width],
                ['top', b.top / viewport.height],
                ['bottom', (viewport.height - b.bottom) / viewport.height],
              ];
              // The tightest edge relative to what it requires (the bottom may require more, e.g. under subtitles).
              let clearance = Infinity, edge = 'left', slack = Infinity;
              for (const [name, value] of edges) { const need = name === 'bottom' ? (a.bottom ?? margin) : margin; if (value - need < slack) { slack = value - need; clearance = value; edge = name; } }
              if (clearance < worst) { worst = clearance; worstAt = t; }
              if (slack < 0 && !violations.has(e.id)) violations.set(e.id, { t, edge, clearance });
            }
          }
          if (named) {
            const missing = [...named].filter(id => !seenNamed.has(id));
            if (missing.length && !violations.size && !unmeasured) return { ...base, status: 'unknown', coverage, detail: `Named label(s) were never visible during the interval: ${missing.join(', ')}.` };
          }
          if (!violations.size && unmeasured) return { ...base, status: 'unknown', coverage, detail: `A visible label could not be measured (${unmeasured}): its screen box could not be projected.` };
          if (!violations.size) return { ...base, status: 'pass', measured: Number.isFinite(worst) ? worst : undefined, limit: margin, unit: 'edge clearance / frame dimension', ...(Number.isFinite(worst) ? { worstAt } : {}), coverage, detail: `Every visible label stays inside the ${(margin * 100).toFixed(1)}% safe-area margin.` };
          return { ...base, status: 'fail', measured: worst, limit: margin, unit: 'edge clearance / frame dimension', worstAt, coverage, detail: `Label outside the ${(margin * 100).toFixed(1)}%${a.bottom !== undefined ? ` (bottom ${(a.bottom * 100).toFixed(1)}%)` : ''} safe area: ${[...violations].slice(0, 8).map(([id, v]) => `${id} (${v.edge} clearance ${(v.clearance * 100).toFixed(1)}% at ${v.t.toFixed(2)} s)`).join(', ')}${violations.size > 8 ? ', …' : ''}.` };
        }
        case 'textClear': {
          const sampleTimes = transitionTimes(a.during, sampler.duration, 10, sampler.scene);
          for (const t of sampleTimes) {
            const found = detectOverlaps(frameAt(t), { width: viewport.width, height: viewport.height, assetGeometry: sampler.assetGeometry, minOpacity: LABEL_VISIBLE_OPACITY + 1e-9 });
            if (found.length) return { ...base, status: 'fail', worstAt: t, coverage, detail: `Text overlaps at ${t.toFixed(2)} s: ${found.slice(0, 3).map(o => o.elements.join(' × ')).join('; ')}.` };
          }
          return { ...base, status: 'pass', coverage, detail: 'No visible (opacity > 0.05) label overlaps, including transitions.' };
        }
        case 'noOverprint': {
          const maxOverlap = a.maxOverlap ?? DEFAULT_NO_OVERPRINT_MAX_OVERLAP;
          const sampleTimes = transitionTimes(a.during, sampler.duration, 10, sampler.scene);
          let worst = 0, worstAt = ts[0], worstDetail = '';
          for (const t of sampleTimes) {
            const f = frameAt(t), space = new SpatialFrame(f);
            const effOpacity = (id: string) => space.chain(id).reduce((p, x) => p * x.opacity, 1);
            const boxes: { id: string; left: number; top: number; right: number; bottom: number; area: number }[] = [];
            for (const e of f.elements) {
              if (!isLabelElement(e)) continue;
              const op = effOpacity(e.id);
              if (op <= LABEL_VISIBLE_OPACITY) continue;
              // 1) Visible single-ID unmapped whole-expression morph (paints old and new expression on top of each other).
              if (e.morph && e.morph.progress > 0 && e.morph.progress < 1
                && isLabelGeometry(e.morph.from) && isLabelGeometry(e.morph.to)
                && !Object.keys(e.morph.map ?? {}).length
                && !(e.morph.from.kind === 'text' && e.morph.to.kind === 'text' && (e.morph.from.text ?? '') === (e.morph.to.text ?? ''))
                && op * (1 - e.morph.progress) > LABEL_VISIBLE_OPACITY && op * e.morph.progress > LABEL_VISIBLE_OPACITY) {
                return { ...base, status: 'fail', measured: 1, limit: maxOverlap, unit: 'overlap fraction of smaller label box', worstAt: t, coverage,
                  detail: `Visible whole-expression overprint on ${e.id} at ${t.toFixed(2)} s (unmapped morph paints old and new text simultaneously; fade out first, change at zero opacity, or map conserved \\animpart parts).` };
              }
              if (isBlankLabel(e)) continue;
              let b;
              try { b = getScreenBounds(f, e.id, { ...opts, clip: false }); }
              catch (err) { if (isLatexRenderError(err)) return { ...base, status: 'fail', worstAt: t, coverage, detail: `${e.id}: ${(err as Error).message}` }; continue; }
              if (!b || !(b.right > b.left) || !(b.bottom > b.top)) continue;
              boxes.push({ id: e.id, ...b, area: (b.right - b.left) * (b.bottom - b.top) });
            }
            // 2) Distinct visible labels substantially overlapping (> maxOverlap of the smaller label's screen box).
            for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
              const A = boxes[i], B = boxes[j];
              const ix = Math.max(0, Math.min(A.right, B.right) - Math.max(A.left, B.left));
              const iy = Math.max(0, Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top));
              const inter = ix * iy;
              if (inter <= 0) continue;
              const frac = inter / Math.min(A.area, B.area);
              if (frac > worst) { worst = frac; worstAt = t; worstDetail = `${A.id} × ${B.id} (${(frac * 100).toFixed(0)}% of smaller box at ${t.toFixed(2)} s)`; }
            }
          }
          if (worst > maxOverlap) {
            return { ...base, status: 'fail', measured: worst, limit: maxOverlap, unit: 'overlap fraction of smaller label box', worstAt, coverage,
              detail: `Label overprint (> ${(maxOverlap * 100).toFixed(0)}% of smaller box): ${worstDetail}. Fade out or remove the old label before showing the new one.` };
          }
          return { ...base, status: 'pass', measured: worst, limit: maxOverlap, unit: 'overlap fraction of smaller label box', ...(worst > 0 ? { worstAt } : {}), coverage, detail: 'No text/LaTeX overprinting detected.' };
        }
      }
    } catch (error) {
      return { ...base, status: 'unknown', coverage, detail: `Could not evaluate: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
}
