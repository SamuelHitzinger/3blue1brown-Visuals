/**
 * `blob`: procedural, protein-like atomic clusters for anonymous background
 * species and placeholders (never named protagonists).
 *
 * Shape: union of 1–8 seeded ellipsoidal domains with smooth value-noise
 * lumps. Packing: a jittered cubic lattice at protein heavy-atom density
 * (~17 Å³ per atom), filled solid (no hollow interior). Element mix follows
 * typical protein heavy-atom composition (C 62%, N 17%, O 20%, S 1%).
 */
import { ELEMENT, MAX_GENERATED_ATOMS, type AtomBuffer } from './contract.js';
import { AtomBuilder, canonicalJson, checkKeys, checkNumber, checkVec3, generatorIdentity, hash01, isRecord, jitterColor, radiusOf, rng, toRgb, validateColor, valueNoise, type ColorInput, type RGB } from './buffer.js';
import { buildAtomLods, DEFAULT_LOD_LEVELS } from './lod.js';

export const BLOB_VERSION = 1;
export const ATOM_VOLUME = 17.2; // Å³ per heavy atom in folded proteins

export interface BlobParams {
  seed?: number;
  /** Approximate overall radius in Å (6–150, default 25). Ignored if `atoms` is set. */
  radius?: number;
  /** Approximate heavy-atom count (40–120000). */
  atoms?: number;
  /** Explicit overall ellipsoid semi-axes in Å (overrides radius/elongation). */
  radii?: [number, number, number];
  /** 1–8 lumpy domains (default: seeded 1–3). */
  domains?: number;
  /** Long/short axis ratio, 1–4 (default 1.25). */
  elongation?: number;
  /** Surface roughness 0–1 (default 0.5). */
  lumpiness?: number;
  color?: ColorInput;
  /** Optional per-domain colors (cycled). */
  domainColors?: ColorInput[];
  /** 0–0.3 per-atom brightness variation (default 0.1). */
  valueJitter?: number;
  /** LOD fractions, or false for none (default [0.15, 0.05, 0.005]). */
  lods?: number[] | false;
}
export const BLOB_PARAM_KEYS = ['seed', 'radius', 'atoms', 'radii', 'domains', 'elongation', 'lumpiness', 'color', 'domainColors', 'valueJitter', 'lods'] as const;

export function validateBlobParams(params: unknown, label = 'blob', budget = true): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error(`${label} params must be an object`);
  checkKeys(params, BLOB_PARAM_KEYS, label);
  checkNumber(params.seed, `${label}.seed`, 0, 2 ** 32 - 1, true);
  checkNumber(params.radius, `${label}.radius`, 6, 150);
  checkNumber(params.atoms, `${label}.atoms`, 40, 120000, true);
  checkVec3(params.radii, `${label}.radii`, 200);
  if (params.radii && (params.radii as number[]).some(v => v < 4)) throw new Error(`${label}.radii must each be ≥ 4 Å`);
  checkNumber(params.domains, `${label}.domains`, 1, 8, true);
  checkNumber(params.elongation, `${label}.elongation`, 1, 4);
  checkNumber(params.lumpiness, `${label}.lumpiness`, 0, 1);
  checkNumber(params.valueJitter, `${label}.valueJitter`, 0, 0.3);
  validateColor(params.color, `${label}.color`);
  if (params.domainColors !== undefined) {
    if (!Array.isArray(params.domainColors) || params.domainColors.length > 8) throw new Error(`${label}.domainColors must be an array of ≤ 8 colors`);
    params.domainColors.forEach((c, i) => validateColor(c, `${label}.domainColors[${i}]`));
  }
  if (params.lods !== undefined && params.lods !== false) {
    if (!Array.isArray(params.lods) || params.lods.length > 6 || params.lods.some(f => typeof f !== 'number' || !(f > 0 && f < 1))) throw new Error(`${label}.lods must be false or ≤ 6 fractions in (0, 1)`);
  }
  // Exact host atom budget (memoized count pass, nothing allocated). Callers that merge
  // defaults into these params (filament subunits) check the merged blob themselves.
  if (budget) checkAtomBudget(countBlobAtoms(params as BlobParams), label);
}
/** Reject a generated structure whose atom count exceeds the per-buffer host budget. */
export function checkAtomBudget(atoms: number, label: string): void {
  if (atoms > MAX_GENERATED_ATOMS) throw new Error(`${label}: ${atoms.toLocaleString('en-US')} atoms exceeds the ${MAX_GENERATED_ATOMS.toLocaleString('en-US')} atom budget; use a smaller size or fewer parts`);
}

interface Domain { c: [number, number, number]; inv: [number, number, number]; rot: number[]; color: RGB }

