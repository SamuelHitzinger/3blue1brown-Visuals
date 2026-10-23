/**
 * Evaluated-state fingerprint of scenes, for comparing engine builds:
 *   node tools/snapshot-scene.mjs out.json --assets dir a.js b.js …    (samples 9 times per scene)
 * then compare two outputs with: node tools/snapshot-scene.mjs --compare old.json new.json
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve, basename } from 'node:path';

const args = process.argv.slice(2);
if (args[0] === '--compare') {
  const [a, b] = await Promise.all([args[1], args[2]].map(async f => JSON.parse(await readFile(f, 'utf8'))));
  let worst = { d: 0, at: '' };
  for (const [scene, times] of Object.entries(a)) for (const [t, elements] of Object.entries(times)) for (const [id, v] of Object.entries(elements)) {
    const w = b[scene]?.[t]?.[id];
    if (!w) { console.log(`missing in new: ${scene} t=${t} ${id}`); continue; }
    for (let i = 0; i < v.length; i++) { const d = Math.abs(v[i] - w[i]); if (d > worst.d) worst = { d, at: `${scene} t=${t} ${id}[${i}] ${v[i]} → ${w[i]}` }; }
  }
  console.log(JSON.stringify(worst));
  process.exit(0);
}
const { withOfflineScene } = await import(new URL('../dist/core.js', import.meta.url));
const { loadAssetRegistry } = await import('./load-assets.mjs');
const out = args[0], ai = args.indexOf('--assets'), dir = ai >= 0 ? args[ai + 1] : undefined;
const files = args.slice(1).filter((x, i) => x !== '--assets' && args[i] !== '--assets');
const modelAssets = await loadAssetRegistry(dir ? (await readdir(dir)).filter(n => n.endsWith('.aatm')).map(n => join(resolve(dir), n)) : []);
const result = {};
for (const file of files) {
  result[basename(file)] = await withOfflineScene(await readFile(file, 'utf8'), {}, sampler => {
    const d = sampler.scene.duration, times = Array.from({ length: 9 }, (_, i) => +(d * i / 8).toFixed(4)), byTime = {};
    for (const t of times) {
      const f = sampler.sample(t), map = {};
      for (const e of f.elements) {
        const c = e.geometry.centerline;
        map[e.id] = [...e.position, ...e.rotation, e.opacity, ...(c ? [c.length, c[0], c[Math.floor(c.length / 2)], c[c.length - 1]] : [])];
      }
      byTime[t] = map;
    }
    return byTime;
  }, { modelAssets, executionLimitMs: 30_000 });
  process.stderr.write(`${basename(file)} `);
}
await writeFile(out, JSON.stringify(result));
console.log(`\nwrote ${out}`);
process.exit(0);
