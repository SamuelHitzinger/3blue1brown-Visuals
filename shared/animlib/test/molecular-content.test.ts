import { describe, expect, it } from 'vitest';
import { generateBlob, validateBlobParams, countBlobAtoms, ATOM_VOLUME } from '../src/molecular/blob.js';
import { buildAtomLods, unionVolume, autoVoxel } from '../src/molecular/lod.js';
import { generateCrowdSpecies, validateCrowdSpeciesParams, CROWD_SHAPES, CROWD_SHAPE_EXTENT } from '../src/molecular/crowd.js';
import { buildHelicalAssembly, arrivalFraction, validateHelicalAssemblyParams } from '../src/molecular/helical-assembly.js';
import { buildDna, generateDna, validateDnaParams, dnaAtomCount } from '../src/molecular/dna.js';
import { createMolecularKit } from '../src/molecular/kit.js';
import { buildChromatinLayout } from '../src/molecular/chromatin.js';
import { registerMolecularGenerators, MOLECULAR_GENERATORS } from '../src/molecular/generators.js';
import { getAtomGenerator } from '../src/molecular/contract.js';
import type { AtomBuffer } from '../src/molecular/contract.js';

const kit = createMolecularKit();
const finite = (b: { positions: Float32Array; radii: Float32Array }) => b.positions.every(Number.isFinite) && b.radii.every(Number.isFinite);
const centroid = (b: AtomBuffer) => { const c = [0, 0, 0]; for (let i = 0; i < b.count; i++) for (let k = 0; k < 3; k++) c[k] += b.positions[3 * i + k] / b.count; return c; };

describe('blob generator', () => {
  it('is deterministic, solid and protein-dense', () => {
    const a = generateBlob({ seed: 3, radius: 24 }), b = generateBlob({ seed: 3, radius: 24 });
    expect(a.identity).toBe(b.identity);
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(Array.from(generateBlob({ seed: 4, radius: 24 }).positions)).not.toEqual(Array.from(a.positions));
    expect(finite(a)).toBe(true);
    // Packing density close to one heavy atom per ~17 Å³ of its own union volume.
    const volume = unionVolume(a.positions, a.radii, a.count, 1);
    expect(volume / a.count).toBeGreaterThan(ATOM_VOLUME * 0.8);
    expect(volume / a.count).toBeLessThan(ATOM_VOLUME * 2.2);
    // No hollow interior: atoms exist near the centroid.
    const c = centroid(a);
    let near = 0;
    for (let i = 0; i < a.count; i++) if (Math.hypot(a.positions[3 * i] - c[0], a.positions[3 * i + 1] - c[1], a.positions[3 * i + 2] - c[2]) < 6) near++;
    expect(near).toBeGreaterThan(20);
  });

  it('honours atom-count targets and limits', () => {
    for (const atoms of [500, 3000, 12000]) {
      const b = generateBlob({ atoms, seed: 9, lods: false });
      expect(Math.abs(b.count - atoms) / atoms).toBeLessThan(0.12);
    }
    expect(() => validateBlobParams({ atoms: 10 })).toThrow(/atoms/);
    expect(() => validateBlobParams({ radius: 500 })).toThrow(/radius/);
    expect(() => validateBlobParams({ shape: 'cube' })).toThrow(/unknown parameter/);
  });

  it('attaches silhouette-preserving LODs', () => {
    const b = generateBlob({ seed: 5, radius: 30 });
    expect(b.lods?.length).toBe(3);
    const voxel = autoVoxel(b.positions, b.radii, b.count);
    const v0 = unionVolume(b.positions, b.radii, b.count, voxel);
    for (const [i, f] of [0.15, 0.05, 0.005].entries()) {
      const lod = b.lods![i];
      expect(lod.count).toBeGreaterThan(0);
      expect(Math.abs(lod.count - b.count * f) / Math.max(1, b.count * f)).toBeLessThan(0.6);
      const v = unionVolume(lod.positions, lod.radii, lod.count, voxel);
      expect(Math.abs(v - v0) / v0).toBeLessThan(0.15);
    }
  });
});

describe('LOD builder', () => {
  it('preserves volume and extent for DNA too', () => {
    const dna = generateDna({ basePairs: 60, lods: false });
    const lods = buildAtomLods(dna, [0.15, 0.05]);
    const voxel = autoVoxel(dna.positions, dna.radii, dna.count);
    const v0 = unionVolume(dna.positions, dna.radii, dna.count, voxel);
    for (const lod of lods) {
      expect(finite(lod)).toBe(true);
      expect(Math.abs(unionVolume(lod.positions, lod.radii, lod.count, voxel) - v0) / v0).toBeLessThan(0.15);
      let xMin = Infinity, xMax = -Infinity;
      for (let i = 0; i < lod.count; i++) { xMin = Math.min(xMin, lod.positions[3 * i] - lod.radii[i]); xMax = Math.max(xMax, lod.positions[3 * i] + lod.radii[i]); }
      expect(xMax - xMin).toBeGreaterThan((dna.bounds.max[0] - dna.bounds.min[0]) * 0.9);
    }
    expect(() => buildAtomLods(dna, [1.5])).toThrow();
  });
});

