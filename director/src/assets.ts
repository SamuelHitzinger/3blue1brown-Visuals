/**
 * Molecular structures for molecular-kit scenes. A library directory (structures/library, fetched from structures/library.json) plus a cache of
 * structures fetched on demand from RCSB through the structures package. Asset ids are file names: library
 * assets keep their names ("rpa"), fetched ones are "pdb-<id>" ("pdb-1axc").
 */
import { execFile } from 'node:child_process';
import { mkdir, open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { loadAssetRegistry } from 'animlib/assets';

const run = promisify(execFile);
const REPO = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

export interface ChainInfo { id: string; kind: string; atoms: number; residues?: number; name?: string }
export interface StructureInfo { id: string; path: string; accession?: string; title?: string; atoms: number; chains: ChainInfo[] }

export interface AssetLibrary { dirs: string[]; cache: string }
export function defaultLibrary(env: Record<string, string | undefined> = process.env): AssetLibrary {
  return { dirs: [join(REPO, 'structures', 'library')], cache: resolve(env.FILM_STRUCTURES ?? join(homedir(), '.molfilm', 'structures')) };
}

/** Reads the AATM header only. */
export async function describeAtoms(path: string): Promise<StructureInfo> {
  const file = await open(path, 'r');
  try {
    const head = Buffer.alloc(12); await file.read(head, 0, 12, 0);
    if (head.toString('latin1', 0, 4) !== 'AATM') throw new Error(`${path} is not an AATM file`);
    const length = head.readUInt32LE(8), json = Buffer.alloc(length); await file.read(json, 0, length, 12);
    const header = JSON.parse(json.toString('utf8')) as { count: number; chains?: { id: string; kind: string; atomCount: number; residueCount?: number; name?: string }[]; provenance?: { accession?: string; title?: string } };
    const id = path.replace(/\\/g, '/').split('/').pop()!.replace(/\.aatm$/i, '');
    return { id, path, accession: header.provenance?.accession, title: header.provenance?.title, atoms: header.count,
      chains: (header.chains ?? []).map(c => ({ id: c.id, kind: c.kind, atoms: c.atomCount, residues: c.residueCount, name: c.name })) };
  } finally { await file.close(); }
}

export async function listLibrary(library: AssetLibrary): Promise<StructureInfo[]> {
  const out: StructureInfo[] = [];
  for (const dir of [...library.dirs, library.cache]) {
    let names: string[] = [];
    try { names = await readdir(dir); } catch { continue; }
    for (const name of names) if (name.toLowerCase().endsWith('.aatm')) out.push(await describeAtoms(join(dir, name)));
  }
  return out;
}

/** Returns the library structure for `pdb`, fetching it into the cache when missing. */
export async function ensureStructure(library: AssetLibrary, pdb: string, signal?: AbortSignal): Promise<StructureInfo> {
  const accession = pdb.toUpperCase();
  if (!/^[0-9][A-Z0-9]{3}$/.test(accession)) throw new Error(`Not a PDB ID: ${pdb}`);
  const existing = (await listLibrary(library)).find(s => s.accession?.toUpperCase() === accession);
  if (existing) return existing;
  await mkdir(library.cache, { recursive: true });
  const out = join(library.cache, `pdb-${accession.toLowerCase()}.aatm`);
  const bun = join(REPO, 'node_modules', '.bin', process.platform === 'win32' ? 'bun.exe' : 'bun');
  const exe = await stat(bun).then(() => bun, () => join(REPO, 'node_modules', 'bun', 'bin', 'bun.exe'));
  try {
    await run(exe, [join(REPO, 'structures', 'scripts', 'fetch-atoms.ts'), accession, '--out', out], { cwd: REPO, signal, timeout: 180_000, maxBuffer: 8 << 20 });
  } catch (error) {
    throw new Error(`Could not fetch PDB ${accession}: ${(error as { stderr?: string }).stderr?.trim().split('\n').pop() ?? (error as Error).message}`);
  }
  return describeAtoms(out);
}

export async function registryFor(paths: string[]) { return loadAssetRegistry(paths); }

/** Compact catalogue for prompts. */
export function catalog(structures: StructureInfo[], maxChains = 24): string {
  return structures.map(s => `- ${s.id}${s.accession ? ` (PDB ${s.accession})` : ''}: ${s.title ?? ''} — ${s.atoms} atoms; chains: ${s.chains.slice(0, maxChains).map(c => `${c.id} ${c.kind}${c.name ? ` "${c.name.slice(0, 40)}"` : ''} ${c.atoms}`).join('; ')}${s.chains.length > maxChains ? `; … ${s.chains.length - maxChains} more` : ''}`).join('\n');
}
