/**
 * Offline film renderer: one scene file → H.264 MP4 (and optional PNG stills / a contact sheet) through the
 * production renderer on native WebGPU. Frames stream straight into ffmpeg, so length is bounded by disk only.
 *
 *   node tools/render-film.mjs shot.js --out shot.mp4 [--fps 30] [--size 1920x1080] [--assets dir|file.aatm,...]
 *        [--from 0] [--to <end>] [--stills 0,2.5,end] [--sheet sheet.png] [--crf 18] [--ffmpeg path]
 *
 * ffmpeg: --ffmpeg, else $FFMPEG, else `ffmpeg` on PATH. Library form: ./offline-render.mjs.
 */
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve, extname } from 'node:path';
import { openGpu, renderScene } from './offline-render.mjs';
import { loadAssetRegistry } from './load-assets.mjs';

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) args[a.slice(2)] = argv[i + 1]?.startsWith('--') || i + 1 >= argv.length ? true : argv[++i];
    else args._.push(a);
  }
  return args;
}
async function assetPaths(spec) {
  if (!spec || spec === true) return [];
  const out = [];
  for (const part of String(spec).split(',')) {
    const path = resolve(part);
    if ((await stat(path)).isDirectory()) for (const name of await readdir(path)) { if (extname(name).toLowerCase() === '.aatm') out.push(join(path, name)); }
    else out.push(path);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const scenePath = args._[0];
  if (!scenePath) throw new Error('usage: render-film.mjs <scene.js> --out film.mp4 [--fps 30] [--size 1920x1080] [--assets dir] [--from s] [--to s] [--stills t,t] [--sheet out.png]');
  const fps = Number(args.fps ?? 30), [width, height] = String(args.size ?? '1920x1080').split('x').map(Number);
  if (!(fps > 0 && fps <= 120) || !(width >= 16 && height >= 16)) throw new Error('Invalid --fps or --size');
  const source = await readFile(scenePath, 'utf8');
  const modelAssets = await loadAssetRegistry(await assetPaths(args.assets));
  const out = args.out && args.out !== true ? resolve(args.out) : undefined;
  const ffmpeg = args.ffmpeg && args.ffmpeg !== true ? args.ffmpeg : process.env.FFMPEG ?? 'ffmpeg';
  const started = Date.now();
  const gpu = await openGpu();
  try {
    await renderScene(gpu, source, { width, height, modelAssets }, async shot => {
      const duration = shot.duration;
      const from = Math.max(0, Number(args.from ?? 0)), to = Math.min(duration, args.to === undefined ? duration : Number(args.to));
      const stillTimes = args.stills && args.stills !== true ? String(args.stills).split(',').map(v => v === 'end' ? duration : Number(v)) : [];
      const sheetTimes = args.sheet && args.sheet !== true
        ? (args['sheet-times'] ? String(args['sheet-times']).split(',').map(Number) : Array.from({ length: 8 }, (_, i) => from + (to - from) * (i + 0.5) / 8))
        : [];
      if (stillTimes.length || sheetTimes.length) {
        const dir = args['stills-dir'] && args['stills-dir'] !== true ? resolve(args['stills-dir']) : dirname(out ?? resolve(args.sheet));
        await mkdir(dir, { recursive: true });
        for (const time of stillTimes) await writeFile(join(dir, `still-${time.toFixed(2)}.png`), await shot.still(time));
        if (sheetTimes.length) await writeFile(resolve(args.sheet), await shot.sheet(sheetTimes));
      }
      if (out) {
        const progress = (i, n) => { if (i % Math.round(fps * 2) === 0 || i === n) process.stderr.write(`\r${(from + i / fps).toFixed(1)}s / ${to.toFixed(1)}s`); };
        const result = await shot.video(out, { fps, from, to, crf: args.crf ?? 18, ffmpeg, onProgress: progress });
        process.stderr.write('\n');
        console.log(JSON.stringify({ output: out, width, height, fps, frames: result.frames, duration: result.duration, seconds: (Date.now() - started) / 1000 }));
      }
    });
  } finally { gpu.dispose(); }
}
main().then(() => process.exit(0), error => { console.error(error instanceof Error ? error.stack : String(error)); process.exit(1); });
