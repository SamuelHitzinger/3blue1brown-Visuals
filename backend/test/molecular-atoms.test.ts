import { afterEach, expect, spyOn, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { AATM_LIMITS, AATM_RADII, decodeAATM, encodeAATM } from '../src/aatm.js';
import type { AtomsHeader } from '../src/aatm.js';
import { AtomTable, atomsStructureURL, buildAtomsAsset, parseMmcifAtoms, parsePdbAtoms, prepareBundledAtoms, prepareMolecularAtoms } from '../src/molecular-atoms.js';

export const STRUCTURE_CIF = `data_9XYZ
#
_struct.entry_id 9XYZ
_struct.title 'Kinase bound to "ATP" and DNA'
#
loop_
_entity.id
_entity.type
_entity.pdbx_description
1 polymer 'Test kinase'
2 polymer "DNA (5'-D(*CP*G)-3')"
3 non-polymer 'ADENOSINE-5'-TRIPHOSPHATE'
4 non-polymer 'MAGNESIUM ION'
5 water water
#
loop_
_entity_poly.entity_id
_entity_poly.type
_entity_poly.pdbx_seq_one_letter_code
1 'polypeptide(L)'
;MK
;
2 polydeoxyribonucleotide '(DC)(DG)'
#
loop_
_atom_site.group_PDB
_atom_site.id
_atom_site.type_symbol
_atom_site.label_atom_id
_atom_site.label_alt_id
_atom_site.label_comp_id
_atom_site.label_asym_id
_atom_site.label_entity_id
_atom_site.label_seq_id
_atom_site.pdbx_PDB_ins_code
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
_atom_site.occupancy
_atom_site.auth_seq_id
_atom_site.auth_asym_id
_atom_site.pdbx_PDB_model_num
ATOM 1 N N . MET A 1 1 ? 0 0 0 1 1 A 1
ATOM 2 C CA . MET A 1 1 ? 1 0 0 1 1 A 1
ATOM 3 H H . MET A 1 1 ? 0 1 0 1 1 A 1
ATOM 4 C CB A MET A 1 1 ? 2 0 0 0.3 1 A 1
ATOM 5 C CB B MET A 1 1 ? 2 1 0 0.7 1 A 1
ATOM 6 S SD B MET A 1 1 ? 3 1 0 0.7 1 A 1
ATOM 7 S SD A MET A 1 1 ? 3 0 0 0.3 1 A 1
ATOM 8 N N . LYS A 1 2 ? 4 0 0 ? 2 A 1
ATOM 9 P P . DC B 2 1 ? 0 5 0 1 1 C 1
ATOM 10 O "O5'" . DC B 2 1 ? 1 5 0 1 1 C 1
ATOM 11 C "C1'" . DG B 2 2 ? 2 5 0 1 2 C 1
HETATM 12 P PG . ATP C 3 . ? 0 0 5 1 401 A 1
HETATM 13 MG MG . MG D 4 . ? 1 0 5 1 402 A 1
HETATM 14 O O . HOH E 5 . ? 9 9 9 1 501 A 1
HETATM 15 D D1 . HOH E 5 . ? 9 9 9 1 501 A 1
ATOM 16 N N . MET A 1 1 ? 50 50 50 1 1 A 2
#
`;
const source = { accession: '9XYZ', url: 'https://files.rcsb.org/download/9XYZ.cif.gz', sourceSha256: 'a'.repeat(64) };

const originalCache = process.env.MOLECULAR_MODEL_CACHE_DIR;
let fetchSpy: ReturnType<typeof spyOn> | undefined, directory: string | undefined;
afterEach(async () => {
  fetchSpy?.mockRestore(); fetchSpy = undefined;
  if (directory) await rm(directory, { recursive: true, force: true }); directory = undefined;
  if (originalCache === undefined) delete process.env.MOLECULAR_MODEL_CACHE_DIR; else process.env.MOLECULAR_MODEL_CACHE_DIR = originalCache;
});
async function cacheDirectory() { directory = await mkdtemp(join(tmpdir(), 'aha-atoms-test-')); process.env.MOLECULAR_MODEL_CACHE_DIR = directory; return directory; }
function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (input: URL | RequestInfo, init?: RequestInit) => { calls.push({ url: String(input), init }); return handler(String(input), init); }) as typeof fetch) as typeof fetchSpy;
  return calls;
}

