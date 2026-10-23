/**
 * `dna`: atomic (or rope-LOD) B-DNA along an arbitrary curve, with a strand graph.
 *
 * Pipeline: control points → centripetal Catmull–Rom (or polyline) → arc-length
 * resampling at 3.38 Å → rotation-minimizing frames (double reflection) →
 * 34.3° twist per base pair → idealized heavy-atom nucleotide templates.
 *
 * Strand graph: strand 1 runs 5'→3' along the curve, strand 2 antiparallel.
 * Segments mark base-pair ranges `paired | open | single`; an optional invading
 * strand pairs with strand 2 over a region (displacing strand 1 into a D-loop);
 * `topology: 'junction'` builds a branched n-way junction (3–4 arms) with
 * exchanged strands; `topology: 'chromatin'` wraps DNA around histone-core-like
 * blobs (see chromatin.ts). `progress` scalars deform geometry smoothly.
 *
 * Synthesis / resection: on a `single` segment, `fill` brings the removed strand in
 * nucleotide by nucleotide as its progress goes 0 → 1 (`trim` takes it away), and
 * `invasion.fill` extends the invader's 3' end along its template. Absent nucleotides
 * keep their ids and atoms at radius 0; arriving ones grow from a small, drifted-out
 * pose and settle (FILL_SPAN nucleotides in flight), departing ones shrink and drift off.
 *
 * Persistent nucleotide ids (= AtomBuffer groups), duplex/chromatin topology:
 *   strand 1, bp k → k;   strand 2, bp k → N + k;   invader nucleotide q → 2N + q.
 * Junction: arms are numbered in order, each arm a with Nₐ bp contributes
 *   strand 1 → offₐ + k, strand 2 → offₐ + Nₐ + k (offₐ = Σ 2N of earlier arms),
 *   then 2 bridge nucleotides per adjacent arm pair.
 */
import { MAX_GENERATED_ATOMS, ELEMENT, type AtomBuffer, type AtomDeformer, type AtomLod, type Vec3Tuple } from './contract.js';
import { AtomBuilder, checkEnum, checkKeys, checkNumber, checkPoints, checkVec3, computeBounds, generatorIdentity, hash01, isRecord, radiusOf, rng, toRgb, validateColor, type ColorInput, type RGB } from './buffer.js';
import { createMolecularKit, type KQuat, type KVec3 } from './kit.js';
import { BASES, COMPLEMENT, RISE, TEMPLATES, TWIST_DEG } from './nucleotide-templates.js';
import { buildChromatinLayout, validateChromatinParams, type ChromatinParams } from './chromatin.js';
import { checkAtomBudget, countBlobAtoms, fillBlob } from './blob.js';
import { arrivalFraction } from './helical-assembly.js';

export const DNA_VERSION = 1;
const kit = createMolecularKit();
const DEG = Math.PI / 180;

export type DnaSegmentState = 'paired' | 'open' | 'single';
export interface DnaSegment {
  /** Inclusive base-pair range. */
  from: number; to: number;
  state: DnaSegmentState;
  /** For `single`: which strand remains (default 1). */
  keep?: 1 | 2;
  /** For `open`: maximum strand separation in Å (default 10 + 0.25·length, ≤ 30). */
  separation?: number;
  /** For `open`: progress key driving this segment (default 'opening'). */
  progress?: string;
  /** For `single`: the removed strand reappears nucleotide by nucleotide as `fill.progress` goes 0 → 1 (synthesis). */
  fill?: DnaFill;
  /** For `single`: the removed strand is present at 0 and taken away nucleotide by nucleotide toward 1 (resection). */
  trim?: DnaFill;
}
export interface DnaFill {
  /** Progress key (default 'synthesis' for fill, 'resection' for trim). */
  progress?: string;
  /** Where the change begins: 'start' = bp `from`, moving toward `to`; 'end' = bp `to`, moving toward `from`.
   * Default: the animated strand's 5' end (strand 1 → 'start', strand 2 → 'end'), i.e. 5'→3' polymerase / exonuclease. */
  from?: 'start' | 'end';
}
export interface DnaInvasion {
  /** Inclusive base-pair range of the duplex that the invader pairs with (on strand 2). */
  from: number; to: number;
  /** Route of the invader's unpaired part, Å (default: parallel to the duplex, 45 Å off-axis). */
  path?: Vec3Tuple[];
  /** Unpaired invader nucleotides before/after the paired region (0–400, default 0). */
  flank5?: number; flank3?: number;
  /** Rise and twist of the unpaired invader (default 5.1 Å, 20°). */
  rise?: number; twist?: number;
  /** D-loop height of the displaced strand, Å (default 12). */
  loop?: number;
  /** Arch the displaced strand along this fixed direction (Å frame) with a sine profile — an open D-loop bubble.
   * Default: each nucleotide moves along its own backbone direction with flat-topped ramps (a tight bubble). */
  loopDirection?: Vec3Tuple;
  /** The last `basePairs` paired invader nucleotides (its 3' end, toward `to`) are synthesized 5'→3' as `progress`
   * (default 'synthesis') goes 0 → 1. Requires flank3 0. */
  fill?: { progress?: string; basePairs: number };
}
export interface DnaJunctionArm { direction: Vec3Tuple; basePairs: number; sequence?: string }
export interface DnaJunction { center?: Vec3Tuple; arms: DnaJunctionArm[]; gap?: number }
export interface DnaColors { strand1?: ColorInput; strand2?: ColorInput; invader?: ColorInput; A?: ColorInput; C?: ColorInput; G?: ColorInput; T?: ColorInput; protein?: ColorInput }
export interface DnaParams {
  topology?: 'duplex' | 'junction' | 'chromatin';
  /** Control points in Å. Default: straight along +x, centered on the origin. */
  path?: Vec3Tuple[];
  curve?: 'catmull-rom' | 'polyline';
  /** Reference "up" for the first frame (sets the twist phase reference). */
  up?: Vec3Tuple;
  /** 1–5000 (atoms) / 1–60000 (rope). Default: from `length`, the path arc length, or 24. */
  basePairs?: number;
  /** Arc length in Å (alternative to basePairs). */
  length?: number;
  /** Strand-1 sequence 5'→3' (ACGT); seeded random if omitted (or shorter). */
  sequence?: string;
  seed?: number;
  /** Twist phase in degrees. */
  phase?: number;
  representation?: 'atoms' | 'rope';
  colors?: DnaColors;
  /** Bases colored by nucleotide type (default) or as a lighter shade of their strand. */
  baseColoring?: 'type' | 'strand';
  valueJitter?: number;
  segments?: DnaSegment[];
  invasion?: DnaInvasion;
  junction?: DnaJunction;
  chromatin?: ChromatinParams;
  /** Named scalars: `opening` (open segments), `invasion`, `synthesis` / `resection` (fill / trim) (0..1). Default 1 for each. */
  progress?: Record<string, number>;
  /** Attach rope-based coarse LODs (default true). */
  lods?: boolean;
}

export const DNA_PARAM_KEYS = ['topology', 'path', 'curve', 'up', 'basePairs', 'length', 'sequence', 'seed', 'phase', 'representation', 'colors', 'baseColoring', 'valueJitter', 'segments', 'invasion', 'junction', 'chromatin', 'progress', 'lods'] as const;
export const DNA_LIMITS = { atomsBasePairs: 5000, ropeBasePairs: 60000 } as const;
// Cinematic defaults: warm backbones, cool bases, an invading strand distinct from both.
export const DEFAULT_DNA_COLORS = { strand1: '#f2b632', strand2: '#e8792b', invader: '#e8e2d0', A: '#7b5ccf', C: '#4f9fe0', G: '#c95fae', T: '#46b8b0', protein: '#c9a27e' } as const;

