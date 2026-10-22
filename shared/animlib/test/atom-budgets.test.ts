import { describe, expect, it } from 'vitest';
import '../src/molecular-generators.js';
import { ATOM_LIMITS, atomDeformerFor, atomSourceFor, clearAtomCaches, registerAtomGenerator, type AtomBuffer } from '../src/molecular-resources.js';
import { AtomStore, collectAtomFrame, prepareSceneAtoms } from '../src/atom-render.js';
import { buildDna } from '../src/molecular/dna.js';
import type { CompiledScene, Frame, Geometry } from '../src/types.js';

const geometry = (name: string, params: Record<string, unknown>, progress?: Record<string, number>, extra: Record<string, unknown> = {}) =>
  ({ kind: 'atoms', source: { type: 'generator', name, version: 1, params }, scale: 0.1, colorBy: 'molecule', valueJitter: 0, ...(progress ? { progress } : {}), ...extra }) as unknown as Geometry;
const camera = { yaw: 0, pitch: 0, height: 8, distance: 12, perspective: 1, target: [0, 0, 0] };
const element = (id: string, g: Geometry, position = [0, 0, 0]) => ({ id, geometry: g, position, rotation: [0, 0, 0], scale: 1, opacity: 1, fill: 'BLUE', stroke: 'none', strokeWidth: 0, space: 'world', persistent: false });
const frameOf = (elements: ReturnType<typeof element>[]): Frame => ({ time: 0, camera, elements } as unknown as Frame);
const views = [{ camera: camera as Frame['camera'], width: 800, height: 450 }];

let updates = 0;
/** DNA whose deformer counts state writes (one write = one mutable state materialized). */
registerAtomGenerator('counted-dna', 1, (params, progress) => buildDna({ ...params, progress }).buffer, () => {},
  { deformer: params => { const d = buildDna(params).deformer; return { base: d.base, baseProgress: d.baseProgress, lods: d.lods, update: (...args) => { updates++; d.update(...args); } }; } });
const dnaParams = (basePairs: number) => ({ basePairs, segments: [{ from: Math.floor(basePairs / 3), to: Math.floor(2 * basePairs / 3), state: 'open' }] });
/** A scene whose elements animate `opening` 0 → 1: one shared track, or one staggered track per element. */
function animatedScene(name: string, basePairs: number, count: number, synchronized: boolean): CompiledScene {
  const elements = Array.from({ length: count }, (_, i) => element(`e${i}`, geometry(name, dnaParams(basePairs), { opening: 0 })));
  const from = (ids: string[]) => Object.fromEntries(ids.map(id => [id, elements.find(e => e.id === id)]));
  const progress = { progress: { opening: 1 } };
  const tracks = synchronized ? [{ start: 0, duration: 2, ease: 'linear', action: { type: 'animate', ids: elements.map(e => e.id), properties: progress }, from: from(elements.map(e => e.id)) }]
    : elements.map((e, i) => ({ start: i * 0.01, duration: 2, ease: 'linear', action: { type: 'animate', ids: [e.id], properties: progress }, from: from([e.id]) }));
  return { initial: [], lifecycle: [{ time: 0, type: 'add', ids: elements.map(e => e.id), elements }], tracks } as unknown as CompiledScene;
}
const stateBytes = (b: AtomBuffer) => b.positions.byteLength + b.radii.byteLength + (b.lods ?? []).reduce((n, l) => n + l.positions.byteLength + l.radii.byteLength, 0);

