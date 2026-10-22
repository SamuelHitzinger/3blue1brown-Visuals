/**
 * Local mirror of the cinematic molecular contract (molecular-contract.md).
 *
 * The engine owns the real `AtomBuffer`, `registerAtomGenerator` and
 * `prepareAtomSource` in `src/molecular-resources.ts`. The content layer only
 * depends on the shapes below so the two can be built in parallel; the
 * integrator points `registerMolecularGenerators` at the engine's registry.
 */
export type Vec3Tuple = [number, number, number];

export interface AtomLod { positions: Float32Array; radii: Float32Array; colors: Uint8Array; count: number }

export interface AtomBuffer {
  count: number;
  /** 3n, Å, local frame. */
  positions: Float32Array;
  /** n, Å (united-atom). */
  radii: Float32Array;
  /** 4n sRGB 0–255, alpha 255; per-atom value jitter already baked. */
  colors: Uint8Array;
  /** n, stable group id (residue / nucleotide / subunit). */
  groups: Uint32Array;
  /** Å, conservative. */
  bounds: { min: Vec3Tuple; max: Vec3Tuple };
  /** Stable hash of source + params + generator version. */
  identity: string;
  lods?: AtomLod[];
}

/**
 * Nested atoms-asset dependencies resolved by the engine. A generator param object of the form
 * `{ asset: '<catalog id>', chains?: [...] }` (e.g. a filament `subunit`) names a prepared AATM
 * asset; the engine leases it like an `{ asset }` source and hands the decoded buffer here.
 */
export interface AtomDependencies { atoms(asset: string, chains?: readonly string[]): AtomBuffer }
/** Host facts available to validators: atom counts of nested assets (compile-time catalog or leased buffers). */
export interface AtomValidationContext { atomsCount?(asset: string, chains?: readonly string[]): number }
export type AtomGenerator = (params: any, progress?: Record<string, number>, deps?: AtomDependencies) => AtomBuffer;
export type AtomParamValidator = (params: unknown, context?: AtomValidationContext) => void;
export type RegisterAtomGenerator = (name: string, version: number, generator: AtomGenerator, validate: AtomParamValidator, extensions?: { deformer?: AtomDeformerFactory }) => void;

/** Element codes shared with the AATM asset format. */
export const ELEMENT = { C: 0, N: 1, O: 2, S: 3, P: 4, OTHER: 5 } as const;
/** United-atom radii (Bondi × 1.12), indexed by element code. */
export const UNITED_ATOM_RADII = [1.90, 1.74, 1.70, 2.02, 2.02, 1.90] as const;

/** Hard limit for any single content-layer generator output. */
export const MAX_GENERATED_ATOMS = 400_000;

/**
 * Optional per-frame extension (not in the base contract): a generator that
 * understands `progress` scalars can expose a deformer so the engine can update
 * positions/radii in place instead of regenerating. `update` must be pure in
 * (params, progress) and must not change `count`.
 */
export interface AtomDeformer {
  /** `base.bounds` must enclose every progress state. */
  readonly base: AtomBuffer;
  /** Progress state that `base` reflects (the `previous` of arrays freshly copied from `base`). */
  readonly baseProgress?: Readonly<Record<string, number>>;
  /** True when `update` also writes the coarse LOD levels passed in `lods`. */
  readonly lods?: boolean;
  /**
   * Writes deformed positions (3n) and radii (n) for `progress` into arrays that currently hold the
   * state for `previous`; with `previous` omitted, the arrays hold this deformer's last written state
   * (or `base`). Passing `previous` lets one deformer serve many array sets.
   */
  update(progress: Readonly<Record<string, number>>, positions: Float32Array, radii: Float32Array, previous?: Readonly<Record<string, number>>, lods?: { positions: Float32Array; radii: Float32Array }[]): void;
}
export type AtomDeformerFactory = (params: any, deps?: AtomDependencies) => AtomDeformer;

/**
 * Minimal in-module registry used by tests and by hosts before the engine
 * registry exists. The engine's `registerAtomGenerator` has the same signature.
 */
export interface AtomGeneratorEntry { name: string; version: number; generate: AtomGenerator; validate: AtomParamValidator; deformer?: AtomDeformerFactory }
const localRegistry = new Map<string, AtomGeneratorEntry>();
export const registerAtomGenerator: RegisterAtomGenerator = (name, version, generate, validate, extensions) => {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(name)) throw new Error(`Invalid atom generator name: ${name}`);
  if (!Number.isInteger(version) || version < 1) throw new Error(`Atom generator ${name} needs a positive integer version`);
  localRegistry.set(name, { name, version, generate, validate, ...(extensions?.deformer ? { deformer: extensions.deformer } : {}) });
};
export function getAtomGenerator(name: string): AtomGeneratorEntry | undefined { return localRegistry.get(name); }
export function attachAtomDeformer(name: string, deformer: AtomDeformerFactory): void {
  const entry = localRegistry.get(name);
  if (entry) entry.deformer = deformer;
}