const checkProgressKey = (v: unknown, label: string) => { if (v !== undefined && (typeof v !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(v))) throw new Error(`${label} must be an identifier`); };
export function validateDnaParams(params: unknown): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('dna params must be an object');
  checkKeys(params, DNA_PARAM_KEYS, 'dna');
  checkEnum(params.topology, 'dna.topology', ['duplex', 'junction', 'chromatin']);
  checkPoints(params.path, 'dna.path', 1, 2048);
  checkEnum(params.curve, 'dna.curve', ['catmull-rom', 'polyline']);
  checkVec3(params.up, 'dna.up');
  checkEnum(params.representation, 'dna.representation', ['atoms', 'rope']);
  const maxBp = params.representation === 'rope' ? DNA_LIMITS.ropeBasePairs : DNA_LIMITS.atomsBasePairs;
  checkNumber(params.basePairs, 'dna.basePairs', 1, maxBp, true);
  checkNumber(params.length, 'dna.length', 1, maxBp * RISE);
  if (params.sequence !== undefined && (typeof params.sequence !== 'string' || !/^[ACGTacgt]*$/.test(params.sequence) || params.sequence.length > DNA_LIMITS.ropeBasePairs)) throw new Error('dna.sequence must be a string of A/C/G/T');
  checkNumber(params.seed, 'dna.seed', 0, 2 ** 32 - 1, true);
  checkNumber(params.phase, 'dna.phase', -36000, 36000);
  checkNumber(params.valueJitter, 'dna.valueJitter', 0, 0.3);
  checkEnum(params.baseColoring, 'dna.baseColoring', ['type', 'strand']);
  if (params.lods !== undefined && typeof params.lods !== 'boolean') throw new Error('dna.lods must be a boolean');
  if (params.colors !== undefined) {
    if (!isRecord(params.colors)) throw new Error('dna.colors must be an object');
    checkKeys(params.colors, Object.keys(DEFAULT_DNA_COLORS), 'dna.colors');
    for (const [k, v] of Object.entries(params.colors)) validateColor(v, `dna.colors.${k}`);
  }
  if (params.progress !== undefined) {
    if (!isRecord(params.progress)) throw new Error('dna.progress must be an object of named scalars');
    for (const [k, v] of Object.entries(params.progress)) checkNumber(v, `dna.progress.${k}`, 0, 1);
  }
  if (params.segments !== undefined) {
    if (!Array.isArray(params.segments) || params.segments.length > 256) throw new Error('dna.segments must be an array of ≤ 256 segments');
    params.segments.forEach((s, i) => {
      if (!isRecord(s)) throw new Error(`dna.segments[${i}] must be an object`);
      checkKeys(s, ['from', 'to', 'state', 'keep', 'separation', 'progress', 'fill', 'trim'], `dna.segments[${i}]`);
      checkNumber(s.from, `dna.segments[${i}].from`, 0, 1e6, true); checkNumber(s.to, `dna.segments[${i}].to`, 0, 1e6, true);
      if (s.from === undefined || s.to === undefined || (s.to as number) < (s.from as number)) throw new Error(`dna.segments[${i}] needs integer from ≤ to`);
      checkEnum(s.state, `dna.segments[${i}].state`, ['paired', 'open', 'single']);
      if (s.state === undefined) throw new Error(`dna.segments[${i}].state is required`);
      if (s.keep !== undefined && s.keep !== 1 && s.keep !== 2) throw new Error(`dna.segments[${i}].keep must be 1 or 2`);
      checkNumber(s.separation, `dna.segments[${i}].separation`, 0, 80);
      checkProgressKey(s.progress, `dna.segments[${i}].progress`);
      if (s.fill !== undefined && s.trim !== undefined) throw new Error(`dna.segments[${i}] takes fill or trim, not both`);
      for (const kind of ['fill', 'trim'] as const) {
        const f = s[kind]; if (f === undefined) continue;
        if (s.state !== 'single') throw new Error(`dna.segments[${i}].${kind} needs state "single": it animates the strand that keep removes`);
        if (!isRecord(f)) throw new Error(`dna.segments[${i}].${kind} must be an object like { progress: '${kind === 'fill' ? 'synthesis' : 'resection'}', from: 'start' | 'end' }`);
        checkKeys(f, ['progress', 'from'], `dna.segments[${i}].${kind}`);
        checkProgressKey(f.progress, `dna.segments[${i}].${kind}.progress`); checkEnum(f.from, `dna.segments[${i}].${kind}.from`, ['start', 'end']);
      }
    });
  }
  if (params.invasion !== undefined) {
    const v = params.invasion;
    if (!isRecord(v)) throw new Error('dna.invasion must be an object');
    checkKeys(v, ['from', 'to', 'path', 'flank5', 'flank3', 'rise', 'twist', 'loop', 'loopDirection', 'fill'], 'dna.invasion');
    if (v.loopDirection !== undefined) checkVec3(v.loopDirection, 'dna.invasion.loopDirection', 1e6);
    checkNumber(v.from, 'dna.invasion.from', 0, 1e6, true); checkNumber(v.to, 'dna.invasion.to', 0, 1e6, true);
    if (v.from === undefined || v.to === undefined || (v.to as number) < (v.from as number)) throw new Error('dna.invasion needs integer from ≤ to');
    checkPoints(v.path, 'dna.invasion.path', 2, 512);
    checkNumber(v.flank5, 'dna.invasion.flank5', 0, 400, true); checkNumber(v.flank3, 'dna.invasion.flank3', 0, 400, true);
    checkNumber(v.rise, 'dna.invasion.rise', 2, 8); checkNumber(v.twist, 'dna.invasion.twist', -60, 60); checkNumber(v.loop, 'dna.invasion.loop', 0, 300);
    if (params.topology && params.topology !== 'duplex') throw new Error('dna.invasion requires topology "duplex"');
    if (v.fill !== undefined) {
      const f = v.fill, M = (v.to as number) - (v.from as number) + 1;
      if (!isRecord(f)) throw new Error("dna.invasion.fill must be an object like { basePairs: 10, progress: 'synthesis' }");
      checkKeys(f, ['progress', 'basePairs'], 'dna.invasion.fill'); checkProgressKey(f.progress, 'dna.invasion.fill.progress');
      checkNumber(f.basePairs, 'dna.invasion.fill.basePairs', 1, M, true);
      if (f.basePairs === undefined) throw new Error(`dna.invasion.fill.basePairs is required (1–${M}: how many paired invader nucleotides at its 3' end are synthesized)`);
      if (v.flank3) throw new Error("dna.invasion.fill extends the invader's 3' end, so flank3 must be 0");
    }
  }
  if (params.topology === 'junction') {
    const j = params.junction;
    if (!isRecord(j)) throw new Error('dna.junction is required for topology "junction"');
    checkKeys(j, ['center', 'arms', 'gap'], 'dna.junction');
    checkVec3(j.center, 'dna.junction.center'); checkNumber(j.gap, 'dna.junction.gap', 4, 60);
    if (!Array.isArray(j.arms) || j.arms.length < 3 || j.arms.length > 4) throw new Error('dna.junction.arms must list 3–4 arms');
    j.arms.forEach((a, i) => {
      if (!isRecord(a)) throw new Error(`dna.junction.arms[${i}] must be an object`);
      checkKeys(a, ['direction', 'basePairs', 'sequence'], `dna.junction.arms[${i}]`);
      checkVec3(a.direction, `dna.junction.arms[${i}].direction`);
      if (!a.direction || Math.hypot(...(a.direction as number[])) < 1e-6) throw new Error(`dna.junction.arms[${i}].direction must be non-zero`);
      checkNumber(a.basePairs, `dna.junction.arms[${i}].basePairs`, 1, 2000, true);
      if (a.basePairs === undefined) throw new Error(`dna.junction.arms[${i}].basePairs is required`);
      if (a.sequence !== undefined && (typeof a.sequence !== 'string' || !/^[ACGTacgt]*$/.test(a.sequence))) throw new Error(`dna.junction.arms[${i}].sequence must be A/C/G/T`);
    });
  } else if (params.junction !== undefined) throw new Error('dna.junction requires topology "junction"');
  if (params.topology === 'chromatin') validateChromatinParams(params.chromatin);
  else if (params.chromatin !== undefined) throw new Error('dna.chromatin requires topology "chromatin"');
  // Host budget from clamped intervals and counts, before any generator allocation.
  checkAtomBudget(dnaAtomCount(params as DnaParams), 'dna');
}

