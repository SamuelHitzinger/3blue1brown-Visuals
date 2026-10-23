/** VM-boundary validation for compiled `atoms` geometry, thermal, text glow and camera paths. */
import type { AssetDescriptor, AtomsAssetDescriptor } from './asset-types.js';
import type { CameraPathKey, Geometry } from './types.js';
import { catalogAtoms } from './asset-catalog.js';
import { validateColor } from './palette.js';
import { ATOM_LIMITS, atomGeneratorVersions, inlineAtomBuffer, nestedAtomsAssets, validateAtomGenerator } from './molecular-resources.js';

function check(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
const num = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v: Record<string, unknown>, allowed: string[], label: string) => check(Object.keys(v).every(k => allowed.includes(k)), `Unsupported ${label} property: ${Object.keys(v).find(k => !allowed.includes(k))}`);
const token = (v: unknown, label: string) => { check(typeof v === 'string' && v !== 'none', `${label} requires a Color token`); validateColor(v); };

export const ATOM_ONLY_FIELDS = ['source', 'scale', 'colorBy', 'color', 'chainColors', 'valueJitter', 'wiggle', 'instances', 'progress', 'clearView', 'axis', 'centerline', 'warpRigid', 'seat', 'vacate', 'handoffs'] as const;
export function validateProgress(progress: unknown): asserts progress is Record<string, number> {
  check(plain(progress) && Object.keys(progress).length <= 16, 'atoms progress must be an object with at most 16 named values');
  for (const [key, value] of Object.entries(progress)) check(/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key) && num(value, -1e3, 1e3), `Invalid atoms progress ${key}`);
}
export const ATOM_RESIDUE_RANGES = 64;
/** Residue ranges of an atoms asset source against the selectable catalog chains; returns the chains they name (catalog order). */
export function validateResidueRanges(residues: unknown, chains: AtomsAssetDescriptor['chains']): AtomsAssetDescriptor['chains'] {
  check(Array.isArray(residues) && residues.length > 0 && residues.length <= ATOM_RESIDUE_RANGES, `atoms residues must list 1–${ATOM_RESIDUE_RANGES} { chain, from, to } ranges`);
  const used = new Set<string>();
  for (const r of residues) {
    check(plain(r), 'atoms residues entries are { chain, from, to }'); keys(r, ['chain', 'from', 'to'], 'atoms residue range');
    const c = chains.find(x => x.id === r.chain);
    check(c, `Unknown chain ${String(r.chain)} in atoms residues (selectable: ${chains.map(x => x.id).slice(0, 24).join(', ')})`);
    check(Number.isInteger(r.from) && Number.isInteger(r.to) && Math.abs(r.from as number) <= 1e7 && Math.abs(r.to as number) <= 1e7 && (r.from as number) <= (r.to as number), `atoms residues ${c.id}: from and to must be integers with from <= to`);
    check(c.residueRange, `Atoms asset chain ${c.id} has no author residue numbers; republish the structure to select residues`);
    used.add(c.id);
  }
  return chains.filter(c => used.has(c.id));
}
/** Validate one compiled atoms geometry against the descriptor catalog and generator registry. */
export function validateAtomsGeometry(g: Geometry, catalog: AssetDescriptor[] = [], declared: Record<string, number> = {}): void {
  keys(g as unknown as Record<string, unknown>, ['kind', ...ATOM_ONLY_FIELDS], 'atoms geometry');
  const s = g.source as unknown;
  check(plain(s), 'atoms require a source');
  if (s.type === 'asset') {
    keys(s, ['type', 'ref', 'chains', 'residues', 'bounds'], 'atoms asset source');
    const asset = catalogAtoms(s.ref as { id: string; hash: string }, catalog);
    let selected = asset.chains;
    if (s.chains !== undefined) {
      check(Array.isArray(s.chains) && s.chains.length > 0 && new Set(s.chains).size === s.chains.length, 'atoms chains must be distinct chain IDs');
      selected = s.chains.map(id => { const c = asset.chains.find(x => x.id === id); check(c, `Unknown atoms chain ${String(id)}`); return c; });
    }
    // Residue ranges: the expected bounds are the (conservative) bounds of the kept chains.
    if (s.residues !== undefined) { const named = validateResidueRanges(s.residues, selected); if (s.chains === undefined) selected = named; }
    const b = s.bounds as { min: number[]; max: number[] }, expected = s.chains === undefined && s.residues === undefined ? asset.bounds
      : { min: [0, 1, 2].map(i => Math.min(...selected.map(c => c.bounds.min[i]))), max: [0, 1, 2].map(i => Math.max(...selected.map(c => c.bounds.max[i]))) };
    check(plain(b) && [0, 1, 2].every(i => Math.abs(b.min[i] - expected.min[i]) < 1e-6 && Math.abs(b.max[i] - expected.max[i]) < 1e-6), 'atoms source bounds do not match the asset catalog');
  } else if (s.type === 'generator') {
    keys(s, ['type', 'name', 'version', 'params', 'assets'], 'atoms generator source');
    check(typeof s.name === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(s.name) && Number.isInteger(s.version), 'Invalid atoms generator name or version');
    check(plain(s.params) && JSON.stringify(s.params).length <= ATOM_LIMITS.paramsBytes, 'atoms generator params must be an object under 16 KB');
    // Nested atoms assets: exactly the params' `{ asset }` objects, each a current catalog entry with known chains.
    const nested = nestedAtomsAssets(s.params), refs = s.assets === undefined ? [] : s.assets;
    check(Array.isArray(refs) && refs.length <= 16, 'atoms generator assets must list at most 16 dependencies');
    const resolved = new Map<string, AtomsAssetDescriptor>();
    for (const ref of refs) { check(plain(ref), 'Invalid atoms generator dependency'); keys(ref, ['id', 'hash'], 'atoms generator dependency'); check(!resolved.has(ref.id as string), 'Duplicate atoms generator dependency'); resolved.set(ref.id as string, catalogAtoms(ref as { id: string; hash: string }, catalog)); }
    check(s.assets === undefined || refs.length > 0, 'atoms generator assets must not be empty');
    for (const dep of nested) {
      const asset = resolved.get(dep.asset);
      check(asset, `Missing atoms asset dependency ${dep.asset} for generator ${s.name}`);
      check(dep.chains === undefined || Array.isArray(dep.chains) && dep.chains.every(c => asset.chains.some(x => x.id === c)), `Unknown chain in atoms asset ${dep.asset}`);
    }
    check(resolved.size === new Set(nested.map(d => d.asset)).size, 'atoms generator assets must match the nested { asset } params');
    const atomsCount = (id: string, chains?: readonly string[]) => { const asset = resolved.get(id)!; return chains?.length ? asset.chains.filter(c => chains.includes(c.id)).reduce((n, c) => n + c.atomCount, 0) : asset.count; };
    const local = atomGeneratorVersions();
    if (Object.hasOwn(local, s.name)) validateAtomGenerator(s.name, s.version as number, s.params, { atomsCount });
    // A compiler worker may not host the generator modules: the host declares versions and validates at preparation.
    else check(declared[s.name] === s.version, `Unknown atom generator ${s.name}@${String(s.version)}`);
  } else if (s.type === 'inline') {
    keys(s, ['type', 'atoms'], 'atoms inline source');
    inlineAtomBuffer(s.atoms as number[][]);
  } else check(false, "atoms source type must be 'asset', 'generator' or 'inline'");
  check(num(g.scale, 1e-6, 1e3), 'atoms scale (world units per Å) must be in (0, 1000]');
  check(['molecule', 'chain', 'element'].includes(g.colorBy as string), "atoms colorBy must be 'molecule', 'chain' or 'element'");
  if (g.color !== undefined) token(g.color, 'atoms color');
  if (g.chainColors !== undefined) {
    check(plain(g.chainColors) && Object.keys(g.chainColors).length <= ATOM_LIMITS.chains, 'atoms chainColors must map chain IDs to Color tokens');
    for (const [chain, color] of Object.entries(g.chainColors)) { check(chain.length > 0 && chain.length <= 64, 'Invalid chainColors chain ID'); token(color, `chainColors.${chain}`); }
  }
  check(num(g.valueJitter, 0, 0.3), 'atoms valueJitter must be 0–0.3');
  if (g.wiggle !== undefined) {
    const w = g.wiggle as unknown as Record<string, unknown>;
    check(plain(w), 'Invalid atoms wiggle'); keys(w, ['amplitude', 'frequency', 'speed'], 'wiggle');
    check(num(w.amplitude, 0, 5) && num(w.frequency, 0, 10) && num(w.speed, 0, 100), 'atoms wiggle requires amplitude 0–5 Å, frequency 0–10 per Å and speed 0–100');
  }
  if (g.instances !== undefined) {
    const inst = g.instances as unknown as Record<string, unknown>;
    check(plain(inst), 'Invalid atoms instances'); keys(inst, ['transforms', 'seeds'], 'instances');
    const t = inst.transforms;
    check(Array.isArray(t) && t.length >= 8 && t.length % 8 === 0 && t.length <= ATOM_LIMITS.instances * 8, 'atoms instances.transforms must hold 1–20,000 × [x,y,z, qx,qy,qz,qw, s]');
    for (let i = 0; i < t.length; i += 8) {
      check(t.slice(i, i + 8).every(v => num(v, -1e6, 1e6)), `Invalid atoms instance ${i / 8}`);
      const q = Math.hypot(t[i + 3], t[i + 4], t[i + 5], t[i + 6]);
      check(Math.abs(q - 1) < 1e-3 && t[i + 7] > 0, `atoms instance ${i / 8} needs a unit quaternion and positive scale`);
    }
    if (inst.seeds !== undefined) check(Array.isArray(inst.seeds) && inst.seeds.length === t.length / 8 && inst.seeds.every(v => Number.isInteger(v) && Math.abs(v) <= 2 ** 31), 'atoms instances.seeds must be one integer per instance');
  }
  if (g.progress !== undefined) validateProgress(g.progress);
  if (g.clearView !== undefined) check(typeof g.clearView === 'boolean', 'atoms clearView must be a boolean');
  if (g.axis !== undefined) {
    validateCurveNodes(g.axis, 'atoms axis');
    check(g.instances === undefined, 'atoms axis/centerline cannot be combined with instances');
  }
  if (g.warpRigid !== undefined) check(g.warpRigid === 'group' || g.warpRigid === 'subunit', "atoms warpRigid must be 'group' or 'subunit'");
  if (g.seat !== undefined) validateSeat(g.seat, g as { axis?: number[]; warpRigid?: string });
  if (g.vacate !== undefined) validateSeat(g.vacate, g as { axis?: number[] }, 'vacate');
  if (g.handoffs !== undefined) validateHandoffs(g.handoffs);
  if (g.centerline !== undefined) { check(g.axis !== undefined, 'atoms centerline requires an axis'); validateCurveNodes(g.centerline, 'atoms centerline'); check(g.centerline.length === g.axis!.length, 'atoms centerline must have as many nodes as its axis'); }
}
/** One weight in [0, 1] per axis node: `seat` (rigid-unit atoms) or `vacate`. */
export function validateSeat(v: unknown, g: { axis?: number[]; warpRigid?: string }, key: 'seat' | 'vacate' = 'seat'): asserts v is number[] {
  check(g.axis !== undefined && (key === 'vacate' || g.warpRigid !== undefined), key === 'seat' ? 'atoms seat requires an axis and warpRigid' : 'atoms vacate requires an axis');
  check(Array.isArray(v) && v.length === g.axis!.length / 3 && v.every(x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1), `atoms ${key} must be one weight in [0, 1] per axis node`);
}
/** Hand-off metadata: ≤ 64 entries naming the carrying element, strand and base-pair ranges. */
export function validateHandoffs(v: unknown): void {
  const int = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1e6;
  check(Array.isArray(v) && v.length <= 64 && v.every(h => {
    if (!h || typeof h !== 'object') return false;
    const e = h as Record<string, unknown>, st = e.stretches as Record<string, unknown>[] | undefined;
    return Object.keys(e).every(k => ['element', 'strand', 'from', 'to', 'first', 'last', 'stretches'].includes(k)) && typeof e.element === 'string' && e.element.length > 0 && e.element.length <= 128
      && (e.strand === 1 || e.strand === 2) && [e.from, e.to, e.first, e.last].every(int) && (e.from as number) <= (e.to as number) && (e.first as number) <= (e.last as number)
      && (st === undefined || (Array.isArray(st) && st.length <= 4 && st.every(x => x && typeof x === 'object' && int(x.from) && int(x.to) && (x.from as number) <= (x.to as number) && typeof x.factor === 'number' && x.factor > 0.2 && x.factor < 5)));
  }), 'atoms handoffs must be ≤ 64 { element, strand (1|2), from, to, first, last, stretches? } entries');
}
/** 2–512 packed xyz nodes (Å) within ±1,000,000. */
export function validateCurveNodes(v: unknown, label: string): asserts v is number[] {
  check(Array.isArray(v) && v.length >= 6 && v.length % 3 === 0 && v.length <= 512 * 3 && v.every(x => num(x, -1e6, 1e6)), `${label} must be 2–512 packed [x, y, z] nodes in Å`);
}
export function validateTextGlow(g: Geometry): void {
  if (g.glow === undefined) return;
  check(g.kind === 'text' || g.kind === 'latex', 'glow requires text or LaTeX');
  if (typeof g.glow === 'boolean') return;
  const glow = g.glow as unknown as Record<string, unknown>;
  check(plain(glow), 'glow must be true or { color, opacity, radius }'); keys(glow, ['color', 'opacity', 'radius'], 'glow');
  if (glow.color !== undefined) token(glow.color, 'glow color');
  check(glow.opacity === undefined || num(glow.opacity, 0, 1), 'glow opacity must be 0–1');
  check(glow.radius === undefined || num(glow.radius, 0.05, 2), 'glow radius must be 0.05–2 font sizes');
}
/** Resolved camera path: complete keys with strictly increasing `at` from 0 to 1. */
export function validateCameraPath(path: CameraPathKey[], end: Record<string, unknown>): void {
  check(Array.isArray(path) && path.length >= 2 && path.length <= 65, 'camera.path requires 2–65 resolved keys');
  path.forEach((key, i) => {
    check(plain(key), 'Invalid camera.path key'); keys(key as Record<string, unknown>, ['target', 'yaw', 'pitch', 'distance', 'height', 'perspective', 'at'], 'camera.path key');
    check(Array.isArray(key.target) && key.target.length === 3 && key.target.every(v => num(v, -1e6, 1e6)), 'camera.path target must be [x, y, z]');
    check(num(key.yaw, -1e6, 1e6) && num(key.pitch, -1e6, 1e6) && num(key.distance, 1e-6, 1e6) && num(key.height, 1e-6, 1e6) && num(key.perspective, 0, 1), 'camera.path keys need finite yaw/pitch, positive distance/height and perspective 0–1');
    check(num(key.at, 0, 1) && (i === 0 ? key.at === 0 : key.at! > path[i - 1].at!) && (i < path.length - 1 || key.at === 1), 'camera.path `at` must increase strictly from 0 to 1');
  });
  const last = path.at(-1)!;
  check(['yaw', 'pitch', 'distance', 'height', 'perspective'].every(k => end[k] === (last as Record<string, unknown>)[k]) && JSON.stringify(end.target) === JSON.stringify(last.target), 'camera.path end state must match its final key');
}
