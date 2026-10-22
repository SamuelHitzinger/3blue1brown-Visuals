/**
 * `helical-assembly`: subunits placed along a (possibly curved) axis with a
 * per-subunit rise, twist and radial offset — filaments of any helical
 * symmetry. `progress.assembled` ∈ [0, count] is fractional: subunits whose
 * arrival window has passed sit in place, the arriving one(s) travel a smooth
 * curved path from outside, turn into place, overshoot slightly and settle;
 * not-yet-arrived subunits have zero radius at their start pose (no popping:
 * radii grow from zero over the first 15% of each arrival).
 *
 * Subunit source: blob params (default), or an engine-resolved asset buffer
 * passed as the optional second argument (contract extension, see report).
 * Groups: subunit i, local group g → i·4096 + (g mod 4096).
 */
import { MAX_GENERATED_ATOMS, type AtomBuffer, type AtomDeformer, type AtomDependencies, type AtomValidationContext } from './contract.js';
import { checkKeys, checkNumber, checkPoints, checkVec3, checkEnum, computeBounds, generatorIdentity, isRecord, jitterColor, toRgb, validateColor, type ColorInput } from './buffer.js';
import { buildAtomLods, DEFAULT_LOD_LEVELS } from './lod.js';
import { checkAtomBudget, countBlobAtoms, generateBlob, validateBlobParams, type BlobParams } from './blob.js';
import { createMolecularKit, type KVec3, type Pose } from './kit.js';
import type { Vec3Tuple } from './contract.js';

export const HELICAL_ASSEMBLY_VERSION = 1;
const kit = createMolecularKit();

export interface HelicalAssemblyParams {
  /** Subunit: blob params (default { radius: 22 }), or { asset } resolved by the engine. */
  subunit?: { blob?: BlobParams; asset?: string; chains?: string[] };
  /** Number of subunit sites (1–2000, default 24). */
  count?: number;
  /** Axial rise per subunit, Å (default 25). */
  rise?: number;
  /** Twist per subunit, degrees (default 60). */
  twist?: number;
  /** Radial offset of subunit centres from the axis, Å (default 30). */
  radius?: number;
  /** Axis control points in Å (default: straight along +x, centred). */
  axis?: Vec3Tuple[];
  curve?: 'catmull-rom' | 'polyline';
  /** Extra subunit orientation (Euler degrees, subunit frame: x radial, z along axis). */
  subunitRotation?: Vec3Tuple;
  phase?: number;
  /** Start distance of arriving subunits, Å (default 3.5 × subunit radius). */
  approachDistance?: number;
  /** Settle overshoot toward the axis, Å (default 1.5). */
  overshoot?: number;
  /** How many subunits may be in flight at once (1–8, default 1.6). */
  arrivalSpan?: number;
  /** Colors cycled per subunit (recolors subunit atoms, preserving shading). */
  palette?: ColorInput[];
  seed?: number;
  progress?: { assembled?: number };
}
export const HELICAL_ASSEMBLY_PARAM_KEYS = ['subunit', 'count', 'rise', 'twist', 'radius', 'axis', 'curve', 'subunitRotation', 'phase', 'approachDistance', 'overshoot', 'arrivalSpan', 'palette', 'seed', 'progress'] as const;

