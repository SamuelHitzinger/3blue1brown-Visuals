import { describe, expect, it } from 'vitest';
import { withOfflineScene } from '../src/core.js';
import { CONTACT_MIN_GAP, evaluateAssertions, validateAssertion } from '../src/verify/assertions.js';
import type { Assertion } from '../src/verify/assertions.js';
import { compileExpression } from '../src/verify/expr.js';

const run = (source: string, assertions: Assertion[]) => withOfflineScene(source, {}, sampler =>
  evaluateAssertions(assertions.map((a, i) => validateAssertion(a, `a[${i}]`)), { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry, scene: sampler.scene }));

const oscillator = (omega: number) => `export default scene({ mode: '2d' }, s => {
  const mass = s.rectangle('mass', { position: [0, 0], width: 0.6, height: 0.6, fill: Color.BLUE });
  s.bind(mass, [s.time], t => ({ position: [2 * Math.cos(${omega} * t), 0, 0] }));
  s.wait(4);
});`;

const shear = (map: string) => `export default scene({ mode: '2d' }, s => {
  const p = s.plane('p', { xRange: [-3, 3], yRange: [-2, 2], ticks: false });
  p.path('square', [[0, 0], [1, 0], [1, 1], [0, 1]], { closed: true, fill: Color.BLUE });
  p.map([s.time], ([x, y], t) => { const u = Math.min(1, t / 2); return ${map}; });
  s.wait(3);
});`;

describe('expressions', () => {
  it('parses arithmetic, functions and constants', () => {
    expect(compileExpression('2*cos(pi*t) + t^2', ['t'])(1)).toBeCloseTo(-1, 9);
    expect(compileExpression('-2^2', [])()).toBe(-4);
    expect(() => compileExpression('process.exit()', ['t'])).toThrow();
    expect(() => compileExpression('foo(t)', ['t'])).toThrow(/Unknown function/);
    expect(() => compileExpression('q*t', ['t'])).toThrow(/Unknown variable/);
  });
});

describe('assertions', () => {
  it('passes a closed-form oscillator and rejects a wrong frequency', async () => {
    const check: Assertion = { kind: 'follows', id: 'mass', during: [0, 4], axis: 'x', expr: '2*cos(3*t)', tolerance: 0.01 };
    expect((await run(oscillator(3), [check]))[0].status).toBe('pass');
    const wrong = (await run(oscillator(3.3), [check]))[0];
    expect(wrong.status).toBe('fail');
    expect(wrong.measured).toBeGreaterThan(0.5);
  });

  it('checks area preservation of a mapped region (shear passes, scaling fails)', async () => {
    const check: Assertion = { kind: 'areaRatio', id: 'p/square', during: [0, 3], expr: '1', tolerance: 0.01 };
    expect((await run(shear('[x + u * y, y]'), [check]))[0]).toMatchObject({ status: 'pass' });
    expect((await run(shear('[x * (1 + u), y]'), [check]))[0]).toMatchObject({ status: 'fail' });
  });

  it('detects a teleport but not continuous motion', async () => {
    const scene = (jump: boolean) => `export default scene({ mode: '2d' }, s => {
      const c = s.circle('c', { position: [-3, 0], radius: 0.3, fill: Color.RED });
      s.wait(1);
      s.play(c.moveTo([3, 0]), { duration: ${jump ? 0 : 2} });
      s.wait(2);
    });`;
    const check: Assertion = { kind: 'smooth', ids: ['c'], during: [0, 4], maxSpeed: 8 };
    expect((await run(scene(false), [check]))[0].status).toBe('pass');
    const jumped = (await run(scene(true), [check]))[0];
    expect(jumped.status).toBe('fail');
  });

  it('rejects a loose contact and a static subject', async () => {
    const scene = `export default scene({ mode: '2d' }, s => {
      const a = s.circle('a', { position: [-2, 0], radius: 0.5, fill: Color.RED });
      const b = s.circle('b', { position: [2, 0], radius: 0.5, fill: Color.BLUE });
      s.play(a.moveTo([0.9, 0]), { duration: 2 });
      s.wait(1);
    });`;
    const [contact, loose, moving, still, gone] = await run(scene, [
      { kind: 'near', a: 'a', b: 'b', during: [2, 3], maxGap: 0.4 },
      { kind: 'near', a: 'a', b: 'b', during: [2, 3], maxGap: 0.05 },
      { kind: 'moves', id: 'a', during: [0, 2], minDistance: 2 },
      { kind: 'moves', id: 'b', during: [0, 3], minDistance: 0.1 },
      { kind: 'exists', ids: ['a', 'ghost'], during: [0, 1] },
    ]);
    expect(contact.status).toBe('pass');
    expect(loose.status).toBe('fail');
    expect(moving.status).toBe('pass');
    expect(still.status).toBe('fail');
    expect(gone.status).toBe('fail');
  });

  it('reports intervals beyond the scene as unknown, never pass', async () => {
    const [r] = await run(oscillator(1), [{ kind: 'moves', id: 'mass', during: [10, 12], minDistance: 1 }]);
    expect(r.status).toBe('unknown');
  });

  it('validates assertion shapes', () => {
    expect(() => validateAssertion({ kind: 'teleport', during: [0, 1] }, 'x')).toThrow(/kind/);
    expect(() => validateAssertion({ kind: 'near', a: 'a', b: 'b', during: [2, 1], maxGap: 1 }, 'x')).toThrow(/during/);
    expect(() => validateAssertion({ kind: 'follows', id: 'm', during: [0, 1], axis: 'x', expr: 'evil()', tolerance: 1 }, 'x')).toThrow();
  });
});