const MAX_TEMPLATE_ATOMS = Math.max(...TEMPLATES.flat().map(t => t.count));
const basePairLimit = (params: DnaParams) => params.representation === 'rope' ? DNA_LIMITS.ropeBasePairs : params.topology === 'chromatin' ? DNA_LIMITS.atomsBasePairs * 2 : DNA_LIMITS.atomsBasePairs;
/** Main-duplex base pairs (duplex / chromatin), checked against the representation limit. */
function duplexBasePairs(params: DnaParams, chromatinLength?: number): number {
  let N: number;
  if (chromatinLength !== undefined) N = Math.max(1, Math.floor(chromatinLength / RISE) + 1);
  else if (params.basePairs !== undefined) N = params.basePairs;
  else if (params.length !== undefined) N = Math.floor(params.length / RISE) + 1;
  else if (params.path) N = Math.max(1, Math.floor(kit.polyline(params.path as KVec3[], params.curve ?? 'catmull-rom').length / RISE) + 1);
  else N = 24;
  if (chromatinLength !== undefined && params.representation !== 'rope' && N > DNA_LIMITS.atomsBasePairs * 2) throw new Error('chromatin DNA exceeds 10000 bp in atoms representation; use representation "rope"');
  const maxBp = basePairLimit(params);
  if (N > maxBp) throw new Error(`dna: ${N} base pairs exceeds the ${maxBp} limit for this representation`);
  return N;
}
/** Invasion interval clamped to the duplex; allocation and geometry both use this range. */
function invasionRange(inv: DnaInvasion, N: number): { from: number; to: number; M: number; total: number } {
  const from = Math.max(0, Math.min(N - 1, inv.from)), to = Math.max(from, Math.min(N - 1, inv.to)), M = to - from + 1;
  return { from, to, M, total: (inv.flank5 ?? 0) + M + (inv.flank3 ?? 0) };
}
const coreBlob = (seed: number, ci: number, radii: [number, number, number]) => ({ seed: seed * 17 + ci, radii, domains: 4, lumpiness: 0.55 });
/** Upper bound on generated atoms (nucleotides × largest template, exact histone cores) without allocating. */
export function dnaAtomCount(params: DnaParams): number {
  const rope = params.representation === 'rope', perNucleotide = rope ? 2 : MAX_TEMPLATE_ATOMS, topology = params.topology ?? 'duplex';
  if (topology === 'junction') {
    const arms = params.junction!.arms, bp = arms.reduce((s, a) => s + a.basePairs, 0);
    return (2 * bp + 2 * arms.length) * perNucleotide;
  }
  let extra = 0, N: number;
  if (topology === 'chromatin') {
    const layout = buildChromatinLayout(params.chromatin ?? {}, params.path as KVec3[] | undefined, params.seed ?? 1);
    N = duplexBasePairs(params, layout.length);
    const nucleotides = 2 * N * perNucleotide;
    for (let ci = 0; ci < layout.cores.length; ci++) {
      extra += rope ? 10 : countBlobAtoms(coreBlob(params.seed ?? 1, ci, layout.cores[ci].radii));
      if (nucleotides + extra > MAX_GENERATED_ATOMS) break;
    }
  } else N = duplexBasePairs(params);
  return (2 * N + (params.invasion ? invasionRange(params.invasion, N).total : 0)) * perNucleotide + extra;
}

// ------------------------------------------------------------------------------------------------
// Model: nucleotide poses + deformation descriptors (independent of representation).

const MODE_NONE = 0, MODE_OPEN = 1, MODE_DISPLACED = 2, MODE_INVADER = 3;
/** Nucleotides in flight at a synthesis / resection front, and how far (Å) an arriving one drifts in from outside. */
export const FILL_SPAN = 3, FILL_DRIFT = 10;
/** Arrival of fill rank j (of M) at progress p: 0 absent … 1 in place; FILL_SPAN ranks in flight, exact 0 / 1 at p = 0 / 1. */
export function fillFraction(p: number, j: number, M: number): number { return arrivalFraction(p * M, j, M, FILL_SPAN); }
/** Continuous rank (0 … M−1) of the front at progress p: where the nucleotide in flight is half in place. */
export function fillFrontRank(p: number, M: number): number {
  const s = Math.min(FILL_SPAN, M);
  return M <= s ? p * (M - 1) : Math.max(0, Math.min(M - 1, (p * M - s / 2) * (M - 1) / (M - s)));
}
/** Radius scale of a nucleotide at presence f (grows over the first half); its geometry also contracts toward its centroid. */
const fillRadius = (f: number) => f >= 1 ? 1 : kit.smooth(f / 0.5);
const fillGeometry = (f: number) => 0.4 + 0.6 * fillRadius(f);
/** One fill / trim range: rank j sits at base pair start + step·j. */
export interface DnaFillRange { key: string; from: number; to: number; strand: 1 | 2 | 'invader'; start: number; step: 1 | -1; M: number; trim: boolean }
export interface DnaModel {
  n: number;
  ids: Uint32Array; strand: Uint8Array; base: Uint8Array; side: Uint8Array;
  /** Rest pose: origin (3n) and rotation columns X, Y, Z (9n). */
  o: Float64Array; r: Float64Array;
  mode: Uint8Array; dir: Float64Array; amp: Float64Array; key: Uint8Array; j: Int32Array;
  /** Invader free poses (origin 3n, quaternion 4n) and paired quaternion (4n). */
  freeO: Float64Array; freeQ: Float64Array; pairQ: Float64Array;
  /** Fill / trim: key index + 1 (0 = static), rank, range size, trim flag. */
  fk: Uint16Array; fj: Int32Array; fm: Int32Array; ft: Uint8Array;
  keys: string[]; invasionM: number; invasionW: number;
  fills: DnaFillRange[];
  /** Main-duplex axis: base-pair frame origins (3·basePairs; duplex / chromatin). */
  axis?: Float64Array;
  /** Static extra atoms (e.g. histone cores), already in final positions. */
  extra?: AtomBuilder;
  basePairs: number;
}
const keyIndex = (keys: string[], name: string) => { let ki = keys.indexOf(name); if (ki < 0) { ki = keys.length; keys.push(name); } return ki; };

function sequenceCodes(sequence: string | undefined, n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n), random = rng(seed * 31 + 7);
  for (let i = 0; i < n; i++) {
    const c = sequence && i < sequence.length ? BASES.indexOf(sequence[i].toUpperCase()) : -1;
    out[i] = c >= 0 ? c : Math.floor(random() * 4);
  }
  return out;
}

