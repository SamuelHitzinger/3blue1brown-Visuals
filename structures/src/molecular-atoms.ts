import { createHash } from 'node:crypto';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { AtomsChain, Bounds3D, Vec3 } from 'animlib/core';
import { atomicWrite } from './files.js';
import { column, readCif } from './mmcif.js';
import { AATM_LIMITS, AATM_RADII, encodeAATM, residueRange } from './aatm.js';
import type { AtomsHeader, AtomsProvenanceHeader } from './aatm.js';

/**
 * Host preparation of every-heavy-atom AATM v1 assets from wwPDB structures (RCSB PDB, CC0).
 * Coordinates stay in the host cache and the content-addressed asset; agents see summaries only.
 */
export const ATOMS_GENERATOR = 'aha-atoms-v1';
export const ATOMS_DOWNLOAD_LIMITS = { compressedBytes: 96 * 1024 * 1024, textBytes: 320 * 1024 * 1024, timeoutMs: 120_000 } as const;
const ALTLOC_POLICY = 'Per residue, the alternate location with the highest mean occupancy (ties: lexicographically first ID); atoms without an alternate ID are always kept; duplicate atom names keep the first record.';
const WATER = new Set(['HOH', 'DOD', 'WAT', 'H2O', 'D2O']);
const PROTEIN = new Set('ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL MSE SEC PYL UNK'.split(' '));
const DNA = new Set('DA DC DG DT DI DU DN'.split(' '));
const RNA = new Set('A C G U I N'.split(' '));
const ELEMENT_CODES: Record<string, number> = { C: 0, N: 1, O: 2, S: 3, P: 4 };
const digest = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const cacheDirectory = () => resolve(process.env.MOLECULAR_MODEL_CACHE_DIR ?? 'data/molecular-model-cache');

export type AtomsKind = AtomsChain['kind'];
export interface EntityInfo { type?: string; polyType?: string; description?: string }
/** Columnar first-model heavy-atom records with interned strings (memory-bounded for 2M atoms). */
export class AtomTable {
  readonly strings: string[] = [''];
  private readonly ids = new Map<string, number>([['', 0]]);
  readonly x: number[] = []; readonly y: number[] = []; readonly z: number[] = []; readonly occupancy: number[] = [];
  readonly element: number[] = []; readonly name: number[] = []; readonly alt: number[] = []; readonly comp: number[] = [];
  readonly labelAsym: number[] = []; readonly authAsym: number[] = []; readonly entity: number[] = [];
  readonly residue: number[] = []; readonly authSeq: number[] = []; readonly hetero: number[] = [];
  get length() { return this.x.length; }
  intern(value: string): number {
    let id = this.ids.get(value);
    if (id === undefined) { id = this.strings.length; this.strings.push(value); this.ids.set(value, id); }
    return id;
  }
  push(a: { element: string; name: string; alt: string; comp: string; labelAsym: string; authAsym: string; entity: string; authSeq: string; insertion: string; labelSeq: string; hetero: boolean; x: number; y: number; z: number; occupancy: number }) {
    this.x.push(a.x); this.y.push(a.y); this.z.push(a.z); this.occupancy.push(a.occupancy);
    this.element.push(this.intern(a.element)); this.name.push(this.intern(a.name)); this.alt.push(this.intern(a.alt));
    this.comp.push(this.intern(a.comp)); this.labelAsym.push(this.intern(a.labelAsym)); this.authAsym.push(this.intern(a.authAsym));
    this.entity.push(this.intern(a.entity)); this.authSeq.push(this.intern(a.authSeq));
    this.residue.push(this.intern(`${a.authSeq}\u0000${a.insertion}\u0000${a.labelSeq}`)); this.hetero.push(a.hetero ? 1 : 0);
  }
}
export interface ParsedStructure {
  format: 'mmCIF' | 'PDB';
  table: AtomTable;
  entities: Map<string, EntityInfo>;
  componentNames: Map<string, string>;
  title?: string;
  /** Model number of the retained (first) model. */
  model: number;
  models: number;
  dropped: { hydrogens: number; waters: number };
}

function elementOf(symbol: string | null, atomName: string): string {
  const value = (symbol ?? '').trim().toUpperCase();
  if (value) return value;
  const letters = atomName.replace(/^[^A-Za-z]+/, '');
  return (letters[0] ?? '').toUpperCase();
}
const hydrogen = (element: string) => element === 'H' || element === 'D';
const number = (value: string | null, label: string): number => {
  const result = value === null ? NaN : Number(value);
  if (!Number.isFinite(result)) throw new Error(`Malformed structure: invalid ${label} value`);
  return result;
};

