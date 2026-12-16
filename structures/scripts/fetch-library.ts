// Fetch every structure in structures/library.json into structures/library/<name>.aatm (skips existing files).
// These named structures seed the director's molecular library. Usage: npm run library -w @molfilm/structures -- [name…]
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prepareMolecularAtoms } from '../src/molecular-atoms.js';

const root = join(import.meta.dir, '..'), out = join(root, 'library');
const list = JSON.parse(await readFile(join(root, 'library.json'), 'utf8'));
const only = process.argv.slice(2);
await mkdir(out, { recursive: true });
for (const [name, entry] of Object.entries(list) as [string, { accession: string; assembly?: string; chains?: string[] }][]) {
  if (name.startsWith('_') || only.length && !only.includes(name)) continue;
  const file = join(out, `${name}.aatm`);
  if (existsSync(file)) continue;
  const r = await prepareMolecularAtoms({ accession: entry.accession, ...(entry.assembly ? { assembly: entry.assembly } : {}), ...(entry.chains ? { chains: entry.chains } : {}), ligands: false });
  await writeFile(file, r.bytes);
  console.log(`${name}: ${entry.accession} ${r.summary.count} atoms, chains ${r.header.chains.map(c => c.id).join(',')}`);
}
