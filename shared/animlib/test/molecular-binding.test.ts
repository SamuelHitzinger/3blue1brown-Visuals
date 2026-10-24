import { describe, expect, it } from 'vitest';
import { createAssetRegistry } from '../src/asset-registry.js';
import { validateAtomsGeometry } from '../src/atoms-validation.js';
import { bindCurveWarp, applyCurveWarp } from '../src/molecular/curve-warp.js';
import { encodeAATM, type FixtureAtom } from './atoms-fixture.js';

type V3 = [number, number, number];
/**
 * A protein channel around the x axis (chain A: rings of atoms at radius 10 Å plus a body lump at +y) holding a
 * deposited single strand (chain K: 10 residues 6 Å apart along x, 4 atoms each around the residue centroid).
 */
function complexAtoms(): Uint8Array {
  const atoms: FixtureAtom[] = [];
  for (let i = 0; i < 19; i++) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * Math.PI;
    atoms.push({ position: [-27 + 3 * i, 10 * Math.cos(a), 10 * Math.sin(a)], chain: 0, residue: Math.floor(atoms.length / 4) });
  }
  for (let i = 0; i < 40; i++) atoms.push({ position: [-15 + (i % 8) * 4, 16 + Math.floor(i / 8) * 3, 0], chain: 0, residue: 57 + Math.floor(i / 4) });
  const proteinResidues = 67;
  for (let r = 0; r < 10; r++) for (const d of [[0, 1.2, 0], [0, -1.2, 0], [1, 0, 1.2], [-1, 0, -1.2]] as V3[])
    atoms.push({ position: [-27 + 6 * r + d[0], d[1], d[2]], chain: 1, residue: proteinResidues + r, radius: 1.7 });
  return encodeAATM(atoms, [
    { id: 'A', name: 'Clamp', entity: '1', kind: 'protein', residueStart: 0, residueCount: proteinResidues },
    { id: 'K', name: 'Bound strand', entity: '2', kind: 'dna', residueStart: proteinResidues, residueCount: 10, residueNumbers: Array.from({ length: 10 }, (_, i) => i + 1) },
  ]);
}
const registryOf = () => createAssetRegistry([{ id: 'clamp', kind: 'atoms', version: 1, bytes: complexAtoms() }]);
const scene = (binding: string) => `export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, { crowd: false, thermal: false });
  const dna = st.dna('dna', { basePairs: 40, segments: [{ from: 0, to: 39, state: 'single', keep: 1 }], dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-6, 0, 0] }, { basePair: 39, target: [6, 0, 0] }] } });
  const p = st.structure('p', { asset: 'clamp', chains: ['A'], position: [0, 6, 0] });
  st.play(p.dock(dna, { site: { basePair: 20 }, binding: ${binding} }), { duration: 2 }); st.wait(1);
});`;

