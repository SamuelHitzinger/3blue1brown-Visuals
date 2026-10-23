import { describe, expect, it } from 'vitest';
import { withOfflineScene } from '../src/offline-sampling.js';

const scene = (body: string) => `export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, { crowd: false, thermal: false });
  ${body}
});`;
const positions = (source: string, id: string, times: number[]) => withOfflineScene(source, {}, sampler => ({
  duration: sampler.scene.duration,
  x: times.map(t => sampler.sample(t).elements.find(e => e.id === id)!.position[0]),
}));

describe('molecular stage on the engine scheduler', () => {
  it('follows the engine cursor after a raw s.wait (no stage/engine clock drift)', async () => {
    const r = await positions(scene(`
      const a = st.blob('a', { radius: 10, position: [0, 0, 0] });
      s.wait(2);
      st.play(a.moveTo([10, 0, 0]), { duration: 2, ease: 'linear' });`), 'a', [1, 2, 3, 4]);
    expect(r.duration).toBe(4);
    expect(r.x[0]).toBeCloseTo(0, 6);
    expect(r.x[1]).toBeCloseTo(0, 6);
    // moveTo wanders slightly off the straight line (natural drift); timing errors would be ≥ 2.5.
    expect(Math.abs(r.x[2] - 5)).toBeLessThan(0.3);
    expect(r.x[3]).toBeCloseTo(10, 6);
  });

  it('runs stage motions concurrently in parallel lanes', async () => {
    const source = scene(`
      const a = st.blob('a', { radius: 10, position: [0, 0, 0] }), b = st.blob('b', { radius: 10, position: [0, 5, 0] });
      s.parallel(
        () => st.play(a.moveTo([8, 0, 0]), { duration: 4, ease: 'linear' }),
        () => { st.wait(1); st.play(b.moveTo([3, 5, 0]), { duration: 1, ease: 'linear' }); },
      );`);
    const a = await positions(source, 'a', [2]), b = await positions(source, 'b', [0.5, 1.5, 3]);
    expect(a.duration).toBe(4);
    expect(Math.abs(a.x[0] - 4)).toBeLessThan(0.3);
    expect(b.x[0]).toBeCloseTo(0, 6);
    expect(Math.abs(b.x[1] - 1.5)).toBeLessThan(0.3);
    expect(b.x[2]).toBeCloseTo(3, 6);
  });

  it('chains a later-authored earlier motion correctly (out-of-order segments)', async () => {
    const r = await positions(scene(`
      const a = st.blob('a', { radius: 10, position: [0, 0, 0] });
      s.at(4, () => st.play(a.moveTo([10, 0, 0]), { duration: 2, ease: 'linear' }));
      st.play(a.moveTo([4, 0, 0]), { duration: 2, ease: 'linear' });
      st.wait(4);`), 'a', [1, 3, 5, 6]);
    // The t=4 move starts from x=4 (the end of the earlier-in-time move), not from the rest pose.
    [2, 4, 7, 10].forEach((v, i) => expect(Math.abs(r.x[i] - v)).toBeLessThan(0.3));
  });

  it('rejects overlapping motions of one element across lanes', async () => {
    await expect(positions(scene(`
      const a = st.blob('a', { radius: 10 });
      s.parallel(() => st.play(a.moveTo([5, 0, 0]), { duration: 3 }), () => { st.wait(1); st.play(a.moveTo([0, 5, 0]), { duration: 1 }); });`), 'a', [0]))
      .rejects.toThrow(/motion/);
  });

  it('keeps stage labels one at a time in time order across lanes', async () => {
    const source = scene(`
      const a = st.blob('a', { radius: 10 }), b = st.blob('b', { radius: 10, position: [3, 0, 0] });
      s.at(4, () => st.label('later', { for: b, hold: 2 }));
      st.label('first', { for: a, hold: 6 });
      st.wait(8);`);
    await withOfflineScene(source, {}, sampler => {
      const opacity = (t: number, text: string) => sampler.sample(t).elements.find(e => e.geometry.kind === 'text' && e.geometry.text === text)!.opacity;
      expect(opacity(2, 'first')).toBeCloseTo(1, 6);
      expect(opacity(4.5, 'later')).toBeCloseTo(1, 6);
      // The earlier-in-time label is gone before the later one is fully in.
      expect(opacity(4.5, 'first')).toBeCloseTo(0, 6);
    });
  });
});