test('selects first-model heavy atoms, highest-occupancy alternates, polymer and ligand chains with entity names', async () => {
  const parsed = await parseMmcifAtoms(STRUCTURE_CIF);
  expect(parsed.model).toBe(1); expect(parsed.models).toBe(2);
  expect(parsed.dropped).toEqual({ hydrogens: 2, waters: 1 });
  expect(parsed.title).toBe('Kinase bound to "ATP" and DNA');
  const { header, bytes, summary } = buildAtomsAsset(parsed, source);
  expect(header.count).toBe(10);
  expect(header.chains).toEqual([
    { id: 'A', name: 'Test kinase', entity: '1', kind: 'protein', atomStart: 0, atomCount: 5, residueStart: 0, residueCount: 2 },
    { id: 'C', name: "DNA (5'-D(*CP*G)-3')", entity: '2', kind: 'dna', atomStart: 5, atomCount: 3, residueStart: 2, residueCount: 2 },
    { id: 'A:ATP', name: "ADENOSINE-5'-TRIPHOSPHATE", entity: '3', kind: 'ligand', atomStart: 8, atomCount: 1, residueStart: 4, residueCount: 1 },
    { id: 'A:MG', name: 'MAGNESIUM ION', entity: '4', kind: 'ligand', atomStart: 9, atomCount: 1, residueStart: 5, residueCount: 1 },
  ]);
  expect(header.origin).toEqual([2, 2.5, 2.5]);
  const decoded = decodeAATM(bytes);
  // Alternate B (occupancy 0.7) wins for the whole MET residue; positions are origin-centered.
  expect([...decoded.positions.slice(0, 15)]).toEqual([-2, -2.5, -2.5, -1, -2.5, -2.5, 0, -1.5, -2.5, 1, -1.5, -2.5, 2, -2.5, -2.5]);
  expect([...decoded.element]).toEqual([1, 0, 0, 3, 1, 4, 2, 0, 4, 5]);
  expect([...decoded.radii]).toEqual([...decoded.element].map(code => Math.fround(AATM_RADII[code])));
  expect([...decoded.residue]).toEqual([0, 0, 0, 0, 1, 2, 2, 3, 4, 5]);
  expect([...decoded.chain]).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 2, 3]);
  // Bounds enclose every sphere in the local frame.
  for (let i = 0; i < header.count; i++) for (let a = 0; a < 3; a++) {
    expect(decoded.positions[3 * i + a] - decoded.radii[i]).toBeGreaterThanOrEqual(header.bounds.min[a]);
    expect(decoded.positions[3 * i + a] + decoded.radii[i]).toBeLessThanOrEqual(header.bounds.max[a]);
  }
  expect(header.provenance).toMatchObject({ source: 'RCSB PDB', accession: '9XYZ', model: 1, altloc: 'highest-occupancy', license: 'CC0 1.0', format: 'mmCIF' });
  expect(header.provenance.selection).toContain('2 atoms dropped');
  expect(summary).toMatchObject({ kind: 'atoms', count: 10, units: 'angstrom', bounds: header.bounds });
  expect(summary.chains.map(c => c.id)).toEqual(['A', 'C', 'A:ATP', 'A:MG']);
});

test('chain and ligand selection, CRLF input and deterministic bytes', async () => {
  const parsed = await parseMmcifAtoms(STRUCTURE_CIF.replace(/\n/g, '\r\n'));
  const all = buildAtomsAsset(parsed, source), again = buildAtomsAsset(await parseMmcifAtoms(STRUCTURE_CIF), source);
  expect(all.bytes).toEqual(again.bytes);
  expect(buildAtomsAsset(parsed, source, { ligands: false }).header.chains.map(c => c.id)).toEqual(['A', 'C']);
  expect(buildAtomsAsset(parsed, source, { chains: ['C'] }).header.count).toBe(3);
  // An author chain selects its polymer and the ligands deposited under that author chain.
  expect(buildAtomsAsset(parsed, source, { chains: ['A'] }).header.chains.map(c => c.id)).toEqual(['A', 'A:ATP', 'A:MG']);
  expect(buildAtomsAsset(parsed, source, { chains: ['A:MG'] }).header.count).toBe(1);
  expect(() => buildAtomsAsset(parsed, source, { chains: ['Z'] })).toThrow('Requested chain Z has no selected atoms (available polymer chains: A, C)');
  expect(() => buildAtomsAsset(parsed, source, { chains: ['A:MG'], ligands: false })).toThrow('No heavy atoms remain');
});