export function validateHelicalAssemblyParams(params: unknown, context?: AtomValidationContext): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('helical-assembly params must be an object');
  checkKeys(params, HELICAL_ASSEMBLY_PARAM_KEYS, 'helical-assembly');
  checkNumber(params.count, 'helical-assembly.count', 1, 2000, true);
  checkNumber(params.rise, 'helical-assembly.rise', 0.5, 200);
  checkNumber(params.twist, 'helical-assembly.twist', -360, 360);
  checkNumber(params.radius, 'helical-assembly.radius', 0, 500);
  checkPoints(params.axis, 'helical-assembly.axis', 2, 512);
  checkEnum(params.curve, 'helical-assembly.curve', ['catmull-rom', 'polyline']);
  checkVec3(params.subunitRotation, 'helical-assembly.subunitRotation', 3600);
  checkNumber(params.phase, 'helical-assembly.phase', -36000, 36000);
  checkNumber(params.approachDistance, 'helical-assembly.approachDistance', 0, 2000);
  checkNumber(params.overshoot, 'helical-assembly.overshoot', 0, 20);
  checkNumber(params.arrivalSpan, 'helical-assembly.arrivalSpan', 1, 8);
  checkNumber(params.seed, 'helical-assembly.seed', 0, 2 ** 32 - 1, true);
  if (params.palette !== undefined) {
    if (!Array.isArray(params.palette) || !params.palette.length || params.palette.length > 16) throw new Error('helical-assembly.palette must list 1–16 colors');
    params.palette.forEach((c, i) => validateColor(c, `helical-assembly.palette[${i}]`));
  }
  if (params.subunit !== undefined) {
    const s = params.subunit;
    if (!isRecord(s)) throw new Error('helical-assembly.subunit must be an object');
    checkKeys(s, ['blob', 'asset', 'chains'], 'helical-assembly.subunit');
    if (s.blob !== undefined && s.asset !== undefined) throw new Error('helical-assembly.subunit takes either blob or asset');
    validateBlobParams(s.blob, 'helical-assembly.subunit.blob', false);
    if (s.asset !== undefined && (typeof s.asset !== 'string' || !s.asset)) throw new Error('helical-assembly.subunit.asset must be an asset id');
    if (s.chains !== undefined && (s.asset === undefined || !Array.isArray(s.chains) || !s.chains.length || s.chains.length > 4096 || s.chains.some(c => typeof c !== 'string'))) throw new Error('helical-assembly.subunit.chains must be 1–4096 chain IDs of an asset subunit');
  }
  if (params.progress !== undefined) {
    if (!isRecord(params.progress)) throw new Error('helical-assembly.progress must be an object');
    checkKeys(params.progress, ['assembled'], 'helical-assembly.progress');
    checkNumber(params.progress.assembled, 'helical-assembly.progress.assembled', 0, (params.count as number | undefined) ?? 24);
  }
  // Host budget: subunit atoms × sites, before the subunit or the assembly is allocated.
  const p = params as HelicalAssemblyParams, count = p.count ?? 24;
  if (p.subunit?.asset !== undefined) {
    const atoms = context?.atomsCount?.(p.subunit.asset, p.subunit.chains);
    if (atoms !== undefined) checkAtomBudget(atoms * count, 'helical-assembly');
  } else checkAtomBudget(countBlobAtoms(subunitBlob(p)) * count, 'helical-assembly');
}
const subunitBlob = (params: HelicalAssemblyParams): BlobParams => ({ radius: 22, seed: params.seed ?? 1, ...(params.subunit?.blob ?? {}), lods: false });

/** Arrival fraction of subunit i at assembled value a (count N, span s). */
export function arrivalFraction(a: number, i: number, N: number, span: number): number {
  const s = Math.min(span, N);
  const start = N > 1 ? i * (N - s) / (N - 1) : 0;
  const f = (a - start) / s;
  return f >= 1 - 1e-9 ? 1 : f <= 1e-9 ? 0 : f;
}

export interface HelicalAssemblyGeometry { buffer: AtomBuffer; deformer: AtomDeformer; poses: Pose[] }