class ModelBuilder {
  n = 0; cap: number;
  ids!: Uint32Array; strand!: Uint8Array; base!: Uint8Array; side!: Uint8Array; o!: Float64Array; r!: Float64Array;
  mode!: Uint8Array; dir!: Float64Array; amp!: Float64Array; key!: Uint8Array; j!: Int32Array; freeO!: Float64Array; freeQ!: Float64Array; pairQ!: Float64Array;
  fk!: Uint16Array; fj!: Int32Array; fm!: Int32Array; ft!: Uint8Array;
  constructor(cap: number) { this.cap = Math.max(4, cap); this.alloc(this.cap); }
  private alloc(cap: number) {
    const grow = <T extends Float64Array | Uint8Array | Uint16Array | Uint32Array | Int32Array>(src: T | undefined, C: new (n: number) => T, size: number): T => { const out = new C(size); if (src) out.set(src.subarray(0, Math.min(src.length, size))); return out; };
    this.ids = grow(this.ids, Uint32Array, cap); this.strand = grow(this.strand, Uint8Array, cap); this.base = grow(this.base, Uint8Array, cap); this.side = grow(this.side, Uint8Array, cap);
    this.o = grow(this.o, Float64Array, 3 * cap); this.r = grow(this.r, Float64Array, 9 * cap); this.mode = grow(this.mode, Uint8Array, cap); this.dir = grow(this.dir, Float64Array, 3 * cap);
    this.amp = grow(this.amp, Float64Array, cap); this.key = grow(this.key, Uint8Array, cap); this.j = grow(this.j, Int32Array, cap);
    this.freeO = grow(this.freeO, Float64Array, 3 * cap); this.freeQ = grow(this.freeQ, Float64Array, 4 * cap); this.pairQ = grow(this.pairQ, Float64Array, 4 * cap);
    this.fk = grow(this.fk, Uint16Array, cap); this.fj = grow(this.fj, Int32Array, cap); this.fm = grow(this.fm, Int32Array, cap); this.ft = grow(this.ft, Uint8Array, cap);
    this.cap = cap;
  }
  setFill(i: number, ki: number, j: number, M: number, trim: boolean) { this.fk[i] = ki + 1; this.fj[i] = j; this.fm[i] = M; this.ft[i] = trim ? 1 : 0; }
  add(id: number, strand: number, base: number, side: number, o: ArrayLike<number>, r: ArrayLike<number>): number {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const i = this.n++;
    this.ids[i] = id; this.strand[i] = strand; this.base[i] = base; this.side[i] = side;
    for (let c = 0; c < 3; c++) this.o[3 * i + c] = o[c];
    for (let c = 0; c < 9; c++) this.r[9 * i + c] = r[c];
    return i;
  }
}

/** Base-pair frames along a curve: origin + X, Y, Z rotation columns (twist applied). */
function basePairFrames(points: KVec3[], mode: 'catmull-rom' | 'polyline', count: number, phaseDeg: number, up?: KVec3, start = 0) {
  const curve = kit.polyline(points, mode);
  const f = kit.frames(curve, count, RISE, start, up);
  const o = f.position, r = new Float64Array(9 * count);
  for (let k = 0; k < count; k++) {
    const a = 3 * k, th = (phaseDeg + k * TWIST_DEG) * DEG, c = Math.cos(th), s = Math.sin(th);
    for (let d = 0; d < 3; d++) {
      const nn = f.normal[a + d], bb = f.binormal[a + d];
      r[9 * k + d] = c * nn + s * bb; r[9 * k + 3 + d] = -s * nn + c * bb; r[9 * k + 6 + d] = f.tangent[a + d];
    }
  }
  return { o, r, frames: f, curve };
}
const rotApply = (r: ArrayLike<number>, ri: number, x: number, y: number, z: number, out: number[]) => {
  out[0] = r[ri] * x + r[ri + 3] * y + r[ri + 6] * z; out[1] = r[ri + 1] * x + r[ri + 4] * y + r[ri + 7] * z; out[2] = r[ri + 2] * x + r[ri + 5] * y + r[ri + 8] * z;
};
const quatOf = (r: ArrayLike<number>, ri: number): KQuat => kit.qFromBasis([r[ri], r[ri + 1], r[ri + 2]], [r[ri + 3], r[ri + 4], r[ri + 5]], [r[ri + 6], r[ri + 7], r[ri + 8]]);
const matOf = (q: ArrayLike<number>, out: Float64Array | number[], oi = 0) => {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  out[oi] = 1 - 2 * (y * y + z * z); out[oi + 1] = 2 * (x * y + z * w); out[oi + 2] = 2 * (x * z - y * w);
  out[oi + 3] = 2 * (x * y - z * w); out[oi + 4] = 1 - 2 * (x * x + z * z); out[oi + 5] = 2 * (y * z + x * w);
  out[oi + 6] = 2 * (x * z + y * w); out[oi + 7] = 2 * (y * z - x * w); out[oi + 8] = 1 - 2 * (x * x + y * y);
};

interface DuplexSpec { points: KVec3[]; mode: 'catmull-rom' | 'polyline'; count: number; phase: number; up?: KVec3; seq: Uint8Array; idBase: number; segments?: DnaSegment[]; keys: string[]; fills: DnaFillRange[] }
/** Adds one duplex; returns per-bp nucleotide indices (−1 when absent). */
function addDuplex(m: ModelBuilder, spec: DuplexSpec) {
  const N = spec.count, frames = basePairFrames(spec.points, spec.mode, N, spec.phase, spec.up);
  const present1 = new Uint8Array(N).fill(1), present2 = new Uint8Array(N).fill(1);
  const openAmp = new Float64Array(N), openKey = new Uint8Array(N);
  // Fill / trim per strand and bp: [key index, rank, range size, trim] (undefined = static).
  const fillOf: ([number, number, number, boolean] | undefined)[] = new Array(2 * N);
  for (const seg of spec.segments ?? []) {
    const a = Math.max(0, seg.from), b = Math.min(N - 1, seg.to);
    if (a > b) continue;
    if (seg.state === 'single') {
      // The removed strand (index g) is absent, or animated by fill / trim (its 5' end first by default).
      const g = (seg.keep ?? 1) === 1 ? 1 : 0, gone = g ? present2 : present1, dyn = seg.fill ?? seg.trim, trim = !seg.fill;
      const ki = dyn ? keyIndex(spec.keys, dyn.progress ?? (trim ? 'resection' : 'synthesis')) : -1, fromStart = (dyn?.from ?? (g ? 'end' : 'start')) === 'start';
      if (dyn) spec.fills.push({ key: spec.keys[ki], from: a, to: b, strand: (g + 1) as 1 | 2, start: fromStart ? a : b, step: fromStart ? 1 : -1, M: b - a + 1, trim });
      for (let k = a; k <= b; k++) { gone[k] = dyn ? 1 : 0; fillOf[g * N + k] = dyn ? [ki, fromStart ? k - a : b - k, b - a + 1, trim] : undefined; }
    } else if (seg.state === 'paired') for (let k = a; k <= b; k++) { present1[k] = 1; present2[k] = 1; openAmp[k] = 0; fillOf[k] = fillOf[N + k] = undefined; }
    else {
      const len = b - a + 1, H = seg.separation ?? Math.min(30, 10 + 0.25 * len), taper = Math.max(1, Math.min(4, len / 2));
      const ki = keyIndex(spec.keys, seg.progress ?? 'opening');
      for (let k = a; k <= b; k++) { openAmp[k] = H * kit.smooth((k - a + 1) / (taper + 1)) * kit.smooth((b - k + 1) / (taper + 1)); openKey[k] = ki; }
    }
  }
  const idx1 = new Int32Array(N).fill(-1), idx2 = new Int32Array(N).fill(-1), tmp = [0, 0, 0];
  for (let s = 0; s < 2; s++) for (let k = 0; k < N; k++) {
    if (!(s ? present2[k] : present1[k])) continue;
    const b = s ? COMPLEMENT[spec.seq[k]] : spec.seq[k];
    const i = m.add(spec.idBase + s * N + k, s, b, s, frames.o.subarray(3 * k, 3 * k + 3), frames.r.subarray(9 * k, 9 * k + 9));
    (s ? idx2 : idx1)[k] = i;
    const t = TEMPLATES[s][b].backboneCentroid;
    rotApply(frames.r, 9 * k, t[0], t[1], 0, tmp);
    const l = Math.hypot(tmp[0], tmp[1], tmp[2]) || 1;
    m.dir[3 * i] = tmp[0] / l; m.dir[3 * i + 1] = tmp[1] / l; m.dir[3 * i + 2] = tmp[2] / l;
    if (openAmp[k] > 0) { m.mode[i] = MODE_OPEN; m.amp[i] = openAmp[k]; m.key[i] = openKey[k]; }
    const f = fillOf[s * N + k]; if (f) m.setFill(i, f[0], f[1], f[2], f[3]);
  }
  return { idx1, idx2, frames };
}