describe('mutable atom state budgets and sharing', () => {
  it('shares one deformation state between identical elements at the same progress', async () => {
    clearAtomCaches();
    const scene = animatedScene('counted-dna', 60, 300, true);
    await prepareSceneAtoms([scene], undefined);
    const store = new AtomStore();
    const at = (opening: number) => frameOf(Array.from({ length: 300 }, (_, i) => element(`e${i}`, geometry('counted-dna', dnaParams(60), { opening }), [(i % 20) * 0.5 - 5, Math.floor(i / 20) * 0.4 - 3, 0])));
    updates = 0;
    const frame = collectAtomFrame(at(0.37), views, store, undefined, 1)!;
    expect(updates).toBe(1);
    const keys = new Set(frame.draws[0].map(d => d.key.replace(/#\d+$/, '')));
    expect(keys.size).toBe(1);
    const prepared = atomDeformerFor(atomSourceFor(geometry('counted-dna', dnaParams(60), { opening: 0 })))!;
    expect(store.mutableBytes).toBe(stateBytes(prepared.colored));
    // Advancing every element together reuses the same arrays (no new allocation).
    collectAtomFrame(at(0.52), views, store, undefined, 1);
    expect(updates).toBe(2);
    expect(store.mutableBytes).toBe(stateBytes(prepared.colored));
  });
  it('materializes mutable state only for elements that survive culling', async () => {
    clearAtomCaches();
    await prepareSceneAtoms([animatedScene('counted-dna', 60, 2, false)], undefined);
    updates = 0;
    const store = new AtomStore();
    collectAtomFrame(frameOf([element('e0', geometry('counted-dna', dnaParams(60), { opening: 0.3 })), element('e1', geometry('counted-dna', dnaParams(60), { opening: 0.6 }), [5000, 0, 0])]), views, store, undefined, 1);
    expect(updates).toBe(1);
  });
  it('plays DNA synthesis through the deformer within budgets, matching quantized generator output', async () => {
    clearAtomCaches();
    const params = { basePairs: 4000, segments: [{ from: 500, to: 3500, state: 'single', fill: {} }] };
    const elements = Array.from({ length: 200 }, (_, i) => element(`e${i}`, geometry('dna', params, { synthesis: 0 })));
    const scene = { initial: [], lifecycle: [{ time: 0, type: 'add', ids: elements.map(e => e.id), elements }],
      tracks: [{ start: 0, duration: 4, ease: 'linear', action: { type: 'animate', ids: elements.map(e => e.id), properties: { progress: { synthesis: 1 } } }, from: Object.fromEntries(elements.map(e => [e.id, e])) }] } as unknown as CompiledScene;
    await expect(prepareSceneAtoms([scene], undefined)).resolves.toBeUndefined();
    const prepared = atomDeformerFor(atomSourceFor(geometry('dna', params, { synthesis: 0 })))!;
    expect(prepared).toBeDefined();
    const store = new AtomStore();
    for (const synthesis of [0.25, 0.5, 0.375]) {
      const frame = collectAtomFrame(frameOf(elements.map(e => element(e.id, geometry('dna', params, { synthesis }), e.position))), views, store, undefined, 1)!;
      // One shared mutable state for all 200 elements; its radii equal the generator's at that (quantized) progress.
      expect(store.mutableBytes).toBe(stateBytes(prepared.colored));
      const direct = buildDna({ ...params, progress: { synthesis } } as never).buffer, levels = [direct, ...direct.lods!];
      expect(frame.draws[0].length).toBeGreaterThan(0);
      for (const draw of frame.draws[0]) {
        const ref = levels.find(l => l.count === draw.level.count)!;
        let diff = 0; for (let i = 0; i < ref.count; i++) diff = Math.max(diff, Math.abs(draw.level.radii[i] - ref.radii[i]));
        expect(diff).toBeLessThan(1e-5);
      }
    }
  });
  it('rejects scenes whose distinct animated states exceed the mutable-buffer budget at preparation', async () => {
    clearAtomCaches();
    // 1,000 identical 4,000-bp DNA elements: staggered tracks need one state each; one shared track needs one in total.
    await expect(prepareSceneAtoms([animatedScene('dna', 4000, 1000, false)], undefined)).rejects.toThrow(/mutable atom buffer budget exceeded.*1,000 distinct/);
    await expect(prepareSceneAtoms([animatedScene('dna', 4000, 1000, true)], undefined)).resolves.toBeUndefined();
    const prepared = atomDeformerFor(atomSourceFor(geometry('dna', dnaParams(4000), { opening: 0 })))!;
    const bytes = stateBytes(prepared.colored);
    expect(1000 * bytes).toBeGreaterThan(ATOM_LIMITS.mutableBytes);
    const store = new AtomStore();
    const frame = frameOf(Array.from({ length: 1000 }, (_, i) => element(`e${i}`, geometry('dna', dnaParams(4000), { opening: 0.41 }), [(i % 40) * 0.3 - 6, Math.floor(i / 40) * 0.3 - 4, 0])));
    collectAtomFrame(frame, views, store, undefined, 1);
    expect(store.mutableBytes).toBe(bytes);
  });
  it('checks the mutable-buffer budget before allocating a frame state', async () => {
    clearAtomCaches();
    await prepareSceneAtoms([animatedScene('counted-dna', 60, 2, false)], undefined);
    const prepared = atomDeformerFor(atomSourceFor(geometry('counted-dna', dnaParams(60), { opening: 0 })))!;
    const store = new AtomStore(undefined, { mutableBytes: Math.floor(1.5 * stateBytes(prepared.colored)) });
    const frame = frameOf([element('e0', geometry('counted-dna', dnaParams(60), { opening: 0.3 })), element('e1', geometry('counted-dna', dnaParams(60), { opening: 0.6 }), [1, 0, 0])]);
    updates = 0;
    expect(() => collectAtomFrame(frame, views, store, undefined, 1)).toThrow(/mutable atom buffer budget exceeded/);
    expect(updates).toBe(1);
    expect(store.mutableBytes).toBeLessThanOrEqual(Math.floor(1.5 * stateBytes(prepared.colored)));
  });
});

/** n atoms on a line with two coarse LODs (n/4, n/16); no progress. */
function line(n: number): AtomBuffer {
  const positions = new Float32Array(3 * n), radii = new Float32Array(n).fill(1.8);
  for (let i = 0; i < n; i++) positions[3 * i] = (i % 50) * 0.5, positions[3 * i + 1] = Math.floor(i / 50) * 0.5;
  const level = (k: number) => { const c = Math.ceil(n / k); return { count: c, positions: positions.filter((_, j) => j % (3 * k) < 3), radii: new Float32Array(c).fill(2.5), colors: new Uint8Array(4 * c).fill(200) }; };
  return { count: n, positions, radii, colors: new Uint8Array(4 * n).fill(255), groups: new Uint32Array(n), bounds: { min: [0, 0, 0], max: [0, 0, 0] }, identity: 'line', lods: [level(4), level(16)] };
}
registerAtomGenerator('line', 1, params => line(params.count), () => {});

describe('frame-wide LOD allocation under the drawn-atom budget', () => {
  // A crowd whose finest level alone fills the frame budget, and a single hero element.
  const crowdCount = 2000, instances = 12_000;
  const transforms = Array.from({ length: instances }, (_, i) => [(i % 120) * 0.08 - 4.8, Math.floor(i / 120) * 0.05 - 2.5, 0, 0, 0, 0, 1, 1]).flat();
  const crowd = element('crowd', geometry('line', { count: crowdCount }, undefined, { scale: 0.02, instances: { transforms } }));
  const hero = element('hero', geometry('line', { count: 3000 }, undefined, { scale: 0.1 }));
  const heroDraws = (frame: ReturnType<typeof collectAtomFrame>) => frame!.draws[0].filter(d => d.identity.startsWith('gen:line@1:{"count":3000}'));
  it('never drops a visible hero after a crowd that would fill the budget at its finest level', () => {
    clearAtomCaches();
    expect(crowdCount * instances).toBeGreaterThanOrEqual(ATOM_LIMITS.drawnAtoms);
    const crowdFirst = collectAtomFrame(frameOf([crowd, hero]), views, new AtomStore(), undefined, 1)!;
    const heroFirst = collectAtomFrame(frameOf([hero, crowd]), views, new AtomStore(), undefined, 1)!;
    for (const frame of [crowdFirst, heroFirst]) {
      expect(frame.drawnAtoms).toBeLessThanOrEqual(ATOM_LIMITS.drawnAtoms);
      expect(heroDraws(frame)).toHaveLength(1);
      expect(heroDraws(frame)[0].level.count).toBe(3000);
      // Every crowd instance still draws (at some level).
      expect(frame.draws[0].filter(d => !heroDraws(frame).includes(d)).reduce((n, d) => n + d.count, 0)).toBe(instances);
    }
    expect(crowdFirst.drawnAtoms).toBe(heroFirst.drawnAtoms);
  });
});