describe('crowd species and placement', () => {
  it('builds every shape within its declared extent', () => {
    for (const shape of CROWD_SHAPES) {
      const b = generateCrowdSpecies({ shape, size: 20, seed: 2 });
      expect(b.count).toBeGreaterThan(100);
      expect(b.lods?.length).toBe(3);
      let r = 0;
      for (let i = 0; i < b.count; i++) r = Math.max(r, Math.hypot(b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]) + b.radii[i]);
      expect(r).toBeLessThan(20 * CROWD_SHAPE_EXTENT[shape] * 1.15);
    }
  });

  it('places instances deterministically with clearance and separation', () => {
    const options = { halfExtents: [400, 250, 250] as [number, number, number], instanceRadius: 30, density: 0.15, clear: [{ center: [0, 0, 0] as [number, number, number], radius: 150 }], seed: 7 };
    const a = kit.placeCrowd(options), b = kit.placeCrowd(options);
    expect(a.transforms).toEqual(b.transforms);
    expect(a.count).toBeGreaterThan(20);
    expect(a.transforms.length).toBe(8 * a.count);
    expect(a.seeds.length).toBe(a.count);
    for (let i = 0; i < a.count; i++) {
      const [x, y, z, qx, qy, qz, qw, s] = a.transforms.slice(8 * i, 8 * i + 8);
      expect(Math.hypot(x, y, z)).toBeGreaterThanOrEqual(150 + 30 * s - 1e-6);
      expect(Math.hypot(qx, qy, qz, qw)).toBeCloseTo(1, 6);
      for (let j = 0; j < i; j++) {
        const d = Math.hypot(x - a.transforms[8 * j], y - a.transforms[8 * j + 1], z - a.transforms[8 * j + 2]);
        expect(d).toBeGreaterThan(30 * (s + a.transforms[8 * j + 7]) * 0.99);
      }
    }
    const denser = kit.placeCrowd({ ...options, density: 0.3 });
    expect(denser.count).toBeGreaterThan(a.count);
  });
});

describe('helical assembly', () => {
  const params = { count: 12, rise: 25, twist: 60, radius: 28, subunit: { blob: { radius: 14, seed: 2 } }, seed: 3 };

  it('places subunits on a helix with the requested symmetry', () => {
    const g = buildHelicalAssembly(params);
    expect(g.poses.length).toBe(12);
    for (let i = 1; i < 12; i++) {
      const a = g.poses[i - 1].position, b = g.poses[i].position;
      expect(b[0] - a[0]).toBeCloseTo(25, 1);
      expect(Math.hypot(b[1], b[2])).toBeCloseTo(28, 1);
      const turn = (Math.atan2(b[2], b[1]) - Math.atan2(a[2], a[1])) * 180 / Math.PI;
      expect(((turn + 540) % 360) - 180).toBeCloseTo(60, 0);
    }
    expect(finite(g.buffer)).toBe(true);
  });

  it('assembles continuously without popping', () => {
    const N = 12;
    let previous = buildHelicalAssembly({ ...params, progress: { assembled: 0 } }).buffer;
    // Nothing visible at 0, everything at rest at N.
    expect(previous.radii.every(r => r === 0)).toBe(true);
    for (let a = 0.02; a <= N + 1e-9; a += 0.02) {
      const next = buildHelicalAssembly({ ...params, progress: { assembled: Math.min(N, a) } }).buffer;
      let dp = 0, dr = 0;
      for (let i = 0; i < next.count; i++) {
        dp = Math.max(dp, Math.hypot(next.positions[3 * i] - previous.positions[3 * i], next.positions[3 * i + 1] - previous.positions[3 * i + 1], next.positions[3 * i + 2] - previous.positions[3 * i + 2]));
        dr = Math.max(dr, Math.abs(next.radii[i] - previous.radii[i]));
      }
      expect(dp).toBeLessThan(12);
      expect(dr).toBeLessThan(0.5);
      previous = next;
    }
    const full = buildHelicalAssembly({ ...params, progress: { assembled: N } }).buffer;
    const rest = buildHelicalAssembly(params).buffer;
    expect(Array.from(full.positions)).toEqual(Array.from(rest.positions));
    expect(arrivalFraction(0, 0, N, 1.6)).toBe(0);
    expect(arrivalFraction(N, N - 1, N, 1.6)).toBe(1);
  });

  it('deformer matches generator output', () => {
    const g = buildHelicalAssembly({ ...params, progress: { assembled: 0 } });
    const P = g.buffer.positions.slice(), R = g.buffer.radii.slice();
    for (const a of [3.3, 7.9, 12, 4.2]) {
      g.deformer.update({ assembled: a }, P, R);
      const direct = buildHelicalAssembly({ ...params, progress: { assembled: a } }).buffer;
      let d = 0; for (let i = 0; i < P.length; i++) d = Math.max(d, Math.abs(P[i] - direct.positions[i]));
      expect(d).toBeLessThan(1e-3);
      expect(Array.from(R)).toEqual(Array.from(direct.radii));
    }
  });

  it('supports curved axes, palettes and engine-resolved subunits', () => {
    const curved = buildHelicalAssembly({ ...params, axis: [[0, 0, 0], [150, 60, 0], [300, 0, 0]], palette: ['#ff0000', '#0000ff'] });
    expect(finite(curved.buffer)).toBe(true);
    expect(curved.buffer.colors[0]).toBeGreaterThan(curved.buffer.colors[2]);
    const sub = generateBlob({ radius: 10, seed: 1, lods: false });
    const resolved = buildHelicalAssembly({ count: 4, subunit: { asset: 'rcsb-1abc' } }, { subunit: sub });
    expect(resolved.buffer.count).toBe(4 * sub.count);
    expect(() => buildHelicalAssembly({ count: 4, subunit: { asset: 'rcsb-1abc' } })).toThrow(/resolve/);
    expect(() => validateHelicalAssemblyParams({ count: 4, progress: { assembled: 9 } })).toThrow(/assembled/);
  });
});