const ATOM_SITE = ['group_pdb', 'type_symbol', 'label_atom_id', 'auth_atom_id', 'label_alt_id', 'label_comp_id', 'auth_comp_id',
  'label_asym_id', 'auth_asym_id', 'label_entity_id', 'label_seq_id', 'auth_seq_id', 'pdbx_pdb_ins_code',
  'cartn_x', 'cartn_y', 'cartn_z', 'occupancy', 'pdbx_pdb_model_num'] as const;
const C = Object.fromEntries(ATOM_SITE.map((name, index) => [name, index])) as Record<typeof ATOM_SITE[number], number>;

/** Parse the first model of an mmCIF `_atom_site` loop; hydrogens and waters are dropped while streaming. */
export async function parseMmcifAtoms(text: string, signal?: AbortSignal): Promise<ParsedStructure> {
  const table = new AtomTable(), models = new Set<string>(), dropped = { hydrogens: 0, waters: 0 };
  let firstModel: string | null | undefined, present: readonly boolean[] = [];
  const tables = await readCif(text, { signal, keep: new Set(['_entity', '_entity_poly', '_chem_comp', '_struct']), stream: {
    category: '_atom_site', columns: ATOM_SITE,
    begin(columns) {
      present = columns;
      if (!present[C.cartn_x] || !present[C.cartn_y] || !present[C.cartn_z]) throw new Error('Malformed mmCIF: _atom_site has no Cartesian coordinates');
      if (!present[C.label_asym_id] && !present[C.auth_asym_id]) throw new Error('Malformed mmCIF: _atom_site has no chain identifiers');
      if (!present[C.label_comp_id] && !present[C.auth_comp_id]) throw new Error('Malformed mmCIF: _atom_site has no residue names');
      if (!present[C.label_atom_id] && !present[C.auth_atom_id]) throw new Error('Malformed mmCIF: _atom_site has no atom names');
    },
    row(row) {
      const model = row.get(C.pdbx_pdb_model_num);
      if (firstModel === undefined) firstModel = model;
      models.add(model ?? '');
      if (model !== firstModel) return;
      const name = row.get(C.label_atom_id) ?? row.get(C.auth_atom_id) ?? '';
      const element = elementOf(row.get(C.type_symbol), name);
      if (hydrogen(element)) { dropped.hydrogens++; return; }
      const comp = row.get(C.label_comp_id) ?? row.get(C.auth_comp_id) ?? '';
      if (WATER.has(comp.toUpperCase())) { dropped.waters++; return; }
      const labelAsym = row.get(C.label_asym_id) ?? row.get(C.auth_asym_id) ?? '';
      table.push({ element, name, comp, labelAsym, alt: row.get(C.label_alt_id) ?? '',
        authAsym: row.get(C.auth_asym_id) ?? labelAsym, entity: row.get(C.label_entity_id) ?? '',
        authSeq: row.get(C.auth_seq_id) ?? row.get(C.label_seq_id) ?? '', insertion: row.get(C.pdbx_pdb_ins_code) ?? '', labelSeq: row.get(C.label_seq_id) ?? '',
        hetero: (row.get(C.group_pdb) ?? 'ATOM').toUpperCase() === 'HETATM',
        x: number(row.get(C.cartn_x), 'Cartn_x'), y: number(row.get(C.cartn_y), 'Cartn_y'), z: number(row.get(C.cartn_z), 'Cartn_z'),
        occupancy: present[C.occupancy] && row.get(C.occupancy) !== null ? number(row.get(C.occupancy), 'occupancy') : 1 });
    },
  } });
  if (firstModel === undefined) throw new Error('Structure has no _atom_site records');
  const entities = new Map<string, EntityInfo>();
  const entity = tables.get('_entity'), ids = column(entity, 'id'), types = column(entity, 'type'), descriptions = column(entity, 'pdbx_description');
  ids.forEach((id, i) => { if (id !== null) entities.set(id, { type: types[i]?.toLowerCase() ?? undefined, description: descriptions[i] ?? undefined }); });
  const poly = tables.get('_entity_poly'), polyIds = column(poly, 'entity_id'), polyTypes = column(poly, 'type');
  polyIds.forEach((id, i) => { if (id !== null) entities.set(id, { ...entities.get(id), type: entities.get(id)?.type ?? 'polymer', polyType: polyTypes[i]?.toLowerCase() ?? undefined }); });
  const componentNames = new Map<string, string>(), chem = tables.get('_chem_comp'), chemIds = column(chem, 'id'), chemNames = column(chem, 'name');
  chemIds.forEach((id, i) => { if (id !== null && chemNames[i]) componentNames.set(id, chemNames[i]!.trim()); });
  const title = column(tables.get('_struct'), 'title')[0] ?? undefined;
  const firstNumber = Number(firstModel);
  return { format: 'mmCIF', table, entities, componentNames, title: title?.trim() || undefined, model: Number.isInteger(firstNumber) ? firstNumber : 1, models: models.size, dropped };
}

