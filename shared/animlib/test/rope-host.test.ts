import { describe, expect, it } from 'vitest';
import { createRopeHost, ROPE_HOST_LIMITS } from '../src/molecular/rope-host.js';
import { createSceneProgram, compileSource } from '../src/compiler.js';
import { withOfflineScene } from '../src/offline-sampling.js';

const rope = (count = 4) => ({ count, spacing: 10, rest: Array.from({ length: count }, (_, i) => [i * 10, 0, 0]).flat(), stiffness: 0.5, iterations: 8, writhe: null,
  axis: Array.from({ length: count }, (_, i) => [i * 10, 0, 0]).flat(), restQ: Array.from({ length: count }, () => [0, 0, 0, 1]).flat() });
const frame = { position: [0, 0, 0], rotation: [0, 0, 0, 1], t: 0, pins: [], routes: [], obstacles: [], stretch: null };

describe('native rope kernel boundary', () => {
  it('solves a registered rope and returns nodes and deltas', () => {
    const host = createRopeHost(), id = host.register(JSON.stringify(rope()));
    const out = JSON.parse(host.solveFrame(id, JSON.stringify(frame)));
    expect(out.nodes).toHaveLength(12);
    expect(out.deltas).toHaveLength(16);
    expect(out.nodes.every(Number.isFinite)).toBe(true);
  });

  it('rejects malformed, oversized and out-of-range input before solving', () => {
    const host = createRopeHost(), id = host.register(JSON.stringify(rope()));
    const bad = (patch: object) => () => host.solveFrame(id, JSON.stringify({ ...frame, ...patch }));
    expect(bad({ t: Number.NaN })).toThrow(/t must be/);
    expect(bad({ pins: [{ param: 1, target: [0, 0], weight: 1 }] })).toThrow(/pin target/);
    expect(bad({ obstacles: Array.from({ length: ROPE_HOST_LIMITS.obstacles + 1 }, () => ({ center: [0, 0, 0], radius: 1 })) })).toThrow(/at most/);
    expect(bad({ stretch: [1, 1] })).toThrow(/stretch/);
    expect(() => host.solveFrame(99, JSON.stringify(frame))).toThrow(/unknown rope/);
    expect(() => host.solveFrame(id, 'not json')).toThrow(/JSON/);
    expect(() => host.register(JSON.stringify({ ...rope(), count: ROPE_HOST_LIMITS.nodes + 1 }))).toThrow(/count/);
    expect(() => host.register(JSON.stringify({ ...rope(), iterations: 1e9 }))).toThrow(/iterations/);
    expect(() => host.register(JSON.stringify({ ...rope(), rest: [1, 2] }))).toThrow(/rest/);
  });

  it('is not reachable from scene code', async () => {
    const scene = await compileSource(`export default scene({}, s => { s.text('t', { text: typeof globalThis.__ropeHost }); s.wait(1); });`, {});
    expect(scene.initial.find(e => e.id === 't')?.geometry.text ?? scene.lifecycle.flatMap(e => e.elements ?? []).find(e => e.id === 't')?.geometry.text).toBe('undefined');
  });

  it('matches the sandbox solver on a dynamic DNA scene', async () => {
    const source = `export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      const a = st.blob('a', { radius: 20, position: [0, 6, 0] });
      const dna = st.dna('dna', { basePairs: 120, dynamic: { holds: [{ basePair: 0, target: [-25, 0, 0] }] } });
      st.play([dna.hold(119, a)], { duration: 2 });
      st.play([a.moveTo([10, -8, 4])], { duration: 3 });
    });`;
    const sample = async (nativeRope: boolean) => {
      const program = await createSceneProgram(source, {}, { nativeRope });
      try {
        const values = {};
        return [0.5, 1.7, 3.2, 4.9].map(t => program.update(values, [], t).flatMap(u => (u.properties as { centerline?: number[] }).centerline ?? []));
      } finally { program.dispose(); }
    };
    const [vm, native] = [await sample(false), await sample(true)];
    expect(native.flat().length).toBeGreaterThan(0);
    native.forEach((frameNodes, i) => frameNodes.forEach((v, j) => expect(Math.abs(v - vm[i][j])).toBeLessThan(1e-6)));
    // The offline sampler (renderer, checks) uses the native kernel by default.
    await withOfflineScene(source, {}, sampler => { expect(sampler.sample(2).elements.some(e => e.id === 'dna')).toBe(true); });
  });
});

