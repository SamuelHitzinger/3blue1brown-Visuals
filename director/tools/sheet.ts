/**
 * Contact sheet of a scene file: `node director/tools/sheet.ts scene.js [t1,t2,…]` → scene.sheet.png (4 columns).
 * Molecular assets come from the director's structure library (structures/library plus the fetch cache).
 */
import { writeFile, readFile } from 'node:fs/promises';
import { openGpu, renderScene } from 'animlib/offline';
import { defaultLibrary, listLibrary, registryFor } from '../src/assets.ts';
const [file, times] = [process.argv[2], process.argv[3]];
const modelAssets = await registryFor((await listLibrary(defaultLibrary())).map(s => s.path));
const gpu = await openGpu();
await renderScene(gpu, await readFile(file, 'utf8'), { width: 960, height: 540, modelAssets }, async shot => {
  const ts = times ? times.split(',').map(Number) : Array.from({ length: 8 }, (_, i) => shot.duration * (i + 0.5) / 8);
  await writeFile(file.replace(/\.js$/, '.sheet.png'), await shot.sheet(ts, 4, 480));
  console.log('duration', shot.duration);
});
