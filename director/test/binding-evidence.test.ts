import { describe, expect, it } from 'vitest';
import { createAssetRegistry, withOfflineScene } from 'animlib/core';
import { evaluateAssertions, validateAssertion } from '../src/assertions.ts';
import type { Assertion } from '../src/assertions.ts';
import { encodeAATM, type FixtureAtom } from '../../shared/animlib/test/atoms-fixture.ts';

/** A protein channel around x (chain A) holding a deposited 10-residue strand along it (chain K), as in animlib's binding tests. */
function complexAtoms(): Uint8Array {
  const atoms: FixtureAtom[] = [];
  for (let i = 0; i < 19; i++) for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * Math.PI; atoms.push({ position: [-27 + 3 * i, 6.2 * Math.cos(a), 6.2 * Math.sin(a)], chain: 0, residue: Math.floor(atoms.length / 4) }); }
  for (let i = 0; i < 40; i++) atoms.push({ position: [-15 + (i % 8) * 4, 16 + Math.floor(i / 8) * 3, 0], chain: 0, residue: 57 + Math.floor(i / 4) });
  for (let r = 0; r < 10; r++) for (const d of [[0, 1.2, 0], [0, -1.2, 0], [1, 0, 1.2], [-1, 0, -1.2]] as [number, number, number][])
    atoms.push({ position: [-27 + 6 * r + d[0], d[1], d[2]], chain: 1, residue: 67 + r, radius: 1.7 });
  return encodeAATM(atoms, [
    { id: 'A', name: 'Clamp', entity: '1', kind: 'protein', residueStart: 0, residueCount: 67 },
    { id: 'K', name: 'Bound strand', entity: '2', kind: 'dna', residueStart: 67, residueCount: 10, residueNumbers: Array.from({ length: 10 }, (_, i) => i + 1) },
  ]);
}
// One end held, one free: binding extends the bound range to the deposited contour, so the strand needs slack.
const scene = (strand: 1 | 2) => `export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, { crowd: false, thermal: false });
  const dna = st.dna('dna', { basePairs: 40, segments: [{ from: 0, to: 39, state: 'single', keep: ${strand} }], dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-3, 0, 0] }] } });
  const p = st.structure('p', { asset: 'clamp', chains: ['A'], position: [0, 6, 0] });
  st.play(p.dock(dna, { site: { basePair: 20 }, binding: { chain: 'K', strand: ${strand} } }), { duration: 2 }); st.wait(1);
});`;
const run = async (source: string, assertions: Assertion[]) => withOfflineScene(source, {}, sampler =>
  evaluateAssertions(assertions.map((a, i) => validateAssertion(a, `a[${i}]`)), { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry, scene: sampler.scene }),
  { modelAssets: await createAssetRegistry([{ id: 'clamp', kind: 'atoms', version: 1, bytes: complexAtoms() }]) });

describe('evidence follows a binding-mode hand-off', () => {
  for (const strand of [1, 2] as const) it(`measures the handed-off footprint on the deposited strand (strand ${strand})`, async () => {
    // Footprint centred on base pair 20: deposited residues on 16–25, generated nucleotides 15–26 handed off.
    const [contact, material, axis, flank] = await run(scene(strand), [
      { kind: 'contact', a: 'p', b: `dna@strand${strand}:16-25`, during: [2, 3], maxGap: 0.3 },
      // Material continuity through both junctions (the free tail beyond 33 flails with writhe and is not at issue).
      { kind: 'ropeIntegrity', id: `dna@strand${strand}:4-33`, during: [2, 3] },
      { kind: 'ropeIntegrity', id: 'dna', during: [0, 3] },
      { kind: 'contact', a: 'p', b: `dna@strand${strand}:0-5`, during: [2, 3], maxGap: 0.3 },
    ]);
    expect(contact.status).toBe('pass');
    expect(material.status).toBe('pass');
    expect(axis.status).toBe('pass');
    // Material far from the protein is still measured as itself: no contact there.
    expect(flank.status).toBe('fail');
  });

  it('never lets hand-off metadata manufacture material or exempt strain', async () => {
    // Strand 1 is entirely absent; the scene claims a one-atom carrier displays it, and that its stretch is intended.
    const forged = `export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      const dna = st.dna('dna', { basePairs: 40, segments: [{ from: 0, to: 39, state: 'single', keep: 2 }], dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-3, 0, 0] }] } });
      s.atoms('fake', { source: { atoms: [[0, 0, 0]] } });
      s.bind(dna.element, [s.time], () => ({ handoffs: [{ element: 'fake', strand: 1, from: 0, to: 39, first: 0, last: 39, stretches: [{ from: 5, to: 30, factor: 3 }] }] }));
      st.play(dna.stretch(5, 30, 3), { duration: 1 }); st.wait(1);
    });`;
    const [material, axis] = await run(forged, [
      { kind: 'ropeIntegrity', id: 'dna@strand1:0-39', during: [1, 2] },
      { kind: 'ropeIntegrity', id: 'dna', during: [1, 2] },
    ]);
    expect(material.status).toBe('fail');
    expect(material.detail).toMatch(/absent/);
    expect(axis.status).toBe('fail');
    expect(axis.measured!).toBeGreaterThan(2);
  });
});
