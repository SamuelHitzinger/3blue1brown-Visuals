import { describe, expect, it } from 'vitest';
import { compileSource, evaluateScene } from '../src/core.js';
import { registerAtomTestFixtures, atomsLocalBounds, fixtureAtomBuffer } from '../src/molecular-resources.js';
import { thermalOffset } from '../src/thermal.js';
import { evaluateCameraPath } from '../src/camera-path.js';
import type { CompiledScene, Frame } from '../src/types.js';

registerAtomTestFixtures();
const compile = (body: string, options = "{ mode: '3d', look: 'cinematic' }") => compileSource(`export default scene(${options}, s => { ${body} });`, {}, { executionLimitMs: 5000 });
const element = (frame: Frame, id: string) => frame.elements.find(e => e.id === id)!;

describe('s.atoms authoring and validation', () => {
  it('compiles generator, inline and instanced atoms as small descriptors', async () => {
    const scene = await compile(`
      s.atoms('hero', { source: { generator: 'fixture', params: { count: 300 } }, color: Color.BLUE, wiggle: {}, progress: { opening: 0 } });
      s.atoms('tiny', { source: { atoms: [[0,0,0],[2,0,0,1],[4,0,0,2,1]] }, scale: 0.2 });
      s.atoms('crowd', { source: { generator: 'fixture', params: { count: 50 } }, instances: { transforms: [0,0,0, 0,0,0,1, 1, 5,0,0, 0,0,0,1, 2] }, thermal: { amplitude: 0.1, rotation: 0.05, frequency: 0.5, seed: 3 } });`);
    const hero = scene.lifecycle.flatMap(e => e.elements ?? []).find(e => e.id === 'hero')!;
    expect(hero.geometry).toMatchObject({ kind: 'atoms', scale: 0.1, colorBy: 'molecule', color: 'BLUE', valueJitter: 0.12, source: { type: 'generator', name: 'fixture', version: 1, params: { count: 300 } }, wiggle: { amplitude: 0.3, frequency: 0.12, speed: 1 } });
    expect(JSON.stringify(scene).length).toBeLessThan(10000);
    expect(scene.options.look).toBe('cinematic');
  });
  it('rejects unknown generators, oversized inline fixtures, bad params and budgets', async () => {
    await expect(compile(`s.atoms('a', { source: { generator: 'nope' } });`)).rejects.toThrow(/Unknown atom generator/);
    await expect(compile(`s.atoms('a', { source: { atoms: Array.from({length: 2001}, (_, i) => [i, 0, 0]) } });`)).rejects.toThrow(/2,000/);
    await expect(compile(`s.atoms('a', { source: { generator: 'fixture', params: { colour: 1 } } });`)).rejects.toThrow(/fixture params/);
    await expect(compile(`s.atoms('a', { source: { generator: 'fixture' }, valueJitter: 0.9 });`)).rejects.toThrow(/valueJitter/);
    await expect(compile(`s.atoms('a', { source: { generator: 'fixture' }, color: '#ff0000' });`)).rejects.toThrow(/Color token|palette/);
    await expect(compile(`s.atoms('a', { source: { generator: 'fixture' }, instances: { transforms: [0,0,0, 0,0,0,2, 1] } });`)).rejects.toThrow(/unit quaternion/);
    await expect(compile(`for (let i = 0; i < 3; i++) s.atoms('a'+i, { source: { generator: 'fixture' }, instances: { transforms: Array.from({length: 7000}, () => [0,0,0, 0,0,0,1, 1]).flat() } });`)).rejects.toThrow(/20,000/);
    await expect(compile(`s.text('t', { text: 'x', glow: { radius: 9 } });`)).rejects.toThrow(/glow radius/);
    await expect(compile(``, "{ mode: '3d', look: { exposure: 100 } }")).rejects.toThrow(/exposure/);
    await expect(compile(``, "{ mode: '3d', look: { background: 'rgb(1,2,3)' } }")).rejects.toThrow(/look background/);
  });
  it('validates atoms kept into the next scene and counts their instances', async () => {
    const first = await compile(`const a = s.atoms('a', { source: { atoms: [[0,0,0]] } }); s.wait(1); s.keep(a);`);
    const next = await compileSource(`export default scene({ mode: '3d' }, s => { s.keep(s.previous.get('a')); s.wait(1); });`, { previous: evaluateScene(first, 1) }, { executionLimitMs: 5000 });
    expect(next.initial.map(e => e.id)).toEqual(['a']);
    // Carried instances share the scene budget with newly added atoms.
    const many = await compile(`const c = s.atoms('crowd', { source: { atoms: [[0,0,0]] }, instances: { transforms: Array.from({length: 20000}, () => [0,0,0, 0,0,0,1, 1]).flat() } }); s.wait(1); s.keep(c);`);
    await expect(compileSource(`export default scene({ mode: '3d' }, s => { s.keep(s.previous.get('crowd')); s.atoms('b', { source: { atoms: [[0,0,0]] } }); s.wait(1); });`, { previous: evaluateScene(many, 1) }, { executionLimitMs: 5000 })).rejects.toThrow(/20,000/);
  });
  it('animates progress with typed scalar interpolation, copy-on-write', async () => {
    const scene = await compile(`const a = s.atoms('a', { source: { generator: 'fixture' }, progress: { opening: 0, twist: 2 } });
      s.play(a.animate({ progress: { opening: 1 } }), { duration: 2, ease: 'linear' });`);
    const half = evaluateScene(scene, 1), initial = scene.lifecycle[0].elements![0].geometry;
    expect(element(half, 'a').geometry.progress).toEqual({ opening: 0.5, twist: 2 });
    expect(initial.progress).toEqual({ opening: 0, twist: 2 });
    expect(element(evaluateScene(scene, 2), 'a').geometry.progress).toEqual({ opening: 1, twist: 2 });
    expect(evaluateScene(scene, 1).time).toBe(1);
  });
  it('applies seekable thermal jitter from absolute time', async () => {
    const scene = await compile(`s.sphere('b', { position: [1, 2, 3], thermal: { amplitude: 0.2, rotation: 0.1, frequency: 0.7, seed: 9 } }); s.wait(10);`);
    const forward = [0, 1.3, 7.25].map(t => element(evaluateScene(scene, t), 'b').position), seek = element(evaluateScene(scene, 7.25), 'b').position;
    expect(seek).toEqual(forward[2]);
    const expected = thermalOffset({ amplitude: 0.2, rotation: 0.1, frequency: 0.7, seed: 9 }, 1.3).translation;
    expect(forward[1]).toEqual([1 + expected[0], 2 + expected[1], 3 + expected[2]]);
    for (const p of forward) expect(Math.hypot(p[0] - 1, p[1] - 2, p[2] - 3)).toBeLessThanOrEqual(0.2 * Math.sqrt(3) + 1e-9);
    expect(scene.initial.length + scene.lifecycle[0].elements![0].position[0]).toBe(1);
  });
  it('keeps non-atom frames free of shader time', async () => {
    const scene = await compile(`s.circle('c'); s.wait(1);`, "{ mode: '2d' }");
    expect('time' in evaluateScene(scene, 0.5)).toBe(false);
  });
  it('follows a camera spline with log-space zoom', async () => {
    const scene: CompiledScene = await compile(`s.play(s.camera.path([{ distance: 100, yaw: 1 }, { distance: 1, target: [1, 0, 0] }]), { duration: 4, ease: 'linear' });`);
    const track = scene.tracks[0];
    expect(track.action.path).toHaveLength(3);
    const at = (t: number) => evaluateScene(scene, t).camera;
    expect(at(4)).toMatchObject({ distance: 1, target: [1, 0, 0], yaw: 1 });
    expect(at(0).distance).toBe(12);
    // Log-space: equal time steps give equal distance ratios on a straight log segment.
    const keys = [{ at: 0, target: [0, 0, 0], yaw: 0, pitch: 0, distance: 100, height: 8, perspective: 1 }, { at: 1, target: [0, 0, 0], yaw: 0, pitch: 0, distance: 1, height: 8, perspective: 1 }] as never;
    expect(evaluateCameraPath(keys, 0.5).distance).toBeCloseTo(10, 9);
  });
  it('computes conservative local bounds including instances and wiggle', async () => {
    const scene = await compile(`s.atoms('crowd', { source: { generator: 'fixture', params: { count: 50, radius: 10 } }, scale: 0.1, wiggle: { amplitude: 1 }, instances: { transforms: [0,0,0, 0,0,0,1, 1, 5,0,0, 0,0,0,1, 2] } });`);
    const g = scene.lifecycle[0].elements![0].geometry, b = atomsLocalBounds(g);
    const base = fixtureAtomBuffer({ count: 50, radius: 10 }).bounds;
    expect(b.max[0]).toBeCloseTo(5 + 2 * (base.max[0] + 1) * 0.1, 5); expect(b.min[0]).toBeCloseTo(Math.min((base.min[0] - 1) * 0.1, 5 + 2 * (base.min[0] - 1) * 0.1), 5);
  });
});
