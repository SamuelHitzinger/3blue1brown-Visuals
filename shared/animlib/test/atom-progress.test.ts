import { describe, expect, it } from 'vitest';
import '../src/molecular-generators.js';
import { ATOM_LIMITS, clearAtomCaches, prepareAtomSourceSync, registerAtomGenerator, type AtomBuffer } from '../src/molecular-resources.js';
import { AtomStore, collectAtomFrame, prepareSceneAtoms } from '../src/atom-render.js';
import { GPUAtoms } from '../src/gpu-atoms.js';
import { buildHelicalAssembly } from '../src/molecular/helical-assembly.js';
import { buildDna } from '../src/molecular/dna.js';
import type { CompiledScene, Frame, Geometry } from '../src/types.js';

const geometry = (name: string, params: Record<string, unknown>, progress?: Record<string, number>, extra: Record<string, unknown> = {}) =>
  ({ kind: 'atoms', source: { type: 'generator', name, version: 1, params }, scale: 0.1, colorBy: 'molecule', valueJitter: 0, ...(progress ? { progress } : {}), ...extra }) as unknown as Geometry;
/** n atoms on a line; radius and x grow with progress.grow; optional coarse LODs. */
function growing(n: number, progress: Record<string, number>, lods = false): AtomBuffer {
  const g = progress.grow ?? 0, positions = new Float32Array(3 * n), radii = new Float32Array(n).fill(2 * g);
  for (let i = 0; i < n; i++) positions[3 * i] = i * (1 + g);
  const level = (k: number) => ({ count: Math.ceil(n / k), positions: positions.filter((_, j) => j % (3 * k) < 3), radii: new Float32Array(Math.ceil(n / k)).fill(3 * g + 1), colors: new Uint8Array(4 * Math.ceil(n / k)).fill(200) });
  return { count: n, positions, radii, colors: new Uint8Array(4 * n).fill(255), groups: new Uint32Array(n), bounds: { min: [0, 0, 0], max: [0, 0, 0] }, identity: 'growing', ...(lods ? { lods: [level(4), level(16)] } : {}) };
}
registerAtomGenerator('growing', 1, (params, progress) => growing(params.count, progress, params.lods), () => {});
const view = (frame: Frame) => [{ camera: frame.camera, width: 800, height: 450 }];
const frameOf = (g: Geometry, extra: Partial<Frame['elements'][number]> = {}): Frame => ({ time: 0, camera: { yaw: 0, pitch: 0, height: 8, distance: 12, perspective: 1, target: [0, 0, 0] },
  elements: [{ id: 'a', geometry: g, position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, opacity: 1, fill: 'BLUE', stroke: 'none', strokeWidth: 0, space: 'world', persistent: false, ...extra }] } as unknown as Frame);

describe('progress blending between quantized generator states', () => {
  it('interpolates radii and LOD levels with conservative bounds', () => {
    clearAtomCaches();
    const store = new AtomStore(), step = 1 / 32;
    const blended = store.resolve(geometry('growing', { count: 64, lods: true }, { grow: 0.25 + step / 2 }), undefined, 'slot').buffer;
    const lower = prepareAtomSourceSync({ source: (geometry('growing', { count: 64, lods: true }) as never as { source: never }).source, progress: { grow: 0.25 } });
    const upper = prepareAtomSourceSync({ source: (geometry('growing', { count: 64, lods: true }) as never as { source: never }).source, progress: { grow: 0.25 + step } });
    expect(blended.radii[3]).toBeCloseTo((lower.radii[3] + upper.radii[3]) / 2, 6);
    expect(blended.lods).toHaveLength(2);
    expect(blended.lods![1].radii[0]).toBeCloseTo((lower.lods![1].radii[0] + upper.lods![1].radii[0]) / 2, 6);
    expect(blended.lods![0].positions[3]).toBeCloseTo((lower.lods![0].positions[3] + upper.lods![0].positions[3]) / 2, 5);
    for (let a = 0; a < 3; a++) { expect(blended.bounds.min[a]).toBeLessThanOrEqual(Math.min(lower.bounds.min[a], upper.bounds.min[a])); expect(blended.bounds.max[a]).toBeGreaterThanOrEqual(Math.max(lower.bounds.max[a], upper.bounds.max[a])); }
  });
  it('enforces the per-frame drawn-atom budget with LOD fallback', () => {
    clearAtomCaches();
    const n = 2000, instances = 20_000, transforms = Array.from({ length: instances }, (_, i) => [(i % 100) * 0.01, Math.floor(i / 100) * 0.01, 0, 0, 0, 0, 1, 1]).flat();
    const g = geometry('growing', { count: n, lods: true }, { grow: 0.5 + 1 / 64 }, { instances: { transforms } });
    const frame = collectAtomFrame(frameOf(g), view(frameOf(g)), new AtomStore(), undefined, 1)!;
    expect(n * instances).toBeGreaterThan(ATOM_LIMITS.drawnAtoms);
    expect(frame.drawnAtoms).toBeLessThanOrEqual(ATOM_LIMITS.drawnAtoms);
    expect(frame.draws[0].length).toBeGreaterThan(1);
    expect(frame.draws[0].reduce((sum, d) => sum + d.count, 0)).toBe(instances);
  });
});