export function buildDnaModel(params: DnaParams): DnaModel {
  const seed = params.seed ?? 1, topology = params.topology ?? 'duplex', mode = params.curve ?? 'catmull-rom';
  const keys: string[] = [], fills: DnaFillRange[] = [];
  let invasionM = 0, invasionW = 1, extra: AtomBuilder | undefined, basePairs = 0, axis: Float64Array | undefined;
  let m: ModelBuilder;
  if (topology === 'junction') {
    const j = params.junction!, center = (j.center ?? [0, 0, 0]) as KVec3, gap = j.gap ?? 12;
    const dirs = j.arms.map(a => kit.normalize(a.direction as KVec3));
    const planeUp = kit.normalize(kit.cross(dirs[0], dirs[1]), [0, 0, 1]);
    const total = j.arms.reduce((s, a) => s + a.basePairs, 0);
    m = new ModelBuilder(2 * total + 8);
    const ends: { s1: number; s2: number }[] = [];
    let off = 0;
    j.arms.forEach((arm, a) => {
      const start = kit.add(center, kit.scale(dirs[a], gap));
      const seq = sequenceCodes(arm.sequence ?? params.sequence, arm.basePairs, seed + 101 * (a + 1));
      const pts: KVec3[] = [start, kit.add(start, kit.scale(dirs[a], Math.max(arm.basePairs - 1, 1) * RISE))];
      const { idx1, idx2 } = addDuplex(m, { points: pts, mode: 'polyline', count: arm.basePairs, phase: (params.phase ?? 0) + a * 90, up: planeUp, seq, idBase: off, keys, fills });
      ends.push({ s1: idx1[0], s2: idx2[0] });
      off += 2 * arm.basePairs;
    });
    // Strand exchange: strand 2 of arm a (3' end at the center) continues into strand 1 of arm a+1.
    const D = [1, 0, 0, 0, -1, 0, 0, 0, -1];
    const random = rng(seed * 13 + 5);
    for (let a = 0; a < ends.length; a++) {
      const from = ends[a].s2, to = ends[(a + 1) % ends.length].s1;
      // Strand-II pose expressed as an equivalent strand-I pose (R·D).
      const rf = new Float64Array(9); for (let c = 0; c < 3; c++) for (let rr = 0; rr < 3; rr++) { let v = 0; for (let k = 0; k < 3; k++) v += m.r[9 * from + 3 * k + rr] * D[3 * c + k]; rf[3 * c + rr] = v; }
      const qa = quatOf(rf, 0), qb = quatOf(m.r, 9 * to);
      const oa: KVec3 = [m.o[3 * from], m.o[3 * from + 1], m.o[3 * from + 2]], ob: KVec3 = [m.o[3 * to], m.o[3 * to + 1], m.o[3 * to + 2]];
      for (let t = 1; t <= 2; t++) {
        const u = t / 3, q = kit.qSlerp(qa, qb, u), p = kit.lerp(oa, ob, u), pull = kit.scale(kit.sub(center, p), 0.35 * Math.sin(Math.PI * u));
        const r9 = new Float64Array(9); matOf(q, r9);
        const i = m.add(off + 2 * a + (t - 1), 3, Math.floor(random() * 4), 0, kit.add(p, pull), r9);
        m.dir[3 * i] = 0; m.dir[3 * i + 1] = 0; m.dir[3 * i + 2] = 0;
      }
    }
    basePairs = total;
  } else {
    let points: KVec3[], N: number, curveMode = mode;
    if (topology === 'chromatin') {
      const layout = buildChromatinLayout(params.chromatin ?? {}, params.path as KVec3[] | undefined, seed);
      points = layout.centerline; curveMode = 'catmull-rom';
      N = duplexBasePairs(params, layout.length);
      // Histone-core-like blobs (static), grouped after all nucleotide ids.
      extra = new AtomBuilder(layout.cores.length * 4000);
      const proteinRgb = toRgb(params.colors?.protein ?? DEFAULT_DNA_COLORS.protein);
      const coarse = params.representation === 'rope';
      layout.cores.forEach((core, ci) => {
        const blob = { ...coreBlob(seed, ci, core.radii), color: proteinRgb, valueJitter: params.valueJitter ?? 0.1 };
        const q = core.rotation, groupBase = 2 * N + 1 + ci * 8192;
        if (coarse) {
          // Coarse core: a ring of 8 large spheres + 2 caps, enough for far shots.
          for (let s = 0; s < 10; s++) {
            const local: KVec3 = s < 8 ? [Math.cos(s * Math.PI / 4) * core.radii[0] * 0.55, Math.sin(s * Math.PI / 4) * core.radii[1] * 0.55, 0] : [0, 0, (s === 8 ? 1 : -1) * core.radii[2] * 0.35];
            const p = kit.add(core.center, kit.qRotate(q, local));
            extra!.push(p[0], p[1], p[2], s < 8 ? core.radii[2] * 0.62 : core.radii[2] * 0.55, proteinRgb[0], proteinRgb[1], proteinRgb[2], groupBase + s);
          }
        } else fillBlob(extra!, blob, groupBase, p => { const w = kit.qRotate(q, p); return [w[0] + core.center[0], w[1] + core.center[1], w[2] + core.center[2]]; });
      });
    } else {
      const fallbackLength = ((params.basePairs ?? (params.length !== undefined ? Math.floor(params.length / RISE) + 1 : 24)) - 1) * RISE;
      points = (params.path as KVec3[] | undefined) ?? [[-fallbackLength / 2, 0, 0], [fallbackLength / 2, 0, 0]];
      N = duplexBasePairs(params);
    }
    basePairs = N;
    const seq = sequenceCodes(params.sequence, N, seed);
    const inv = params.invasion;
    const flank5 = inv?.flank5 ?? 0, flank3 = inv?.flank3 ?? 0;
    // Capacity from the clamped interval: an out-of-range invasion never sizes allocations.
    const range = inv ? invasionRange(inv, N) : undefined;
    m = new ModelBuilder(2 * N + (range?.total ?? 0));
    const { idx1, frames } = addDuplex(m, { points, mode: curveMode, count: N, phase: params.phase ?? 0, up: params.up as KVec3 | undefined, seq, idBase: 0, segments: params.segments, keys, fills });
    axis = frames.o;
    if (inv) {
      const { from, M } = range!;
      invasionM = M; invasionW = Math.max(1, Math.min(4, M));
      const ki = keyIndex(keys, 'invasion');
      // 3'-end extension: the last L paired invader nucleotides are synthesized 5'→3'.
      const L = inv.fill ? Math.min(M, inv.fill.basePairs) : 0, fki = L ? keyIndex(keys, inv.fill!.progress ?? 'synthesis') : -1;
      if (L) fills.push({ key: keys[fki], from: from + M - L, to: from + M - 1, strand: 'invader', start: from + M - L, step: 1, M: L, trim: false });
      const total = flank5 + M + flank3, rise = inv.rise ?? 5.1, twist = inv.twist ?? 20, H = inv.loop ?? 12;
      const F = frames.frames, a0 = 3 * from;
      const tFrom: KVec3 = [F.tangent[a0], F.tangent[a0 + 1], F.tangent[a0 + 2]], nFrom: KVec3 = [F.normal[a0], F.normal[a0 + 1], F.normal[a0 + 2]];
      const origin = kit.add([F.position[a0], F.position[a0 + 1], F.position[a0 + 2]], kit.scale(nFrom, 45));
      const freePts = (inv.path as KVec3[] | undefined) ?? [kit.sub(origin, kit.scale(tFrom, flank5 * rise)), kit.add(origin, kit.scale(tFrom, (M + flank3) * rise))];
      const freeCurve = kit.polyline(freePts, inv.path ? mode : 'polyline');
      const ff = kit.frames(freeCurve, total, rise, 0, nFrom);
      const flankSeq = sequenceCodes(undefined, total, seed + 977);
      for (let q = 0; q < total; q++) {
        const jj = q - flank5, core = jj >= 0 && jj < M;
        const th = q * twist * DEG, c = Math.cos(th), s = Math.sin(th), a = 3 * q, r9 = new Float64Array(9);
        for (let d = 0; d < 3; d++) { const nn = ff.normal[a + d], bb = ff.binormal[a + d]; r9[d] = c * nn + s * bb; r9[3 + d] = -s * nn + c * bb; r9[6 + d] = ff.tangent[a + d]; }
        const freeO = ff.position.subarray(a, a + 3);
        const b = core ? seq[from + jj] : flankSeq[q];
        const i = m.add(2 * N + q, 2, b, 0, core ? frames.o.subarray(3 * (from + jj), 3 * (from + jj) + 3) : freeO, core ? frames.r.subarray(9 * (from + jj), 9 * (from + jj) + 9) : r9);
        m.freeO.set(freeO, 3 * i); m.freeQ.set(quatOf(r9, 0), 4 * i);
        if (core) {
          m.mode[i] = MODE_INVADER; m.j[i] = jj; m.key[i] = ki; m.pairQ.set(quatOf(frames.r, 9 * (from + jj)), 4 * i);
          if (jj >= M - L) {
            // Arrival drift direction: outward through the paired backbone (strand-1 side).
            const t = TEMPLATES[0][b].backboneCentroid, tmp = [0, 0, 0]; rotApply(frames.r, 9 * (from + jj), t[0], t[1], 0, tmp);
            const l = Math.hypot(tmp[0], tmp[1], tmp[2]) || 1; m.dir[3 * i] = tmp[0] / l; m.dir[3 * i + 1] = tmp[1] / l; m.dir[3 * i + 2] = tmp[2] / l;
            m.setFill(i, fki, jj - (M - L), L, false);
          }
          const d = idx1[from + jj];
          if (d >= 0) {
            m.mode[d] = MODE_DISPLACED; m.j[d] = jj; m.key[d] = ki;
            if (inv.loopDirection) {
              const u = kit.normalize(inv.loopDirection as KVec3, [0, 1, 0]);
              m.dir[3 * d] = u[0]; m.dir[3 * d + 1] = u[1]; m.dir[3 * d + 2] = u[2]; m.amp[d] = H * Math.sin(Math.PI * (jj + 0.5) / M);
            } else m.amp[d] = H * kit.smooth((jj + 1) / 3) * kit.smooth((M - jj) / 3);
          }
        }
      }
    }
  }
  return { n: m.n, ids: m.ids.slice(0, m.n), strand: m.strand.slice(0, m.n), base: m.base.slice(0, m.n), side: m.side.slice(0, m.n), o: m.o.slice(0, 3 * m.n), r: m.r.slice(0, 9 * m.n),
    mode: m.mode.slice(0, m.n), dir: m.dir.slice(0, 3 * m.n), amp: m.amp.slice(0, m.n), key: m.key.slice(0, m.n), j: m.j.slice(0, m.n),
    freeO: m.freeO.slice(0, 3 * m.n), freeQ: m.freeQ.slice(0, 4 * m.n), pairQ: m.pairQ.slice(0, 4 * m.n),
    fk: m.fk.slice(0, m.n), fj: m.fj.slice(0, m.n), fm: m.fm.slice(0, m.n), ft: m.ft.slice(0, m.n), keys, invasionM, invasionW, fills, ...(axis ? { axis } : {}), extra, basePairs };
}