test('infers kinds without entity tables, keeps assembly copies distinct and disambiguates ligand IDs', async () => {
  const rows = [
    'ATOM 1 C CA . ALA A 1 1 0 0 0 A', 'ATOM 2 P P . DA B 1 1 5 0 0 B', 'ATOM 3 P P . U C 1 1 9 0 0 C',
    'HETATM 4 C C1 . NAG D 1 1 0 3 0 A', 'HETATM 5 C C1 . NAG E 1 2 0 4 0 A',
    'ATOM 6 C CA . ALA A-2 1 1 1 1 1 A-2', 'HETATM 7 FE FE . HEM F 1 3 1 1 1 A',
  ];
  const text = ['data_1ABC', 'loop_', ...['group_PDB', 'id', 'type_symbol', 'label_atom_id', 'label_alt_id', 'label_comp_id', 'label_asym_id', 'label_entity_id', 'auth_seq_id', 'Cartn_x', 'Cartn_y', 'Cartn_z', 'auth_asym_id'].map(n => `_atom_site.${n}`), ...rows].join('\n');
  const { header } = buildAtomsAsset(await parseMmcifAtoms(text), source);
  expect(header.chains.map(c => [c.id, c.kind, c.atomCount, c.residueCount])).toEqual([
    ['A', 'protein', 1, 1], ['B', 'dna', 1, 1], ['C', 'rna', 1, 1], ['A:NAG', 'ligand', 2, 2], ['A-2', 'protein', 1, 1], ['A:HEM', 'ligand', 1, 1]]);
  expect(header.chains.find(c => c.id === 'A:HEM')!.name).toBe('HEM');
  expect(header.chains.every(c => c.entity === '1')).toBe(true);
});

test('declared ligand entities sharing a first residue name receive distinct chain IDs', async () => {
  const text = ['data_1ABC', 'loop_', '_entity.id', '_entity.type', '_entity.pdbx_description', "1 branched 'NAG-NAG glycan'", "2 non-polymer 'N-ACETYL-D-GLUCOSAMINE'",
    'loop_', ...['group_PDB', 'type_symbol', 'label_atom_id', 'label_comp_id', 'label_asym_id', 'label_entity_id', 'auth_seq_id', 'Cartn_x', 'Cartn_y', 'Cartn_z', 'auth_asym_id'].map(n => `_atom_site.${n}`),
    'HETATM C C1 NAG B 1 1 0 0 0 A', 'HETATM C C1 NAG B 1 2 1 0 0 A', 'HETATM C C1 NAG C 2 3 2 0 0 A'].join('\n');
  const { header } = buildAtomsAsset(await parseMmcifAtoms(text), source);
  expect(header.chains.map(c => [c.id, c.name, c.residueCount])).toEqual([['A:NAG', 'NAG-NAG glycan', 2], ['A:NAG:2', 'N-ACETYL-D-GLUCOSAMINE', 1]]);
});

