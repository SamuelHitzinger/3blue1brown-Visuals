/**
 * Where offline frame time goes: compile, sandbox reactive update (QuickJS + JSON), timeline evaluation,
 * GPU render submission, and readback. Encoding is excluded.
 *   node tools/bench-frame.mjs scene.js [--assets dir] [--size 960x540] [--frames 60] [--from 0]
 */
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createSceneProgram } from '../dist/compiler.js';
import { mergeReactiveUpdates } from '../dist/reactive.js';
import { evaluateScene } from '../dist/timeline.js';
import { SceneAssets } from '../dist/scene-assets.js';
import { CanvasRenderer } from '../dist/renderer.js';
import { openGpu } from './offline-render.mjs';
import { loadAssetRegistry } from './load-assets.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const file = args[0], [width, height] = opt('size', '960x540').split('x').map(Number), frames = Number(opt('frames', '60')), from = Number(opt('from', '0'));
const dir = opt('assets'), paths = dir ? (await readdir(dir)).filter(n => n.endsWith('.aatm')).map(n => join(resolve(dir), n)) : [];
const modelAssets = await loadAssetRegistry(paths);
const ms = () => performance.now();
let t = ms();
const program = await createSceneProgram(await readFile(file, 'utf8'), { assetCatalog: modelAssets.catalog }, { executionLimitMs: 30_000 });
const compileMs = ms() - t;
const scene = program.scene, assets = new SceneAssets(modelAssets); assets.prepare(scene);
const values = Object.fromEntries(scene.controls.map(c => [c.id, c.value]));
const gpu = await openGpu(), adapter = await gpu.requestAdapter(), device = await adapter.requestDevice(), format = gpu.format;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { gpu: { requestAdapter: async () => ({ requestDevice: async () => device }), getPreferredCanvasFormat: () => format } } });
const texture = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
const bytesPerRow = Math.ceil(width * 4 / 256) * 256, readback = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
const context = { configure() {}, unconfigure() {}, getCurrentTexture: () => texture };
const canvas = { width, height, style: {}, getBoundingClientRect: () => ({ width, height }), getContext: k => k === 'webgpu' ? context : null, addEventListener() {}, removeEventListener() {} };
const renderer = new CanvasRenderer(canvas, undefined, assets);
await renderer.prepare([scene], assets);
const timed = { update: [], evaluate: [], render: [], readback: [] };
for (let i = 0; i < frames; i++) {
  const time = Math.min(scene.duration, from + i / 30);
  t = ms();
  let snapshot = scene;
  if (scene.reactiveBindings?.some(b => b.time)) snapshot = { ...scene, reactiveBindings: mergeReactiveUpdates(scene, program.update(values, [], time, scene.duration), [], time), reactiveTime: time };
  timed.update.push(ms() - t); t = ms();
  const frame = evaluateScene(snapshot, time);
  timed.evaluate.push(ms() - t); t = ms();
  renderer.render(frame, scene.options);
  timed.render.push(ms() - t); t = ms();
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer: readback, bytesPerRow, rowsPerImage: height }, [width, height]);
  device.queue.submit([encoder.finish()]);
  await readback.mapAsync(GPUMapMode.READ); readback.unmap();
  timed.readback.push(ms() - t);
}
const stat = xs => { const s = [...xs].sort((a, b) => a - b); return { median: +s[Math.floor(s.length / 2)].toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(2), mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2) }; };
const report = { file, size: `${width}x${height}`, frames, compileMs: +compileMs.toFixed(0), bindings: scene.reactiveBindings?.filter(b => b.time).length ?? 0,
  perFrameMs: Object.fromEntries(Object.entries(timed).map(([k, v]) => [k, stat(v)])) };
report.totalMedianMs = +Object.values(report.perFrameMs).reduce((a, s) => a + s.median, 0).toFixed(2);
console.log(JSON.stringify(report));
readback.destroy(); texture.destroy(); renderer.dispose(); device.destroy(); program.dispose(); assets.dispose();
process.exit(0);
