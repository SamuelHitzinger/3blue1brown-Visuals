/**
 * `crowd-species`: one anonymous background species built from blobs, with
 * silhouette-preserving LODs. Instances are placed separately (see
 * `createMolecularKit().placeCrowd`) and sent as the contract's `instances`.
 */
import type { AtomBuffer } from './contract.js';
import { AtomBuilder, checkEnum, checkKeys, checkNumber, generatorIdentity, isRecord, validateColor, type ColorInput } from './buffer.js';
import { checkAtomBudget, countBlobAtoms, fillBlob, type BlobParams } from './blob.js';
import { buildAtomLods, DEFAULT_LOD_LEVELS } from './lod.js';

export const CROWD_SPECIES_VERSION = 1;
export type CrowdShape = 'globular' | 'elongated' | 'dimer' | 'ring' | 'fibrous';
export interface CrowdSpeciesParams {
  shape?: CrowdShape;
  /** Characteristic radius in Å (8–80, default 30). */
  size?: number;
  seed?: number;
  color?: ColorInput;
  valueJitter?: number;
  lods?: number[] | false;
}
export const CROWD_SHAPES: readonly CrowdShape[] = ['globular', 'elongated', 'dimer', 'ring', 'fibrous'];
/** Bounding radius ÷ size per shape (kept in sync with the stage facade's estimate). */
export const CROWD_SHAPE_EXTENT: Record<CrowdShape, number> = { globular: 1.25, elongated: 1.6, dimer: 1.6, ring: 1.15, fibrous: 1.9 };

export function validateCrowdSpeciesParams(params: unknown): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('crowd-species params must be an object');
  checkKeys(params, ['shape', 'size', 'seed', 'color', 'valueJitter', 'lods'], 'crowd-species');
  checkEnum(params.shape, 'crowd-species.shape', CROWD_SHAPES);
  checkNumber(params.size, 'crowd-species.size', 8, 80);
  checkNumber(params.seed, 'crowd-species.seed', 0, 2 ** 32 - 1, true);
  checkNumber(params.valueJitter, 'crowd-species.valueJitter', 0, 0.3);
  validateColor(params.color, 'crowd-species.color');
  if (params.lods !== undefined && params.lods !== false && (!Array.isArray(params.lods) || params.lods.length > 6 || params.lods.some(f => typeof f !== 'number' || !(f > 0 && f < 1)))) throw new Error('crowd-species.lods must be false or ≤ 6 fractions in (0, 1)');
  // Exact host budget over all parts (memoized count passes, nothing allocated).
  checkAtomBudget(crowdParts(params as CrowdSpeciesParams).reduce((n, part) => n + countBlobAtoms(part.blob), 0), 'crowd-species');
}

/** Blob parts of one species: shape-defining params, offsets and group bases (shared by budget and generator). */
function crowdParts(params: CrowdSpeciesParams): { blob: BlobParams; offset: [number, number, number]; index: number }[] {
  const shape = params.shape ?? 'globular', size = params.size ?? 30, seed = params.seed ?? 1, parts: { blob: BlobParams; offset: [number, number, number]; index: number }[] = [];
  const part = (blob: BlobParams, offset: [number, number, number], index: number) => parts.push({ blob: { ...blob, seed: seed * 977 + index }, offset, index });
  if (shape === 'globular') part({ radius: size, domains: 1 + (seed % 3) }, [0, 0, 0], 0);
  else if (shape === 'elongated') part({ radius: size, elongation: 2.2, domains: 2 }, [0, 0, 0], 0);
  else if (shape === 'dimer') { part({ radius: size * 0.72, domains: 2 }, [-size * 0.62, 0, 0], 0); part({ radius: size * 0.72, domains: 2 }, [size * 0.62, 0, 0], 1); }
  else if (shape === 'ring') for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; part({ radius: size * 0.38, domains: 1, lumpiness: 0.6 }, [Math.cos(a) * size * 0.72, Math.sin(a) * size * 0.72, 0], i); }
  else for (let i = 0; i < 4; i++) part({ radius: size * 0.45, elongation: 1.3, domains: 1 }, [(i - 1.5) * size * 0.78, Math.sin(i * 1.7) * size * 0.08, 0], i);
  return parts;
}

export function generateCrowdSpecies(params: CrowdSpeciesParams = {}): AtomBuffer {
  validateCrowdSpeciesParams(params);
  const base: BlobParams = { color: params.color ?? '#7d8aa0', valueJitter: params.valueJitter ?? 0.1, lods: false };
  const out = new AtomBuilder(8192);
  for (const { blob, offset, index } of crowdParts(params)) fillBlob(out, { ...base, ...blob }, index * 16384, p => [p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]]);
  const lods = params.lods === false ? undefined : buildAtomLods(out, params.lods ?? DEFAULT_LOD_LEVELS);
  return out.finish(generatorIdentity('crowd-species', CROWD_SPECIES_VERSION, params), lods);
}