test('requires coordinates and rejects empty or malformed atom tables', async () => {
  await expect(parseMmcifAtoms('data_X\n_struct.title x\n')).rejects.toThrow('no _atom_site');
  await expect(parseMmcifAtoms('data_X\nloop_\n_atom_site.id\n_atom_site.label_asym_id\n1 A\n')).rejects.toThrow('no Cartesian coordinates');
  await expect(parseMmcifAtoms('data_X\nloop_\n_atom_site.label_atom_id\n_atom_site.label_comp_id\n_atom_site.label_asym_id\n_atom_site.Cartn_x\n_atom_site.Cartn_y\n_atom_site.Cartn_z\nCA ALA A abc 0 0\n')).rejects.toThrow('invalid Cartn_x');
  const onlyWater = 'data_X\nloop_\n_atom_site.label_atom_id\n_atom_site.label_comp_id\n_atom_site.label_asym_id\n_atom_site.Cartn_x\n_atom_site.Cartn_y\n_atom_site.Cartn_z\nO HOH A 0 0 0\n';
  expect(() => buildAtomsAsset(parsePdbAtoms('ATOM      1  O   HOH A   1       0.000   0.000   0.000  1.00  0.00           O'), source)).toThrow('No heavy atoms remain');
  const water = await parseMmcifAtoms(onlyWater);
  expect(water.dropped.waters).toBe(1);
  expect(() => buildAtomsAsset(water, source)).toThrow('No heavy atoms remain');
});

test('enforces atom and chain limits with actionable errors', () => {
  const table = new AtomTable();
  for (let i = 0; i < 6; i++) table.push({ element: 'C', name: 'C1', alt: '', comp: `L${i}`, labelAsym: `L${i}`, authAsym: 'A', entity: `e${i}`, authSeq: String(i), insertion: '', labelSeq: '', hetero: true, x: i, y: 0, z: 0, occupancy: 1 });
  const parsed = { format: 'mmCIF' as const, table, entities: new Map(Array.from({ length: 6 }, (_, i) => [`e${i}`, { type: 'non-polymer' }])), componentNames: new Map(), model: 1, models: 1, dropped: { hydrogens: 0, waters: 0 } };
  expect(() => buildAtomsAsset(parsed, { ...source, assembly: '1' }, {}, { atoms: 5, chains: 100 })).toThrow('Selection has 6 heavy atoms; atoms assets are limited to 5. Select fewer chains with pdbChains, use the deposited model instead of an assembly or set ligands:false.');
  expect(() => buildAtomsAsset(parsed, source, {}, { atoms: 100, chains: 5 })).toThrow('Selection has 6 chains; atoms assets are limited to 5');
  expect(buildAtomsAsset(parsed, source).header.chains).toHaveLength(6);
});

function header(count: number, extra: Partial<AtomsHeader> = {}): AtomsHeader {
  return { count, units: 'angstrom', origin: [1, 2, 3], bounds: { min: [-3, -3, -3], max: [3, 3, 3] },
    chains: [{ id: 'A', name: 'x', kind: 'protein', atomStart: 0, atomCount: count, residueStart: 0, residueCount: 1 }],
    provenance: { source: 'RCSB PDB', accession: '9XYZ', model: 1, altloc: 'highest-occupancy', license: 'CC0 1.0' }, ...extra };
}
const arrays = (n: number) => ({ positions: Float32Array.from({ length: 3 * n }, (_, i) => i / 4 - 1), radii: new Float32Array(n).fill(1.9), chain: new Uint16Array(n), element: Uint8Array.from({ length: n }, (_, i) => i % 6), residue: new Uint32Array(n) });

test('encodes the exact AATM v1 little-endian layout with zero padding', () => {
  for (const n of [1, 2, 3, 5]) {
    const h = header(n), bytes = encodeAATM(h, arrays(n)), view = new DataView(bytes.buffer);
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe('AATM');
    expect(view.getUint32(4, true)).toBe(1);
    const headerBytes = view.getUint32(8, true), json = new TextEncoder().encode(JSON.stringify(h));
    expect(headerBytes).toBe(json.length);
    expect(JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + headerBytes)))).toEqual(h);
    const positions = (12 + headerBytes + 3) & ~3;
    for (let i = 12 + headerBytes; i < positions; i++) expect(bytes[i]).toBe(0);
    expect(view.getFloat32(positions, true)).toBe(-1);
    expect(view.getFloat32(positions + 4 * (3 * n - 1), true)).toBe((3 * n - 1) / 4 - 1);
    const radii = positions + 12 * n, chain = radii + 4 * n, element = chain + 2 * n, residue = (element + n + 3) & ~3;
    expect(view.getFloat32(radii, true)).toBeCloseTo(1.9, 6);
    expect(bytes[element + n - 1]).toBe((n - 1) % 6);
    for (let i = element + n; i < residue; i++) expect(bytes[i]).toBe(0);
    expect(bytes.length).toBe(residue + 4 * n);
    const decoded = decodeAATM(bytes);
    expect(decoded.header).toEqual(h);
    expect(decoded.positions).toEqual(arrays(n).positions);
    expect(decoded.element).toEqual(arrays(n).element);
  }
});

