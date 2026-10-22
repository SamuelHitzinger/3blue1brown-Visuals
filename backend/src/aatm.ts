import type { AtomsChain, Bounds3D, Vec3 } from 'animlib/core';

/**
 * AATM v1 (molecular contract), little-endian:
 * 'AATM' · u32 version=1 · u32 headerBytes · header JSON (UTF-8, headerBytes long) · zero pad to 4 ·
 * f32 positions[3n] · f32 radii[n] · u16 chain[n] · u8 element[n] · zero pad to 4 · u32 residue[n].
 * chain[i] indexes header.chains; residue[i] is a file-global residue index.
 * Optional per-chain `residueNumbers` (residueCount integers): author residue numbers (auth_seq_id, insertion codes
 * ignored) of the chain's residues in chain-local order; files without it stay valid (no residue-range selection).
 */
export const AATM_VERSION = 1;
export const AATM_LIMITS = { atoms: 2_000_000, bytes: 64 * 1024 * 1024, headerBytes: 4 * 1024 * 1024, chains: 4096 } as const;
/** Element codes: 0 C, 1 N, 2 O, 3 S, 4 P, 5 other. */
export const AATM_ELEMENTS = ['C', 'N', 'O', 'S', 'P', 'other'] as const;
/** United-atom radii (Bondi ×1.12), Å, indexed by element code. */
export const AATM_RADII = [1.90, 1.74, 1.70, 2.02, 2.02, 1.90] as const;

export interface AtomsProvenanceHeader {
  source: string; accession: string; assembly?: string; model: number; altloc: 'highest-occupancy'; license: string;
  [key: string]: unknown;
}
export interface AtomsHeader {
  count: number; units: 'angstrom'; origin: Vec3; bounds: Bounds3D;
  chains: AtomsChain[]; provenance: AtomsProvenanceHeader;
}
export interface AtomsArrays {
  positions: Float32Array; radii: Float32Array; chain: Uint16Array; element: Uint8Array; residue: Uint32Array;
}
export interface DecodedAtoms extends AtomsArrays { header: AtomsHeader }

const pad4 = (n: number) => (n + 3) & ~3;
function layout(headerBytes: number, count: number) {
  const positions = pad4(12 + headerBytes), radii = positions + 12 * count, chain = radii + 4 * count;
  const element = chain + 2 * count, residue = pad4(element + count), total = residue + 4 * count;
  return { positions, radii, chain, element, residue, total };
}

export function encodeAATM(header: AtomsHeader, arrays: AtomsArrays): Uint8Array<ArrayBuffer> {
  const n = header.count;
  if (!Number.isInteger(n) || n < 1) throw new Error('Atoms asset has no atoms');
  if (n > AATM_LIMITS.atoms) throw new Error(`Atoms asset has ${n.toLocaleString('en-US')} atoms; the limit is ${AATM_LIMITS.atoms.toLocaleString('en-US')}`);
  if (arrays.positions.length !== 3 * n || arrays.radii.length !== n || arrays.chain.length !== n || arrays.element.length !== n || arrays.residue.length !== n) throw new Error('Atoms asset array lengths do not match count');
  const json = new TextEncoder().encode(JSON.stringify(header));
  if (json.length > AATM_LIMITS.headerBytes) throw new Error('Atoms asset header exceeds 4 MB');
  const at = layout(json.length, n);
  if (at.total > AATM_LIMITS.bytes) throw new Error(`Atoms asset is ${(at.total / 1048576).toFixed(1)} MB; the limit is 64 MB`);
  const bytes = new Uint8Array(at.total), view = new DataView(bytes.buffer);
  bytes.set([0x41, 0x41, 0x54, 0x4d], 0);
  view.setUint32(4, AATM_VERSION, true);
  view.setUint32(8, json.length, true);
  bytes.set(json, 12);
  for (let i = 0; i < 3 * n; i++) view.setFloat32(at.positions + 4 * i, arrays.positions[i], true);
  for (let i = 0; i < n; i++) {
    view.setFloat32(at.radii + 4 * i, arrays.radii[i], true);
    view.setUint16(at.chain + 2 * i, arrays.chain[i], true);
    bytes[at.element + i] = arrays.element[i];
    view.setUint32(at.residue + 4 * i, arrays.residue[i], true);
  }
  return bytes;
}