/** Pairing weight of invader nucleotide j at invasion progress p (soft zipper front, W nucleotides wide). */
export function invasionWeight(p: number, j: number, M: number, W: number): number {
  return kit.smoother((p * (M + W) - j) / W);
}

/** Clamped progress value per model key (missing keys default to 1). */
const progressValues = (model: DnaModel, progress: Readonly<Record<string, number>> | undefined) => model.keys.map(k => { const v = progress?.[k]; return v === undefined ? 1 : Math.max(0, Math.min(1, v)); });
/** Presence of nucleotide i (1 when it is not filled / trimmed). */
const presence = (model: DnaModel, values: number[], i: number) => {
  const fk = model.fk[i]; if (!fk) return 1;
  const g = fillFraction(values[fk - 1], model.fj[i], model.fm[i]);
  return model.ft[i] ? 1 - g : g;
};
/** Pose of nucleotide i (origin, rotation columns) and its presence f; absent / arriving ones drift outward along dir. */
function poseNucleotide(model: DnaModel, values: number[], i: number, outO: Float64Array, outR: Float64Array, outF: Float64Array): void {
  for (let c = 0; c < 3; c++) outO[3 * i + c] = model.o[3 * i + c];
  for (let c = 0; c < 9; c++) outR[9 * i + c] = model.r[9 * i + c];
  const mode = model.mode[i];
  if (mode === MODE_OPEN || mode === MODE_DISPLACED) {
    const w = mode === MODE_OPEN ? values[model.key[i]] : invasionWeight(values[model.key[i]], model.j[i], model.invasionM, model.invasionW);
    const d = model.amp[i] * (mode === MODE_OPEN ? kit.smooth(w) : w);
    outO[3 * i] += model.dir[3 * i] * d; outO[3 * i + 1] += model.dir[3 * i + 1] * d; outO[3 * i + 2] += model.dir[3 * i + 2] * d;
  } else if (mode === MODE_INVADER) {
    const a = invasionWeight(values[model.key[i]], model.j[i], model.invasionM, model.invasionW);
    if (a < 1) {
      const fx = model.freeO[3 * i], fy = model.freeO[3 * i + 1], fz = model.freeO[3 * i + 2], px = model.o[3 * i], py = model.o[3 * i + 1], pz = model.o[3 * i + 2];
      // Lift the transit away from the duplex axis so the strand arcs in rather than cutting through.
      const lift = Math.sin(Math.PI * a) * 0.35;
      outO[3 * i] = fx + (px - fx) * a + (fx - px) * lift * 0.5; outO[3 * i + 1] = fy + (py - fy) * a + (fy - py) * lift * 0.5; outO[3 * i + 2] = fz + (pz - fz) * a + (fz - pz) * lift * 0.5;
      matOf(kit.qSlerp([model.freeQ[4 * i], model.freeQ[4 * i + 1], model.freeQ[4 * i + 2], model.freeQ[4 * i + 3]], [model.pairQ[4 * i], model.pairQ[4 * i + 1], model.pairQ[4 * i + 2], model.pairQ[4 * i + 3]], a), outR, 9 * i);
    }
  }
  const f = outF[i] = presence(model, values, i);
  if (f < 1) { const d = FILL_DRIFT * (1 - kit.smoother(f)); outO[3 * i] += model.dir[3 * i] * d; outO[3 * i + 1] += model.dir[3 * i + 1] * d; outO[3 * i + 2] += model.dir[3 * i + 2] * d; }
}
/** Current pose of every nucleotide: origins (3n), rotation columns (9n) and presence (n, 0 absent … 1 in place). */
export function poseDnaModel(model: DnaModel, progress: Readonly<Record<string, number>> | undefined, outO: Float64Array, outR: Float64Array, outF = new Float64Array(model.n)): void {
  const values = progressValues(model, progress);
  for (let i = 0; i < model.n; i++) poseNucleotide(model, values, i, outO, outR, outF);
}
/** Continuous base pair and local axis point (Å) of the front of the first fill / trim range driven by `key`, at progress p. */
export function dnaFillFront(model: DnaModel, key: string, p: number): { basePair: number; position: Vec3Tuple } | undefined {
  const r = model.fills.find(f => f.key === key); if (!r || !model.axis) return undefined;
  const bp = r.start + r.step * fillFrontRank(Math.max(0, Math.min(1, p)), r.M), k0 = Math.floor(bp), k1 = Math.min(model.basePairs - 1, k0 + 1), u = bp - k0, A = model.axis;
  return { basePair: bp, position: [A[3 * k0] + (A[3 * k1] - A[3 * k0]) * u, A[3 * k0 + 1] + (A[3 * k1 + 1] - A[3 * k0 + 1]) * u, A[3 * k0 + 2] + (A[3 * k1 + 2] - A[3 * k0 + 2]) * u] };
}