test('decoder rejects corrupt or inconsistent files and the encoder enforces limits', () => {
  const good = encodeAATM(header(3), arrays(3));
  const mutate = (fn: (b: Uint8Array, v: DataView) => void) => { const b = good.slice(); fn(b, new DataView(b.buffer)); return () => decodeAATM(b); };
  expect(mutate(b => { b[0] = 0x42; })).toThrow('Not an AATM');
  expect(mutate((_, v) => v.setUint32(4, 2, true))).toThrow('Unsupported AATM version');
  expect(() => decodeAATM(good.subarray(0, good.length - 1))).toThrow('byte length');
  const headerBytes = new DataView(good.buffer).getUint32(8, true), positions = (12 + headerBytes + 3) & ~3;
  if (positions > 12 + headerBytes) expect(mutate(b => { b[12 + headerBytes] = 1; })).toThrow('padding');
  const chainOffset = positions + 16 * 3;
  expect(mutate((_, v) => v.setUint16(chainOffset, 7, true))).toThrow('out of range');
  expect(mutate((_, v) => v.setFloat32(positions, NaN, true))).toThrow('not finite');
  expect(() => encodeAATM(header(3, { chains: [{ id: 'A', name: 'x', kind: 'protein', atomStart: 0, atomCount: 2, residueStart: 0, residueCount: 1 }] }), arrays(3))).not.toThrow();
  expect(() => decodeAATM(encodeAATM(header(3, { chains: [{ id: 'A', name: 'x', kind: 'protein', atomStart: 0, atomCount: 2, residueStart: 0, residueCount: 1 }] }), arrays(3)))).toThrow('cover every atom');
  expect(() => encodeAATM(header(AATM_LIMITS.atoms + 1), arrays(1))).toThrow('limit is 2,000,000');
  expect(() => encodeAATM(header(2), arrays(1))).toThrow('lengths');
  expect(() => decodeAATM(new Uint8Array(AATM_LIMITS.bytes + 1))).toThrow('exceeds 64 MB');
});

