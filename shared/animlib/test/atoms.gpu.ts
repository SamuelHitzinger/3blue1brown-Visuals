import { it, expect, vi } from 'vitest';
import { create, globals } from 'webgpu';
import { CanvasRenderer } from '../src/renderer.js';
import { compileSource, evaluateScene } from '../src/core.js';
import { registerAtomTestFixtures } from '../src/molecular-resources.js';
import type { CompiledScene } from '../src/types.js';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { PNG } = createRequire(import.meta.url)('pngjs');

registerAtomTestFixtures();
const W = 1280, H = 720;
// 300k-atom hero (radius ≈ 76 Å → 7.6 world units), a 1,200-instance crowd, and two ordinary rectangles that
// must depth-test against the impostors: one behind the hero (RED) and one in front of its left half (GREEN).
const source = (look: string) => `export default scene({ mode: '3d'${look} }, s => {
  s.atoms('hero', { source: { generator: 'fixture', params: { count: 300000, radius: 76, seed: 3 } }, color: Color.BLUE_D, wiggle: { amplitude: 0.2 } });
  const transforms = [];
  for (let i = 0; i < 1200; i++) { const q = [Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5], n = Math.hypot(...q);
    transforms.push((Math.random() - .5) * 70, (Math.random() - .5) * 40, -14 - Math.random() * 50, ...q.map(v => v / n), 0.8 + Math.random() * 0.6); }
  s.atoms('crowd', { source: { generator: 'fixture', params: { count: 600, radius: 14, seed: 5 } }, color: Color.TEAL_D, instances: { transforms }, thermal: { amplitude: 0.1, rotation: 0.05, frequency: 0.3, seed: 1 } });
  s.rectangle('behind', { width: 40, height: 5, position: [0, 0, -4], fill: Color.RED });
  s.rectangle('front', { width: 3, height: 3, position: [-5, 0, 9], fill: Color.GREEN });
  s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [0, 0, 0], distance: 26, height: 20 }), { duration: 0 });
  s.wait(4);
});`;

