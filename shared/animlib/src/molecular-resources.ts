/** Atom-level molecular sources: generator registry, AATM decoding, prepared immutable buffers.
 * Everything here is host code. Scene code only sees small descriptors; arrays never cross the VM. */
import type { AssetImageRef } from './asset-types.js';
import type { Bounds3D, ColorPalette, Geometry, PaletteColor, Vec3 } from './types.js';
import { paletteResolver, parseColor } from './palette.js';

export const ATOM_LIMITS = Object.freeze({
  /** Atoms in one decoded AATM asset or one generated buffer. */
  bufferAtoms: 4_000_000,
  /** Distinct prepared atoms (sum over distinct sources at their prepared progress) per scene. */
  sceneAtoms: 4_000_000,
  /** Instance transforms across every atoms element of a scene. */
  instances: 20_000,
  /** Inline fixture atoms per element (tests and reference examples only). */
  inlineAtoms: 2_000,
  /** Coarsest-level atoms × instances per scene; finer levels are selected per frame. */
  drawnAtoms: 24_000_000,
  /** Bytes of per-frame mutable atom arrays (deformed/blended positions, radii and LODs). Elements with the same
   * source, appearance and progress share one state, so this bounds distinct animated states, not elements. */
  mutableBytes: 256 * 1024 * 1024,
  chains: 4096,
  paramsBytes: 16_000,
});
/** United-atom radii (Bondi × 1.12), indexed by AATM element code: C N O S P other. */
export const ELEMENT_RADII = Object.freeze([1.90, 1.74, 1.70, 2.02, 2.02, 1.90]);

export interface AtomLevel { positions: Float32Array; radii: Float32Array; colors: Uint8Array; count: number }
export interface AtomBuffer {
  count: number;
  /** 3n, Å, local frame. */
  positions: Float32Array;
  /** n, Å. */
  radii: Float32Array;
  /** 4n, sRGB 0–255, alpha 255; per-atom value jitter already baked. */
  colors: Uint8Array;
  /** n, stable residue / nucleotide / subunit ID used for wiggle seeds and picking. */
  groups: Uint32Array;
  /** Å, conservative (atom spheres included). */
  bounds: Bounds3D;
  /** Stable hash of source + parameters + generator version (+ appearance once colored). */
  identity: string;
  /** Coarser, silhouette-preserving levels, finest first. */
  lods?: AtomLevel[];
  /** Engine extensions: per-atom chain index into chainIds and AATM element code. */
  chains?: Uint16Array;
  elements?: Uint8Array;
  chainIds?: string[];
}
/** Engine-resolved nested atoms assets (`{ asset, chains? }` objects in generator params), leased like `{ asset }` sources. */
export interface AtomDependencies { atoms(asset: string, chains?: readonly string[]): AtomBuffer }
/** Host facts for generator validators: atom counts of nested assets (catalog at compile time, leased buffers later). */
export interface AtomValidationContext { atomsCount?(asset: string, chains?: readonly string[]): number }
export type AtomGenerator = (params: any, progress: Record<string, number>, deps?: AtomDependencies) => AtomBuffer; // eslint-disable-line @typescript-eslint/no-explicit-any
export type AtomParamValidator = (params: unknown, context?: AtomValidationContext) => void;
/**
 * Per-frame deformation for progress-driven generators. `update` writes positions (3n) and radii (n) for
 * `progress` into arrays that currently hold the state for `previous` (`baseProgress` for arrays copied from
 * `base`), and coarse LOD positions/radii when `lods` is true. Count, colors and groups never change;
 * `base.bounds` must enclose every progress state.
 */
export interface AtomDeformer {
  readonly base: AtomBuffer;
  readonly baseProgress?: Readonly<Record<string, number>>;
  readonly lods?: boolean;
  update(progress: Readonly<Record<string, number>>, positions: Float32Array, radii: Float32Array, previous?: Readonly<Record<string, number>>, lods?: { positions: Float32Array; radii: Float32Array }[]): void;
}
export type AtomDeformerFactory = (params: any, deps?: AtomDependencies) => AtomDeformer; // eslint-disable-line @typescript-eslint/no-explicit-any
export type JsonObject = { [key: string]: unknown };
/** Catalog identity of a nested atoms asset a generator depends on. */
export interface AtomsDependencyRef { id: string; hash: string }
/** Inclusive author-numbered residue range of one chain (AATM `residueNumbers`). */
export interface AtomResidueRange { chain: string; from: number; to: number }
/** Compiled source descriptors. `inline` is a small test/example fixture only. Asset `residues` restrict the chains they
 * name to atoms whose author residue number lies in one of their ranges; without `chains` only named chains are kept, with
 * `chains` the listed chains without a range stay whole. `bounds` are the (conservative) bounds of the kept chains. */
export type AtomSourceDescriptor =
  | { type: 'asset'; ref: AssetImageRef; chains?: string[]; residues?: AtomResidueRange[]; bounds: Bounds3D }
  | { type: 'generator'; name: string; version: number; params: JsonObject; assets?: AtomsDependencyRef[] }
  | { type: 'inline'; atoms: number[][] };
export type AtomColorMode = 'molecule' | 'chain' | 'element';
export interface AtomWiggle { amplitude: number; frequency: number; speed: number }
export interface AtomInstances { transforms: number[]; seeds?: number[] }
export interface AtomAppearance { colorBy?: AtomColorMode; color?: PaletteColor; chainColors?: Record<string, PaletteColor>; valueJitter?: number }
export interface AtomSource { source: AtomSourceDescriptor; progress?: Record<string, number>; appearance?: AtomAppearance; palette?: ColorPalette }
/** Host lease capability for decoded AATM assets (implemented by SceneAssets and registry leases). */
export interface AtomAssetResolver { resolveAtoms?(ref: AssetImageRef): AtomBuffer }