/** [min, max] of author residue numbers (loop: chains may hold 100k+ residues). */
export function residueRange(numbers: readonly number[]): [number, number] {
  let min = Infinity, max = -Infinity;
  for (const v of numbers) { if (v < min) min = v; if (v > max) max = v; }
  return [min, max];
}
const vec3 = (value: unknown): value is Vec3 => Array.isArray(value) && value.length === 3 && value.every(v => typeof v === 'number' && Number.isFinite(v));

/** Strict decoder: validates layout, padding, header consistency and every array value. */
export function decodeAATM(bytes: Uint8Array): DecodedAtoms {
  if (bytes.length > AATM_LIMITS.bytes) throw new Error('Atoms asset exceeds 64 MB');
  if (bytes.length < 12 || bytes[0] !== 0x41 || bytes[1] !== 0x41 || bytes[2] !== 0x54 || bytes[3] !== 0x4d) throw new Error('Not an AATM atoms asset');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) !== AATM_VERSION) throw new Error('Unsupported AATM version');
  const headerBytes = view.getUint32(8, true);
  if (headerBytes > AATM_LIMITS.headerBytes || 12 + headerBytes > bytes.length) throw new Error('Invalid AATM header length');
  let header: AtomsHeader;
  try { header = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(12, 12 + headerBytes))); }
  catch { throw new Error('Invalid AATM header JSON'); }
  const n = header?.count;
  if (!Number.isInteger(n) || n < 1 || n > AATM_LIMITS.atoms) throw new Error('Invalid AATM atom count');
  if (header.units !== 'angstrom' || !vec3(header.origin) || !vec3(header.bounds?.min) || !vec3(header.bounds?.max) || header.bounds.min.some((v, i) => v > header.bounds.max[i])) throw new Error('Invalid AATM header frame');
  if (!Array.isArray(header.chains) || !header.chains.length || header.chains.length > AATM_LIMITS.chains) throw new Error('Invalid AATM chain table');
  if (!header.provenance || typeof header.provenance.source !== 'string') throw new Error('AATM header has no provenance');
  const at = layout(headerBytes, n);
  if (bytes.length !== at.total) throw new Error('AATM byte length does not match its header');
  for (let i = 12 + headerBytes; i < at.positions; i++) if (bytes[i]) throw new Error('AATM header padding is not zero');
  for (let i = at.element + n; i < at.residue; i++) if (bytes[i]) throw new Error('AATM element padding is not zero');
  const positions = new Float32Array(3 * n), radii = new Float32Array(n), chain = new Uint16Array(n), element = new Uint8Array(n), residue = new Uint32Array(n);
  for (let i = 0; i < 3 * n; i++) { const v = view.getFloat32(at.positions + 4 * i, true); if (!Number.isFinite(v)) throw new Error('AATM position is not finite'); positions[i] = v; }
  for (let i = 0; i < n; i++) {
    radii[i] = view.getFloat32(at.radii + 4 * i, true);
    chain[i] = view.getUint16(at.chain + 2 * i, true);
    element[i] = bytes[at.element + i];
    residue[i] = view.getUint32(at.residue + 4 * i, true);
    if (!(radii[i] > 0 && radii[i] < 10) || chain[i] >= header.chains.length || element[i] > 5) throw new Error('AATM atom attribute out of range');
  }
  let atomStart = 0, residueStart = 0;
  const ids = new Set<string>();
  header.chains.forEach((c, index) => {
    if (typeof c?.id !== 'string' || !c.id || ids.has(c.id) || typeof c.name !== 'string' || !['protein', 'dna', 'rna', 'ligand'].includes(c.kind)) throw new Error('Invalid AATM chain entry');
    ids.add(c.id);
    if (c.atomStart !== atomStart || !(c.atomCount > 0) || c.residueStart !== residueStart || !(c.residueCount > 0)) throw new Error('AATM chain ranges are not contiguous');
    if (c.residueNumbers !== undefined && (!Array.isArray(c.residueNumbers) || c.residueNumbers.length !== c.residueCount || !c.residueNumbers.every(v => Number.isInteger(v) && Math.abs(v) <= 1e7))) throw new Error(`AATM chain ${c.id} residueNumbers must be ${c.residueCount} integers`);
    for (let i = c.atomStart; i < c.atomStart + c.atomCount; i++) {
      if (i >= n || chain[i] !== index || residue[i] < c.residueStart || residue[i] >= c.residueStart + c.residueCount) throw new Error('AATM atom chain/residue mismatch');
    }
    atomStart += c.atomCount; residueStart += c.residueCount;
  });
  if (atomStart !== n) throw new Error('AATM chains do not cover every atom');
  return { header, positions, radii, chain, element, residue };
}