describe('evidence coverage', () => {
  it('does not pass an interval the scene only partly covers, nor smoothness of an absent element', async () => {
    const [partial, absent] = await run(oscillator(1), [
      { kind: 'exists', ids: ['mass'], during: [0, 8] },
      { kind: 'smooth', ids: ['ghost'], during: [0, 2], maxSpeed: 1 },
    ]);
    expect(partial.status).toBe('unknown');
    expect(absent.status).toBe('fail');
  });
});

describe('observation semantics (review round 3)', () => {
  it('fully covers a point observation and fails smoothness across a disappearance', async () => {
    const [point] = await run(oscillator(1), [{ kind: 'exists', ids: ['mass'], during: [0.5, 0.5] }]);
    expect(point.status).toBe('pass');
    const vanish = `export default scene({ mode: '2d' }, s => { const a = s.circle('a', {}); s.wait(0.5); s.remove(a); s.wait(0.5); });`;
    const [smooth] = await run(vanish, [{ kind: 'smooth', ids: ['a'], during: [0, 1], maxSpeed: 100 }]);
    expect(smooth.status).toBe('fail');
  });
});

describe('molecular evidence (atom contact, rope integrity)', () => {
  const molecular = (body: string) => `export default scene({ mode: '3d', orbit: false }, s => {
    const st = molecularStage(s, { crowd: false, thermal: false });
    const dna = st.dna('dna', { basePairs: 120, dynamic: { holds: [{ basePair: 0, target: [-25, 0, 0] }, { basePair: 119, target: [15, 0, 0] }] } });
    const p = st.blob('p', { radius: 18, position: [0, 6, 0] });
    ${body}
  });`;
  it('measures contact between atom surfaces, not boxes', async () => {
    const docked = molecular(`st.play(p.dock(dna, { site: { basePair: 60, groove: 'major' } }), { duration: 2 }); st.wait(1);`);
    const away = molecular(`st.play(p.moveTo([0, 8, 0]), { duration: 2 }); st.wait(1);`);
    const check: Assertion = { kind: 'contact', a: 'p', b: 'dna', during: [2.2, 3], maxGap: 0.3 };
    const [touch] = await run(docked, [check]);
    const [gap] = await run(away, [check]);
    expect(touch.status).toBe('pass');
    expect(gap.status).toBe('fail');
    expect(gap.measured!).toBeGreaterThan(touch.measured!);
  });

  it('fails a clash by default: atom surfaces may not overlap deeper than -0.15 nm', async () => {
    const through = molecular(`st.play(p.dock(dna, { site: { basePair: 60, groove: 'major' }, gap: -14 }), { duration: 2 }); st.wait(1);`);
    const check: Assertion = { kind: 'contact', a: 'p', b: 'dna', during: [2.2, 3], maxGap: 0.3 };
    const [clash] = await run(through, [check]);
    expect(clash.status).toBe('fail');
    expect(clash.limit).toBe(CONTACT_MIN_GAP);
    expect(clash.measured!).toBeLessThan(CONTACT_MIN_GAP);
    const [tolerated] = await run(through, [{ ...check, minGap: -2 }]);
    expect(tolerated.status).toBe('pass');
  });

  it('flags stretched strand material', async () => {
    const intact = molecular(`st.wait(2);`), stretched = molecular(`st.play(dna.stretch(30, 90, 2), { duration: 1 }); st.wait(1);`);
    const check: Assertion = { kind: 'ropeIntegrity', id: 'dna', during: [0, 2], maxStretch: 1.25, maxContour: 1.1 };
    expect((await run(intact, [check]))[0].status).toBe('pass');
    expect((await run(stretched, [check]))[0].status).toBe('fail');
    const [notRope] = await run(oscillator(1), [{ kind: 'ropeIntegrity', id: 'mass', during: [0, 1] }]);
    expect(notRope.status).toBe('unknown');
  });
});