/** Fill a blob into `out`, transformed by an optional placement callback. Returns the atom count added. */
export function fillBlob(out: AtomBuilder, params: BlobParams, groupBase = 0, place?: (p: [number, number, number]) => [number, number, number]): number {
  const blob = blobFiller(params);
  // Reserve the exact count first: AtomBuilder rejects over-budget blobs before allocating.
  out.reserve(blob.count);
  return blob.fill(out, groupBase, place);
}
/** Exact atom count of a blob without allocating atoms (memoized). Throws when the fill lattice exceeds its budget. */
export function countBlobAtoms(params: BlobParams): number { return blobFiller(params).count; }

function blobFiller(params: BlobParams): { count: number; fill: (out: AtomBuilder, groupBase: number, place?: (p: [number, number, number]) => [number, number, number]) => number } {
  const seed = params.seed ?? 1;
  const random = rng(seed * 7919 + 13);
  const lump = params.lumpiness ?? 0.5, jitterAmount = params.valueJitter ?? 0.1;
  const base = toRgb(params.color ?? '#9aa7b8');
  const elong = params.elongation ?? 1.25;
  const domainCount = params.domains ?? 1 + Math.floor(random() * 3);
  const zFactor = 0.9 + 0.2 * random();
  const shape = (r: number): [number, number, number] => params.radii ? [...params.radii] as [number, number, number] : [r * elong ** (2 / 3), r * elong ** (-1 / 3), r * elong ** (-1 / 3) * zFactor];
  // Domain layout in unit space (scaled by overall radii later).
  const layout: { c: [number, number, number]; a: [number, number, number]; angle: [number, number, number] }[] = [];
  for (let d = 0; d < domainCount; d++) {
    if (d === 0) { layout.push({ c: [0, 0, 0], a: domainCount === 1 ? [1, 1, 1] : [0.78, 0.8, 0.8], angle: [0, 0, 0] }); continue; }
    const th = random() * Math.PI * 2, ph = Math.acos(random() * 2 - 1), dist = 0.38 + random() * 0.22;
    const size = 0.5 + random() * 0.22;
    layout.push({ c: [Math.sin(ph) * Math.cos(th) * dist, Math.sin(ph) * Math.sin(th) * dist, Math.cos(ph) * dist], a: [size * (1 + random() * 0.3), size, size * (0.85 + random() * 0.2)], angle: [random() * 6.28, random() * 6.28, random() * 6.28] });
  }
  const domainColors = params.domainColors?.map((c, i) => toRgb(c, `domainColors[${i}]`));
  const build = (R: [number, number, number], target: AtomBuilder | null, groupBase = 0, place?: (p: [number, number, number]) => [number, number, number]): number => {
    const grain = params.atoms === undefined ? blobGrain(R) : 1;
    const domains: Domain[] = layout.map((l, d) => {
      const [ax, ay, az] = l.angle, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
      // Rows of R = Rz·Ry·Rx (inverse applied as transpose).
      const rot = [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
      const shade = domainColors ? domainColors[d % domainColors.length] : (() => { const f = d === 0 ? 1 : 0.9 + 0.2 * hash01(seed, d, 5); return [base[0] * f, base[1] * f, base[2] * f] as RGB; })();
      return { c: [l.c[0] * R[0], l.c[1] * R[1], l.c[2] * R[2]], inv: [1 / (l.a[0] * R[0]), 1 / (l.a[1] * R[1]), 1 / (l.a[2] * R[2])], rot, color: shade };
    });
    const spacing = Math.cbrt(ATOM_VOLUME) * grain, extent = Math.max(R[0], R[1], R[2]) * 1.35 + 4;
    const steps = Math.ceil(extent / spacing);
    const groupIds = new Map<number, number>();
    const tmp: RGB = [0, 0, 0];
    const noiseScale = 1 / 7.5;
    let added = 0;
    for (let k = -steps; k <= steps; k++) for (let j = -steps; j <= steps; j++) for (let i = -steps; i <= steps; i++) {
      const h1 = hash01(i, j, k, seed), h2 = hash01(j, k, i, seed + 1), h3 = hash01(k, i, j, seed + 2);
      const x = (i + (h1 - 0.5) * 0.7) * spacing, y = (j + (h2 - 0.5) * 0.7) * spacing, z = (k + (h3 - 0.5) * 0.7) * spacing;
      let best = -Infinity, which = 0;
      for (let d = 0; d < domains.length; d++) {
        const D = domains[d], px = x - D.c[0], py = y - D.c[1], pz = z - D.c[2], r = D.rot;
        const lx = (r[0] * px + r[3] * py + r[6] * pz) * D.inv[0], ly = (r[1] * px + r[4] * py + r[7] * pz) * D.inv[1], lz = (r[2] * px + r[5] * py + r[8] * pz) * D.inv[2];
        const f = 1 - Math.sqrt(lx * lx + ly * ly + lz * lz);
        if (f > best) { best = f; which = d; }
      }
      if (best < -0.4) continue;
      const surface = best + lump * 0.22 * (valueNoise(x * noiseScale, y * noiseScale, z * noiseScale, seed) + 0.5 * valueNoise(x * noiseScale * 2.1, y * noiseScale * 2.1, z * noiseScale * 2.1, seed + 9));
      if (surface < 0) continue;
      added++;
      if (!target) continue;
      const e = hash01(i, j, k, seed + 3), element = e < 0.62 ? ELEMENT.C : e < 0.79 ? ELEMENT.N : e < 0.99 ? ELEMENT.O : ELEMENT.S;
      const groupKey = (Math.floor(x / 5) + 512) + 1024 * ((Math.floor(y / 5) + 512) + 1024 * (Math.floor(z / 5) + 512));
      let group = groupIds.get(groupKey); if (group === undefined) { group = groupIds.size; groupIds.set(groupKey, group); }
      const tint = element === ELEMENT.O ? 0.94 : element === ELEMENT.N ? 0.97 : element === ELEMENT.S ? 1.08 : 1;
      const c = domains[which].color;
      jitterColor([c[0] * tint, c[1] * tint, c[2] * tint], jitterAmount, (i * 73856093) ^ (j * 19349663) ^ (k * 83492791), seed, tmp);
      const p: [number, number, number] = place ? place([x, y, z]) : [x, y, z];
      target.push(p[0], p[1], p[2], radiusOf(element) * grain, tmp[0], tmp[1], tmp[2], groupBase + group);
    }
    return added;
  };
  const plan = blobPlan(params, domainCount, shape, R => build(R, null));
  return { count: plan.count, fill: (out, groupBase, place) => build(plan.R, out, groupBase, place) };
}

/** Host work/memory guards for one blob: the jittered fill lattice and the generated atom count. */
export const BLOB_LIMITS = Object.freeze({ latticePoints: 8_000_000, fineAtoms: 40_000 });
/**
 * Large anonymous blobs (sized by radius) coarsen into proportionally larger beads above ~40k atoms: the
 * silhouette and surface texture are preserved at the distances where such blobs appear, at bounded cost.
 */
const blobGrain = (R: [number, number, number]) => Math.max(1, Math.cbrt(4 / 3 * Math.PI * R[0] * R[1] * R[2] / ATOM_VOLUME / BLOB_LIMITS.fineAtoms));
const planCache = new Map<string, { R: [number, number, number]; count: number }>();
/** Overall semi-axes and exact atom count, memoized by the shape-defining params (colors excluded). */
function blobPlan(params: BlobParams, domainCount: number, shape: (r: number) => [number, number, number], count: (R: [number, number, number]) => number): { R: [number, number, number]; count: number } {
  const key = canonicalJson({ seed: params.seed ?? 1, radius: params.radius, atoms: params.atoms, radii: params.radii, domains: params.domains, elongation: params.elongation, lumpiness: params.lumpiness });
  const cached = planCache.get(key);
  if (cached) { planCache.delete(key); planCache.set(key, cached); return cached; }
  const guarded = (R: [number, number, number]) => {
    const steps = Math.ceil((Math.max(R[0], R[1], R[2]) * 1.35 + 4) / (Math.cbrt(ATOM_VOLUME) * (params.atoms === undefined ? blobGrain(R) : 1))), points = (2 * steps + 1) ** 3;
    if (points > BLOB_LIMITS.latticePoints) throw new Error(`blob: a ${Math.round(Math.max(...R))} Å semi-axis exceeds the fill budget; use a smaller radius, radii or elongation`);
    return count(R);
  };
  let R = shape(params.radius ?? 25);
  if (params.atoms !== undefined && !params.radii) {
    // Two secant refinements of the radius toward the requested atom count.
    let r = Math.cbrt(3 * params.atoms * ATOM_VOLUME / (4 * Math.PI) / (domainCount > 1 ? 0.8 : 0.95));
    for (let iteration = 0; iteration < 3; iteration++) {
      R = shape(r); const got = guarded(R);
      if (!got) { r *= 1.5; continue; }
      const ratio = params.atoms / got; if (Math.abs(ratio - 1) < 0.03) break;
      r *= Math.cbrt(ratio);
    }
    R = shape(r);
  }
  const plan = { R, count: guarded(R) };
  planCache.set(key, plan);
  if (planCache.size > 512) planCache.delete(planCache.keys().next().value!);
  return plan;
}

export function generateBlob(params: BlobParams = {}): AtomBuffer {
  validateBlobParams(params);
  const out = new AtomBuilder(4096);
  fillBlob(out, params);
  const identity = generatorIdentity('blob', BLOB_VERSION, params);
  const lods = params.lods === false ? undefined : buildAtomLods(out, params.lods ?? DEFAULT_LOD_LEVELS);
  return out.finish(identity, lods);
}
