/**
 * `membrane`: lipid bilayers as headgroup beads, for vesicles, organelles and cell membranes.
 *
 * Shape: a sphere (two concentric leaflets) or a flat sheet in the XZ plane (normal +Y). Beads sit on a
 * jittered quasi-uniform lattice (Fibonacci sphere / hexagonal sheet) with smooth low-frequency undulation,
 * so the surface reads as a soft, slightly irregular membrane rather than a smooth primitive. Spacing is
 * ~8.5 Å (one headgroup) and coarsens with area so any body stays within a fixed bead budget; once beads
 * are coarser than the bilayer is thick, only the outer leaflet is built (the inner one cannot be seen).
 */
import type { AtomBuffer } from './contract.js';
import { AtomBuilder, checkEnum, checkKeys, checkNumber, checkVec3, generatorIdentity, hash01, isRecord, jitterColor, toRgb, validateColor, valueNoise, type ColorInput, type RGB } from './buffer.js';
import { buildAtomLods, DEFAULT_LOD_LEVELS } from './lod.js';

export const MEMBRANE_VERSION = 1;
export type MembraneShape = 'sphere' | 'sheet';
export interface MembraneParams {
  shape?: MembraneShape;
  /** Sphere midplane radius in Å (60–60000, default 400). */
  radius?: number;
  /** Sheet width (x) and depth (z) in Å (each 60–100000, default [1200, 1200]). */
  size?: [number, number];
  /** Headgroup-to-headgroup bilayer thickness in Å (20–60, default 38). */
  thickness?: number;
  color?: ColorInput;
  /** A second headgroup color sprinkled over a fraction of beads (0–0.4, default 0.08). */
  accentColor?: ColorInput;
  accent?: number;
  /** 0–1 surface undulation (default 0.5). */
  undulation?: number;
  /** Sphere only: remove the cap around `direction` (local) up to `angle` degrees, to look inside a compartment. */
  cutaway?: { direction: [number, number, number]; angle: number };
  seed?: number;
  valueJitter?: number;
  lods?: number[] | false;
}
export const MEMBRANE_PARAM_KEYS = ['shape', 'radius', 'size', 'thickness', 'color', 'accentColor', 'accent', 'undulation', 'cutaway', 'seed', 'valueJitter', 'lods'] as const;
export const MEMBRANE_LIMITS = Object.freeze({ beads: 200_000, spacing: 8.5 });

export function validateMembraneParams(params: unknown): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('membrane params must be an object');
  checkKeys(params, MEMBRANE_PARAM_KEYS, 'membrane');
  checkEnum(params.shape, 'membrane.shape', ['sphere', 'sheet']);
  checkNumber(params.radius, 'membrane.radius', 60, 60000);
  if (params.size !== undefined && (!Array.isArray(params.size) || params.size.length !== 2 || params.size.some(v => typeof v !== 'number' || !(v >= 60 && v <= 100000)))) throw new Error('membrane.size must be [width, depth] in Å, each 60–100000');
  checkNumber(params.thickness, 'membrane.thickness', 20, 60);
  checkNumber(params.accent, 'membrane.accent', 0, 0.4);
  checkNumber(params.undulation, 'membrane.undulation', 0, 1);
  if (params.cutaway !== undefined) {
    const c = params.cutaway;
    if (!isRecord(c) || params.shape === 'sheet') throw new Error('membrane.cutaway is { direction, angle } on a sphere');
    checkKeys(c, ['direction', 'angle'], 'membrane.cutaway');
    checkVec3(c.direction, 'membrane.cutaway.direction', 1e6);
    if (!Array.isArray(c.direction) || Math.hypot(...(c.direction as number[])) < 1e-9) throw new Error('membrane.cutaway.direction must be a nonzero vector');
    checkNumber(c.angle, 'membrane.cutaway.angle', 1, 179);
  }
  checkNumber(params.seed, 'membrane.seed', 0, 2 ** 32 - 1, true);
  checkNumber(params.valueJitter, 'membrane.valueJitter', 0, 0.3);
  validateColor(params.color, 'membrane.color');
  validateColor(params.accentColor, 'membrane.accentColor');
  if (params.lods !== undefined && params.lods !== false && (!Array.isArray(params.lods) || params.lods.length > 6 || params.lods.some(f => typeof f !== 'number' || !(f > 0 && f < 1)))) throw new Error('membrane.lods must be false or ≤ 6 fractions in (0, 1)');
}

/** Leaflet layout: midplane offsets and the bead spacing that keeps the body within budget. */
export function membraneLayout(params: MembraneParams): { spacing: number; leaflets: number[]; beads: number } {
  const shape = params.shape ?? 'sphere', half = (params.thickness ?? 38) / 2, R = params.radius ?? 400, [w, d] = params.size ?? [1200, 1200];
  const area = (offset: number) => shape === 'sphere' ? 4 * Math.PI * (R + offset) ** 2 : w * d;
  const cell = Math.sqrt(3) / 2;
  let leaflets = [half, -half].filter(o => shape === 'sheet' || R + o > 10);
  let spacing = Math.max(MEMBRANE_LIMITS.spacing, Math.sqrt(leaflets.reduce((n, o) => n + area(o), 0) / (cell * MEMBRANE_LIMITS.beads)));
  if (spacing > 2 * half) { leaflets = [half]; spacing = Math.max(MEMBRANE_LIMITS.spacing, Math.sqrt(area(half) / (cell * MEMBRANE_LIMITS.beads))); }
  return { spacing, leaflets, beads: leaflets.reduce((n, o) => n + Math.max(1, Math.round(area(o) / (cell * spacing * spacing))), 0) };
}

