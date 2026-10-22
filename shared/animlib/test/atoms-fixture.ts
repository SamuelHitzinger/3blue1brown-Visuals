/** Test-only AATM v1 encoder (the production producer lives in the backend). */
export interface FixtureAtom { position: [number, number, number]; radius?: number; chain?: number; element?: number; residue?: number }
/** Chains may override residueStart/residueCount and add residueNumbers. */
export function encodeAATM(atoms: FixtureAtom[], chains: { id: string; name: string; entity?: string; kind: string; residueStart?: number; residueCount?: number; residueNumbers?: number[] }[] = [{ id: 'A', name: 'Alpha', entity: '1', kind: 'protein' }]): Uint8Array {
  const n = atoms.length;
  const counts = chains.map((_, c) => atoms.filter(a => (a.chain ?? 0) === c).length);
  const header = { count: n, units: 'angstrom', origin: [0, 0, 0], bounds: { min: [0, 0, 0], max: [0, 0, 0] },
    chains: chains.map((c, i) => ({ residueStart: 0, residueCount: 1, ...c, atomStart: counts.slice(0, i).reduce((a, b) => a + b, 0), atomCount: counts[i] })),
    provenance: { source: 'test', accession: 'TEST', assembly: '1', model: 1, altloc: 'highest-occupancy', license: 'CC0 1.0' } };
  const json = new TextEncoder().encode(JSON.stringify(header)), align = (v: number) => (v + 3) & ~3;
  const p0 = align(12 + json.length), p1 = align(p0 + 19 * n), bytes = new Uint8Array(p1 + 4 * n), view = new DataView(bytes.buffer);
  bytes.set([65, 65, 84, 77]); view.setUint32(4, 1, true); view.setUint32(8, json.length, true); bytes.set(json, 12);
  atoms.forEach((a, i) => {
    a.position.forEach((v, k) => view.setFloat32(p0 + 12 * i + 4 * k, v, true));
    view.setFloat32(p0 + 12 * n + 4 * i, a.radius ?? 1.9, true); view.setUint16(p0 + 16 * n + 2 * i, a.chain ?? 0, true);
    bytes[p0 + 18 * n + i] = a.element ?? 0; view.setUint32(p1 + 4 * i, a.residue ?? i, true);
  });
  return bytes;
}
export const twoChainAtoms = (): Uint8Array => encodeAATM([
  { position: [0, 0, 0], chain: 0, element: 0, residue: 1 }, { position: [3, 0, 0], chain: 0, element: 1, residue: 1, radius: 1.74 },
  { position: [10, 0, 0], chain: 1, element: 2, residue: 2, radius: 1.7 }, { position: [12, 1, 0], chain: 1, element: 3, residue: 3, radius: 2.02 },
], [{ id: 'A', name: 'Alpha', entity: '1', kind: 'protein' }, { id: 'B', name: 'Beta', entity: '2', kind: 'dna' }] as never);