export function buildHelicalAssembly(params: HelicalAssemblyParams = {}, resolved?: { subunit?: AtomBuffer }): HelicalAssemblyGeometry {
  validateHelicalAssemblyParams(params);
  const N = params.count ?? 24, seed = params.seed ?? 1;
  let sub: AtomBuffer;
  if (params.subunit?.asset) {
    if (!resolved?.subunit) throw new Error('helical-assembly with an asset subunit needs the engine to resolve it (second argument)');
    sub = resolved.subunit;
  } else sub = generateBlob(subunitBlob(params));
  const s = sub.count;
  if (s * N > MAX_GENERATED_ATOMS) throw new Error(`helical-assembly: ${s * N} atoms exceeds the ${MAX_GENERATED_ATOMS} limit`);
  // Centre the subunit on its centroid; measure its bounding radius.
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < s; i++) { cx += sub.positions[3 * i]; cy += sub.positions[3 * i + 1]; cz += sub.positions[3 * i + 2]; }
  cx /= s || 1; cy /= s || 1; cz /= s || 1;
  const local = new Float32Array(3 * s); let subRadius = 0;
  for (let i = 0; i < s; i++) {
    local[3 * i] = sub.positions[3 * i] - cx; local[3 * i + 1] = sub.positions[3 * i + 1] - cy; local[3 * i + 2] = sub.positions[3 * i + 2] - cz;
    subRadius = Math.max(subRadius, Math.hypot(local[3 * i], local[3 * i + 1], local[3 * i + 2]) + sub.radii[i]);
  }
  const rise = params.rise ?? 25;
  const axis = (params.axis as KVec3[] | undefined) ?? [[-rise * (N - 1) / 2, 0, 0], [rise * (N - 1) / 2 + 1e-3, 0, 0]] as KVec3[];
  const poses = kit.helicalPoses({ axis, curve: params.curve, count: N, rise, twist: params.twist ?? 60, radius: params.radius ?? 30, subunitRotation: params.subunitRotation, phase: params.phase });
  const axisCurve = kit.polyline(axis, params.curve ?? 'catmull-rom');
  const axisFrames = kit.frames(axisCurve, N, rise, 0);
  const approach = params.approachDistance ?? 3.5 * subRadius, overshoot = params.overshoot ?? 1.5, span = params.arrivalSpan ?? 1.6;
  const total = s * N;
  const positions = new Float32Array(3 * total), radii = new Float32Array(total), colors = new Uint8Array(4 * total), groups = new Uint32Array(total);
  // Static attributes.
  const palette = params.palette?.map((c, i) => toRgb(c, `palette[${i}]`));
  let meanLuma = 0;
  for (let i = 0; i < s; i++) meanLuma += 0.3 * sub.colors[4 * i] + 0.59 * sub.colors[4 * i + 1] + 0.11 * sub.colors[4 * i + 2];
  meanLuma = meanLuma / (s || 1) || 1;
  for (let u = 0; u < N; u++) {
    const tint = palette?.[u % palette.length];
    for (let i = 0; i < s; i++) {
      const w = u * s + i;
      groups[w] = u * 4096 + (sub.groups[i] % 4096);
      if (tint) {
        const f = (0.3 * sub.colors[4 * i] + 0.59 * sub.colors[4 * i + 1] + 0.11 * sub.colors[4 * i + 2]) / meanLuma;
        colors[4 * w] = Math.min(255, Math.round(tint[0] * f)); colors[4 * w + 1] = Math.min(255, Math.round(tint[1] * f)); colors[4 * w + 2] = Math.min(255, Math.round(tint[2] * f));
      } else { colors[4 * w] = sub.colors[4 * i]; colors[4 * w + 1] = sub.colors[4 * i + 1]; colors[4 * w + 2] = sub.colors[4 * i + 2]; }
      colors[4 * w + 3] = 255;
    }
  }
  const tangents: KVec3[] = poses.map((_, u) => [axisFrames.tangent[3 * u], axisFrames.tangent[3 * u + 1], axisFrames.tangent[3 * u + 2]]);
  const poseAt = (u: number, f: number): { pose: Pose; radiusScale: number } => f >= 1 ? { pose: poses[u], radiusScale: 1 }
    : { pose: kit.arrivalPose(poses[u], f, { distance: approach, overshoot, seed: seed * 7919 + u, axisTangent: tangents[u] }), radiusScale: kit.smooth(f / 0.15) };
  const writeSubunit = (u: number, f: number, outP: Float32Array, outR: Float32Array) => {
    const { pose, radiusScale } = poseAt(u, f);
    const [x, y, z, w] = pose.rotation, p = pose.position;
    const m00 = 1 - 2 * (y * y + z * z), m10 = 2 * (x * y + z * w), m20 = 2 * (x * z - y * w), m01 = 2 * (x * y - z * w), m11 = 1 - 2 * (x * x + z * z), m21 = 2 * (y * z + x * w), m02 = 2 * (x * z + y * w), m12 = 2 * (y * z - x * w), m22 = 1 - 2 * (x * x + y * y);
    for (let i = 0; i < s; i++) {
      const lx = local[3 * i], ly = local[3 * i + 1], lz = local[3 * i + 2], o = 3 * (u * s + i);
      outP[o] = p[0] + m00 * lx + m01 * ly + m02 * lz; outP[o + 1] = p[1] + m10 * lx + m11 * ly + m12 * lz; outP[o + 2] = p[2] + m20 * lx + m21 * ly + m22 * lz;
      outR[u * s + i] = sub.radii[i] * radiusScale;
    }
  };
  const fractions = (a: number) => Float64Array.from({ length: N }, (_, u) => arrivalFraction(a, u, N, span));
  const assembled = Math.max(0, Math.min(N, params.progress?.assembled ?? N));
  const current = fractions(assembled);
  for (let u = 0; u < N; u++) writeSubunit(u, current[u], positions, radii);
  // Conservative bounds: every subunit at rest plus the approach envelope.
  const restP = new Float32Array(3 * total), restR = new Float32Array(total);
  for (let u = 0; u < N; u++) writeSubunit(u, 1, restP, restR);
  const rb = computeBounds(restP, restR, total), pad = approach * 1.25 + overshoot;
  const bounds = { min: [rb.min[0] - pad, rb.min[1] - pad, rb.min[2] - pad] as Vec3Tuple, max: [rb.max[0] + pad, rb.max[1] + pad, rb.max[2] + pad] as Vec3Tuple };
  const buffer: AtomBuffer = { count: total, positions, radii, colors, groups, bounds, identity: generatorIdentity('helical-assembly', HELICAL_ASSEMBLY_VERSION, { params, subunit: resolved?.subunit?.identity }) };
  let last = current;
  const clampAssembled = (progress: Readonly<Record<string, number>>) => Math.max(0, Math.min(N, progress.assembled ?? N));
  const deformer: AtomDeformer = {
    base: buffer,
    baseProgress: { assembled },
    // Arrays hold the state for `previous` (base when undefined); only subunits whose arrival differs
    // are rewritten. Without `previous`, the deformer tracks the last state it wrote itself.
    update(progress, outP, outR, previous) {
      const before = previous ? fractions(clampAssembled(previous)) : last;
      const next = fractions(clampAssembled(progress));
      for (let u = 0; u < N; u++) if (next[u] !== before[u]) writeSubunit(u, next[u], outP, outR);
      last = next;
    },
  };
  return { buffer, deformer, poses };
}

