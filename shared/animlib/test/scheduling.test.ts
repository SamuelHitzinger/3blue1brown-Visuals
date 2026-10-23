import { describe, expect, it } from 'vitest';
import { compileSource } from '../src/compiler.js';
import { evaluateScene } from '../src/timeline.js';

const compile = (body: string) => compileSource(`export default scene({ mode: '2d' }, s => {\n${body}\n});`, {});
const at = async (body: string, t: number, id: string) => {
  const scene = await compile(body);
  return evaluateScene(scene, t).elements.find(e => e.id === id);
};

describe('concurrent scheduling', () => {
  it('runs parallel lanes concurrently and advances to the latest lane end', async () => {
    const body = `
      const a = s.circle('a', { position: [0, 0] }), b = s.circle('b', { position: [0, 2] });
      s.parallel(
        () => { s.play(a.moveTo([4, 0]), { duration: 4, ease: 'linear' }); },
        () => { s.wait(1); s.play(b.moveTo([2, 2]), { duration: 1, ease: 'linear' }); s.wait(0.5); },
      );
      s.play(a.moveTo([0, 0]), { duration: 1, ease: 'linear' });`;
    const scene = await compile(body);
    expect(scene.duration).toBe(5);
    const f = evaluateScene(scene, 1.5);
    expect(f.elements.find(e => e.id === 'a')!.position[0]).toBeCloseTo(1.5, 9);
    expect(f.elements.find(e => e.id === 'b')!.position[0]).toBeCloseTo(1, 9);
    expect(evaluateScene(scene, 4.5).elements.find(e => e.id === 'a')!.position[0]).toBeCloseTo(2, 9);
  });

  it('resolves start states chronologically when later times are authored first', async () => {
    const body = `
      const a = s.circle('a', { position: [0, 0] });
      s.at(5, () => s.play(a.moveTo([6, 0]), { duration: 2, ease: 'linear' }));
      s.play(a.moveTo([2, 0]), { duration: 2, ease: 'linear' });
      s.wait(6);`;
    // From-state of the t=5 move is x=2 (the earlier move's end), not the authored initial x=0.
    expect((await at(body, 6, 'a'))!.position[0]).toBeCloseTo(4, 9);
    expect((await at(body, 3, 'a'))!.position[0]).toBeCloseTo(2, 9);
    expect((await compile(body)).duration).toBe(8);
  });

  it('rejects overlapping writes to one property across lanes, but allows different properties', async () => {
    await expect(compile(`
      const a = s.circle('a', {});
      s.parallel(() => s.play(a.moveTo([1, 0]), { duration: 2 }), () => { s.wait(1); s.play(a.moveTo([0, 1]), { duration: 2 }); });`))
      .rejects.toThrow(/Conflicting animations for a\/position/);
    await expect(compile(`
      const a = s.circle('a', {});
      s.parallel(() => s.play(a.moveTo([1, 0]), { duration: 2 }), () => s.play(a.animate({ fill: Color.RED }), { duration: 2 }));`)).resolves.toBeTruthy();
  });

  it('rejects animating an element before it exists', async () => {
    await expect(compile(`
      s.wait(3);
      const a = s.circle('a', {});
      s.at(1, () => s.play(a.moveTo([1, 0]), { duration: 1 }));`)).rejects.toThrow(/before it is created/);
  });

  it('hides an element until its chronologically first fade-in', async () => {
    const body = `
      const a = s.circle('a', {});
      s.at(3, () => s.play(a.fadeIn(), { duration: 1 }));
      s.play(a.moveTo([2, 0]), { duration: 2 });
      s.wait(3);`;
    expect((await at(body, 1, 'a'))!.opacity).toBe(0);
    expect((await at(body, 4.5, 'a'))!.opacity).toBe(1);
  });

  it('staggers actions and supports marks', async () => {
    const body = `
      const dots = [0, 1, 2].map(i => s.circle('d' + i, { position: [0, i] }));
      s.mark('go');
      s.stagger(dots.map(d => d.moveTo([3, 0])), { each: 0.5, duration: 1 });
      s.at({ mark: 'go', offset: 0.25 }, () => s.play(dots[0].animate({ fill: Color.RED }), { duration: 0.5 }));`;
    const scene = await compile(body);
    expect(scene.duration).toBe(2);
    expect(scene.tracks.map(t => t.start).sort()).toEqual([0, 0.25, 0.5, 1]);
    await expect(compile(`s.at('nope', () => {});`)).rejects.toThrow(/Unknown mark/);
    await expect(compile(`s.mark('x'); s.mark('x');`)).rejects.toThrow(/already defined/);
  });

  it('starts a camera path from the chronological camera', async () => {
    const scene = await compile(`
      s.circle('c', {});
      s.at(4, () => s.play(s.camera.path([{ height: 2 }]), { duration: 1 }));
      s.play(s.camera.animate({ height: 16 }), { duration: 2 });
      s.wait(3);`);
    const path = scene.tracks.find(t => t.action.path)!.action.path!;
    expect(path[0].height).toBe(16);
    expect(evaluateScene(scene, 4).camera.height).toBeCloseTo(16, 9);
  });

  it('leaves single-lane scenes unchanged', async () => {
    const body = `
      const a = s.circle('a', {});
      s.play(a.moveTo([1, 0]), { duration: 1 });
      s.play(a.rotateTo(6, { shortest: true }), { duration: 1 });
      s.wait(1);`;
    const scene = await compile(body);
    expect(scene.duration).toBe(3);
    expect(scene.tracks[1].from.a.position).toEqual([1, 0, 0]);
  });
});
