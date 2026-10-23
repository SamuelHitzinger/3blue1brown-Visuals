// Regressions found by review (Astra, round 2): ordering holes in concurrent scheduling.
import { describe, expect, it } from 'vitest';
import { compileSource } from '../src/compiler.js';
import { withOfflineScene } from '../src/offline-sampling.js';

const scene = (body: string) => `export default scene({ mode: '3d', orbit: false }, s => {\n${body}\n});`;
const stage = `const st = molecularStage(s, { crowd: false, thermal: false });`;
const dnaGeometry = `{ generator: 'dna', version: 1, params: { basePairs: 20, segments: [{ from: 0, to: 19, state: 'open', progress: 'opening' }] } }`;

describe('scheduling regressions', () => {
  it('an instantaneous write never shortens an active animation', async () => {
    await expect(compileSource(scene(`const a = s.circle('a', {});
      s.parallel(() => s.play(a.moveTo([10, 0]), { duration: 10, ease: 'linear' }), () => s.play(a.moveTo([2, 0]), { duration: 0 }), () => { s.wait(1); s.play(a.moveTo([3, 0]), { duration: 1 }); });`), {}))
      .rejects.toThrow(/Conflicting animations for a\/position/);
    // A snap followed by an animation at the same time is a sequence, not a conflict.
    await expect(compileSource(scene(`const a = s.circle('a', {}); s.play(a.moveTo([2, 0]), { duration: 0 }); s.play(a.moveTo([3, 0]), { duration: 1 });`), {})).resolves.toBeTruthy();
  });

  it('a morph owns the whole geometry, including atom progress', async () => {
    const initial = await compileSource(scene(`s.atoms('a', { source: ${dnaGeometry}, progress: { opening: 0 } }); s.wait(4);`), {});
    const g = initial.lifecycle.flatMap(e => e.elements ?? []).find(e => e.id === 'a')!.geometry;
    await expect(compileSource(scene(`const a = s.atoms('a', { source: ${dnaGeometry}, progress: { opening: 0 } });
      s.parallel(() => s.play(a.morphTo(${JSON.stringify(g)}), { duration: 4 }), () => { s.wait(1); s.play(a.animate({ progress: { opening: 1 } }), { duration: 1 }); });`), {}))
      .rejects.toThrow(/Conflicting animations for a\//);
  });

  it('removal later in time does not block earlier animation authored afterwards, and is checked chronologically', async () => {
    const c = await compileSource(scene(`const a = s.circle('a', {}); s.at(5, () => s.remove(a)); s.play(a.moveTo([2, 0]), { duration: 2 }); s.wait(4);`), {});
    expect(c.duration).toBe(6);
    await expect(compileSource(scene(`const a = s.circle('a', {}); s.at(1, () => s.remove(a)); s.play(a.moveTo([2, 0]), { duration: 2 });`), {}))
      .rejects.toThrow(/removed/);
    await expect(compileSource(scene(`const a = s.circle('a', {}); s.remove(a); s.play(a.moveTo([2, 0]), { duration: 1 });`), {}))
      .rejects.toThrow(/missing or was removed/);
  });

  it('independent stage progress keys run concurrently', async () => {
    await expect(compileSource(scene(`${stage}
      const a = st.dna('a', { basePairs: 20, segments: [{ from: 0, to: 9, state: 'open', progress: 'opening' }, { from: 10, to: 19, state: 'single', keep: 1, trim: {} }] });
      s.parallel(() => st.play(a.open(), { duration: 2 }), () => st.play(a.trim(), { duration: 2 }));`), {})).resolves.toBeTruthy();
  });

  it('a build-time query does not freeze a dependency scheduled afterwards', async () => {
    const x = (warm: boolean) => withOfflineScene(scene(`${stage}
      const a = st.blob('a', { radius: 10, position: [2, 0, 0] }), b = st.blob('b', { radius: 10 });
      s.at(5, () => st.play(a.attachTo(b), { duration: 0 }));
      ${warm ? 'st.sample(a, 6);' : ''}
      st.play(b.moveTo([10, 0, 0], { drift: 0, bend: 0 }), { duration: 2 }); st.wait(5);`), {}, sampler => sampler.sample(6).elements.find(e => e.id === 'a')!.position[0]);
    const [cold, warm] = [await x(false), await x(true)];
    expect(warm).toBeCloseTo(cold, 9);
  });

  it('resolves the parent of a release from the schedule, not from authoring order', async () => {
    const pos = (reversed: boolean) => withOfflineScene(scene(`${stage}
      const a = st.blob('a', { radius: 10, position: [2, 0, 0] }), b = st.blob('b', { radius: 10 });
      st.play(a.attachTo(b), { duration: 0 });
      ${reversed ? `s.at(9, () => st.play(a.detach(), { duration: 0 }));` : ''}
      s.at(5, () => st.play(a.release({ distance: 10, drift: 0, direction: [0, 1, 0] }), { duration: 1 }));
      ${reversed ? '' : `s.at(9, () => st.play(a.detach(), { duration: 0 }));`}
      st.play(b.moveTo([10, 0, 0], { drift: 0, bend: 0 }), { duration: 10 });`), {}, sampler => sampler.sample(5.5).elements.find(e => e.id === 'a')!.position);
    const [forward, reversed] = [await pos(false), await pos(true)];
    forward.forEach((v, i) => expect(reversed[i]).toBeCloseTo(v, 9));
  });

  it('keeps stage labels one at a time however closely they are authored', async () => {
    const opacities = await withOfflineScene(scene(`${stage} s.at(0.1, () => st.label('later', { hold: 3 })); st.label('first', { hold: 3 }); st.wait(2);`), {},
      sampler => [0.1, 0.3, 0.5, 0.8, 1.2, 2].map(t => sampler.sample(t).elements.filter(e => e.geometry.kind === 'text').map(e => e.opacity)));
    for (const frame of opacities) expect(frame.filter(o => o > 0.01).length).toBeLessThanOrEqual(1);
  });
});

describe('scheduling regressions (review round 3)', () => {
  it('uses one channel model inside a single play', async () => {
    await expect(compileSource(scene(`${stage}
      const a = st.dna('a', { basePairs: 20, segments: [{ from: 0, to: 9, state: 'open', progress: 'opening' }, { from: 10, to: 19, state: 'single', keep: 1, trim: {} }] });
      st.play([a.open(), a.trim()], { duration: 2 });`), {})).resolves.toBeTruthy();
    const initial = await compileSource(scene(`s.atoms('a', { source: ${dnaGeometry}, progress: { opening: 0 } }); s.wait(4);`), {});
    const g = initial.lifecycle.flatMap(e => e.elements ?? []).find(e => e.id === 'a')!.geometry;
    await expect(compileSource(scene(`const a = s.atoms('a', { source: ${dnaGeometry}, progress: { opening: 0 } });
      s.play([a.morphTo(${JSON.stringify(g)}), a.animate({ progress: { opening: 1 } })], { duration: 2 });`), {})).rejects.toThrow(/Conflicting animations for a\//);
  });

  it('resolves shortest rotations against an element whose removal is authored first', async () => {
    const z = async (removeFirst: boolean) => {
      const c = await compileSource(scene(`const a = s.circle('a', { rotation: 3 });
        ${removeFirst ? 's.at(5, () => s.remove(a));' : ''}
        s.play(a.rotateTo(-3, { shortest: true }), { duration: 2, ease: 'linear' });
        ${removeFirst ? '' : 's.at(5, () => s.remove(a));'} s.wait(4);`), {});
      const { evaluateScene } = await import('../src/timeline.js');
      return evaluateScene(c, 1).elements.find(e => e.id === 'a')!.rotation[2];
    };
    expect(await z(true)).toBeCloseTo(await z(false), 9);
  });

  it('keeps lifecycle operations time-aware and consistent', async () => {
    await expect(compileSource(scene(`const a = s.circle('a', {}); s.at(5, () => s.remove(a)); s.at(2, () => s.keep(a)); s.wait(6);`), {})).resolves.toBeTruthy();
    await expect(compileSource(scene(`s.wait(5); const a = s.circle('a', {}); s.at(2, () => s.remove(a)); s.wait(1);`), {})).rejects.toThrow(/removed at 2\.00 s, before it is created/);
  });
});