describe('native rope kernel resource bounds', () => {
  it('rejects solves above the work budget and deduplicates repeated obstacles', () => {
    const host = createRopeHost(), id = host.register(JSON.stringify({ ...rope(512), iterations: 256 }));
    const many = Array.from({ length: 8192 }, (_, i) => ({ center: [i, 50, 0], radius: 1 }));
    expect(() => host.solveFrame(id, JSON.stringify({ ...frame, obstacles: many }))).toThrow(/operations/);
    const repeated = Array.from({ length: 8192 }, () => ({ center: [0, 50, 0], radius: 1 }));
    expect(JSON.parse(host.solveFrame(id, JSON.stringify({ ...frame, obstacles: repeated }))).nodes).toHaveLength(3 * 512);
  });

  it('does not start a solve after the caller deadline', () => {
    const host = createRopeHost({ deadline: () => Date.now() - 1 }), id = host.register(JSON.stringify(rope()));
    expect(() => host.solveFrame(id, JSON.stringify(frame))).toThrow(/execution limit/);
  });

  it('keeps an authored scene with a huge avoid list inside its limits', async () => {
    const started = performance.now();
    await expect(compileSource(`export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      const a = st.blob('a', { radius: 20 });
      st.dna('dna', { basePairs: 600, dynamic: { avoid: Array.from({ length: 8192 }, () => a), holds: [{ basePair: 0, target: [-25, 0, 0] }] } });
      s.wait(1);
    });`, {}, { executionLimitMs: 1000 })).resolves.toBeTruthy();
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe('native / sandbox parity with single-strand flexibility (review round 4)', () => {
  const source = (segments: string) => `export default scene({ mode: '3d', orbit: false }, s => {
    const st = molecularStage(s, { crowd: false, thermal: false });
    const dna = st.dna('dna', { basePairs: 60, segments: ${segments}, dynamic: { holds: [{ basePair: 0, target: [-12, 0, 0] }] } });
    st.play([dna.trim(1)], { duration: 3 });
  });`;
  it('compiles in the sandbox fallback and matches native for single / open / trim segments', async () => {
    for (const segments of [`[{ from: 10, to: 29, state: 'single', keep: 1, trim: {} }]`, `[{ from: 0, to: 9, state: 'single', keep: 1, trim: {} }, { from: 20, to: 29, state: 'single', keep: 1, trim: {} }, { from: 40, to: 49, state: 'single' }, { from: 50, to: 55, state: 'open' }]`]) {
      const sample = async (nativeRope: boolean) => {
        const program = await createSceneProgram(source(segments), {}, { nativeRope });
        try { return [0.5, 1.5, 2.9].map(t => program.update({}, [], t).flatMap(u => (u.properties as { centerline?: number[] }).centerline ?? [])); } finally { program.dispose(); }
      };
      const [vm, native] = [await sample(false), await sample(true)];
      expect(native.flat().length).toBeGreaterThan(0);
      native.forEach((f, i) => f.forEach((v, j) => expect(Math.abs(v - vm[i][j])).toBeLessThan(1e-6)));
    }
  });
});

describe('single-strand flexibility follows segment precedence (review round 4)', () => {
  it('ranks every keyed span and lets a later paired segment override', async () => {
    const { createMolecularStage, createMolecularKit, createChoreography, createRopeKit } = await import('../src/molecular/index.js');
    const probe = (segments: unknown[], drive: boolean) => {
      let cursor = 0; const binds: ((t: number) => unknown)[] = [], frames: { flex: number[] | null }[] = [], host = createRopeHost();
      const s: any = { time: { time: true }, atoms: (id: string) => ({ id, animate: (properties: unknown) => ({ ids: [id], type: 'animate', properties }) }), play: (_a: unknown, t: { duration: number }) => { cursor += t.duration; }, wait: (t: number) => { cursor += t; }, now: () => cursor, bind: (_h: unknown, _d: unknown, cb: (t: number) => unknown) => binds.push(cb), camera: { animate: (p: unknown) => ({ type: 'camera', ids: [], properties: p }) } };
      const kit = createMolecularKit();
      const st = createMolecularStage({ kit, choreography: createChoreography(kit), rope: createRopeKit(kit), ropeHost: { register: x => host.register(x), solveFrame: (id, json) => { frames.push(JSON.parse(json)); return host.solveFrame(id, json); } } }).stage(s, { crowd: false, thermal: false });
      const d = st.dna('d', { basePairs: 40, segments, dynamic: { step: 1, writhe: false } }) as any;
      if (drive) st.play(d.trim(1), { duration: 1, ease: 'linear' });
      st.wait(1);
      for (const cb of binds) cb(2);
      return frames.at(-1)!.flex;
    };
    const shared = probe([{ from: 0, to: 9, state: 'single', keep: 1, trim: {} }, { from: 20, to: 29, state: 'single', keep: 1, trim: {} }], true)!;
    expect(shared.slice(0, 10).every(v => v === 1)).toBe(true);
    expect(shared.slice(20, 30).every(v => v === 1)).toBe(true);
    expect(probe([{ from: 0, to: 9, state: 'single', keep: 1 }, { from: 0, to: 9, state: 'paired' }], false)).toBeNull();
  });
});