/** Minimal legacy-PDB reader for bundled fixtures: first MODEL, ATOM/HETATM, SEQRES, COMPND, HETNAM, TITLE. */
export function parsePdbAtoms(text: string): ParsedStructure {
  const lines = text.split(/\r?\n/), seqres = new Map<string, Set<string>>(), names = new Map<string, string>(), componentNames = new Map<string, string>();
  const titles: string[] = [];
  let molecule = '';
  for (const line of lines) {
    if (line.startsWith('SEQRES')) { const chain = line.slice(11, 12).trim(), set = seqres.get(chain) ?? new Set<string>(); for (const n of line.slice(19, 70).trim().split(/\s+/)) if (n) set.add(n); seqres.set(chain, set); }
    else if (line.startsWith('TITLE ')) titles.push(line.slice(10).trim());
    else if (line.startsWith('HETNAM')) { const id = line.slice(11, 14).trim(), value = line.slice(15).trim(); componentNames.set(id, componentNames.has(id) ? `${componentNames.get(id)}${value}` : value); }
  }
  for (const field of lines.filter(l => l.startsWith('COMPND')).map(l => l.slice(10).trim()).join(' ').split(';')) {
    const value = field.trim();
    if (value.startsWith('MOLECULE:')) molecule = value.slice(9).trim();
    if (value.startsWith('CHAIN:')) for (const chain of value.slice(6).split(',')) names.set(chain.trim(), molecule);
  }
  const table = new AtomTable(), entities = new Map<string, EntityInfo>(), dropped = { hydrogens: 0, waters: 0 };
  let model = 1, models = 0, inModel = false, done = false;
  for (const line of lines) {
    if (line.startsWith('MODEL ')) { models++; if (models === 1) { model = Number(line.slice(10, 14)) || 1; inModel = true; } else done = true; continue; }
    if (done) continue;
    if (line.startsWith('ENDMDL')) { if (inModel) done = true; continue; }
    if (!line.startsWith('ATOM  ') && !line.startsWith('HETATM')) continue;
    const name = line.slice(12, 16).trim(), comp = line.slice(17, 20).trim(), chain = line.slice(21, 22).trim();
    const element = elementOf(line.slice(76, 78), line.slice(12, 14));
    if (hydrogen(element)) { dropped.hydrogens++; continue; }
    if (WATER.has(comp)) { dropped.waters++; continue; }
    const hetero = line.startsWith('HETATM'), sequence = line.slice(22, 26).trim(), insertion = line.slice(26, 27).trim();
    const polymer = !hetero || !!seqres.get(chain)?.has(comp);
    const entity = polymer ? `polymer:${chain}` : `het:${comp}`;
    if (!entities.has(entity)) entities.set(entity, polymer ? { type: 'polymer', description: names.get(chain) || undefined } : { type: 'non-polymer', description: componentNames.get(comp) });
    table.push({ element, name, comp, alt: line.slice(16, 17).trim(), labelAsym: polymer ? chain : `${chain}|${sequence}${insertion}`, authAsym: chain, entity,
      authSeq: sequence, insertion, labelSeq: '', hetero, x: number(line.slice(30, 38), 'x'), y: number(line.slice(38, 46), 'y'), z: number(line.slice(46, 54), 'z'),
      occupancy: line.slice(54, 60).trim() ? number(line.slice(54, 60), 'occupancy') : 1 });
  }
  if (!table.length && !dropped.hydrogens && !dropped.waters) throw new Error('Structure has no ATOM/HETATM records');
  return { format: 'PDB', table, entities, componentNames, title: titles.join(' ').replace(/\s+/g, ' ').trim() || undefined, model, models: Math.max(1, models), dropped };
}

function polymerKind(info: EntityInfo | undefined, comps: Iterable<string>): AtomsKind {
  const type = info?.polyType ?? '';
  if (type.startsWith('polypeptide')) return 'protein';
  if (type.startsWith('polydeoxyribonucleotide')) return 'dna';
  if (type === 'polyribonucleotide') return 'rna';
  let protein = 0, dna = 0, rna = 0;
  for (const comp of comps) { if (PROTEIN.has(comp)) protein++; else if (DNA.has(comp)) dna++; else if (RNA.has(comp)) rna++; }
  return dna > protein && dna >= rna ? 'dna' : rna > protein && rna > dna ? 'rna' : 'protein';
}

