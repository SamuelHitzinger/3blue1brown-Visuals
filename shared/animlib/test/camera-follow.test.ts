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