test('bundled fixtures prepare offline through the legacy PDB and mmCIF paths', async () => {
  const crambin = await prepareBundledAtoms('1crn'), alias = await prepareBundledAtoms('1crn-surface');
  expect(alias.bytes).toEqual(crambin.bytes);
  expect(crambin.header.count).toBe(327);
  expect(crambin.header.chains).toEqual([{ id: 'A', name: 'CRAMBIN', kind: 'protein', atomStart: 0, atomCount: 327, residueStart: 0, residueCount: 46 }]);
  expect(crambin.header.provenance).toMatchObject({ accession: '1CRN', format: 'PDB', bundled: 'fixture:1crn', license: 'CC0 1.0', url: 'https://files.rcsb.org/download/1CRN.pdb' });
  const pdbText = (await readFile(new URL('../../shared/animlib/fixtures/biological/1crn/source/1CRN.pdb', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  expect(crambin.header.provenance.sourceSha256).toBe(createHash('sha256').update(pdbText).digest('hex'));
  const dna = await prepareBundledAtoms('1bna');
  expect(dna.header.count).toBe(486);
  expect(dna.header.chains.map(c => [c.id, c.kind, c.atomCount, c.residueCount])).toEqual([['A', 'dna', 243, 12], ['B', 'dna', 243, 12]]);
  expect(dna.header.provenance.selection).toContain('waters removed (80 atoms)');
  expect((await prepareBundledAtoms('1bna', { chains: ['B'] })).header.count).toBe(243);
  await expect(prepareBundledAtoms('../1crn')).rejects.toThrow('Unknown bundled atoms fixtureId');
  await expect(prepareBundledAtoms('1crn', { assembly: '1' })).rejects.toThrow('omit assembly');
});

test('legacy PDB reader keeps the first MODEL, promotes SEQRES HETATM residues and names ligands from HETNAM', () => {
  const line = (record: string, serial: number, name: string, comp: string, chain: string, seq: number, x: number, element: string, alt = ' ', occupancy = 1) =>
    `${record}${String(serial).padStart(5)} ${name.padEnd(4)}${alt}${comp.padStart(3)} ${chain}${String(seq).padStart(4)}    ${x.toFixed(3).padStart(8)}${'0.000'.padStart(8)}${'0.000'.padStart(8)}${occupancy.toFixed(2).padStart(6)}  0.00          ${element.padStart(2)}`;
  const text = ['SEQRES   1 A    2  ALA MSE', 'HETNAM     HEM PROTOPORPHYRIN IX CONTAINING FE', 'COMPND    MOL_ID: 1; MOLECULE: TEST; CHAIN: A;', 'MODEL        1',
    line('ATOM  ', 1, ' CA', 'ALA', 'A', 1, 0, 'C'), line('HETATM', 2, 'SE', 'MSE', 'A', 2, 1, 'SE'), line('ATOM  ', 3, ' H', 'ALA', 'A', 1, 2, 'H'),
    line('HETATM', 4, 'FE', 'HEM', 'A', 100, 3, 'FE'), line('HETATM', 5, ' O', 'HOH', 'A', 200, 4, 'O'),
    line('ATOM  ', 6, ' CB', 'ALA', 'A', 1, 5, 'C', 'A', 0.4), line('ATOM  ', 7, ' CB', 'ALA', 'A', 1, 6, 'C', 'B', 0.6),
    'ENDMDL', 'MODEL        2', line('ATOM  ', 8, ' CA', 'ALA', 'A', 1, 50, 'C'), 'ENDMDL'].join('\n');
  const parsed = parsePdbAtoms(text);
  expect(parsed.models).toBe(2); expect(parsed.dropped).toEqual({ hydrogens: 1, waters: 1 });
  const { header, bytes } = buildAtomsAsset(parsed, source);
  expect(header.chains.map(c => [c.id, c.kind, c.atomCount, c.name])).toEqual([['A', 'protein', 3, 'TEST'], ['A:HEM', 'ligand', 1, 'PROTOPORPHYRIN IX CONTAINING FE']]);
  const decoded = decodeAATM(bytes);
  // CA, CB (alternate B, x=6) in residue 1, then SE; the Fe ligand is an "other" element.
  expect([...decoded.positions].filter((_, i) => i % 3 === 0).map(x => x + header.origin[0])).toEqual([0, 6, 1, 3]);
  expect([...decoded.element]).toEqual([0, 0, 5, 5]);
});

test('downloads bounded gzip mmCIF from the fixed RCSB URL once, verifies the hash-keyed cache and recovers from corruption', async () => {
  const root = await cacheDirectory(), gz = gzipSync(STRUCTURE_CIF);
  const calls = mockFetch(() => new Response(gz));
  const first = await prepareMolecularAtoms({ accession: '9xyz', assembly: '1' });
  expect(calls.map(c => c.url)).toEqual([atomsStructureURL('9XYZ', '1')]);
  expect(calls[0].url).toBe('https://files.rcsb.org/download/9XYZ-assembly1.cif.gz');
  expect(calls[0].init?.redirect).toBe('error');
  expect(first.header.provenance).toMatchObject({ accession: '9XYZ', assembly: '1', url: calls[0].url, sourceSha256: createHash('sha256').update(gz).digest('hex') });
  const hash = first.header.provenance.sourceSha256 as string;
  expect((await readdir(root)).sort()).toEqual([`${hash}.cif.gz`, 'atoms-9XYZ-assembly1.json'].sort());
  // Cached: no network; identical bytes.
  expect((await prepareMolecularAtoms({ accession: '9XYZ', assembly: '1' })).bytes).toEqual(first.bytes);
  expect(calls).toHaveLength(1);
  // Different selection reuses the cached download.
  expect((await prepareMolecularAtoms({ accession: '9XYZ', assembly: '1', ligands: false })).header.count).toBe(8);
  expect(calls).toHaveLength(1);
  await writeFile(join(root, `${hash}.cif.gz`), 'tampered');
  expect((await prepareMolecularAtoms({ accession: '9XYZ', assembly: '1', chains: ['C'] })).header.count).toBe(3);
  expect(calls).toHaveLength(2);
  // The deposited model is a separate cache entry and URL; plain-text responses are accepted.
  mockFetch(() => new Response(STRUCTURE_CIF));
  expect((await prepareMolecularAtoms({ accession: '9XYZ' })).header.provenance.assembly).toBeUndefined();
});

test('shares concurrent downloads and validates inputs before any network access', async () => {
  await cacheDirectory();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const calls = mockFetch(async () => { await gate; return new Response(gzipSync(STRUCTURE_CIF)); });
  const both = Promise.all([prepareMolecularAtoms({ accession: '8XYZ' }), prepareMolecularAtoms({ accession: '8XYZ', chains: ['A'] })]);
  await new Promise(resolve => setTimeout(resolve, 10));
  release();
  const [all, chainA] = await both;
  expect(calls).toHaveLength(1);
  expect(all.header.count).toBe(10); expect(chainA.header.count).toBe(7);
  for (const input of [{ accession: 'XYZ' }, { accession: '9XYZ', assembly: '0' }, { accession: '9XYZ', assembly: 'all' }, { accession: '9XYZ', chains: [] }, { accession: '9XYZ', chains: ['A B'] }, { accession: '9XYZ', ligands: 'no' as unknown as boolean }])
    await expect(prepareMolecularAtoms(input)).rejects.toThrow();
  expect(calls).toHaveLength(1);
});

test('reports missing entries and enforces download byte limits', async () => {
  await cacheDirectory();
  mockFetch(() => new Response('not found', { status: 404 }));
  await expect(prepareMolecularAtoms({ accession: '7XYZ', assembly: '2' })).rejects.toThrow('RCSB has no assembly 2 for 7XYZ');
  mockFetch(() => new Response('x', { status: 503 }));
  await expect(prepareMolecularAtoms({ accession: '7XYZ' })).rejects.toThrow('RCSB download failed (503)');
  mockFetch(() => new Response('x', { headers: { 'content-length': String(200 * 1024 * 1024) } }));
  await expect(prepareMolecularAtoms({ accession: '7XYZ' })).rejects.toThrow('exceeds the 96 MB limit');
  const chunk = new Uint8Array(1024 * 1024);
  let sent = 0;
  mockFetch(() => new Response(new ReadableStream({ pull(controller) { if (sent++ > 100) controller.close(); else controller.enqueue(chunk); } })));
  await expect(prepareMolecularAtoms({ accession: '7XYZ' })).rejects.toThrow('exceeds the 96 MB limit');
  mockFetch(() => new Response(new Uint8Array([0x1f, 0x8b, 1, 2, 3])));
  await expect(prepareMolecularAtoms({ accession: '7XYZ' })).rejects.toThrow('not valid gzip');
});

test('aborts before download and cancels the shared request when the only waiter aborts', async () => {
  await cacheDirectory();
  const calls = mockFetch((_, init) => new Promise<Response>((_, reject) => init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason), { once: true })));
  const controller = new AbortController();
  controller.abort(new Error('cancelled early'));
  await expect(prepareMolecularAtoms({ accession: '6XYZ' }, controller.signal)).rejects.toThrow('cancelled early');
  expect(calls).toHaveLength(0);
  const later = new AbortController(), pending = prepareMolecularAtoms({ accession: '6XYZ' }, later.signal);
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(calls).toHaveLength(1);
  later.abort(new Error('cancelled later'));
  await expect(pending).rejects.toThrow('cancelled later');
  expect(calls[0].init!.signal!.aborted).toBe(true);
  // A later request starts fresh instead of joining the aborted download.
  mockFetch(() => new Response(gzipSync(STRUCTURE_CIF)));
  expect((await prepareMolecularAtoms({ accession: '6XYZ' })).header.count).toBe(10);
});