export interface AtomsSource {
  accession: string; url: string; sourceSha256: string; assembly?: string; bundled?: string;
}
export interface AtomsSelection { ligands?: boolean; chains?: string[] }
export interface AtomsSummary {
  kind: 'atoms'; count: number; units: 'angstrom';
  /** residueRange: [min, max] author residue numbers (select domains with s.atoms source residues). */
  chains: { id: string; name: string; kind: AtomsKind; atomCount: number; residueRange?: [number, number] }[];
  chainsOmitted?: number;
  bounds: Bounds3D; origin: Vec3;
  provenance: { source: string; accession: string; assembly?: string; model: number; url: string; sourceSha256: string; license: string; altloc: string; selection: string; title?: string };
}
export interface PreparedAtoms { bytes: Uint8Array<ArrayBuffer>; header: AtomsHeader; summary: AtomsSummary }

interface ChainGroup { key: string; kind: AtomsKind; auth: string; label: string; entity: string; comps: string[]; atoms: number[]; id?: string }

/** Select, order, center and encode one AATM v1 asset. Pure apart from the supplied parse result. */
export function buildAtomsAsset(parsed: ParsedStructure, source: AtomsSource, selection: AtomsSelection = {}, limits: { atoms: number; chains: number } = AATM_LIMITS): PreparedAtoms {
  const t = parsed.table, s = t.strings, n = t.length, ligands = selection.ligands ?? true;
  const residueKey = (i: number) => `${t.labelAsym[i]},${t.authAsym[i]},${t.residue[i]}`;
  // Entity-declared waters (non-standard residue names) are dropped too.
  const water = (i: number) => parsed.entities.get(s[t.entity[i]])?.type === 'water';
  let waters = parsed.dropped.waters;
  // Alternate locations: one conformer per residue.
  const alternates = new Map<string, Map<number, { sum: number; count: number }>>();
  for (let i = 0; i < n; i++) if (t.alt[i]) {
    const key = residueKey(i), byAlt = alternates.get(key) ?? new Map<number, { sum: number; count: number }>();
    const entry = byAlt.get(t.alt[i]) ?? { sum: 0, count: 0 };
    entry.sum += t.occupancy[i]; entry.count++; byAlt.set(t.alt[i], entry); alternates.set(key, byAlt);
  }
  const chosen = new Map<string, number>();
  for (const [key, byAlt] of alternates) {
    let best = -1, bestMean = -Infinity;
    for (const [alt, { sum, count }] of byAlt) {
      const mean = sum / count;
      if (mean > bestMean || mean === bestMean && s[alt] < s[best]) { best = alt; bestMean = mean; }
    }
    chosen.set(key, best);
  }
  const groups = new Map<string, ChainGroup>(), labelKinds = new Map<string, AtomsKind>(), seen = new Set<string>();
  let alternatesDropped = 0;
  // Classify each label chain once from its entity (or residue names when no entity table exists).
  const kindOf = (i: number): AtomsKind => {
    const labelKey = `${t.labelAsym[i]},${t.authAsym[i]}`;
    let kind = labelKinds.get(labelKey);
    if (!kind) {
      const info = parsed.entities.get(s[t.entity[i]]), type = info?.type;
      if (type === 'polymer') kind = polymerKind(info, [s[t.comp[i]]]);
      else if (type === 'non-polymer' || type === 'branched' || type === 'macrolide') kind = 'ligand';
      else kind = t.hetero[i] && !PROTEIN.has(s[t.comp[i]]) && !DNA.has(s[t.comp[i]]) && !RNA.has(s[t.comp[i]]) ? 'ligand' : polymerKind(undefined, [s[t.comp[i]]]);
      labelKinds.set(labelKey, kind);
    }
    return kind;
  };
  for (let i = 0; i < n; i++) {
    if (water(i)) { waters++; continue; }
    if (t.alt[i]) { const best = chosen.get(residueKey(i)); if (best !== t.alt[i]) { alternatesDropped++; continue; } }
    const atomKey = `${residueKey(i)},${t.name[i]}`;
    if (seen.has(atomKey)) { alternatesDropped++; continue; }
    seen.add(atomKey);
    const kind = kindOf(i), auth = s[t.authAsym[i]], label = s[t.labelAsym[i]], entity = s[t.entity[i]];
    // Ligand instances of one declared entity under one author chain share a chain; undeclared ones group by residue name.
    const key = kind === 'ligand' ? `L\u0000${auth}\u0000${parsed.entities.has(entity) ? entity : `comp:${s[t.comp[i]]}`}` : `P\u0000${label}\u0000${auth}`;
    let group = groups.get(key);
    if (!group) { group = { key, kind, auth, label, entity, comps: [], atoms: [] }; groups.set(key, group); }
    group.atoms.push(i);
    if (group.comps.length < 512 && group.comps.at(-1) !== s[t.comp[i]]) group.comps.push(s[t.comp[i]]);
  }
  // Refine polymer kinds with the residue composition of the whole chain when no entity_poly type exists.
  for (const group of groups.values()) if (group.kind !== 'ligand' && !parsed.entities.get(group.entity)?.polyType) group.kind = polymerKind(undefined, group.comps);
  // Stable, unique, human-readable chain IDs: author chain for polymers, `<auth>:<first residue name>` for ligands.
  const used = new Set<string>(), all = [...groups.values()];
  for (const group of all) if (group.kind !== 'ligand') {
    let id = group.auth || group.label || '_';
    if (used.has(id)) id = `${id}/${group.label}`;
    for (let k = 2; used.has(id); k++) id = `${group.auth}#${k}`;
    used.add(id); group.id = id;
  }
  for (const group of all) if (group.kind === 'ligand') {
    let id = `${group.auth}:${group.comps[0] ?? 'LIG'}`;
    if (used.has(id) && group.entity) id = `${id}:${group.entity}`;
    for (let k = 2; used.has(id); k++) id = `${group.auth}:${group.comps[0] ?? 'LIG'}#${k}`;
    used.add(id); group.id = id;
  }
  let selected = all;
  if (selection.chains) {
    const wanted = new Set(selection.chains);
    for (const chain of wanted) if (!all.some(g => g.id === chain || g.auth === chain)) {
      const available = all.filter(g => g.kind !== 'ligand').map(g => g.id!).slice(0, 24).join(', ');
      throw new Error(`Requested chain ${chain} has no selected atoms (available polymer chains: ${available || 'none'})`);
    }
    selected = selected.filter(g => wanted.has(g.id!) || wanted.has(g.auth));
  }
  const ligandAtoms = selected.filter(g => g.kind === 'ligand').reduce((sum, g) => sum + g.atoms.length, 0);
  if (!ligands) selected = selected.filter(g => g.kind !== 'ligand');
  const count = selected.reduce((sum, g) => sum + g.atoms.length, 0);
  if (!count) throw new Error('No heavy atoms remain after selection');
  if (count > limits.atoms) throw new Error(`Selection has ${count.toLocaleString('en-US')} heavy atoms; atoms assets are limited to ${limits.atoms.toLocaleString('en-US')}. Select fewer chains with pdbChains${source.assembly ? ', use the deposited model instead of an assembly' : ''}${ligands && ligandAtoms ? ' or set ligands:false' : ''}.`);
  if (selected.length > limits.chains) throw new Error(`Selection has ${selected.length} chains; atoms assets are limited to ${limits.chains}. Select fewer chains or set ligands:false.`);
  const positions = new Float32Array(3 * count), radii = new Float32Array(count), chain = new Uint16Array(count), element = new Uint8Array(count), residue = new Uint32Array(count);
  const chains: AtomsChain[] = [], min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const group of selected) for (const i of group.atoms) {
    const p = [t.x[i], t.y[i], t.z[i]];
    for (let a = 0; a < 3; a++) { if (p[a] < min[a]) min[a] = p[a]; if (p[a] > max[a]) max[a] = p[a]; }
  }
  const origin = min.map((v, a) => Math.round((v + max[a]) / 2 * 1000) / 1000) as Vec3;
  const lower: Vec3 = [Infinity, Infinity, Infinity], upper: Vec3 = [-Infinity, -Infinity, -Infinity];
  let atom = 0, residueIndex = 0;
  selected.forEach((group, chainIndex) => {
    // Keep each residue contiguous, ordered by first appearance; atom order within a residue follows the file.
    const residues = new Map<string, number[]>();
    for (const i of group.atoms) { const key = residueKey(i), list = residues.get(key); if (list) list.push(i); else residues.set(key, [i]); }
    const atomStart = atom, residueStart = residueIndex, numbers: number[] = [];
    for (const list of residues.values()) {
      const seq = s[t.authSeq[list[0]]]; numbers.push(/^-?\d{1,7}$/.test(seq) ? Number(seq) : NaN);
      for (const i of list) {
        const code = ELEMENT_CODES[s[t.element[i]]] ?? 5, r = AATM_RADII[code];
        const p = [t.x[i] - origin[0], t.y[i] - origin[1], t.z[i] - origin[2]];
        for (let a = 0; a < 3; a++) {
          const v = Math.fround(p[a]); positions[3 * atom + a] = v;
          if (v - r < lower[a]) lower[a] = v - r;
          if (v + r > upper[a]) upper[a] = v + r;
        }
        radii[atom] = r; chain[atom] = chainIndex; element[atom] = code; residue[atom] = residueIndex; atom++;
      }
      residueIndex++;
    }
    const info = parsed.entities.get(group.entity), first = group.comps[0] ?? '';
    const name = info?.description?.trim() || (group.kind === 'ligand' ? parsed.componentNames.get(first) || first : `${group.kind === 'protein' ? 'Protein' : group.kind.toUpperCase()} chain ${group.id}`);
    chains.push({ id: group.id!, name, ...(group.entity && !group.entity.includes(':') ? { entity: group.entity } : {}), kind: group.kind,
      atomStart, atomCount: atom - atomStart, residueStart, residueCount: residueIndex - residueStart,
      // Author residue numbers (insertion codes ignored), only when every residue of the chain has one.
      ...(numbers.every(Number.isInteger) ? { residueNumbers: numbers } : {}) });
  });
  const round = (v: number) => Math.round(v * 1000) / 1000;
  const bounds: Bounds3D = { min: lower.map(v => round(v - 0.0005)) as Vec3, max: upper.map(v => round(v + 0.0005)) as Vec3 };
  const selectionText = [
    `First model (${parsed.model}${parsed.models > 1 ? ` of ${parsed.models}` : ''})`,
    'heavy atoms only (H/D removed)',
    `waters removed (${waters} atoms)`,
    `alternate locations: highest mean occupancy per residue (${alternatesDropped} atoms dropped)`,
    selection.chains ? `chains ${selection.chains.join(', ')}` : 'all chains',
    ligands ? 'ligands kept as separate chains' : `ligands removed (${ligandAtoms} atoms)`,
    'radii are united-atom Bondi ×1.12 by element',
  ].join('; ');
  const provenance: AtomsProvenanceHeader = { source: 'RCSB PDB', accession: source.accession, ...(source.assembly ? { assembly: source.assembly } : {}), model: parsed.model,
    altloc: 'highest-occupancy', license: 'CC0 1.0', url: source.url, sourceSha256: source.sourceSha256, format: parsed.format,
    ...(source.bundled ? { bundled: source.bundled } : {}), ...(parsed.title ? { title: parsed.title } : {}),
    generator: ATOMS_GENERATOR, altlocPolicy: ALTLOC_POLICY, selection: selectionText };
  const header: AtomsHeader = { count, units: 'angstrom', origin, bounds, chains, provenance };
  const bytes = encodeAATM(header, { positions, radii, chain, element, residue });
  return { bytes, header, summary: summarizeAtoms(header) };
}