it('renders ≥300k ray-cast atoms with the cinematic look, real pixels and impostor depth', async () => {
  Object.entries(globals).forEach(([k, v]) => vi.stubGlobal(k, v)); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }); vi.stubGlobal('devicePixelRatio', 1);
  const gpu = create([]), adapter = await gpu.requestAdapter(); expect(adapter).toBeTruthy();
  const device = await adapter!.requestDevice(), format = gpu.getPreferredCanvasFormat(), errors: string[] = [];
  device.addEventListener('uncapturederror', e => errors.push(e.error.message));
  const target = device.createTexture({ size: [W, H], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => ({ requestDevice: async () => device }), getPreferredCanvasFormat: () => format } });
  const canvas = { width: W, height: H, style: {}, getBoundingClientRect: () => ({ width: W, height: H }), getContext: () => ({ configure() {}, unconfigure() {}, getCurrentTexture: () => target }), addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement;
  const renderer = new CanvasRenderer(canvas); renderer.onError = e => errors.push(e.message);
  const read = async () => {
    const buffer = device.createBuffer({ size: W * H * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = device.createCommandEncoder();
    e.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: W * 4 }, [W, H]); device.queue.submit([e.finish()]);
    await buffer.mapAsync(GPUMapMode.READ); const rgba = new Uint8Array(buffer.getMappedRange()).slice(); buffer.unmap(); buffer.destroy();
    if (format === 'bgra8unorm') for (let i = 0; i < rgba.length; i += 4) [rgba[i], rgba[i + 2]] = [rgba[i + 2], rgba[i]];
    const px = (x: number, y: number) => [...rgba.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
    return Object.assign(px, { save: (path?: string) => { if (!path) return; const png = new PNG({ width: W, height: H }); png.data = Buffer.from(rgba); writeFileSync(path, PNG.sync.write(png)); } });
  };
  const region = (px: (x: number, y: number) => number[], x0: number, y0: number, size: number) => {
    let sum = 0; for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) { const [r, g, b] = px(x, y); sum += 0.2126 * r + 0.7152 * g + 0.0722 * b; } return sum / size / size;
  };
  try {
    const renderScene = async (scene: CompiledScene, time = 1) => { renderer.render(evaluateScene(scene, time), scene.options); await device.queue.onSubmittedWorkDone(); expect(errors).toEqual([]); return read(); };
    const cinematic = await compileSource(source(", look: 'cinematic'"), {}, { executionLimitMs: 10000 });
    await renderer.prepare([cinematic]); expect(errors).toEqual([]);
    const px = await renderScene(cinematic);
    // ATOMS_GPU_PNG=dir saves the reviewed frames.
    const dir = process.env.ATOMS_GPU_PNG; px.save(dir && `${dir}/atoms-gpu-cinematic.png`);
    const isRed = (p: number[]) => p[0] > 200 && p[1] < 140 && p[2] < 120, isGreen = (p: number[]) => p[1] > 150 && p[0] < 170 && p[2] < 140;
    const center = px(640, 360);
    // Hero pixels are blue-dominant shaded atoms, not the background rectangle behind them.
    expect(center[2]).toBeGreaterThan(center[0] + 40); expect(isRed(center)).toBe(false);
    // The rectangle behind the hero shows only beyond the hero silhouette (ordinary geometry depth-tests against impostor depth).
    expect(isRed(px(40, 360))).toBe(true); expect(isRed(px(1240, 360))).toBe(true);
    // The front rectangle covers the hero: its pixels are exact, untoned palette green.
    const frontX = Math.round(640 + (-5 / 17) * (H / 20 * 26 / 17) * 17), front = px(frontX, 360);
    expect(isGreen(front), JSON.stringify(front)).toBe(true);
    // Background is the cinematic navy where nothing is drawn (top corners may hold fogged crowd; sample a sparse edge).
    const top = [px(5, 5), px(1275, 5), px(640, 2)];
    expect(top.some(p => Math.abs(p[0] - 5) <= 6 && Math.abs(p[1] - 11) <= 8 && Math.abs(p[2] - 22) <= 10), JSON.stringify(top)).toBe(true);
    // AO darkens the clay surface relative to the same frame without it.
    const noAO = await compileSource(source(", look: { ambientOcclusion: false }"), {}, { executionLimitMs: 10000 });
    await renderer.prepare([noAO]); const flat = await renderScene(noAO);
    expect(region(px, 560, 280, 160)).toBeLessThan(region(flat, 560, 280, 160) - 3);
    // Non-cinematic scenes draw impostors directly into the MSAA pass with the same depth behaviour.
    const direct = await compileSource(source(''), {}, { executionLimitMs: 10000 });
    await renderer.prepare([direct]); const plain = await renderScene(direct); plain.save(dir && `${dir}/atoms-gpu-direct.png`);
    expect(isRed(plain(640, 360))).toBe(false); expect(isRed(plain(40, 360))).toBe(true); expect(isGreen(plain(frontX, 360))).toBe(true);
    // Seekable shader time: re-rendering the same time reproduces the frame exactly; another time moves crowd/wiggle.
    const again = await renderScene(cinematic, 1), later = await renderScene(cinematic, 3);
    expect(region(again, 560, 280, 160)).toBe(region(px, 560, 280, 160));
    expect(region(later, 560, 280, 160)).not.toBe(region(px, 560, 280, 160));
    // 720p timing (CPU submit + GPU completion), recorded for the report.
    const times: number[] = [];
    for (let i = 0; i < 30; i++) { const start = performance.now(); renderer.render(evaluateScene(cinematic, i / 10), cinematic.options); await device.queue.onSubmittedWorkDone(); times.push(performance.now() - start); }
    times.sort((a, b) => a - b);
    console.log(`atoms.gpu: 300,000 hero + 720,000 crowd atoms, cinematic 1280x720 median ${times[15].toFixed(2)} ms, p90 ${times[27].toFixed(2)} ms (${adapter!.info?.description ?? 'adapter'})`);
    expect(errors).toEqual([]);
  } finally { renderer.dispose(); target.destroy(); device.destroy(); vi.unstubAllGlobals(); }
}, 120000);