export function generateHelicalAssembly(params: HelicalAssemblyParams = {}, resolved?: { subunit?: AtomBuffer }): AtomBuffer { return buildHelicalAssembly(params, resolved).buffer; }
export function createHelicalAssemblyDeformer(params: HelicalAssemblyParams = {}, resolved?: { subunit?: AtomBuffer }): AtomDeformer { return buildHelicalAssembly(params, resolved).deformer; }

/**
 * `subunit`: one helical-assembly subunit on its own, centred exactly as the assembly centres it (on the
 * centroid of the selected atoms), so instancing it at `kit.helicalPoses` reproduces an assembled filament.
 * Long static tracks use this with instances; a short `helical-assembly` shows growth where it matters.
 * `chainColors` tints an asset subunit per chain (e.g. α/β tubulin); `color` tints it whole.
 */
export const SUBUNIT_VERSION = 1;
export const SUBUNIT_PARAM_KEYS = ['subunit', 'chainColors', 'color', 'valueJitter', 'seed', 'lods'] as const;
export interface SubunitParams { subunit?: HelicalAssemblyParams['subunit']; chainColors?: Record<string, ColorInput>; color?: ColorInput; valueJitter?: number; seed?: number; lods?: number[] | false }
const SUBUNIT_CHAIN_PALETTE = ['#4f9fe0', '#46b8b0', '#7b5ccf', '#e8792b', '#c95fae', '#f2b632'];