describe('chromatin', () => {
  it('wraps DNA around histone-core blobs at the superhelix radius', () => {
    const g = buildDna({ topology: 'chromatin', chromatin: { nucleosomes: 3, linker: 30, arrangement: 'string' }, seed: 2, lods: false });
    const b = g.buffer;
    expect(finite(b)).toBe(true);
    const nucleotideAtoms = Array.from(b.groups).filter(id => id < 2 * g.model.basePairs).length;
    expect(b.count - nucleotideAtoms).toBeGreaterThan(3 * 2000); // three cores
    expect(g.model.basePairs).toBeGreaterThan(3 * 140);
  });

  it('lays a left-handed superhelix at ~42 Å radius with ~1.65 turns per nucleosome', () => {
    const layout = buildChromatinLayout({ nucleosomes: 2 }, undefined, 1);
    expect(layout.cores.length).toBe(2);
    for (const [ci, [a, b]] of layout.wrappedRanges.entries()) {
      const core = layout.cores[ci], w = kit.qRotate(core.rotation, [0, 0, 1]);
      let turn = 0, prevAngle: number | undefined;
      const u = kit.qRotate(core.rotation, [1, 0, 0]), v = kit.qRotate(core.rotation, [0, 1, 0]);
      for (let i = a + 1; i < b; i++) {
        const d = kit.sub(layout.centerline[i], core.center), along = kit.dot(d, w);
        const radial = Math.hypot(...kit.sub(d, kit.scale(w, along)));
        expect(radial).toBeCloseTo(42, 0);
        const angle = Math.atan2(kit.dot(d, v), kit.dot(d, u));
        if (prevAngle !== undefined) turn += Math.atan2(Math.sin(angle - prevAngle), Math.cos(angle - prevAngle));
        prevAngle = angle;
      }
      expect(turn / (2 * Math.PI)).toBeGreaterThan(1.55); expect(turn / (2 * Math.PI)).toBeLessThan(1.7);
      // Left-handed: counter-clockwise turning about w while advancing along −w.
      const first = kit.dot(kit.sub(layout.centerline[a + 1], core.center), w), last = kit.dot(kit.sub(layout.centerline[b - 1], core.center), w);
      expect(last).toBeLessThan(first);
    }
  });

  it('offers a coarse rope representation for far shots', () => {
    const atoms = generateDna({ topology: 'chromatin', chromatin: { nucleosomes: 4 }, lods: false });
    const rope = generateDna({ topology: 'chromatin', chromatin: { nucleosomes: 4 }, representation: 'rope' });
    expect(rope.count).toBeLessThan(atoms.count / 8);
    for (const arrangement of ['zigzag', 'solenoid'] as const) expect(finite(generateDna({ topology: 'chromatin', chromatin: { nucleosomes: 6, arrangement }, representation: 'rope' }))).toBe(true);
  });
});