describe('generator deformers drive progress playback', () => {
  const filament = { count: 12, subunit: { blob: { radius: 10, seed: 2 } } };
  it('deforms prepared buffers in place without regenerating neighbours, keeping static attributes', async () => {
    clearAtomCaches();
    let generated = 0, updates = 0;
    registerAtomGenerator('counted-assembly', 1, (params, progress) => { generated++; return buildHelicalAssembly({ ...params, progress }).buffer; }, () => {},
      { deformer: params => { const d = buildHelicalAssembly(params).deformer; return { base: d.base, baseProgress: d.baseProgress, update: (...args) => { updates++; d.update(...args); } }; } });
    const g = (assembled: number) => geometry('counted-assembly', filament, { assembled });
    const scene = { initial: [], lifecycle: [{ elements: [{ id: 'a', geometry: g(0) }] }], tracks: [{ action: { properties: { progress: { assembled: 12 } } }, from: { a: { id: 'a', geometry: g(0) } } }] } as unknown as CompiledScene;
    await prepareSceneAtoms([scene], undefined);
    const prepared = generated, store = new AtomStore();
    let colors: Uint8Array | undefined, staticIdentity: string | undefined;
    for (let f = 0; f <= 120; f++) {
      const a = 12 * f / 120, resolved = store.resolve(g(a), undefined, 'slot');
      const direct = buildHelicalAssembly({ ...filament, progress: { assembled: a } }).buffer;
      if (f % 17 === 0) {
        let d = 0; for (let i = 0; i < direct.positions.length; i++) d = Math.max(d, Math.abs(resolved.buffer.positions[i] - direct.positions[i]));
        expect(d).toBeLessThan(0.05);
        let dr = 0; for (let i = 0; i < direct.count; i++) dr = Math.max(dr, Math.abs(resolved.buffer.radii[i] - direct.radii[i]));
        expect(dr).toBeLessThan(0.05);
      }
      colors ??= resolved.buffer.colors; staticIdentity ??= resolved.staticIdentity;
      expect(resolved.buffer.colors).toBe(colors); expect(resolved.staticIdentity).toBe(staticIdentity);
    }
    expect(generated).toBe(prepared);
    expect(updates).toBeGreaterThan(100);
    // Repeated progress values are cached.
    const before = updates; store.resolve(g(6), undefined, 'slot'); store.resolve(g(6), undefined, 'slot'); expect(updates - before).toBeLessThanOrEqual(1);
  });
  it('deforms DNA rope LODs with the opening', async () => {
    clearAtomCaches();
    const params = { basePairs: 60, segments: [{ from: 20, to: 40, state: 'open' }] };
    const g = (opening: number) => geometry('dna', params, { opening });
    const scene = { initial: [], lifecycle: [{ elements: [{ id: 'a', geometry: g(0) }] }], tracks: [{ action: { properties: { progress: { opening: 1 } } }, from: { a: { id: 'a', geometry: g(0) } } }] } as unknown as CompiledScene;
    await prepareSceneAtoms([scene], undefined);
    const store = new AtomStore(), opening = 0.37;
    const resolved = store.resolve(g(opening), undefined, 'slot').buffer, direct = buildDna({ ...params, segments: [{ from: 20, to: 40, state: 'open' as const }], progress: { opening } }).buffer;
    expect(resolved.lods).toHaveLength(direct.lods!.length);
    direct.lods!.forEach((level, k) => {
      let d = 0; for (let i = 0; i < level.positions.length; i++) d = Math.max(d, Math.abs(resolved.lods![k].positions[i] - level.positions[i]));
      expect(d).toBeLessThan(0.05);
    });
    let d = 0; for (let i = 0; i < direct.positions.length; i++) d = Math.max(d, Math.abs(resolved.positions[i] - direct.positions[i]));
    expect(d).toBeLessThan(0.05);
  });
  it('uploads only positions/radii while the static attributes are unchanged', () => {
    clearAtomCaches();
    Object.assign(globalThis, { GPUBufferUsage: (globalThis as Record<string, unknown>).GPUBufferUsage ?? { STORAGE: 128, COPY_DST: 8 } });
    const writes: string[] = [];
    const buffers = new Map<object, string>();
    const device = { limits: { maxStorageBufferBindingSize: 1 << 30 }, createBuffer: (d: { size: number }) => { const b = { destroy() {}, size: d.size }; return b; }, createBindGroup: () => ({}),
      queue: { writeBuffer: (b: object) => writes.push(buffers.get(b) ?? 'instances') } };
    const gpu = new (GPUAtoms as unknown as new (...args: unknown[]) => GPUAtoms)(device, {}, {}, {}, {});
    const store = new AtomStore();
    const frameAt = (grow: number) => { const g = geometry('growing', { count: 32 }, { grow }); return collectAtomFrame(frameOf(g), view(frameOf(g)), store, undefined, 1)!; };
    const tag = () => { for (const r of (gpu as unknown as { resident: Map<string, { atoms: object; colors: object }> }).resident.values()) { buffers.set(r.atoms, 'atoms'); buffers.set(r.colors, 'colors'); } };
    gpu.beginFrame(frameAt(0.3 + 1 / 64)); tag(); writes.length = 0;
    gpu.beginFrame(frameAt(0.3 + 1 / 48));
    expect(writes.filter(w => w === 'atoms')).toHaveLength(1);
    expect(writes.filter(w => w === 'colors')).toHaveLength(0);
  });
});
