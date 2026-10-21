// Manual check: bun scripts/fetch-atoms.ts <pdbId|fixture:1crn> [--assembly 1] [--chains A,B] [--no-ligands] [--out file.aatm]
import { writeFile } from 'node:fs/promises';
import { prepareBundledAtoms, prepareMolecularAtoms } from '../src/molecular-atoms.js';

const args = process.argv.slice(2), target = args[0];
const option = (name: string) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
if (!target || target.startsWith('--')) { console.error('usage: bun scripts/fetch-atoms.ts <pdbId|fixture:ID> [--assembly 1] [--chains A,B] [--no-ligands] [--out file.aatm]'); process.exit(2); }
const selection = { assembly: option('--assembly'), chains: option('--chains')?.split(','), ligands: !args.includes('--no-ligands') };
const started = performance.now();
const result = target.startsWith('fixture:')
  ? await prepareBundledAtoms(target.slice(8), selection)
  : await prepareMolecularAtoms({ accession: target, ...selection });
const elapsed = Math.round(performance.now() - started);
const { summary } = result;
console.log(`${summary.provenance.accession}${summary.provenance.assembly ? ` assembly ${summary.provenance.assembly}` : ''}: ${summary.count.toLocaleString('en-US')} heavy atoms, ${result.header.chains.length} chains, ${(result.bytes.length / 1048576).toFixed(2)} MB AATM, ${elapsed} ms`);
console.log(`title: ${summary.provenance.title ?? '-'}`);
console.log(`bounds (Å): ${JSON.stringify(summary.bounds)}`);
console.log(`selection: ${summary.provenance.selection}`);
const kinds = result.header.chains.reduce<Record<string, number>>((sum, c) => ({ ...sum, [c.kind]: (sum[c.kind] ?? 0) + c.atomCount }), {});
console.log(`atoms by kind: ${JSON.stringify(kinds)}`);
for (const chain of result.header.chains.slice(0, 40)) console.log(`  ${chain.id.padEnd(12)} ${chain.kind.padEnd(8)} ${String(chain.atomCount).padStart(7)} atoms ${String(chain.residueCount).padStart(5)} res  ${chain.name}`);
if (result.header.chains.length > 40) console.log(`  … ${result.header.chains.length - 40} more chains`);
const out = option('--out');
if (out) { await writeFile(out, result.bytes); console.log(`wrote ${out}`); }