describe('binding-mode docking on a deposited strand', () => {
  it('describes the deposited strand: centre, axis, contour and residue path', async () => {
    const registry = await registryOf(), k = (registry.catalog[0] as any).chains.find((c: any) => c.id === 'K');
    expect(k.axis.length).toBeCloseTo(54, 0);
    expect(k.axis.path).toHaveLength(10);
    expect(Math.abs(k.axis.direction[0])).toBeCloseTo(1, 3);
    expect(k.residueRange).toEqual([1, 10]);
  });

  it('hands the bound range to the deposited strand: no clash, continuous flanks, a crossfade', async () => {
    const { withOfflineScene, worldAtoms, atomGap, AtomStore } = await import('../src/core.js');
    const registry = await registryOf();
    const measure = (binding: string) => withOfflineScene(scene(binding), {}, sampler => {
      const store = new AtomStore(sampler.assetGeometry as never), out: Record<string, number> = {};
      const end = sampler.sample(3), P = worldAtoms(end, 'p', store, Infinity)!, D = worldAtoms(end, 'dna', store, Infinity)!;
      out.gap = atomGap(P, D, 2); out.present = new Set(D.groups).size;
      const K = worldAtoms(end, 'p-bound', store, Infinity);
      if (K) { out.bound = K.count; out.boundGap = atomGap(P, K, 2); out.flankGap = atomGap(K, D, 2); }
      out.startOpacity = sampler.sample(0.5).elements.find(e => e.id === 'p-bound')?.opacity ?? -1;
      out.endOpacity = end.elements.find(e => e.id === 'p-bound')?.opacity ?? -1;
      return out;
    }, { modelAssets: registry });
    const handoff = await measure(`{ chain: 'K', strand: 1 }`), strand = await measure(`{ chain: 'K', strand: 1, show: 'strand', seat: false }`);
    // Hand-off: the 10 deposited residues plus one generated nucleotide either side leave the generated strand.
    expect(handoff.present).toBe(40 - 12);
    expect(handoff.bound).toBe(40);
    expect(handoff.startOpacity).toBe(0);
    expect(handoff.endOpacity).toBeCloseTo(1, 6);
    expect(handoff.gap).toBeGreaterThan(-0.15);
    // The generated strand left in the channel (no hand-off, no seating) clashes with the channel walls.
    expect(strand.present).toBe(40);
    expect(strand.gap).toBeLessThan(handoff.gap);
  });

  it('rejects malformed binding options with actionable errors', async () => {
    const { compileSource } = await import('../src/core.js');
    const registry = await registryOf();
    const fails = (binding: string, pattern: RegExp) => expect(compileSource(scene(binding), { assetCatalog: registry.catalog }, { executionLimitMs: 5000 })).rejects.toThrow(pattern);
    await fails(`{ chain: 'K', strand: 3 }`, /strand must be 1 or 2/);
    await fails(`{ chain: 'K', flip: true }`, /unknown option "flip"/);
    await fails(`{ chain: 'A' }`, /not a nucleic-acid chain \(DNA\/RNA chains: K\)/);
    await fails(`{ chain: 'K', show: 'ghost' }`, /show must be 'deposited' or 'strand'/);
    await fails(`{ strand: 1 }`, /needs chain/);
    // Binding the strand that a single-stranded stretch removed is an error, not a silent hand-off of the other strand.
    await expect(compileSource(scene(`{ chain: 'K', strand: 1 }`).replace("keep: 1", "keep: 2"), { assetCatalog: registry.catalog }, { executionLimitMs: 5000 })).rejects.toThrow(/strand 1 is absent at base pair \d+ of dna \(that stretch keeps strand 2\); bind strand 2/);
  });

  it('rejects footprints that share material and accepts spaced ones', async () => {
    const { compileSource } = await import('../src/core.js');
    const registry = await registryOf();
    // Footprint: 10 deposited nucleotides + 4 lead-out each side = 18, plus 6 free between: centres 25 apart clear it.
    const two = (b: number) => `export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      const dna = st.dna('dna', { basePairs: 90, segments: [{ from: 0, to: 89, state: 'single', keep: 1 }], dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-12, 0, 0] }, { basePair: 89, target: [12, 0, 0] }] } });
      const p = st.structure('p', { asset: 'clamp', chains: ['A'], position: [0, 6, 0] }), q = st.structure('q', { asset: 'clamp', chains: ['A'], position: [6, 6, 0] });
      st.play(p.dock(dna, { site: { basePair: 20 }, binding: { chain: 'K', strand: 1 } }), { duration: 1 });
      st.play(q.dock(dna, { site: { basePair: ${b} }, binding: { chain: 'K', strand: 1 } }), { duration: 1 });
    });`;
    const input = { assetCatalog: registry.catalog }, limits = { executionLimitMs: 5000 };
    await expect(compileSource(two(30), input, limits)).rejects.toThrow(/footprint on dna \(base pairs 22–39.*within 6 nucleotides of p's \(12–29\).*at least 25 base pairs apart/);
    await expect(compileSource(two(42), input, limits)).rejects.toThrow(/within 6 nucleotides/);
    await expect(compileSource(two(45), input, limits)).resolves.toBeTruthy();
  });
});

describe('carry in register (an enzyme riding a front as in its deposited complex)', () => {
  const resection = (carry: string) => `export default scene({ mode: '3d', orbit: false }, s => {
    const st = molecularStage(s, { crowd: false, thermal: false });
    const dna = st.dna('dna', { basePairs: 60, segments: [{ from: 10, to: 59, state: 'single', keep: 1, trim: {} }], dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-8, 0, 0] }] } });
    const p = st.structure('p', { asset: 'clamp', chains: ['A'], position: [12, 4, 0] });
    st.play([dna.trim(1), dna.carry(p, { key: 'resection', ${carry} })], { duration: 4, ease: 'linear' });
  });`;
  it('names the deposited DNA chains when given a protein chain', async () => {
    const { compileSource } = await import('../src/core.js');
    const registry = await registryOf();
    await expect(compileSource(resection(`register: { chains: ['A'] }`), { assetCatalog: registry.catalog }, { executionLimitMs: 5000 })).rejects.toThrow(/register needs \{ chains \}.*DNA\/RNA chains: K/);
  });
  it('keeps the enzyme on the DNA and moving smoothly while the front advances', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const { evaluateAssertions } = await import('../src/verify/assertions.js');
    const registry = await registryOf();
    const results = await withOfflineScene(resection(`register: { chains: ['K'] }`), {}, sampler => evaluateAssertions([
      { kind: 'near', a: 'p', b: 'dna', during: [1, 4], maxGap: 0 },
      { kind: 'moves', id: 'p', during: [1, 4], minDistance: 3 },
      { kind: 'smooth', ids: ['p'], during: [0, 4], maxSpeed: 30 },
    ], { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry, scene: sampler.scene }), { modelAssets: registry });
    expect(results.map(r => r.status)).toEqual(['pass', 'pass', 'pass']);
  });
});

describe('seated and vacated centreline warps', () => {
  /** Two rigid units at radius 5 around a straight axis, one atom each side of the unit centroid. */
  const axis = [0, 0, 0, 10, 0, 0, 20, 0, 0], rest = Float32Array.from([5, 4, 0, 5, 6, 0, 15, -4, 0, 15, -6, 0]), units = [0, 0, 1, 1];
  it('draws each rigid unit onto the bent centreline by the node weight, keeping its shape', () => {
    const binding = bindCurveWarp(axis, rest, 4, units), out = new Float32Array(12);
    applyCurveWarp(binding, rest, 4, axis, out, 0, [1, 1, 1]);
    expect([out[1], out[4]].map(v => +v.toFixed(5))).toEqual([-1, 1]);
    expect([out[7], out[10]].map(v => +v.toFixed(5))).toEqual([1, -1]);
    applyCurveWarp(binding, rest, 4, axis, out, 0, [0, 0, 0]);
    expect(Array.from(out)).toEqual(Array.from(rest));
    // Atom-wise warps (no rigid units) carry no radial offsets: seating is a no-op rather than a collapse.
    const loose = bindCurveWarp(axis, rest, 4);
    applyCurveWarp(loose, rest, 4, axis, out, 0, [1, 1, 1]);
    expect(Array.from(out)).toEqual(Array.from(rest));
  });
  it('validates seat and vacate weights', () => {
    const g = { kind: 'atoms', source: { type: 'inline', atoms: [[0, 0, 0]] }, scale: 1, colorBy: 'element', valueJitter: 0, axis: [0, 0, 0, 1, 0, 0], centerline: [0, 0, 0, 1, 0, 0] } as any;
    expect(() => validateAtomsGeometry({ ...g, warpRigid: 'group', seat: [0, 1] })).not.toThrow();
    expect(() => validateAtomsGeometry({ ...g, seat: [0, 1] })).toThrow(/seat requires an axis and warpRigid/);
    expect(() => validateAtomsGeometry({ ...g, warpRigid: 'group', seat: [0, 1, 1] })).toThrow(/one weight in \[0, 1\] per axis node/);
    expect(() => validateAtomsGeometry({ ...g, vacate: [0, 1.5] })).toThrow(/vacate must be one weight/);
    expect(() => validateAtomsGeometry({ ...g, vacate: [0, 1] })).not.toThrow();
  });
});