function check(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(`Atoms: ${message}`); }
const finite = (v: unknown, limit = 1e6): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;
/** Key-sorted JSON so identities do not depend on property order. */
export function stableJSON(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJSON).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableJSON((value as JsonObject)[k])}`).join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}
/** 53-bit FNV-style string/bytes hash for cache identities (not a security boundary). */
export function hashBytes(bytes: Uint8Array | string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    const b = typeof bytes === 'string' ? bytes.charCodeAt(i) : bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193); h2 = Math.imul(h2 ^ b, 0x5bd1e995) ^ (h2 >>> 15);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
/** Deterministic 0–1 hash of an integer pair. */
export function hash01(a: number, b = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- generator registry
interface Registered { version: number; generator: AtomGenerator; validate: AtomParamValidator; deformer?: AtomDeformerFactory }
const generators = new Map<string, Registered>();
/** Register a pure, deterministic, versioned generator (optionally with a per-frame deformer for its progress
 * scalars). Re-registering a name replaces it (cached outputs are keyed by version). */
export function registerAtomGenerator(name: string, version: number, generator: AtomGenerator, validate: AtomParamValidator, extensions?: { deformer?: AtomDeformerFactory }): void {
  check(typeof name === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(name), 'generator names are lowercase identifiers');
  check(Number.isInteger(version) && version >= 1 && version <= 1e6, 'generator version must be a positive integer');
  check(typeof generator === 'function' && typeof validate === 'function', 'generator and validate must be functions');
  check(extensions?.deformer === undefined || typeof extensions.deformer === 'function', 'deformer must be a function');
  generators.set(name, { version, generator, validate, ...(extensions?.deformer ? { deformer: extensions.deformer } : {}) });
  deformerCache.clear();
}
export function atomGeneratorVersions(): Record<string, number> { return Object.fromEntries([...generators].map(([name, g]) => [name, g.version])); }
/** Compile-time check for a generator descriptor; runs the generator's own validator (with nested asset counts when known). */
export function validateAtomGenerator(name: string, version: number, params: unknown, context?: AtomValidationContext): void {
  const entry = generators.get(name);
  check(entry, `unknown atom generator "${name}"${generators.size ? ` (registered: ${[...generators.keys()].join(', ')})` : ''}`);
  check(entry.version === version, `generator ${name} is version ${entry.version}, not ${version}`);
  check(params && typeof params === 'object' && !Array.isArray(params), 'generator params must be an object');
  check(JSON.stringify(params).length <= ATOM_LIMITS.paramsBytes, 'generator params exceed 16 KB');
  entry.validate(params, context);
}
/** Nested atoms-asset dependencies of generator params: every `{ asset: string, chains?: string[] }` object (depth ≤ 8). */
export function nestedAtomsAssets(params: unknown): { asset: string; chains?: string[] }[] {
  const found: { asset: string; chains?: string[] }[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 8 || !value || typeof value !== 'object') return;
    if (Array.isArray(value)) { for (const v of value) visit(v, depth + 1); return; }
    const o = value as JsonObject;
    if (typeof o.asset === 'string') found.push({ asset: o.asset, ...(Array.isArray(o.chains) ? { chains: o.chains as string[] } : {}) });
    for (const v of Object.values(o)) visit(v, depth + 1);
  };
  visit(params, 0);
  return found;
}

// ---------------------------------------------------------------- AATM v1 decoding
export interface AtomsAssetChain { id: string; name?: string; entity?: string; kind: 'protein' | 'dna' | 'rna' | 'ligand'; atomStart: number; atomCount: number; residueStart: number; residueCount: number; residueNumbers?: number[] }
export interface AtomsAssetHeader { count: number; units: 'angstrom'; origin: Vec3; bounds: Bounds3D; chains: AtomsAssetChain[]; provenance?: Record<string, unknown> }
export interface DecodedAtoms extends AtomBuffer { header: AtomsAssetHeader; chains: Uint16Array; elements: Uint8Array; chainIds: string[] }
const align4 = (n: number) => (n + 3) & ~3;
/** Decode and validate an 'AATM' v1 file. Arrays are copied; the caller's bytes are not retained. */
export function decodeAtomsAsset(bytes: Uint8Array, identity?: string): DecodedAtoms {
  check(bytes instanceof Uint8Array && bytes.byteLength >= 12, 'AATM file is truncated');
  check(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'AATM', 'missing AATM magic');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  check(view.getUint32(4, true) === 1, 'unsupported AATM version');
  const headerBytes = view.getUint32(8, true);
  check(headerBytes > 0 && headerBytes <= 4 * 1024 * 1024 && 12 + headerBytes <= bytes.byteLength, 'invalid AATM header length');
  let header: AtomsAssetHeader;
  try { header = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(12, 12 + headerBytes))); }
  catch { throw new Error('Atoms: AATM header is not valid UTF-8 JSON'); }
  check(header && typeof header === 'object', 'invalid AATM header');
  const n = header.count;
  check(Number.isInteger(n) && n > 0 && n <= ATOM_LIMITS.bufferAtoms, 'AATM atom count must be 1–4,000,000');
  check(header.units === 'angstrom', 'AATM units must be angstrom');
  check(Array.isArray(header.chains) && header.chains.length > 0 && header.chains.length <= ATOM_LIMITS.chains, 'AATM requires 1–4096 chains');
  const p0 = align4(12 + headerBytes), p1 = align4(p0 + 19 * n);
  check(bytes.byteLength === p1 + 4 * n, `AATM length ${bytes.byteLength} does not match ${p1 + 4 * n} for ${n} atoms`);
  const copy = (start: number, length: number) => bytes.slice(start, start + length).buffer;
  const positions = new Float32Array(copy(p0, 12 * n)), radii = new Float32Array(copy(p0 + 12 * n, 4 * n));
  const chains = new Uint16Array(copy(p0 + 16 * n, 2 * n)), elements = bytes.slice(p0 + 18 * n, p0 + 19 * n);
  const groups = new Uint32Array(copy(p1, 4 * n));
  const ids = new Set<string>();
  header.chains.forEach((c, i) => {
    check(c && typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 64 && !ids.has(c.id), `invalid or duplicate chain ${i}`); ids.add(c.id);
    check(['protein', 'dna', 'rna', 'ligand'].includes(c.kind), `invalid chain kind for ${c.id}`);
    for (const key of ['atomStart', 'atomCount', 'residueStart', 'residueCount'] as const) check(Number.isInteger(c[key]) && c[key] >= 0, `invalid chain ${key}`);
    check(c.atomStart + c.atomCount <= n, `chain ${c.id} atoms exceed count`);
    check(c.residueNumbers === undefined || Array.isArray(c.residueNumbers) && c.residueNumbers.length === c.residueCount && c.residueNumbers.every(v => Number.isInteger(v) && Math.abs(v) <= 1e7), `chain ${c.id} residueNumbers must be ${c.residueCount} integers`);
  });
  for (let i = 0; i < n; i++) {
    check(chains[i] < header.chains.length && elements[i] <= 5, `atom ${i} has an invalid chain or element`);
    const c = header.chains[chains[i]];
    check(!c.residueNumbers || groups[i] >= c.residueStart && groups[i] < c.residueStart + c.residueCount, `atom ${i} residue lies outside chain ${c.id}`);
    const r = radii[i];
    check(r > 0 && r <= 10, `atom ${i} radius must be in (0, 10] Å`);
  }
  const bounds = computeAtomBounds(positions, radii, n);
  const decoded: DecodedAtoms = { count: n, positions, radii, colors: new Uint8Array(4 * n).fill(255), groups, bounds, identity: identity ?? `aatm:${hashBytes(bytes)}`,
    chains, elements, chainIds: header.chains.map(c => c.id), header };
  return decoded;
}
/** Small header-derived descriptor for VM catalogs. Chain bounds let scenes size filtered sources. */
export function atomsAssetChains(decoded: DecodedAtoms): { id: string; name?: string; kind: string; atomCount: number; bounds: Bounds3D; residueRange?: [number, number]; center?: [number, number, number]; axis?: { center: [number, number, number]; direction: [number, number, number]; length: number; path: [number, number, number][] } }[] {
  // One pass over the atoms accumulates every chain's count and sphere bounds (6 floats per chain).
  const chains = decoded.chainIds.length, counts = new Uint32Array(chains), box = new Float64Array(6 * chains), sums = new Float64Array(3 * chains);
  // Nucleic chains also accumulate residue centroids (same pass), for their strand axis.
  const nucleic = decoded.header.chains.map(c => c.kind === 'dna' || c.kind === 'rna'), residues = decoded.chainIds.map(() => new Map<number, number[]>());
  for (let c = 0; c < chains; c++) box.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], 6 * c);
  const { positions, radii } = decoded;
  for (let i = 0; i < decoded.count; i++) {
    const c = decoded.chains[i], o = 6 * c, r = radii[i];
    counts[c]++;
    sums[3 * c] += positions[3 * i]; sums[3 * c + 1] += positions[3 * i + 1]; sums[3 * c + 2] += positions[3 * i + 2];
    if (nucleic[c]) { const g = decoded.groups[i], m = residues[c]; let e = m.get(g); if (!e) m.set(g, e = [0, 0, 0, 0]); e[0] += positions[3 * i]; e[1] += positions[3 * i + 1]; e[2] += positions[3 * i + 2]; e[3]++; }
    for (let a = 0; a < 3; a++) {
      const v = positions[3 * i + a];
      check(Number.isFinite(v) && Math.abs(v) <= 1e6, `atom ${i} position is not finite`);
      if (v - r < box[o + a]) box[o + a] = v - r; if (v + r > box[o + 3 + a]) box[o + 3 + a] = v + r;
    }
  }
  return decoded.chainIds.map((id, index) => {
    const o = 6 * index, bounds: Bounds3D = counts[index] ? { min: [box[o], box[o + 1], box[o + 2]], max: [box[o + 3], box[o + 4], box[o + 5]] } : { min: [0, 0, 0], max: [0, 0, 0] };
    const info = decoded.header.chains[index];
    let lo = Infinity, hi = -Infinity;
    for (const v of info.residueNumbers ?? []) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return { id, ...(info.name ? { name: String(info.name).slice(0, 128) } : {}), kind: info.kind, atomCount: counts[index], bounds, ...(hi >= lo ? { residueRange: [lo, hi] as [number, number] } : {}), ...chainGeometry(counts[index], sums.subarray(3 * index, 3 * index + 3), residues[index]) };
  });
}
/**
 * Atom centroid of a chain and, for nucleic chains, its strand axis: residue centroids in residue order (5′→3′ as
 * deposited), centre, unit direction from the first to the last few residues, and contour length (Å, asset frame).
 * Lets a scene place a protein in the binding mode of its deposited nucleic-acid complex.
 */
function chainGeometry(n: number, sum: ArrayLike<number>, residues: Map<number, number[]>): { center?: [number, number, number]; axis?: { center: [number, number, number]; direction: [number, number, number]; length: number; path: [number, number, number][] } } {
  if (!n) return {};
  const round = (v: number) => Math.round(v * 1000) / 1000;
  const center = [0, 1, 2].map(a => round(sum[a] / n)) as [number, number, number];
  if (residues.size < 2) return { center };
  const points = [...residues.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => [r[0] / r[3], r[1] / r[3], r[2] / r[3]]);
  const k = Math.max(1, Math.min(3, Math.floor(points.length / 3)));
  const mean = (ps: number[][]) => [0, 1, 2].map(a => ps.reduce((m, p) => m + p[a], 0) / ps.length);
  const head = mean(points.slice(0, k)), tail = mean(points.slice(-k)), d = [tail[0] - head[0], tail[1] - head[1], tail[2] - head[2]], len = Math.hypot(d[0], d[1], d[2]);
  if (!(len > 1e-6)) return { center };
  let length = 0; for (let j = 1; j < points.length; j++) length += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1], points[j][2] - points[j - 1][2]);
  // The strand's path itself (residue centroids, ≤ 48 points evenly chosen, 5′→3′ as deposited).
  const step = Math.max(1, Math.ceil(points.length / 48)), path = points.filter((_, j) => j % step === 0 || j === points.length - 1).map(p => p.map(round) as [number, number, number]);
  return { center, axis: { center: mean(points).map(round) as [number, number, number], direction: d.map(v => round(v / len)) as [number, number, number], length: round(length), path } };
}
export function computeAtomBounds(positions: Float32Array, radii: Float32Array, count: number): Bounds3D {
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    const r = radii[i];
    for (let a = 0; a < 3; a++) {
      const v = positions[3 * i + a];
      check(Number.isFinite(v) && Math.abs(v) <= 1e6, `atom ${i} position is not finite`);
      if (v - r < min[a]) min[a] = v - r; if (v + r > max[a]) max[a] = v + r;
    }
  }
  if (!Number.isFinite(min[0])) return { min: [0, 0, 0], max: [0, 0, 0] };
  return { min, max };
}

// ---------------------------------------------------------------- validation of generated buffers
function validateLevel(level: AtomLevel, label: string): void {
  const n = level.count;
  check(Number.isInteger(n) && n > 0 && n <= ATOM_LIMITS.bufferAtoms, `${label} count must be 1–4,000,000`);
  check(level.positions instanceof Float32Array && level.positions.length === 3 * n, `${label} positions must be a Float32Array of 3n`);
  check(level.radii instanceof Float32Array && level.radii.length === n, `${label} radii must be a Float32Array of n`);
  check(level.colors instanceof Uint8Array && level.colors.length === 4 * n, `${label} colors must be a Uint8Array of 4n`);
  // Radius 0 hides an atom (e.g. a filament subunit not yet assembled); its impostor rasterizes nothing. Coarse
  // beads (cell-scale membranes, far LOD clusters) may be large; the bound only rejects corrupt values.
  for (let i = 0; i < n; i++) check(level.radii[i] >= 0 && level.radii[i] <= 20000, `${label} atom ${i} has an out-of-range radius (0–20000 Å)`);
}
/** Generator outputs are host code but still validated: renderers index these arrays directly. */
export function validateAtomBuffer(buffer: AtomBuffer, label = 'atom buffer'): AtomBuffer {
  check(buffer && typeof buffer === 'object', `${label} is missing`);
  validateLevel(buffer, label);
  check(buffer.groups instanceof Uint32Array && buffer.groups.length === buffer.count, `${label} groups must be a Uint32Array of n`);
  check(buffer.lods === undefined || Array.isArray(buffer.lods) && buffer.lods.length <= 6, `${label} supports at most 6 LOD levels`);
  buffer.lods?.forEach((level, i) => validateLevel(level, `${label} LOD ${i + 1}`));
  if (buffer.chains !== undefined) check(buffer.chains instanceof Uint16Array && buffer.chains.length === buffer.count && Array.isArray(buffer.chainIds), `${label} chains require chainIds`);
  if (buffer.elements !== undefined) check(buffer.elements instanceof Uint8Array && buffer.elements.length === buffer.count, `${label} elements must be n bytes`);
  return { ...buffer, bounds: computeAtomBounds(buffer.positions, buffer.radii, buffer.count) };
}

// ---------------------------------------------------------------- inline fixtures
/** Inline atoms: [x, y, z] or [x, y, z, element] or [x, y, z, element, group]; element is an AATM code. */
export function inlineAtomBuffer(atoms: number[][]): AtomBuffer {
  check(Array.isArray(atoms) && atoms.length > 0 && atoms.length <= ATOM_LIMITS.inlineAtoms, 'inline atoms require 1–2,000 entries');
  const n = atoms.length, positions = new Float32Array(3 * n), radii = new Float32Array(n), groups = new Uint32Array(n), elements = new Uint8Array(n);
  atoms.forEach((a, i) => {
    check(Array.isArray(a) && a.length >= 3 && a.length <= 5 && a.every(v => finite(v, 1e5)), `invalid inline atom ${i}`);
    const element = a[3] ?? 0, group = a[4] ?? i;
    check(Number.isInteger(element) && element >= 0 && element <= 5 && Number.isInteger(group) && group >= 0, `invalid inline atom ${i} element/group`);
    positions.set(a.slice(0, 3), 3 * i); radii[i] = ELEMENT_RADII[element]; groups[i] = group; elements[i] = element;
  });
  return { count: n, positions, radii, colors: new Uint8Array(4 * n).fill(255), groups, elements, bounds: computeAtomBounds(positions, radii, n), identity: `inline:${hashBytes(JSON.stringify(atoms))}` };
}
/** Deterministic test fixture: a lumpy, protein-like blob of `count` atoms within ~`radius` Å (3–5 overlapping lobes),
 * residues of 8 consecutive atoms. progress.opening splits the lobes apart. Tests and examples only. */
export function fixtureAtomBuffer(params: { count?: number; radius?: number; seed?: number }, progress: Record<string, number> = {}): AtomBuffer {
  const n = params.count ?? 500, radius = params.radius ?? 20, seed = params.seed ?? 1, open = progress.opening ?? 0;
  const lobes = Array.from({ length: 3 + Math.floor(hash01(seed, 99) * 3) }, (_, k) => {
    const u = hash01(seed, 3 * k), v = hash01(seed, 3 * k + 1), phi = Math.acos(1 - 2 * u), theta = 2 * Math.PI * v, d = k ? radius * 0.45 : 0;
    return { c: [d * Math.sin(phi) * Math.cos(theta), d * Math.cos(phi), d * Math.sin(phi) * Math.sin(theta)], r: radius * (k ? 0.45 + 0.2 * hash01(seed, 3 * k + 2) : 0.62) };
  });
  const weights = lobes.map(l => l.r ** 3), total = weights.reduce((a, b) => a + b, 0);
  const positions = new Float32Array(3 * n), radii = new Float32Array(n), groups = new Uint32Array(n), elements = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    // Residues share a lobe and a local neighbourhood, so groups stay spatially coherent.
    const residue = Math.floor(i / 8);
    let pick = hash01(residue, seed + 17) * total, k = 0; while (k < lobes.length - 1 && pick > weights[k]) pick -= weights[k++];
    const lobe = lobes[k], u = hash01(i, seed), v = hash01(seed + 1, i), w = hash01(residue, seed + 5);
    const phi = Math.acos(1 - 2 * hash01(residue, seed + 7)), theta = 2 * Math.PI * hash01(residue, seed + 9), shell = lobe.r * Math.cbrt(0.15 + 0.85 * w);
    const centre = [shell * Math.sin(phi) * Math.cos(theta), shell * Math.cos(phi), shell * Math.sin(phi) * Math.sin(theta)];
    const jitter = [u - 0.5, v - 0.5, hash01(i + 7, seed) - 0.5].map(x => x * 4.5);
    for (let a = 0; a < 3; a++) positions[3 * i + a] = lobe.c[a] * (1 + open) + centre[a] + jitter[a];
    elements[i] = [0, 0, 0, 1, 2, 0, 0, 2, 3][Math.floor(hash01(i, 5) * 9)]; radii[i] = ELEMENT_RADII[elements[i]]; groups[i] = residue;
  }
  return { count: n, positions, radii, colors: new Uint8Array(4 * n).fill(255), groups, elements, bounds: computeAtomBounds(positions, radii, n), identity: `fixture:${n}:${radius}:${seed}:${open}` };
}
/** Register the tiny `fixture` generator (tests, reference examples). Never registered implicitly. */
export function registerAtomTestFixtures(): void {
  registerAtomGenerator('fixture', 1, (params, progress) => fixtureAtomBuffer(params, progress), params => {
    const p = params as { count?: unknown; radius?: unknown; seed?: unknown };
    check(Object.keys(p).every(k => ['count', 'radius', 'seed'].includes(k)), 'fixture params are count, radius, seed');
    check(p.count === undefined || Number.isInteger(p.count) && (p.count as number) > 0 && (p.count as number) <= ATOM_LIMITS.bufferAtoms, 'fixture count must be 1–4,000,000');
    check(p.radius === undefined || finite(p.radius) && p.radius > 0, 'fixture radius must be positive');
    check(p.seed === undefined || Number.isInteger(p.seed), 'fixture seed must be an integer');
  });
}

// ---------------------------------------------------------------- preparation and caches
/** Progress is quantized so the generator runs at most once per step; renderers blend neighbours. */
export const PROGRESS_STEP = 1 / 32;
class LRU<T> {
  private map = new Map<string, { value: T; weight: number }>(); private total = 0;
  constructor(private limit: number) {}
  get(key: string): T | undefined { const e = this.map.get(key); if (e) { this.map.delete(key); this.map.set(key, e); } return e?.value; }
  set(key: string, value: T, weight: number): T {
    const old = this.map.get(key); if (old) { this.total -= old.weight; this.map.delete(key); }
    this.map.set(key, { value, weight }); this.total += weight;
    for (const [k, e] of this.map) { if (this.total <= this.limit || this.map.size <= 1) break; this.map.delete(k); this.total -= e.weight; }
    return value;
  }
  clear(): void { this.map.clear(); this.total = 0; }
}
const baseCache = new LRU<AtomBuffer>(12_000_000), coloredCache = new LRU<AtomBuffer>(12_000_000);
/** Drop cached generator outputs and colored buffers (tests, memory pressure). */
export function clearAtomCaches(): void { baseCache.clear(); coloredCache.clear(); deformerCache.clear(); pickCache = new WeakMap(); }

export function sourceIdentity(source: AtomSourceDescriptor, progress?: Record<string, number>): string {
  if (source.type === 'asset') return `asset:${source.ref.id}:${source.ref.hash}:${(source.chains ?? []).join(',')}${source.residues?.length ? `:residues=${stableJSON(source.residues)}` : ''}`;
  if (source.type === 'inline') return `inline:${hashBytes(JSON.stringify(source.atoms))}`;
  // Nested asset dependencies are identified by content hash, so a re-published subunit never reuses stale output.
  return `gen:${source.name}@${source.version}:${stableJSON(source.params)}:${stableJSON(progress ?? {})}${source.assets?.length ? `:${stableJSON(source.assets)}` : ''}`;
}
const NO_BOUNDS: Bounds3D = { min: [0, 0, 0], max: [0, 0, 0] };
/** Nested atoms assets of a generator source, resolved through the same lease (and cache) as `{ asset }` sources. */
function dependencies(source: Extract<AtomSourceDescriptor, { type: 'generator' }>, assets?: AtomAssetResolver): AtomDependencies {
  return {
    atoms(asset, chains) {
      const ref = source.assets?.find(r => r.id === asset);
      check(ref, `generator ${source.name} uses atoms asset ${asset} without a resolved dependency`);
      return baseBuffer({ type: 'asset', ref, ...(chains?.length ? { chains: [...chains] } : {}), bounds: NO_BOUNDS }, undefined, assets);
    },
  };
}
/** Atom references a geometry needs leased: its `{ asset }` source or a generator's nested assets. */
export function atomAssetRefs(geometry: Geometry): AssetImageRef[] {
  if (geometry.kind !== 'atoms') return [];
  const source = atomsGeometry(geometry).source;
  return source?.type === 'asset' ? [source.ref] : source?.type === 'generator' ? (source.assets ?? []).map(r => ({ id: r.id, hash: r.hash })) : [];
}
/** Chain and/or author-residue selection of a decoded asset; keeps chain indices, chain IDs, elements and groups. */
function filterAtoms(buffer: AtomBuffer, chains: string[] | undefined, residues: AtomResidueRange[] | undefined): AtomBuffer {
  check(buffer.chains && buffer.chainIds, 'chain filtering requires chain information');
  const chainOf = buffer.chains, index = (id: string) => { const k = buffer.chainIds!.indexOf(id); check(k >= 0, `unknown chain ${id}`); return k; };
  const wanted = chains?.length ? new Set(chains.map(index)) : undefined;
  let keep = (i: number) => !wanted || wanted.has(chainOf[i]);
  if (residues?.length) {
    // groups are file-global residue indices; the header maps them to author numbers chain by chain.
    const header = (buffer as Partial<DecodedAtoms>).header, ranges = new Map<number, AtomResidueRange[]>();
    for (const r of residues) {
      const k = index(r.chain);
      check(header?.chains[k]?.residueNumbers, `chain ${r.chain} has no author residue numbers (republish the structure)`);
      ranges.set(k, [...ranges.get(k) ?? [], r]);
    }
    const inChains = keep, whole = !!wanted;
    keep = i => {
      if (!inChains(i)) return false;
      const list = ranges.get(chainOf[i]);
      if (!list) return whole;
      const info = header!.chains[chainOf[i]], number = info.residueNumbers![buffer.groups[i] - info.residueStart];
      return list.some(r => number >= r.from && number <= r.to);
    };
  }
  let n = 0; for (let i = 0; i < buffer.count; i++) if (keep(i)) n++;
  check(n > 0, residues?.length ? 'residue selection contains no atoms' : 'chain selection contains no atoms');
  const positions = new Float32Array(3 * n), radii = new Float32Array(n), colors = new Uint8Array(4 * n), groups = new Uint32Array(n), chainIndex = new Uint16Array(n);
  const elements = buffer.elements ? new Uint8Array(n) : undefined;
  for (let i = 0, j = 0; i < buffer.count; i++) {
    if (!keep(i)) continue;
    positions.set(buffer.positions.subarray(3 * i, 3 * i + 3), 3 * j); radii[j] = buffer.radii[i]; colors.set(buffer.colors.subarray(4 * i, 4 * i + 4), 4 * j);
    groups[j] = buffer.groups[i]; chainIndex[j] = chainOf[i]; if (elements) elements[j] = buffer.elements![i]; j++;
  }
  return { count: n, positions, radii, colors, groups, chains: chainIndex, chainIds: buffer.chainIds, ...(elements ? { elements } : {}), bounds: computeAtomBounds(positions, radii, n),
    identity: `${buffer.identity}:${(chains ?? []).join(',')}${residues?.length ? `:residues=${stableJSON(residues)}` : ''}` };
}
/** Uncolored source at an exact (already quantized) progress state. */
function baseBuffer(source: AtomSourceDescriptor, progress: Record<string, number> | undefined, assets?: AtomAssetResolver): AtomBuffer {
  const identity = sourceIdentity(source, progress);
  const cached = baseCache.get(identity); if (cached) return cached;
  let buffer: AtomBuffer;
  if (source.type === 'asset') {
    check(assets?.resolveAtoms, `atoms asset ${source.ref.id} requires a held asset lease`);
    buffer = assets.resolveAtoms(source.ref);
    if (source.chains?.length || source.residues?.length) buffer = filterAtoms(buffer, source.chains, source.residues);
  } else if (source.type === 'inline') buffer = inlineAtomBuffer(source.atoms);
  else {
    const entry = generators.get(source.name);
    check(entry && entry.version === source.version, `atom generator ${source.name}@${source.version} is not registered`);
    const deps = dependencies(source, assets);
    entry.validate(source.params, { atomsCount: (asset, chains) => deps.atoms(asset, chains).count });
    buffer = validateAtomBuffer(entry.generator(progress && Object.keys(progress).length ? { ...source.params, progress } : source.params, progress ?? {}, deps), `generator ${source.name}`);
  }
  return baseCache.set(identity, { ...buffer, identity }, buffer.count + (buffer.lods ?? []).reduce((n, l) => n + l.count, 0));
}

/** Deformer of a progress-driven generator source plus its static colored attributes. Built before playback. */
export interface PreparedAtomDeformer { deformer: AtomDeformer; colored: AtomBuffer }
const deformerCache = new LRU<PreparedAtomDeformer | null>(12_000_000);
/** Deformer for a generator source (undefined when the generator has none or it does not match the generator's
 * layout). Cached by source + appearance; the first call generates once, so call it during preparation. */
export function atomDeformerFor(input: AtomSource, assets?: AtomAssetResolver, create = true): PreparedAtomDeformer | undefined {
  const source = input.source;
  if (source.type !== 'generator') return;
  const entry = generators.get(source.name);
  if (!entry?.deformer || entry.version !== source.version) return;
  const key = `${sourceIdentity(source)}|${hashBytes(appearanceKey(input.appearance, input.palette))}`;
  const cached = deformerCache.get(key); if (cached !== undefined || !create) return cached ?? undefined;
  const deps = dependencies(source, assets);
  entry.validate(source.params, { atomsCount: (asset, chains) => deps.atoms(asset, chains).count });
  const deformer = entry.deformer(source.params, deps);
  const base = validateAtomBuffer(deformer.base, `deformer ${source.name}`);
  // Count, colors and LOD layout are static; the generator's own output defines the layout.
  const reference = baseBuffer(source, quantizeProgress(input.progress), assets);
  const levels = (b: AtomBuffer) => (b.lods ?? []).map(l => l.count).join(',');
  const usable = base.count === reference.count && levels(base) === levels(reference);
  if (!usable) return deformerCache.set(key, null, 1) ?? undefined;
  const { colors, lods } = recolor({ ...base, identity: key }, input.appearance ?? {}, input.palette, 'generator');
  const colored = Object.freeze({ ...base, bounds: deformer.base.bounds, colors, ...(lods ? { lods } : {}), identity: `deform:${hashBytes(key)}` });
  return deformerCache.set(key, { deformer, colored }, base.count + (base.lods ?? []).reduce((n, l) => n + l.count, 0)) ?? undefined;
}

const chainCycle: PaletteColor[] = ['BLUE', 'TEAL', 'GOLD', 'RED', 'PURPLE', 'GREEN', 'MAROON', 'ORANGE', 'PINK', 'YELLOW_D'];
const elementTokens: PaletteColor[] = ['GREY_B', 'BLUE_D', 'RED_D', 'YELLOW_D', 'ORANGE', 'GREY_C'];
function recolor(base: AtomBuffer, appearance: AtomAppearance, palette: ColorPalette | undefined, sourceType: AtomSourceDescriptor['type']): { colors: Uint8Array; lods?: AtomLevel[] } {
  const resolver = paletteResolver(palette), active = (t: PaletteColor) => Object.hasOwn(resolver.palette.colors, t);
  const rgb = (token: PaletteColor) => parseColor(resolver.resolve(active(token) ? token : resolver.palette.foreground)).slice(0, 3).map(v => v * 255);
  const mode = appearance.colorBy ?? 'molecule', jitter = appearance.valueJitter ?? 0;
  // Generators bake their own colors unless the author overrides them.
  if (sourceType === 'generator' && appearance.color === undefined && appearance.chainColors === undefined && mode !== 'element') return { colors: base.colors, lods: base.lods };
  const molecule = rgb(appearance.color ?? 'BLUE');
  const chainRGB = (base.chainIds ?? []).map((id, i) => rgb(appearance.chainColors?.[id] ?? (appearance.color && !appearance.chainColors ? appearance.color : chainCycle.filter(active)[i % Math.max(1, chainCycle.filter(active).length)] ?? 'BLUE')));
  const elementRGB = elementTokens.map((t, i) => i === 0 && appearance.color ? molecule : rgb(t));
  const paint = (count: number, pick: (i: number) => number[], group: (i: number) => number) => {
    const colors = new Uint8Array(4 * count);
    for (let i = 0; i < count; i++) {
      const c = pick(i), f = 1 + jitter * (2 * (0.65 * hash01(i, 7) + 0.35 * hash01(group(i), 11)) - 1);
      colors[4 * i] = Math.min(255, Math.round(c[0] * f)); colors[4 * i + 1] = Math.min(255, Math.round(c[1] * f)); colors[4 * i + 2] = Math.min(255, Math.round(c[2] * f)); colors[4 * i + 3] = 255;
    }
    return colors;
  };
  const pick = mode === 'element' && base.elements ? (i: number) => elementRGB[base.elements![i]]
    : mode === 'chain' && base.chains && chainRGB.length ? (i: number) => chainRGB[base.chains![i]] : () => molecule;
  const colors = paint(base.count, pick, i => base.groups[i]);
  const lods = base.lods?.map(level => ({ ...level, colors: mode === 'molecule' || !base.chains && !base.elements ? paint(level.count, () => molecule, i => i >> 3) : level.colors }));
  return { colors, ...(lods ? { lods } : {}) };
}
function appearanceKey(appearance: AtomAppearance | undefined, palette: ColorPalette | undefined): string {
  return stableJSON({ a: appearance ?? {}, p: palette ? paletteResolver(palette).palette.colors : 'default' });
}
/** Synchronous preparation (no I/O): assets must already be decoded and leased. Cached by identity. */
export function prepareAtomSourceSync(input: AtomSource, assets?: AtomAssetResolver): AtomBuffer {
  const progress = input.source.type === 'generator' ? quantizeProgress(input.progress) : undefined;
  const base = baseBuffer(input.source, progress, assets);
  const identity = `${base.identity}|${hashBytes(appearanceKey(input.appearance, input.palette))}`;
  const cached = coloredCache.get(identity); if (cached) return cached;
  const { colors, lods } = recolor(base, input.appearance ?? {}, input.palette, input.source.type);
  return coloredCache.set(identity, Object.freeze({ ...base, colors, ...(lods ? { lods } : {}), identity }), base.count);
}
/** Prepare an atom source before playback/review. Never called from a frame. */
export async function prepareAtomSource(input: AtomSource, assets?: AtomAssetResolver): Promise<AtomBuffer> { return prepareAtomSourceSync(input, assets); }
export function quantizeProgress(progress?: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of Object.keys(progress ?? {}).sort()) result[key] = Math.round(progress![key] / PROGRESS_STEP) * PROGRESS_STEP;
  return result;
}

// ---------------------------------------------------------------- compiled geometry helpers
export interface AtomsGeometry { kind: 'atoms'; source: AtomSourceDescriptor; scale: number; colorBy: AtomColorMode; color?: PaletteColor; chainColors?: Record<string, PaletteColor>;
  valueJitter: number; wiggle?: AtomWiggle; instances?: AtomInstances; progress?: Record<string, number>; clearView?: boolean; axis?: number[]; centerline?: number[]; warpRigid?: 'group' | 'subunit'; seat?: number[]; vacate?: number[]; handoffs?: unknown[] }
export const atomsGeometry = (g: Geometry): AtomsGeometry => g as unknown as AtomsGeometry;
export function atomSourceFor(g: Geometry, palette?: ColorPalette, progress?: Record<string, number>): AtomSource {
  const a = atomsGeometry(g);
  return { source: a.source, progress: progress ?? a.progress, palette, appearance: { colorBy: a.colorBy, ...(a.color ? { color: a.color } : {}), ...(a.chainColors ? { chainColors: a.chainColors } : {}), valueJitter: a.valueJitter } };
}
/** Blend weights for a generator whose progress lies between quantized steps: at most one key blends. */
export function progressNeighbours(progress?: Record<string, number>): { lower: Record<string, number>; upper: Record<string, number>; t: number } {
  const lower = quantizeProgress(progress), upper = { ...lower };
  for (const key of Object.keys(lower)) {
    const v = progress![key], floor = Math.floor(v / PROGRESS_STEP) * PROGRESS_STEP, t = (v - floor) / PROGRESS_STEP;
    if (t > 1e-6 && t < 1 - 1e-6) { lower[key] = floor; upper[key] = floor + PROGRESS_STEP; return { lower, upper, t }; }
  }
  return { lower, upper, t: 0 };
}
/** Atom count prepared for the element at its progress (bounds of budget checks). */
export function instanceCount(g: Geometry): number { const t = atomsGeometry(g).instances?.transforms; return t ? t.length / 8 : 1; }

/** Rotate v by unit quaternion q = [x, y, z, w]. */
export function quatRotate(q: number[], v: Vec3): Vec3 {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
function sourceBounds(g: AtomsGeometry, assets?: AtomAssetResolver): Bounds3D {
  if (g.source.type === 'asset') return g.source.bounds;
  if (g.source.type === 'inline') return inlineAtomBuffer(g.source.atoms).bounds;
  return baseBuffer(g.source, quantizeProgress(g.progress), assets).bounds;
}
/** Conservative element-local bounds (world units): wiggle, instance transforms and per-instance thermal included. */
export function atomsLocalBounds(geometry: Geometry, assets?: AtomAssetResolver, thermal?: { amplitude: number; rotation: number }): Bounds3D {
  const g = atomsGeometry(geometry), b = sourceBounds(g, assets), pad = g.wiggle?.amplitude ?? 0;
  if (g.axis && g.centerline) {
    // Bent centreline: the curve nodes padded by the farthest source corner from the rest axis (and spline overshoot).
    const corners: Vec3[] = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]]);
    const n = g.axis.length / 3, A = g.axis, C = g.centerline;
    let reach = 0, span = 0;
    for (const c of corners) {
      let best = Infinity;
      for (let i = 0; i < n - 1; i++) {
        const d = [A[3 * i + 3] - A[3 * i], A[3 * i + 4] - A[3 * i + 1], A[3 * i + 5] - A[3 * i + 2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((c[0] - A[3 * i]) * d[0] + (c[1] - A[3 * i + 1]) * d[1] + (c[2] - A[3 * i + 2]) * d[2]) / L2));
        best = Math.min(best, Math.hypot(c[0] - A[3 * i] - d[0] * t, c[1] - A[3 * i + 1] - d[1] * t, c[2] - A[3 * i + 2] - d[2] * t));
      }
      reach = Math.max(reach, best);
    }
    for (let i = 0; i < n - 1; i++) span = Math.max(span, Math.hypot(C[3 * i + 3] - C[3 * i], C[3 * i + 4] - C[3 * i + 1], C[3 * i + 5] - C[3 * i + 2]));
    const r = reach + 0.25 * span + pad + 2, min = [Infinity, Infinity, Infinity] as Vec3, max = [-Infinity, -Infinity, -Infinity] as Vec3;
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], (C[3 * i + a] - r) * g.scale); max[a] = Math.max(max[a], (C[3 * i + a] + r) * g.scale); }
    return { min, max };
  }
  const min = b.min.map(v => (v - pad) * g.scale) as Vec3, max = b.max.map(v => (v + pad) * g.scale) as Vec3;
  const transforms = g.instances?.transforms;
  if (!transforms) return { min, max };
  const corners: Vec3[] = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);
  const extent = Math.max(...corners.map(c => Math.hypot(...c)));
  const jitter = (thermal?.amplitude ?? 0) + extent * Math.min(1, thermal?.rotation ?? 0);
  const out = { min: [Infinity, Infinity, Infinity] as Vec3, max: [-Infinity, -Infinity, -Infinity] as Vec3 };
  for (let i = 0; i < transforms.length; i += 8) {
    const q = transforms.slice(i + 3, i + 7), s = transforms[i + 7];
    for (const c of corners) {
      const p = quatRotate(q, c.map(v => v * s) as Vec3);
      for (let a = 0; a < 3; a++) { const v = p[a] + transforms[i + a]; out.min[a] = Math.min(out.min[a], v - jitter * s); out.max[a] = Math.max(out.max[a], v + jitter * s); }
    }
  }
  return out;
}

// ---------------------------------------------------------------- picking (coarse sphere hierarchy)
interface Cluster { center: Vec3; radius: number; start: number; end: number }
let pickCache = new WeakMap<AtomBuffer, Cluster[]>();
function clusters(buffer: AtomBuffer): Cluster[] {
  let result = pickCache.get(buffer); if (result) return result;
  result = [];
  for (let start = 0; start < buffer.count; start += 32) {
    const end = Math.min(buffer.count, start + 32), c: Vec3 = [0, 0, 0];
    for (let i = start; i < end; i++) for (let a = 0; a < 3; a++) c[a] += buffer.positions[3 * i + a] / (end - start);
    let radius = 0;
    for (let i = start; i < end; i++) radius = Math.max(radius, Math.hypot(buffer.positions[3 * i] - c[0], buffer.positions[3 * i + 1] - c[1], buffer.positions[3 * i + 2] - c[2]) + buffer.radii[i]);
    result.push({ center: c, radius, start, end });
  }
  pickCache.set(buffer, result); return result;
}
function raySphere(o: Vec3, d: Vec3, c: Vec3, r: number): number {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2], a = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], disc = b * b - a * (ox * ox + oy * oy + oz * oz - r * r);
  if (disc < 0 || a <= 0) return Infinity;
  const s = Math.sqrt(disc), near = (-b - s) / a, far = (-b + s) / a;
  return near >= 0 ? near : far >= 0 ? far : Infinity;
}
/** Uncolored prepared buffer at the geometry's (quantized) progress: bounds, picking and inspection. */
export function atomBaseBuffer(geometry: Geometry, assets?: AtomAssetResolver): AtomBuffer {
  const g = atomsGeometry(geometry);
  return baseBuffer(g.source, g.source.type === 'generator' ? quantizeProgress(g.progress) : undefined, assets);
}
/** Nearest ray parameter t (point = origin + direction·t) hitting an atom sphere, in element-local world units. */
export function pickAtoms(geometry: Geometry, origin: Vec3, direction: Vec3, assets?: AtomAssetResolver): number {
  const g = atomsGeometry(geometry), buffer = atomBaseBuffer(geometry, assets), list = clusters(buffer), pad = g.wiggle?.amplitude ?? 0;
  const test = (o: Vec3, d: Vec3): number => {
    let best = Infinity;
    for (const cluster of list) {
      if (!Number.isFinite(raySphere(o, d, cluster.center, cluster.radius + pad))) continue;
      for (let i = cluster.start; i < cluster.end; i++) {
        const t = raySphere(o, d, [buffer.positions[3 * i], buffer.positions[3 * i + 1], buffer.positions[3 * i + 2]], buffer.radii[i] + pad);
        if (t < best) best = t;
      }
    }
    return best;
  };
  const toAngstrom = (v: Vec3) => v.map(x => x / g.scale) as Vec3;
  const transforms = g.instances?.transforms;
  if (!transforms) return test(toAngstrom(origin), toAngstrom(direction));
  let best = Infinity;
  for (let i = 0; i < transforms.length; i += 8) {
    const q = transforms.slice(i + 3, i + 7), inverse = [-q[0], -q[1], -q[2], q[3]], s = transforms[i + 7] || 1e-12;
    const o = quatRotate(inverse, [origin[0] - transforms[i], origin[1] - transforms[i + 1], origin[2] - transforms[i + 2]]).map(v => v / s) as Vec3;
    const d = quatRotate(inverse, direction).map(v => v / s) as Vec3;
    best = Math.min(best, test(toAngstrom(o), toAngstrom(d)));
  }
  return best;
}
