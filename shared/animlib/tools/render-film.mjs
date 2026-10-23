/**
 * Offline film renderer: one scene file → H.264 MP4 (and optional PNG stills / a contact sheet) through the
 * production renderer on native WebGPU. Frames stream straight into ffmpeg, so length is bounded by disk only.
 *
 *   node tools/render-film.mjs shot.js --out shot.mp4 [--fps 30] [--size 1920x1080] [--assets dir|file.aatm,...]
 *        [--from 0] [--to <end>] [--stills 0,2.5,end] [--sheet sheet.png] [--crf 18] [--ffmpeg path]
 *
 * ffmpeg: --ffmpeg, else $FFMPEG, else `ffmpeg` on PATH.
 */
import { create, globals } from 'webgpu';
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, join, resolve, extname } from 'node:path';
import { deflateSync } from 'node:zlib';
import { CanvasRenderer } from '../dist/renderer.js';
import { withOfflineScene } from '../dist/core.js';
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
function png(width, height, rgba) {
  const crc = data => { let c = 0xffffffff; for (const b of data) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
  const chunk = (name, data) => { const type = Buffer.from(name), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([type, data]))); return Buffer.concat([n, type, data, c]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
async function readPixels(device, texture, format) {
  const { width, height } = texture, bytesPerRow = Math.ceil(width * 4 / 256) * 256;
  const buffer = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  try {
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow, rowsPerImage: height }, [width, height]);
    device.queue.submit([encoder.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const pixels = new Uint8Array(width * height * 4), mapped = new Uint8Array(buffer.getMappedRange());
    for (let y = 0; y < height; y++) pixels.set(mapped.subarray(y * bytesPerRow, y * bytesPerRow + width * 4), y * width * 4);
    if (format === 'bgra8unorm') for (let i = 0; i < pixels.length; i += 4) [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
    buffer.unmap();
    return pixels;
  } finally { buffer.destroy(); }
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
/** Area-averaged contact sheet of `frames` (2 columns). */
function contactSheet(frames, width, height) {
  const cellW = 640, cellH = Math.round(height * cellW / width), cols = 2, rows = Math.ceil(frames.length / cols);
  const sheetW = cellW * cols, sheetH = cellH * rows, sheet = new Uint8Array(sheetW * sheetH * 4);
  for (let i = 3; i < sheet.length; i += 4) sheet[i] = 255;
  frames.forEach((pixels, index) => {
    for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
      const dest = ((Math.floor(index / cols) * cellH + y) * sheetW + (index % cols) * cellW + x) * 4;
      const x0 = Math.floor(x * width / cellW), x1 = Math.floor((x + 1) * width / cellW), y0 = Math.floor(y * height / cellH), y1 = Math.floor((y + 1) * height / cellH);
      for (let c = 0; c < 3; c++) { let sum = 0, n = 0; for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) { sum += pixels[(sy * width + sx) * 4 + c]; n++; } sheet[dest + c] = Math.round(sum / n); }
    }
  });
  return png(sheetW, sheetH, sheet);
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
  await withOfflineScene(source, {}, async sampler => {
    const compiled = sampler.scene, duration = compiled.duration;
    const from = Math.max(0, Number(args.from ?? 0)), to = Math.min(duration, args.to === undefined ? duration : Number(args.to));
    const stillTimes = args.stills && args.stills !== true ? String(args.stills).split(',').map(v => v === 'end' ? duration : Number(v)) : [];
    const sheetTimes = args.sheet && args.sheet !== true
      ? (args['sheet-times'] ? String(args['sheet-times']).split(',').map(Number) : Array.from({ length: 8 }, (_, i) => from + (to - from) * (i + 0.5) / 8))
      : [];
    Object.assign(globalThis, globals);
    globalThis.ResizeObserver = class { observe() {} disconnect() {} };
    globalThis.devicePixelRatio = 1;
    const gpu = create([]);
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('Film rendering requires a native WebGPU adapter.');
    const device = await adapter.requestDevice(), format = gpu.getPreferredCanvasFormat();
    const texture = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const errors = [];
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { gpu: { requestAdapter: async () => ({ requestDevice: async () => device }), getPreferredCanvasFormat: () => format } } });
    const context = { configure() {}, unconfigure() {}, getCurrentTexture: () => texture };
    const canvas = { width, height, style: {}, getBoundingClientRect: () => ({ width, height }), getContext: kind => kind === 'webgpu' ? context : null, addEventListener() {}, removeEventListener() {} };
    const renderer = new CanvasRenderer(canvas, undefined, sampler.assetGeometry);
    renderer.onError = e => errors.push(e.message);
    const frame = async time => {
      renderer.render(sampler.sample(time), compiled.options);
      const pixels = await readPixels(device, texture, format);
      if (errors.length) throw new Error(errors.join('\n'));
      return pixels;
    };
    try {
      await renderer.prepare([compiled], sampler.assetGeometry);
      if (stillTimes.length || sheetTimes.length) {
        const dir = args['stills-dir'] && args['stills-dir'] !== true ? resolve(args['stills-dir']) : dirname(out ?? resolve(args.sheet));
        await mkdir(dir, { recursive: true });
        for (const time of stillTimes) await writeFile(join(dir, `still-${time.toFixed(2)}.png`), png(width, height, await frame(time)));
        if (sheetTimes.length) {
          const frames = []; for (const time of sheetTimes) frames.push(await frame(time));
          await writeFile(resolve(args.sheet), contactSheet(frames, width, height));
        }
      }
      if (out) {
        await mkdir(dirname(out), { recursive: true });
        const proc = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', '-',
          '-c:v', 'libx264', '-preset', 'medium', '-crf', String(args.crf ?? 18), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
        const exited = new Promise((ok, fail) => { proc.on('error', fail); proc.on('close', code => code === 0 ? ok() : fail(new Error(`ffmpeg exited with ${code}`))); });
        const count = Math.max(1, Math.round((to - from) * fps));
        for (let i = 0; i < count; i++) {
          const pixels = await frame(Math.min(to, from + i / fps));
          if (!proc.stdin.write(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength))) await new Promise(ok => proc.stdin.once('drain', ok));
          if (i % Math.round(fps * 2) === 0) process.stderr.write(`\r${(i / fps + from).toFixed(1)}s / ${to.toFixed(1)}s`);
        }
        proc.stdin.end();
        await exited;
        process.stderr.write(`\n`);
        console.log(JSON.stringify({ output: out, width, height, fps, frames: count, duration: count / fps, seconds: (Date.now() - started) / 1000 }));
      }
    } finally { texture.destroy(); renderer.dispose(); device.destroy(); }
  }, { modelAssets, executionLimitMs: 10_000 });
}
main().then(() => process.exit(0), error => { console.error(error instanceof Error ? error.stack : String(error)); process.exit(1); });
