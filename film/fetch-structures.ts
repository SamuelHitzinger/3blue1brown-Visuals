// Fetch every structure in film/structures.json into film/assets/<name>.aatm (skips existing files).
// Usage: bun film/fetch-structures.ts [name…]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prepareMolecularAtoms } from '../structures/src/molecular-atoms.ts';

const here = import.meta.dir, list = JSON.parse(await readFile(join(here, 'structures.json'), 'utf8'));
const only = process.argv.slice(2);
await mkdir(join(here, 'assets'), { recursive: true });
for (const [name, entry] of Object.entries(list) as [string, { accession: string; assembly?: string; chains?: string[] }][]) {
  if (name.startsWith('_') || only.length && !only.includes(name)) continue;
  const out = join(here, 'assets', `${name}.aatm`);
  if (existsSync(out)) continue;
  const r = await prepareMolecularAtoms({ accession: entry.accession, ...(entry.assembly ? { assembly: entry.assembly } : {}), ...(entry.chains ? { chains: entry.chains } : {}), ligands: false });
  await writeFile(out, r.bytes);
  console.log(`${name}: ${entry.accession} ${r.summary.count} atoms, chains ${r.header.chains.map(c => c.id).join(',')}`);
}