describe('state across planned cuts', () => {
  it('passes a camera-only cut and fails a cut that teleports an entity', async () => {
    const scene = (teleport: boolean) => `export default scene({ mode: '2d' }, s => {
      const a = s.circle('a', { position: [-2, 0], radius: 0.5 });
      s.play(a.moveTo([0, 0]), { duration: 2, ease: 'linear' });
      s.play([s.camera.animate({ height: 4 })${teleport ? ", a.moveTo([2, 1])" : ''}], { duration: 0 });
      s.play(a.moveTo([1, 0]), { duration: 2, ease: 'linear' });
    });`;
    const check: Assertion = { kind: 'cutHolds', ids: ['a'], during: [2, 2] };
    expect((await run(scene(false), [check]))[0].status).toBe('pass');
    expect((await run(scene(true), [check]))[0].status).toBe('fail');
  });

  it('catches reactive geometry resets, allows motion that starts at the cut, and never skips a missing target', async () => {
    const reset = `export default scene({ mode: '2d' }, s => {
      const tri = s.path('tri', { points: [[0, 0], [1, 0], [0, 1]] });
      s.bind(tri, [s.time], t => ({ points: t < 2 ? [[0, 0], [1, 0], [0, 1]] : [[0, 0], [8, 0], [0, 8]] }));
      s.wait(4);
    });`;
    const start = `export default scene({ mode: '2d' }, s => {
      const p = s.circle('p', { position: [0, 0], radius: 0.5 });
      s.bind(p, [s.time], t => ({ position: [Math.max(0, t - 2), 0, 0] }));
      s.wait(4);
    });`;
    expect((await run(reset, [{ kind: 'cutHolds', ids: ['tri'], during: [2, 2] }]))[0].status).toBe('fail');
    expect((await run(start, [{ kind: 'cutHolds', ids: ['p'], during: [2, 2] }]))[0].status).toBe('pass');
    const [missing] = await run(start, [{ kind: 'cutHolds', ids: ['p', 'missing'], during: [2, 2] }]);
    expect(missing.status).toBe('unknown');
    expect(missing.detail).toMatch(/missing does not exist/);
  });
});