describe('kit curves and frames', () => {
  it('produces orthonormal rotation-minimizing frames without twist on planar curves', () => {
    const curve = kit.polyline([[0, 0, 0], [50, 40, 0], [100, 0, 0], [150, -40, 0]]);
    const f = kit.frames(curve, 40, 3.38, 0, [0, 0, 1]);
    for (let k = 0; k < 40; k++) {
      const t = [f.tangent[3 * k], f.tangent[3 * k + 1], f.tangent[3 * k + 2]] as [number, number, number], n = [f.normal[3 * k], f.normal[3 * k + 1], f.normal[3 * k + 2]] as [number, number, number];
      expect(kit.length(t)).toBeCloseTo(1, 6); expect(kit.length(n)).toBeCloseTo(1, 6); expect(kit.dot(t, n)).toBeCloseTo(0, 6);
      // Planar curve: the RMF normal stays the plane normal.
      expect(Math.abs(n[2])).toBeCloseTo(1, 4);
    }
  });

  it('round-trips engine Euler angles', () => {
    for (const e of [[0.3, -0.4, 1.2], [1.0, 0.2, -2.0], [-0.1, 1.3, 0.5]] as [number, number, number][]) {
      const back = kit.qToEuler(kit.qFromEuler(e));
      back.forEach((v, i) => expect(v).toBeCloseTo(e[i], 6));
    }
  });
});

describe('host allocation budgets', () => {
  /** Largest typed-array length requested while running `work`. */
  const largestAllocation = (work: () => void) => {
    let largest = 0;
    const originals = { Float64Array, Float32Array, Uint32Array, Uint8Array, Int32Array };
    for (const [name, Ctor] of Object.entries(originals)) (globalThis as Record<string, unknown>)[name] = new Proxy(Ctor, { construct(target, args) { if (typeof args[0] === 'number') largest = Math.max(largest, args[0]); return Reflect.construct(target, args); } });
    try { work(); } finally { Object.assign(globalThis, originals); }
    return largest;
  };
  it('sizes DNA allocations from clamped invasion intervals', () => {
    const params = { basePairs: 2, invasion: { from: 0, to: 1000000 } };
    expect(() => validateDnaParams(params)).not.toThrow();
    let atoms = 0;
    expect(largestAllocation(() => { atoms = generateDna(params).count; })).toBeLessThan(10_000);
    expect(atoms).toBeGreaterThan(0);
    expect(dnaAtomCount(params)).toBeGreaterThanOrEqual(atoms);
  });
  it('rejects every generator configuration that would exceed the atom budget before allocating', () => {
    // Large radius-sized blobs coarsen into bigger beads instead of exceeding the budget.
    expect(() => validateBlobParams({ radius: 150 })).not.toThrow();
    expect(() => validateBlobParams({ radii: [200, 200, 200] })).not.toThrow();
    expect(() => validateBlobParams({ radius: 60, elongation: 4 })).not.toThrow();
    expect(() => validateHelicalAssemblyParams({ count: 2000, subunit: { blob: { radius: 30 } } })).toThrow(/budget/);
    expect(() => validateHelicalAssemblyParams({ count: 2000, subunit: { asset: 'actin' } }, { atomsCount: () => 3000 })).toThrow(/budget/);
    expect(() => validateHelicalAssemblyParams({ count: 100, subunit: { asset: 'actin' } }, { atomsCount: () => 3000 })).not.toThrow();
    expect(() => validateDnaParams({ topology: 'chromatin', chromatin: { nucleosomes: 64, linker: 120, coreRadii: [60, 60, 60] } })).toThrow(/budget|10000 bp/);
    expect(() => validateDnaParams({ topology: 'chromatin', chromatin: { nucleosomes: 64, coreRadii: [60, 60, 60] }, representation: 'rope' })).not.toThrow();
    expect(() => validateDnaParams({ path: [[0, 0, 0], [1e6, 0, 0]] })).toThrow(/base pairs/);
    for (const shape of CROWD_SHAPES) expect(() => validateCrowdSpeciesParams({ shape, size: 80 })).not.toThrow();
    // The exact counts used by validators match generation.
    const blob = { radius: 30, seed: 7 };
    expect(countBlobAtoms(blob)).toBe(generateBlob(blob).count);
  });
});

describe('generator registry', () => {
  it('registers all content generators with validators', () => {
    const seen: string[] = [];
    registerMolecularGenerators((name, version, generate, validate) => { seen.push(`${name}@${version}`); expect(typeof generate).toBe('function'); expect(() => validate({ nonsense: 1 })).toThrow(); });
    expect(seen).toEqual(['dna@1', 'blob@1', 'crowd-species@1', 'helical-assembly@1', 'subunit@1', 'membrane@1']);
    registerMolecularGenerators();
    expect(getAtomGenerator('dna')?.deformer).toBeTypeOf('function');
    expect(MOLECULAR_GENERATORS.map(g => g.name)).toEqual(['dna', 'blob', 'crowd-species', 'helical-assembly', 'subunit', 'membrane']);
  });
});