// ------------------------------------------------------------------------------------------------
// Representations

interface Layout { start: Uint32Array; count: Uint32Array; total: number }
const ROPE_RADII = { backbone: 3.6, base: 3.0 };
function layoutFor(model: DnaModel, rope: boolean): Layout {
  const start = new Uint32Array(model.n), count = new Uint32Array(model.n);
  let total = 0;
  for (let i = 0; i < model.n; i++) { start[i] = total; count[i] = rope ? 2 : TEMPLATES[model.side[i]][model.base[i]].count; total += count[i]; }
  return { start, count, total };
}
/** Template centroid per side and base: partially present nucleotides contract toward it. */
const CENTROIDS = TEMPLATES.map(side => side.map(t => { const c = [0, 0, 0]; for (let a = 0; a < t.count; a++) for (let d = 0; d < 3; d++) c[d] += t.xyz[3 * a + d] / t.count; return c; }));
/** Atom positions of the listed nucleotides (all by default); F (presence) contracts partial ones toward their centroid. */
function writePositions(model: DnaModel, layout: Layout, rope: boolean, O: Float64Array, R: Float64Array, out: Float32Array, nucleotides?: ArrayLike<number>, F?: Float64Array): void {
  const n = nucleotides ? nucleotides.length : model.n;
  for (let t = 0; t < n; t++) {
    const i = nucleotides ? nucleotides[t] : t;
    const tpl = TEMPLATES[model.side[i]][model.base[i]], ri = 9 * i;
    const X0 = R[ri], X1 = R[ri + 1], X2 = R[ri + 2], Y0 = R[ri + 3], Y1 = R[ri + 4], Y2 = R[ri + 5], Z0 = R[ri + 6], Z1 = R[ri + 7], Z2 = R[ri + 8];
    const g = F && F[i] < 1 ? fillGeometry(F[i]) : 1, c = CENTROIDS[model.side[i]][model.base[i]], cx = c[0] * (1 - g), cy = c[1] * (1 - g), cz = c[2] * (1 - g);
    const ox = O[3 * i], oy = O[3 * i + 1], oz = O[3 * i + 2];
    let w = 3 * layout.start[i];
    if (rope) {
      for (const p of [tpl.backboneCentroid, tpl.baseCentroid]) {
        const x = cx + g * p[0], y = cy + g * p[1], z = cz + g * p[2];
        out[w++] = ox + X0 * x + Y0 * y + Z0 * z; out[w++] = oy + X1 * x + Y1 * y + Z1 * z; out[w++] = oz + X2 * x + Y2 * y + Z2 * z;
      }
      continue;
    }
    const xyz = tpl.xyz;
    for (let a = 0; a < tpl.count; a++) {
      const x = cx + g * xyz[3 * a], y = cy + g * xyz[3 * a + 1], z = cz + g * xyz[3 * a + 2];
      out[w++] = ox + X0 * x + Y0 * y + Z0 * z; out[w++] = oy + X1 * x + Y1 * y + Z1 * z; out[w++] = oz + X2 * x + Y2 * y + Z2 * z;
    }
  }
}
/** Radii of the listed nucleotides: rest radii scaled by presence (0 = absent). */
function writeRadii(layout: Layout, F: Float64Array, rest: Float32Array, out: Float32Array, nucleotides: ArrayLike<number>): void {
  for (let t = 0; t < nucleotides.length; t++) {
    const i = nucleotides[t], k = fillRadius(F[i]), s = layout.start[i];
    for (let a = 0; a < layout.count[i]; a++) out[s + a] = rest[s + a] * k;
  }
}

interface Palette { strand: RGB[]; base: RGB[]; baseByStrand: boolean }
function paletteOf(params: DnaParams): Palette {
  const c = { ...DEFAULT_DNA_COLORS, ...(params.colors ?? {}) };
  return { strand: [toRgb(c.strand1), toRgb(c.strand2), toRgb(c.invader), toRgb(c.strand1)], base: [toRgb(c.A), toRgb(c.C), toRgb(c.G), toRgb(c.T)], baseByStrand: params.baseColoring === 'strand' };
}
function writeStatic(model: DnaModel, layout: Layout, rope: boolean, palette: Palette, jitter: number, seed: number, radii: Float32Array, colors: Uint8Array, groups: Uint32Array): void {
  for (let i = 0; i < model.n; i++) {
    const tpl = TEMPLATES[model.side[i]][model.base[i]], strandRgb = palette.strand[model.strand[i]];
    const baseRgb = palette.baseByStrand ? [Math.min(255, strandRgb[0] * 1.25 + 20), Math.min(255, strandRgb[1] * 1.25 + 20), Math.min(255, strandRgb[2] * 1.25 + 20)] : palette.base[model.base[i]];
    const id = model.ids[i], start = layout.start[i];
    for (let a = 0; a < layout.count[i]; a++) {
      const w = start + a, part = rope ? a : tpl.part[a], element = rope ? ELEMENT.OTHER : tpl.element[a];
      radii[w] = rope ? (a ? ROPE_RADII.base : ROPE_RADII.backbone) : radiusOf(element);
      const rgb = part ? baseRgb : strandRgb;
      const tint = element === ELEMENT.O ? 0.93 : element === ELEMENT.P ? 1.1 : element === ELEMENT.N ? 0.97 : 1;
      const f = tint * (1 + jitter * (hash01(id, a, seed) * 2 - 1));
      colors[4 * w] = Math.max(0, Math.min(255, Math.round(rgb[0] * f))); colors[4 * w + 1] = Math.max(0, Math.min(255, Math.round(rgb[1] * f))); colors[4 * w + 2] = Math.max(0, Math.min(255, Math.round(rgb[2] * f))); colors[4 * w + 3] = 255;
      groups[w] = id;
    }
  }
}