/** Compact agent-facing inventory: polymer chains first, capped so huge assemblies stay small. */
export function summarizeAtoms(header: AtomsHeader, limit = 96): AtomsSummary {
  const ordered = [...header.chains.filter(c => c.kind !== 'ligand'), ...header.chains.filter(c => c.kind === 'ligand')];
  const p = header.provenance;
  return { kind: 'atoms', count: header.count, units: 'angstrom',
    chains: ordered.slice(0, limit).map(({ id, name, kind, atomCount, residueNumbers }) => ({ id, name, kind, atomCount,
      ...(kind !== 'ligand' && residueNumbers?.length ? { residueRange: residueRange(residueNumbers) } : {}) })),
    ...(ordered.length > limit ? { chainsOmitted: ordered.length - limit } : {}),
    bounds: header.bounds, origin: header.origin,
    provenance: { source: p.source, accession: p.accession, ...(p.assembly ? { assembly: p.assembly } : {}), model: p.model, url: String(p.url ?? ''), sourceSha256: String(p.sourceSha256 ?? ''),
      license: p.license, altloc: p.altloc, selection: String(p.selection ?? ''), ...(p.title ? { title: String(p.title) } : {}) } };
}

function gunzipText(bytes: Uint8Array): string {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    if (bytes.length > ATOMS_DOWNLOAD_LIMITS.textBytes) throw new Error('Structure file exceeds the 320 MB text limit');
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('utf8');
  }
  try { return gunzipSync(bytes, { maxOutputLength: ATOMS_DOWNLOAD_LIMITS.textBytes }).toString('utf8'); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE' || error instanceof RangeError) throw new Error('Structure file exceeds the 320 MB text limit; select a smaller structure');
    throw new Error(`Structure download is not valid gzip (${(error as Error).message})`);
  }
}

