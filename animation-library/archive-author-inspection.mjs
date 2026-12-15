import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const [id, kind = 'proof'] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(id ?? '') || !['proof', 'scene'].includes(kind)) {
  throw new Error('Usage: node animation-library/archive-author-inspection.mjs TOPIC proof|scene');
}
const root = resolve('animation-library');
const catalogue = JSON.parse(await readFile(resolve(root, 'catalogue.json'), 'utf8'));
const topic = catalogue.find(t => t.id === id);
const hash = topic?.[kind + 'Sha256'];
if (!hash) throw new Error('No published candidate');
const source = await readFile(resolve(root, topic[kind]));
if (createHash('sha256').update(source).digest('hex') !== hash) throw new Error('Published source mismatch');
const directory = resolve(root, 'topics', id);
const receiptBytes = await readFile(resolve(directory, kind + '-author-inspection.json'));
const receipt = JSON.parse(receiptBytes);
if ((receipt.source_sha256 ?? receipt.sourceSha256) !== hash) throw new Error('Receipt belongs to another source');
const destinations = [];
for (const extension of ['json', 'md']) {
  const bytes = extension === 'json' ? receiptBytes : await readFile(resolve(directory, kind + '-author-inspection.md'));
  const relative = `topics/${id}/candidates/${kind}-${hash.slice(0, 12)}-author-inspection.${extension}`;
  try { await writeFile(resolve(root, relative), bytes, { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (!(await readFile(resolve(root, relative))).equals(bytes)) throw new Error('Existing immutable receipt differs');
  }
  destinations.push(relative);
}
console.log(JSON.stringify({ topic: id, kind, sourceSha256: hash, archivedReceipts: destinations }));