const ROPE_LOD_STRIDES = [1, 3] as const;
/** Bead position of nucleotide i in a rope LOD level (pulled toward the axis so it also covers the bases). */
function ropeBead(model: DnaModel, O: Float64Array, R: Float64Array, i: number, stride: number, out: Float32Array | number[], w: number): void {
  const b = TEMPLATES[model.side[i]][model.base[i]].backboneCentroid, ri = 9 * i, k = stride === 1 ? 0.55 : 0.35;
  const x = b[0] * k, y = b[1] * k, z = b[2] * k;
  out[w] = O[3 * i] + R[ri] * x + R[ri + 3] * y + R[ri + 6] * z; out[w + 1] = O[3 * i + 1] + R[ri + 1] * x + R[ri + 4] * y + R[ri + 7] * z; out[w + 2] = O[3 * i + 2] + R[ri + 2] * x + R[ri + 5] * y + R[ri + 8] * z;
}
const ropeBeadRadius = (stride: number, f: number) => (stride === 1 ? 6.2 : 8.4) * fillRadius(f);
function ropeLods(model: DnaModel, O: Float64Array, R: Float64Array, F: Float64Array, palette: Palette, extra: AtomBuilder | undefined): AtomLod[] {
  // Level 1: one bead per nucleotide at the backbone (≈5% of atoms); level 2: one bead per ~3 bp per strand.
  const levels: AtomLod[] = [];
  for (const stride of ROPE_LOD_STRIDES) {
    const pos: number[] = [], rad: number[] = [], col: number[] = [];
    for (let i = 0; i < model.n; i += stride) {
      ropeBead(model, O, R, i, stride, pos, pos.length);
      rad.push(ropeBeadRadius(stride, F[i]));
      const c = palette.strand[model.strand[i]]; col.push(c[0], c[1], c[2], 255);
    }
    if (extra) for (let i = 0; i < extra.count; i += stride === 1 ? 40 : 160) {
      pos.push(extra.positions[3 * i], extra.positions[3 * i + 1], extra.positions[3 * i + 2]); rad.push(stride === 1 ? 7 : 11);
      col.push(extra.colors[4 * i], extra.colors[4 * i + 1], extra.colors[4 * i + 2], 255);
    }
    levels.push({ count: rad.length, positions: Float32Array.from(pos), radii: Float32Array.from(rad), colors: Uint8Array.from(col) });
  }
  return levels;
}

export interface DnaGeometry { buffer: AtomBuffer; model: DnaModel; deformer: AtomDeformer }

/** Generate DNA and a per-frame deformer for its progress scalars. */
export function buildDna(params: DnaParams = {}): DnaGeometry {
  validateDnaParams(params);
  const rope = params.representation === 'rope';
  const model = buildDnaModel(params);
  const layout = layoutFor(model, rope);
  const extraCount = model.extra?.count ?? 0, total = layout.total + extraCount;
  if (total > MAX_GENERATED_ATOMS) throw new Error(`dna: ${total} atoms exceeds the ${MAX_GENERATED_ATOMS} limit; use representation "rope" or fewer base pairs`);
  const positions = new Float32Array(3 * total), radii = new Float32Array(total), colors = new Uint8Array(4 * total), groups = new Uint32Array(total);
  const palette = paletteOf(params);
  writeStatic(model, layout, rope, palette, params.valueJitter ?? 0.08, params.seed ?? 1, radii, colors, groups);
  if (model.extra) {
    const e = model.extra, s = layout.total;
    positions.set(e.positions.subarray(0, 3 * e.count), 3 * s); radii.set(e.radii.subarray(0, e.count), s);
    colors.set(e.colors.subarray(0, 4 * e.count), 4 * s); groups.set(e.groups.subarray(0, e.count), s);
  }
  const O = new Float64Array(3 * model.n), R = new Float64Array(9 * model.n), F = new Float64Array(model.n);
  const deformable = Int32Array.from({ length: model.n }, (_, i) => i).filter(i => model.mode[i] !== MODE_NONE || model.fk[i] > 0);
  const filled = deformable.filter(i => model.fk[i] > 0), rest = filled.length ? radii.slice() : radii;
  // Conservative bounds: union over progress 0, ½ and 1 (+ invader transit lift; + arrival drift when filling).
  const allTo = (v: number) => Object.fromEntries(model.keys.map(k => [k, v]));
  const pad = 4 + (filled.length ? FILL_DRIFT : 0);
  let bounds = { min: [Infinity, Infinity, Infinity] as Vec3Tuple, max: [-Infinity, -Infinity, -Infinity] as Vec3Tuple };
  if (model.keys.length) for (const v of [0, 0.5, 1]) {
    poseDnaModel(model, allTo(v), O, R, F); writePositions(model, layout, rope, O, R, positions, undefined, F);
    const b = computeBounds(positions, radii, total);
    for (let c = 0; c < 3; c++) { bounds.min[c] = Math.min(bounds.min[c], b.min[c] - pad); bounds.max[c] = Math.max(bounds.max[c], b.max[c] + pad); }
  }
  poseDnaModel(model, params.progress, O, R, F); writePositions(model, layout, rope, O, R, positions, undefined, F);
  if (filled.length) writeRadii(layout, F, rest, radii, filled);
  if (!model.keys.length) bounds = computeBounds(positions, radii, total);
  const lods = params.lods === false ? undefined : rope ? undefined : ropeLods(model, O, R, F, palette, model.extra);
  const buffer: AtomBuffer = { count: total, positions, radii, colors, groups, bounds, identity: generatorIdentity('dna', DNA_VERSION, params), ...(lods ? { lods } : {}) };
  const scratchO = new Float64Array(3 * model.n), scratchR = new Float64Array(9 * model.n), scratchF = new Float64Array(model.n), changed = new Int32Array(deformable.length);
  const baseValues = progressValues(model, params.progress);
  let last = baseValues;
  const deformer: AtomDeformer = {
    base: buffer,
    baseProgress: Object.fromEntries(model.keys.map((k, i) => [k, baseValues[i]])),
    lods: Boolean(lods),
    // Arrays hold the state for `previous` (baseProgress for arrays copied from base; without it, the last
    // state this deformer wrote). Only nucleotides whose pose or presence differs are rewritten: positions,
    // radii of filled / trimmed ones, and their rope-LOD beads (histone-core beads are static).
    update(progress, outPositions, outRadii, previous, outLods) {
      if (!deformable.length) return;
      const before = previous ? progressValues(model, previous) : last, next = progressValues(model, progress);
      last = next;
      let n = 0;
      for (const i of deformable) {
        const moved = model.mode[i] !== MODE_NONE && before[model.key[i]] !== next[model.key[i]];
        if (moved || model.fk[i] && presence(model, before, i) !== presence(model, next, i)) { poseNucleotide(model, next, i, scratchO, scratchR, scratchF); changed[n++] = i; }
      }
      if (!n) return;
      const list = changed.subarray(0, n);
      writePositions(model, layout, rope, scratchO, scratchR, outPositions, list, scratchF);
      if (filled.length) writeRadii(layout, scratchF, rest, outRadii, list);
      if (lods && outLods) ROPE_LOD_STRIDES.forEach((stride, level) => {
        const target = outLods[level]; if (!target) return;
        for (const i of list) if (i % stride === 0) { ropeBead(model, scratchO, scratchR, i, stride, target.positions, 3 * (i / stride)); target.radii[i / stride] = ropeBeadRadius(stride, scratchF[i]); }
      });
    },
  };
  return { buffer, model, deformer };
}

export function generateDna(params: DnaParams = {}): AtomBuffer { return buildDna(params).buffer; }
export function createDnaDeformer(params: DnaParams = {}): AtomDeformer { return buildDna(params).deformer; }

/** Nucleotide id helper for the duplex/chromatin id scheme. */
export function dnaNucleotideId(basePairs: number, strand: 1 | 2 | 'invader', index: number): number {
  return strand === 1 ? index : strand === 2 ? basePairs + index : 2 * basePairs + index;
}