export function atomsStructureURL(accession: string, assembly?: string): string {
  return `https://files.rcsb.org/download/${accession}${assembly ? `-assembly${assembly}` : ''}.cif.gz`;
}

const downloads = new Map<string, SharedDownload>();
/** Fixed RCSB URLs only. Snapshots are content-addressed by SHA-256 and verified on every read. */
export async function downloadStructure(accession: string, assembly: string | undefined, signal?: AbortSignal): Promise<{ bytes: Uint8Array; hash: string; url: string; cached: boolean }> {
  signal?.throwIfAborted();
  const url = atomsStructureURL(accession, assembly), root = cacheDirectory(), name = `atoms-${accession}-${assembly ? `assembly${assembly}` : 'deposited'}`;
  const indexPath = join(root, `${name}.json`);
  try {
    const index = JSON.parse(await readFile(indexPath, 'utf8')) as { hash?: string };
    if (typeof index.hash === 'string' && /^[a-f0-9]{64}$/.test(index.hash)) {
      const file = join(root, `${index.hash}.cif.gz`);
      if ((await stat(file)).size <= ATOMS_DOWNLOAD_LIMITS.compressedBytes) {
        const bytes = new Uint8Array(await readFile(file));
        if (digest(bytes) === index.hash) return { bytes, hash: index.hash, url, cached: true };
      }
    }
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error; }
  // A missing, corrupt or oversized cache entry is replaced by a fresh bounded download.
  let shared = downloads.get(url);
  if (!shared) {
    const controller = new AbortController(), requestSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(ATOMS_DOWNLOAD_LIMITS.timeoutMs)]);
    const promise = (async () => {
      const response = await fetch(url, { redirect: 'error', signal: requestSignal, headers: { accept: 'application/gzip, chemical/x-mmcif, */*' } });
      if (response.status === 404) { await response.body?.cancel(); throw new Error(`RCSB has no ${assembly ? `assembly ${assembly} for` : 'mmCIF file for'} ${accession}`); }
      if (!response.ok) { await response.body?.cancel(); throw new Error(`RCSB download failed (${response.status})`); }
      if (Number(response.headers.get('content-length')) > ATOMS_DOWNLOAD_LIMITS.compressedBytes) { await response.body?.cancel(); throw new Error('RCSB download exceeds the 96 MB limit'); }
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Empty RCSB download');
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          requestSignal.throwIfAborted();
          const next = await reader.read();
          if (next.done) break;
          size += next.value.length;
          if (size > ATOMS_DOWNLOAD_LIMITS.compressedBytes) throw new Error('RCSB download exceeds the 96 MB limit');
          chunks.push(next.value);
        }
      } catch (error) { await reader.cancel().catch(() => {}); throw error; } finally { reader.releaseLock(); }
      requestSignal.throwIfAborted();
      const bytes = new Uint8Array(Buffer.concat(chunks)), hash = digest(bytes);
      await mkdir(root, { recursive: true });
      await atomicWrite(join(root, `${hash}.cif.gz`), bytes);
      await atomicWrite(indexPath, JSON.stringify({ hash, url }));
      return { bytes, hash, cached: false };
    })();
    const entry: SharedDownload = { promise, controller, waiters: 0 };
    shared = entry;
    downloads.set(url, entry);
    void promise.finally(() => { if (downloads.get(url) === entry) downloads.delete(url); }).catch(() => {});
  }
  // Concurrent callers share one request; it is aborted only when every waiting caller has aborted.
  const download = shared;
  download.waiters++;
  let release!: () => void;
  const aborted = new Promise<never>((_, reject) => {
    const onAbort = () => {
      if (--download.waiters === 0) { download.controller.abort(signal!.reason); if (downloads.get(url) === download) downloads.delete(url); }
      reject(signal!.reason);
    };
    release = () => { signal?.removeEventListener('abort', onAbort); download.waiters--; };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
  try {
    const result = await (signal ? Promise.race([download.promise, aborted]) : download.promise);
    release();
    return { ...result, url };
  } catch (error) {
    if (!signal?.aborted) release();
    throw error;
  }
}
interface SharedDownload { promise: Promise<{ bytes: Uint8Array; hash: string; cached: boolean }>; controller: AbortController; waiters: number }

function validateSelection(input: AtomsSelection & { assembly?: string }) {
  if (input.assembly !== undefined && (typeof input.assembly !== 'string' || !/^[1-9][0-9]{0,2}$/.test(input.assembly))) throw new Error('assembly must be a biological assembly number such as "1"');
  if (input.ligands !== undefined && typeof input.ligands !== 'boolean') throw new Error('ligands must be a boolean');
  if (input.chains !== undefined && (!Array.isArray(input.chains) || !input.chains.length || input.chains.length > 64 || input.chains.some(c => typeof c !== 'string' || !/^[A-Za-z0-9_:#/-]{1,24}$/.test(c)))) throw new Error('Chains must be 1–64 chain IDs');
}

const prepared = new Map<string, PreparedAtoms>();
const PREPARED_CACHE_BYTES = 256 * 1024 * 1024;
function remember(key: string, value: PreparedAtoms) {
  prepared.delete(key); prepared.set(key, value);
  let total = 0;
  for (const entry of prepared.values()) total += entry.bytes.length;
  for (const [k, entry] of prepared) { if (total <= PREPARED_CACHE_BYTES || prepared.size <= 1) break; prepared.delete(k); total -= entry.bytes.length; }
}
const copy = (value: PreparedAtoms): PreparedAtoms => ({ bytes: value.bytes.slice(), header: structuredClone(value.header), summary: structuredClone(value.summary) });

/** Bounded RCSB mmCIF download → AATM v1. Identical inputs return identical bytes (content-addressed). */
export async function prepareMolecularAtoms(input: { accession: string; assembly?: string } & AtomsSelection, signal?: AbortSignal): Promise<PreparedAtoms> {
  signal?.throwIfAborted();
  if (!input || typeof input.accession !== 'string' || !/^[1-9][A-Za-z0-9]{3}$/.test(input.accession)) throw new Error('PDB accession must be a four-character legacy PDB identifier');
  validateSelection(input);
  const accession = input.accession.toUpperCase(), chains = input.chains ? [...new Set(input.chains)].sort() : undefined, ligands = input.ligands ?? true;
  const source = await downloadStructure(accession, input.assembly, signal);
  const key = JSON.stringify([ATOMS_GENERATOR, source.hash, input.assembly ?? null, chains ?? null, ligands]);
  const hit = prepared.get(key);
  if (hit) { remember(key, hit); return copy(hit); }
  const parsed = await parseMmcifAtoms(gunzipText(source.bytes), signal);
  signal?.throwIfAborted();
  const result = buildAtomsAsset(parsed, { accession, url: source.url, sourceSha256: source.hash, assembly: input.assembly }, { chains, ligands });
  remember(key, result);
  return copy(result);
}

// Bundled capabilities, never caller-supplied paths. RCSB PDB entries are CC0 1.0.
const ATOM_FIXTURES = {
  '1crn': { accession: '1CRN', format: 'pdb', path: '../../shared/animlib/fixtures/biological/1crn/source/1CRN.pdb', url: 'https://files.rcsb.org/download/1CRN.pdb', description: 'Crambin, 46-residue plant protein (327 heavy atoms)' },
  '1bna': { accession: '1BNA', format: 'mmcif-gz', path: './molecular-fixtures/1BNA.cif.gz', url: 'https://files.rcsb.org/download/1BNA.cif.gz', description: 'B-DNA Dickerson–Drew dodecamer, two 12-nt strands' },
} as const;
const ATOM_FIXTURE_ALIASES: Record<string, keyof typeof ATOM_FIXTURES> = { '1crn-surface': '1crn', '1crn-sticks': '1crn', '1crn-beads': '1crn' };
export const ATOMS_FIXTURE_IDS = Object.keys(ATOM_FIXTURES) as (keyof typeof ATOM_FIXTURES)[];
export function atomsFixtureCatalog() { return Object.entries(ATOM_FIXTURES).map(([id, f]) => ({ fixtureId: id, accession: f.accession, description: f.description })); }

/** Offline AATM for bundled structures; the same selection pipeline as RCSB downloads. */
export async function prepareBundledAtoms(fixtureId: string, selection: AtomsSelection & { assembly?: string } = {}, signal?: AbortSignal): Promise<PreparedAtoms> {
  signal?.throwIfAborted();
  const id = Object.hasOwn(ATOM_FIXTURES, fixtureId) ? fixtureId as keyof typeof ATOM_FIXTURES : ATOM_FIXTURE_ALIASES[fixtureId];
  if (!id || !Object.hasOwn(ATOM_FIXTURES, id)) throw new Error(`Unknown bundled atoms fixtureId (available: ${ATOMS_FIXTURE_IDS.join(', ')})`);
  validateSelection(selection);
  if (selection.assembly !== undefined) throw new Error('Bundled atoms fixtures contain the deposited model only; omit assembly');
  const fixture = ATOM_FIXTURES[id], chains = selection.chains ? [...new Set(selection.chains)].sort() : undefined, ligands = selection.ligands ?? true;
  const raw = new Uint8Array(await readFile(new URL(fixture.path, import.meta.url)));
  if (raw.length > 4 * 1024 * 1024) throw new Error('Bundled structure exceeds its byte limit');
  const text = fixture.format === 'pdb' ? Buffer.from(raw).toString('utf8') : gunzipText(raw);
  // Hash LF-normalized text so checkout newline conversion cannot change asset identity.
  const sourceSha256 = digest(text.replace(/\r\n/g, '\n'));
  const key = JSON.stringify([ATOMS_GENERATOR, 'bundled', id, sourceSha256, chains ?? null, ligands]);
  const hit = prepared.get(key);
  if (hit) return copy(hit);
  const parsed = fixture.format === 'pdb' ? parsePdbAtoms(text) : await parseMmcifAtoms(text, signal);
  const result = buildAtomsAsset(parsed, { accession: fixture.accession, url: fixture.url, sourceSha256, bundled: `fixture:${id}` }, { chains, ligands });
  remember(key, result);
  return copy(result);
}

