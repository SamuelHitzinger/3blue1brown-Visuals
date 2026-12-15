import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { filmColorSlots } from './palette.mjs';
const hash = source => createHash('sha256').update(source).digest('hex');
const records = [];
for (const id of ['s01', 's02', 's03']) {
  const original = await fs.readFile(new URL(`../generated/${id}.js`, import.meta.url), 'utf8');
  const source = original.replace(/(['"])(#[0-9a-fA-F]{6})\1/g, (_, quote, rgb) => {
    const token = filmColorSlots[rgb.toUpperCase()];
    if (!token) throw Error(`Unmapped original color ${rgb}`);
    return `Color.${token}`;
  }).replace('scene({mode:"3d",', 'scene({mode:"3d",orbit:false,');
  if (/#(?:[0-9a-fA-F]{6})/.test(source) || !source.includes('orbit:false')) throw Error('Incomplete film adaptation');
  await fs.writeFile(new URL(`./${id}.js`, import.meta.url), source);
  records.push({ id, originalSha256: hash(original), adaptedSha256: hash(source),
    changes: 'Only exact RGB-to-palette token substitutions and explicit orbit:false; free orbit belongs to molecular exploration so original annotations retain their authored associations' });
}
await fs.writeFile(new URL('../../../output/methanol-interactive/film-adaptation.json', import.meta.url), JSON.stringify(records, null, 2));
console.log(JSON.stringify(records));