describe('atom selections in contact targets', () => {
  it('distinguishes the base pairs a protein sits on from distant ones', async () => {
    const scene = `export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      const dna = st.dna('dna', { basePairs: 120, dynamic: { holds: [{ basePair: 0, target: [-25, 0, 0] }, { basePair: 119, target: [15, 0, 0] }] } });
      const p = st.blob('p', { radius: 18, position: [0, 6, 0] });
      st.play(p.dock(dna, { site: { basePair: 30, groove: 'major' } }), { duration: 2 }); st.wait(1);
    });`;
    const [near, far] = await run(scene, [
      { kind: 'contact', a: 'p', b: 'dna@bp:25-35', during: [2.2, 3], maxGap: 0.3 },
      { kind: 'contact', a: 'p', b: 'dna@bp:90-110', during: [2.2, 3], maxGap: 0.3 },
    ]);
    expect(near.status).toBe('pass');
    expect(far.status).toBe('fail');
    expect(() => validateAssertion({ kind: 'contact', a: 'p', b: 'dna@nonsense', during: [0, 1], maxGap: 1 }, 'x')).toThrow(/atom selection/);
  });
});

describe('legibility', () => {
  it('fails labels too small to read at delivery size', async () => {
    const scene = (size: number) => `export default scene({ mode: '2d' }, s => { s.text('t', { text: 'Energy', position: [0, 0], fontSize: ${size} }); s.wait(1); });`;
    const check: Assertion = { kind: 'legible', during: [0, 1] };
    expect((await run(scene(0.5), [check]))[0].status).toBe('pass');
    expect((await run(scene(0.08), [check]))[0].status).toBe('fail');
  });
});

describe('review round 4: no false passes', () => {
  const cut = (change: string) => `export default scene({ mode: '2d' }, s => {
    const a = s.rectangle('a', { position: [0, 0], width: 1, height: 0.5 });
    s.play(a.moveTo([0.5, 0]), { duration: 2, ease: 'linear' });
    s.play([s.camera.animate({ height: 4 })${change}], { duration: 0 });
    s.play(a.moveTo([1, 0]), { duration: 2, ease: 'linear' });
  });`;
  it('cutHolds rejects instantaneous scale or rotation at the cut and accepts fast continuous motion', async () => {
    const check: Assertion = { kind: 'cutHolds', ids: ['a'], during: [2, 2] };
    expect((await run(cut(''), [check]))[0].status).toBe('pass');
    expect((await run(cut(', a.scaleTo(3)'), [check]))[0].status).toBe('fail');
    expect((await run(cut(', a.rotateTo(Math.PI)'), [check]))[0].status).toBe('fail');
    const fast = `export default scene({ mode: '2d' }, s => { const a = s.circle('a', { position: [-50, 0], radius: 0.2 });
      s.parallel(() => s.play(a.moveTo([50, 0]), { duration: 4, ease: 'linear' }), () => { s.wait(2); s.play(s.camera.animate({ height: 4 }), { duration: 0 }); }); });`;
    expect((await run(fast, [check]))[0].status).toBe('pass');
  });

  it('keeps selections inside the molecule and checks the selected strand material', async () => {
    const dna = (segments: string) => `export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { crowd: false, thermal: false });
      st.dna('dna', { basePairs: 20, segments: ${segments}, dynamic: { holds: [{ basePair: 0, target: [-3, 0, 0] }] } });
      s.wait(1);
    });`;
    const removed = dna(`[{ from: 0, to: 19, state: 'single', keep: 2 }]`), intact = dna(`[]`);
    const strand1: Assertion = { kind: 'ropeIntegrity', id: 'dna@strand1:0-19', during: [0, 1] };
    expect((await run(intact, [strand1]))[0].status).toBe('pass');
    expect((await run(removed, [strand1]))[0].status).toBe('fail');
    const [outside] = await run(intact, [{ kind: 'ropeIntegrity', id: 'dna@strand1:1-20', during: [0, 1] }]);
    expect(outside.status).toBe('unknown');
  });

  it('legible measures glyph extent, so a rotated tiny label fails', async () => {
    const scene = `export default scene({ mode: '2d' }, s => { s.text('t', { text: 'a long but tiny caption', position: [0, 0], fontSize: 0.08, rotation: Math.PI / 2 }); s.wait(1); });`;
    expect((await run(scene, [{ kind: 'legible', during: [0, 1] }]))[0].status).toBe('fail');
  });
});