export function validateSubunitParams(params: unknown, context?: AtomValidationContext): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('subunit params must be an object');
  checkKeys(params, SUBUNIT_PARAM_KEYS, 'subunit');
  validateHelicalAssemblyParams({ ...(params.subunit !== undefined ? { subunit: params.subunit } : {}), ...(params.seed !== undefined ? { seed: params.seed } : {}), count: 1 }, context);
  validateColor(params.color, 'subunit.color');
  checkNumber(params.valueJitter, 'subunit.valueJitter', 0, 0.3);
  if (params.chainColors !== undefined) {
    if (!isRecord(params.chainColors) || (params.subunit as { asset?: string } | undefined)?.asset === undefined) throw new Error('subunit.chainColors maps chain IDs of an asset subunit to colors');
    for (const [chain, c] of Object.entries(params.chainColors)) validateColor(c, `subunit.chainColors.${chain}`);
  }
  if (params.lods !== undefined && params.lods !== false && (!Array.isArray(params.lods) || params.lods.length > 6 || params.lods.some(f => typeof f !== 'number' || !(f > 0 && f < 1)))) throw new Error('subunit.lods must be false or ≤ 6 fractions in (0, 1)');
}

export function generateSubunit(params: SubunitParams = {}, deps?: AtomDependencies): AtomBuffer {
  validateSubunitParams(params);
  const asset = params.subunit?.asset;
  if (asset !== undefined && !deps) throw new Error(`subunit asset ${asset} needs an engine-resolved atoms dependency`);
  const sub = asset !== undefined ? deps!.atoms(asset, params.subunit?.chains) : generateBlob(subunitBlob(params as HelicalAssemblyParams));
  const n = sub.count;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += sub.positions[3 * i]; cy += sub.positions[3 * i + 1]; cz += sub.positions[3 * i + 2]; }
  cx /= n || 1; cy /= n || 1; cz /= n || 1;
  const positions = new Float32Array(3 * n), colors = new Uint8Array(sub.colors), radii = new Float32Array(sub.radii), groups = new Uint32Array(sub.groups);
  for (let i = 0; i < n; i++) { positions[3 * i] = sub.positions[3 * i] - cx; positions[3 * i + 1] = sub.positions[3 * i + 1] - cy; positions[3 * i + 2] = sub.positions[3 * i + 2] - cz; }
  // Asset atoms arrive uncoloured: tint per chain (or whole), with a little per-atom value variation.
  const chainOf = (sub as { chains?: Uint16Array }).chains, chainIds = (sub as { chainIds?: string[] }).chainIds;
  if (asset !== undefined || params.color !== undefined) {
    const jitter = params.valueJitter ?? 0.1, tmp: [number, number, number] = [0, 0, 0], whole = params.color !== undefined ? toRgb(params.color) : undefined;
    const tints = (chainIds ?? []).map((id, k) => toRgb(params.chainColors?.[id] ?? SUBUNIT_CHAIN_PALETTE[k % SUBUNIT_CHAIN_PALETTE.length]));
    for (let i = 0; i < n; i++) {
      const base = whole ?? tints[chainOf?.[i] ?? 0] ?? toRgb(SUBUNIT_CHAIN_PALETTE[0]);
      jitterColor(base, jitter, i * 2654435761, params.seed ?? 1, tmp);
      colors[4 * i] = tmp[0]; colors[4 * i + 1] = tmp[1]; colors[4 * i + 2] = tmp[2]; colors[4 * i + 3] = 255;
    }
  }
  const lods = params.lods === false ? undefined : buildAtomLods({ count: n, positions, radii, colors }, params.lods ?? DEFAULT_LOD_LEVELS);
  return { count: n, positions, radii, colors, groups, bounds: computeBounds(positions, radii, n), identity: generatorIdentity('subunit', SUBUNIT_VERSION, { params, subunit: asset !== undefined ? sub.identity : undefined }), ...(lods?.length ? { lods } : {}) };
}