export function generateMembrane(params: MembraneParams = {}): AtomBuffer {
  validateMembraneParams(params);
  const shape = params.shape ?? 'sphere', R = params.radius ?? 400, [w, d] = params.size ?? [1200, 1200], seed = params.seed ?? 1;
  const { spacing, leaflets, beads } = membraneLayout(params);
  const base = toRgb(params.color ?? '#d8b26a'), accentRgb = toRgb(params.accentColor ?? '#b9824a');
  const accent = params.accent ?? 0.08, jitter = params.valueJitter ?? 0.12, undulation = (params.undulation ?? 0.5) * spacing * 0.9;
  const beadRadius = spacing * 0.6, noiseScale = 1 / (spacing * 14), tmp: RGB = [0, 0, 0];
  const out = new AtomBuilder(beads);
  out.reserve(beads);
  const groups = new Map<number, number>();
  const groupOf = (x: number, y: number, z: number) => {
    const g = 5 * spacing, key = (Math.floor(x / g) & 1023) + 1024 * ((Math.floor(y / g) & 1023) + 1024 * (Math.floor(z / g) & 1023));
    let id = groups.get(key); if (id === undefined) { id = groups.size; groups.set(key, id); } return id;
  };
  const bead = (k: number, p: [number, number, number], n: [number, number, number]) => {
    // Undulation is shared by both leaflets (sampled on the midplane) so the bilayer bends as one sheet.
    const mid = [p[0] - n[0] * leafletOffset, p[1] - n[1] * leafletOffset, p[2] - n[2] * leafletOffset];
    const bump = undulation * (valueNoise(mid[0] * noiseScale, mid[1] * noiseScale, mid[2] * noiseScale, seed) + 0.5 * valueNoise(mid[0] * noiseScale * 2.3, mid[1] * noiseScale * 2.3, mid[2] * noiseScale * 2.3, seed + 7));
    const radial = bump + (hash01(k, seed, 3) - 0.5) * spacing * 0.12;
    const x = p[0] + n[0] * radial, y = p[1] + n[1] * radial, z = p[2] + n[2] * radial;
    jitterColor(hash01(k, seed, 5) < accent ? accentRgb : base, jitter, k * 2654435761, seed, tmp);
    out.push(x, y, z, beadRadius * (0.92 + 0.16 * hash01(k, seed, 7)), tmp[0], tmp[1], tmp[2], groupOf(x, y, z));
  };
  const cut = params.cutaway, cutDir = cut ? cut.direction.map(v => v / Math.hypot(...cut.direction)) : undefined, cutCos = cut ? Math.cos(cut.angle * Math.PI / 180) : 2;
  let leafletOffset = 0, k = 0;
  for (const offset of leaflets) {
    leafletOffset = offset;
    if (shape === 'sphere') {
      const r = R + offset, n = Math.max(1, Math.round(4 * Math.PI * r * r / (Math.sqrt(3) / 2 * spacing * spacing))), golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++, k++) {
        // Fibonacci sphere with a small tangential jitter that breaks its spiral pattern.
        const y = 1 - 2 * (i + 0.5 + (hash01(i, seed, 1) - 0.5) * 1.1) / n, ring = Math.sqrt(Math.max(0, 1 - y * y)), phi = i * golden + (hash01(i, seed, 2) - 0.5) * 0.9 * spacing / Math.max(r * ring, spacing);
        const dir: [number, number, number] = [Math.cos(phi) * ring, y, Math.sin(phi) * ring];
        if (cutDir && dir[0] * cutDir[0] + dir[1] * cutDir[1] + dir[2] * cutDir[2] > cutCos) continue;
        bead(k, [dir[0] * r, dir[1] * r, dir[2] * r], dir);
      }
    } else {
      const row = spacing * Math.sqrt(3) / 2, rows = Math.max(1, Math.round(d / row)), cols = Math.max(1, Math.round(w / spacing));
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) {
        const x = -w / 2 + (i + 0.5 + (j % 2) * 0.5 + (hash01(i, j, seed) - 0.5) * 0.6) * spacing, z = -d / 2 + (j + 0.5 + (hash01(j, i, seed + 1) - 0.5) * 0.6) * row;
        bead(k, [x, offset, z], [0, 1, 0]);
      }
    }
  }
  const lods = params.lods === false ? undefined : buildAtomLods(out, params.lods ?? DEFAULT_LOD_LEVELS);
  return out.finish(generatorIdentity('membrane', MEMBRANE_VERSION, params), lods);
}
