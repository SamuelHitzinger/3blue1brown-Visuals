import { describe, expect, it } from 'vitest';
import { compileSource } from '../src/compiler.js';
import { withOfflineScene } from '../src/offline-sampling.js';

const source = `export default scene({ mode: '2d' }, s => {
  const a = s.circle('a', { position: [-4, 0], radius: 0.5 }), b = s.circle('b', { position: [-2, 1], radius: 0.5 });
  s.bind(b, [s.time], t => ({ position: [-2 + t, 1, 0] }));
  s.play([s.camera.follow([a, b], { margin: 0.1 }), a.moveTo([4, 0])], { duration: 4, ease: 'linear' });
  s.wait(2);
  s.play(s.camera.animate({ target: [0, 0, 0], height: 8 }), { duration: 2 });
  s.wait(1);
});`;

describe('s.camera.follow', () => {
  it('keeps fitting moving (and bound) elements, blending in and out continuously', async () => {
    await compileSource(source, {});
    await withOfflineScene(source, {}, sampler => {
      const cam = (t: number) => sampler.sample(t).camera;
      // Fully followed at t = 5: both circles fit, target between them.
      const f = cam(5), a = [4, 0], b = [-2 + 5, 1];
      expect(f.target[0]).toBeCloseTo((Math.min(a[0], b[0]) - 0.5 + Math.max(a[0], b[0]) + 0.5) / 2, 6);
      const span = Math.max(Math.abs(a[0] - b[0]) + 1, 0) / (16 / 9), tall = Math.abs(a[1] - b[1]) + 1;
      expect(f.height).toBeCloseTo(Math.max(span, tall) * 1.2, 6);
      // Continuous where the next camera move starts blending out, and at its end it is the scripted camera.
      const before = cam(6 - 1e-4), after = cam(6 + 1e-4);
      expect(Math.abs(before.target[0] - after.target[0])).toBeLessThan(1e-2);
      expect(cam(8).target[0]).toBeCloseTo(0, 6);
      expect(cam(8).height).toBeCloseTo(8, 6);
    });
  });

  it('rejects foreign handles', async () => {
    await expect(compileSource(`export default scene({}, s => { s.play(s.camera.follow([{ id: 'nope' }]), { duration: 1 }); });`, {})).rejects.toThrow(/follow needs element handles/);
  });
});

describe('s.camera.follow composition (review round 4)', () => {
  const two = (reversed: boolean) => `export default scene({ mode: '2d' }, s => {
    const a = s.circle('a', { position: [-4, 0], radius: 0.5 }), b = s.circle('b', { position: [4, 2], radius: 0.5 });
    ${reversed ? "s.at(3, () => s.play(s.camera.follow([b]), { duration: 1 })); s.play(s.camera.follow([a]), { duration: 1 });" : "s.play(s.camera.follow([a]), { duration: 1 }); s.at(3, () => s.play(s.camera.follow([b]), { duration: 1 }));"}
    s.wait(5);
  });`;
  it('is independent of authoring order and continuous across a gap between follows', async () => {
    const sample = (src: string) => withOfflineScene(src, {}, sampler => [2, 3 - 1e-4, 3 + 1e-4, 3.5, 4.5].map(t => sampler.sample(t).camera));
    const [fwd, rev] = [await sample(two(false)), await sample(two(true))];
    fwd.forEach((c, i) => { expect(c.target[0]).toBeCloseTo(rev[i].target[0], 9); expect(c.height).toBeCloseTo(rev[i].height, 9); });
    expect(Math.abs(fwd[1].target[0] - fwd[2].target[0])).toBeLessThan(1e-2);
    expect(fwd[0].target[0]).toBeCloseTo(-4, 6);
    expect(fwd[4].target[0]).toBeCloseTo(4, 6);
  });

  it('frames attached elements at their attached position', async () => {
    const src = `export default scene({ mode: '2d' }, s => {
      const anchor = s.circle('anchor', { position: [6, 0], radius: 0.2 }), tag = s.circle('tag', { radius: 0.3 });
      s.attach(tag, anchor, { offset: [0, 1, 0] });
      s.play(s.camera.follow([tag]), { duration: 1 }); s.wait(1);
    });`;
    await withOfflineScene(src, {}, sampler => { expect(sampler.sample(1.5).camera.target[0]).toBeCloseTo(6, 6); });
  });

  it('owns the camera target and height while blending', async () => {
    await expect(compileSource(`export default scene({}, s => { const a = s.circle('a', {});
      s.parallel(() => s.play(s.camera.follow([a]), { duration: 2 }), () => { s.wait(1); s.play(s.camera.animate({ height: 3 }), { duration: 2 }); }); });`, {}))
      .rejects.toThrow(/Conflicting animations for @camera:\/height/);
  });
});
