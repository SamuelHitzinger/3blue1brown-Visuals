/** Native WebGPU (Dawn) benchmark of ray-cast atom impostors with the cinematic look.
 * Usage: node tools/benchmark-atoms.mjs [heroAtoms=300000] [crowdInstances=400] [width=1280] [height=720] [out.png] [look=cinematic|none]
 * Requires `npm run build`. Uses the test-only `fixture` generator. */
import { create, globals } from 'webgpu';
import { writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { CanvasRenderer } from '../dist/renderer.js';
import { compileSource, evaluateScene } from '../dist/core.js';
import { registerAtomTestFixtures } from '../dist/molecular-resources.js';

const [hero = 300000, crowd = 400, width = 1280, height = 720] = process.argv.slice(2, 6).map(Number), out = process.argv[6], lookArg = process.argv[7] ?? 'cinematic';
function png(w, h, rgba) {
  const crc = d => { let c = 0xffffffff; for (const b of d) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
  const chunk = (name, data) => { const t = Buffer.from(name), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([n, t, data, c]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(w); header.writeUInt32BE(h, 4); header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(h * (w * 4 + 1)); for (let y = 0; y < h; y++) rows.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
export const benchmarkSource = (heroAtoms, crowdInstances, look) => {
  // Fixture density is roughly constant, so the hero radius (Å) grows with the cube root of its atom count.
  const heroRadius = Math.round(18 * Math.cbrt(heroAtoms / 4000)), R = heroRadius * 0.1, distance = +(R * 3.4).toFixed(2);
  return `export default scene({ mode: '3d'${look === 'none' ? '' : `, look: ${look === 'cinematic' ? "'cinematic'" : look}`} }, s => {
  s.atoms('hero', { source: { generator: 'fixture', params: { count: ${heroAtoms}, radius: ${heroRadius}, seed: 3 } }, color: Color.BLUE_D, wiggle: { amplitude: 0.25 } });
  s.atoms('partner', { source: { generator: 'fixture', params: { count: 30000, radius: 34, seed: 8 } }, color: Color.GOLD_D, position: [${R * 1.45}, ${-R * 0.55}, ${R * 0.35}], thermal: { amplitude: 0.05, rotation: 0.02, frequency: 0.3, seed: 2 } });
  const transforms = [];
  for (let i = 0; i < ${crowdInstances}; i++) {
    const q = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], n = Math.hypot(...q);
    transforms.push((Math.random() - 0.5) * ${R * 9}, (Math.random() - 0.5) * ${R * 5}, ${-R * 1.3} - Math.random() * ${R * 7}, ...q.map(v => v / n), 0.7 + Math.random() * 0.8);
  }
  s.atoms('crowd', { source: { generator: 'fixture', params: { count: 2500, radius: 16, seed: 5 } }, color: Color.TEAL_D, instances: { transforms }, thermal: { amplitude: 0.15, rotation: 0.08, frequency: 0.25, seed: 7 } });
  s.play(s.camera.animate({ target: [${R * 0.3}, 0, 0], distance: ${distance}, height: ${(distance * 0.75).toFixed(2)}, yaw: 0.3, pitch: 0.1 }), { duration: 0 });
  s.play(s.camera.path([{ yaw: 0.5, distance: ${(distance * 0.85).toFixed(2)} }]), { duration: 10 });
});`;
};

registerAtomTestFixtures();
Object.assign(globalThis, globals); globalThis.ResizeObserver = class { observe() {} disconnect() {} }; globalThis.devicePixelRatio = 1;
const gpu = create([]), adapter = await gpu.requestAdapter();
if (!adapter) throw new Error('No native WebGPU adapter');
const device = await adapter.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize, maxBufferSize: adapter.limits.maxBufferSize } });
const format = gpu.getPreferredCanvasFormat(), errors = [];
device.addEventListener('uncapturederror', e => errors.push(e.error.message));
const texture = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { gpu: { requestAdapter: async () => ({ requestDevice: async () => device }), getPreferredCanvasFormat: () => format } } });
const canvas = { width, height, style: {}, getBoundingClientRect: () => ({ width, height }), getContext: k => k === 'webgpu' ? { configure() {}, unconfigure() {}, getCurrentTexture: () => texture } : null, addEventListener() {}, removeEventListener() {} };
const renderer = new CanvasRenderer(canvas); renderer.onError = e => errors.push(e.message);
const scene = await compileSource(benchmarkSource(hero, crowd, lookArg), {}, { executionLimitMs: 10000 });
const t0 = performance.now(); await renderer.prepare([scene]); const prepareMs = performance.now() - t0;
const times = [];
for (let i = 0; i < 40; i++) {
  const start = performance.now();
  renderer.render(evaluateScene(scene, (i / 40) * scene.duration), scene.options);
  await device.queue.onSubmittedWorkDone();
  times.push(performance.now() - start);
}
if (errors.length) throw new Error(errors.join('\n'));
const sorted = times.slice(8).sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)];
if (out) {
  renderer.render(evaluateScene(scene, scene.duration * 0.5), scene.options);
  const bytesPerRow = Math.ceil(width * 4 / 256) * 256, buffer = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const encoder = device.createCommandEncoder(); encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow }, [width, height]); device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ); const mapped = new Uint8Array(buffer.getMappedRange()), pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) pixels.set(mapped.subarray(y * bytesPerRow, y * bytesPerRow + width * 4), y * width * 4);
  if (format === 'bgra8unorm') for (let i = 0; i < pixels.length; i += 4) [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
  await writeFile(out, png(width, height, pixels)); buffer.unmap();
}
const drawn = hero + 30000 + crowd * 2500;
console.log(JSON.stringify({ adapter: adapter.info?.description ?? adapter.info?.vendor, width, height, look: lookArg, heroAtoms: hero, crowdInstances: crowd, submittedAtomsUpperBound: drawn, prepareMs: Math.round(prepareMs), medianFrameMs: +median.toFixed(2), p90FrameMs: +sorted[Math.floor(sorted.length * 0.9)].toFixed(2) }));
renderer.dispose(); texture.destroy(); device.destroy();
process.exit(0);
