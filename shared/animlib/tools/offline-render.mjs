/**
 * Offline rendering as a library: one native WebGPU device per process, any number of scenes.
 *
 *   const gpu = await openGpu();
 *   await renderScene(gpu, source, { width, height, modelAssets }, async shot => {
 *     const pixels = await shot.frame(1.5);              // RGBA Uint8Array
 *     await shot.video('out.mp4', { fps: 30 });          // H.264 through ffmpeg
 *   });
 *   gpu.dispose();
 */
import { create, globals } from 'webgpu';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { deflateSync } from 'node:zlib';
import { CanvasRenderer } from '../dist/renderer.js';
import { withOfflineScene } from '../dist/core.js';

let installed = false;
/** Opens the WebGPU instance once; every scene gets its own adapter and device (adapters are single-use
 * and the renderer destroys its device on dispose). */
export async function openGpu() {
  if (!installed) {
    Object.assign(globalThis, globals);
    globalThis.ResizeObserver ??= class { observe() {} disconnect() {} };
    globalThis.devicePixelRatio = 1;
    installed = true;
  }
  const instance = create([]);
  const probe = await instance.requestAdapter({ powerPreference: 'high-performance' });
  if (!probe) throw new Error('Offline rendering requires a native WebGPU adapter.');
  // Keep the instance (and each scene's adapter) reachable while devices live: collecting them crashes Dawn.
  const requestAdapter = async () => {
    const adapter = await instance.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('Offline rendering requires a native WebGPU adapter.');
    return adapter;
  };
  return { instance, requestAdapter, format: instance.getPreferredCanvasFormat(), dispose() {} };
}

async function readPixels(device, texture, format, buffer, bytesPerRow) {
  const { width, height } = texture;
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow, rowsPerImage: height }, [width, height]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const pixels = new Uint8Array(width * height * 4), mapped = new Uint8Array(buffer.getMappedRange());
  for (let y = 0; y < height; y++) pixels.set(mapped.subarray(y * bytesPerRow, y * bytesPerRow + width * 4), y * width * 4);
  if (format === 'bgra8unorm') for (let i = 0; i < pixels.length; i += 4) { const r = pixels[i]; pixels[i] = pixels[i + 2]; pixels[i + 2] = r; }
  buffer.unmap();
  return pixels;
}

/**
 * Compiles `source` once and gives `use` a shot: `frame(t)`, `still(t)` (PNG), `sheet(times)` (PNG grid),
 * `video(path, {fps, from, to, crf, ffmpeg, onProgress})`, plus `scene`, `duration` and `sample(t)`.
 */
export async function renderScene(gpu, source, options, use) {
  const { width = 1920, height = 1080, modelAssets, input = {}, executionLimitMs = 10_000 } = options;
  return withOfflineScene(source, input, async sampler => {
    const adapter = await gpu.requestAdapter(), format = gpu.format, device = await adapter.requestDevice();
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { gpu: { requestAdapter: async () => ({ requestDevice: async () => device }), getPreferredCanvasFormat: () => format } } });
    const texture = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const bytesPerRow = Math.ceil(width * 4 / 256) * 256;
    const readback = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const errors = [];
    const context = { configure() {}, unconfigure() {}, getCurrentTexture: () => texture };
    const canvas = { width, height, style: {}, getBoundingClientRect: () => ({ width, height }), getContext: kind => kind === 'webgpu' ? context : null, addEventListener() {}, removeEventListener() {} };
    const renderer = new CanvasRenderer(canvas, undefined, sampler.assetGeometry);
    renderer.onError = e => errors.push(e.message);
    const scene = sampler.scene;
    const frame = async time => {
      renderer.render(sampler.sample(time), scene.options);
      const pixels = await readPixels(device, texture, format, readback, bytesPerRow);
      if (errors.length) throw new Error(errors.join('\n'));
      return pixels;
    };
    try {
      await renderer.prepare([scene], sampler.assetGeometry);
      return await use({
        scene, duration: scene.duration, width, height, sample: t => sampler.sample(t), frame,
        still: async time => png(width, height, await frame(time)),
        sheet: async (times, columns = 2, cellWidth = 640) => {
          const frames = []; for (const t of times) frames.push(await frame(t));
          return contactSheet(frames, width, height, columns, cellWidth);
        },
        video: (path, opts = {}) => encodeVideo(frame, scene.duration, width, height, path, opts),
      });
    } finally { readback.destroy(); texture.destroy(); renderer.dispose(); device.destroy(); void adapter; }
  }, { modelAssets, executionLimitMs });
}

export async function encodeVideo(frame, duration, width, height, out, { fps = 30, from = 0, to = duration, crf = 18, ffmpeg = process.env.FFMPEG ?? 'ffmpeg', onProgress } = {}) {
  await mkdir(dirname(out), { recursive: true });
  const proc = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const exited = new Promise((ok, fail) => { proc.on('error', fail); proc.on('close', code => code === 0 ? ok() : fail(new Error(`ffmpeg exited with ${code}`))); });
  exited.catch(() => {});
  proc.stdin.on('error', () => {});
  const count = Math.max(1, Math.round((to - from) * fps));
  try {
    for (let i = 0; i < count; i++) {
      const pixels = await frame(Math.min(to, from + i / fps));
      // A failed or exited encoder rejects `exited`, so a write never waits forever for 'drain'.
      if (!proc.stdin.write(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength))) await Promise.race([new Promise(ok => proc.stdin.once('drain', ok)), exited]);
      onProgress?.(i + 1, count);
    }
  } finally { proc.stdin.end(); }
  await exited;
  return { output: out, frames: count, fps, duration: count / fps };
}

export function png(width, height, rgba) {
  const crc = data => { let c = 0xffffffff; for (const b of data) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
  const chunk = (name, data) => { const type = Buffer.from(name), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([type, data]))); return Buffer.concat([n, type, data, c]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** Area-averaged contact sheet (`columns` wide, cells `cellWidth` px). */
export function contactSheet(frames, width, height, columns = 2, cellWidth = 640) {
  const cellW = cellWidth, cellH = Math.round(height * cellW / width), cols = Math.min(columns, frames.length), rows = Math.ceil(frames.length / cols);
  const sheetW = cellW * cols, sheetH = cellH * rows, sheet = new Uint8Array(sheetW * sheetH * 4);
  for (let i = 3; i < sheet.length; i += 4) sheet[i] = 255;
  frames.forEach((pixels, index) => {
    for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
      const dest = ((Math.floor(index / cols) * cellH + y) * sheetW + (index % cols) * cellW + x) * 4;
      const x0 = Math.floor(x * width / cellW), x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / cellW)), y0 = Math.floor(y * height / cellH), y1 = Math.max(y0 + 1, Math.floor((y + 1) * height / cellH));
      for (let c = 0; c < 3; c++) { let sum = 0, n = 0; for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) { sum += pixels[(sy * width + sx) * 4 + c]; n++; } sheet[dest + c] = Math.round(sum / n); }
    }
  });
  return png(sheetW, sheetH, sheet);
}
