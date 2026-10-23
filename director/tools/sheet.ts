/**
 * Contact sheet of a scene file: `node director/tools/sheet.ts scene.js [t1,t2,…]` → scene.sheet.png (4 columns).
 * Molecular assets come from film/assets.
 */
import { writeFile, readFile, readdir } from 'node:fs/promises';
import { openGpu, renderScene } from 'animlib/offline';
import { loadAssetRegistry } from 'animlib/assets';
const [file, times] = [process.argv[2], process.argv[3]];
const dir = new URL('../../film/assets/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'); const modelAssets = await loadAssetRegistry((await readdir(dir)).filter(n => n.endsWith('.aatm')).map(n => dir + n));
const gpu = await openGpu();
await renderScene(gpu, await readFile(file, 'utf8'), { width: 960, height: 540, modelAssets }, async shot => {
  const ts = times ? times.split(',').map(Number) : Array.from({ length: 8 }, (_, i) => shot.duration * (i + 0.5) / 8);
  await writeFile(file.replace(/\.js$/, '.sheet.png'), await shot.sheet(ts, 4, 480));
  console.log('duration', shot.duration);
});
