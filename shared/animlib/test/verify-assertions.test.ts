import { describe, expect, it } from 'vitest';
import { withOfflineScene } from '../src/core.js';
import {
  CONTACT_MIN_GAP, DEFAULT_LEGIBLE_MIN_HEIGHT, DEFAULT_SAFE_AREA_MARGIN,
  evaluateAssertions, hostSceneAssertions, labelGlyphHeight, validateAssertion,
} from '../src/verify/assertions.js';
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

describe('real glyph-height legibility', () => {
  it('uses base font size (em) height so tall multiline/fraction LaTeX with tiny glyphs fails', async () => {
    const tallFraction = (size: number) => `export default scene({ mode: '2d' }, s => {
      s.latex('eq', { tex: String.raw\`\\frac{\\frac{a+b}{c+d}}{\\frac{e+f}{g+h}}\`, position: [0, 0], fontSize: ${size} });
      s.wait(1);
    });`;
    const multiline = (size: number) => `export default scene({ mode: '2d' }, s => {
      s.latex('lines', { tex: String.raw\`\\begin{aligned}x &= 1\\\\y &= 2\\\\z &= 3\\end{aligned}\`, position: [0, 0], fontSize: ${size} });
      s.wait(1);
    });`;
    // At camera height 8, fontSize 0.14 gives em = 0.0175 (< 0.028) even though the multi-level fraction box is > 0.05 tall.
    const [badFrac] = await run(tallFraction(0.14), [{ kind: 'legible', during: [0, 1] }]);
    expect(badFrac.status).toBe('fail');
    expect(badFrac.measured).toBeCloseTo(0.14 / 8, 4);
    expect(badFrac.limit).toBe(DEFAULT_LEGIBLE_MIN_HEIGHT);

    const [badMulti] = await run(multiline(0.14), [{ kind: 'legible', during: [0, 1] }]);
    expect(badMulti.status).toBe('fail');
    expect(badMulti.measured).toBeCloseTo(0.14 / 8, 4);

    // Readable fontSize 0.30 at camera height 8 (em = 0.0375 >= 0.028) passes.
    const [goodFrac] = await run(tallFraction(0.3), [{ kind: 'legible', during: [0, 1] }]);
    expect(goodFrac.status).toBe('pass');
    expect(goodFrac.measured).toBeCloseTo(0.3 / 8, 4);

    // Exemplar-sized label (0.24 at camera height 8 -> 0.030) passes the 0.028 default.
    const exemplarLike = `export default scene({ mode: '2d' }, s => {
      s.text('coupling', { text: 'weak coupling', position: [0, 0], fontSize: 0.24 });
      s.latex('det', { tex: String.raw\`\\det A = 1\`, space: 'screen', position: [0, 120], fontSize: 30 });
      s.wait(1);
    });`;
    const [exRes] = await run(exemplarLike, [{ kind: 'legible', during: [0, 1] }]);
    expect(exRes.status).toBe('pass');
    expect(exRes.measured).toBeCloseTo(0.24 / 8, 4);

    // Screen-space label too small at 720p (16 / 720 = 0.0222 < 0.028) fails.
    const smallScreen = `export default scene({ mode: '2d' }, s => {
      s.text('tiny', { text: 'Small HUD', space: 'screen', position: [0, 0], fontSize: 16 });
      s.wait(1);
    });`;
    const [smRes] = await run(smallScreen, [{ kind: 'legible', during: [0, 1] }]);
    expect(smRes.status).toBe('fail');
    expect(smRes.measured).toBeCloseTo(16 / 720, 4);

    // Rotated legible label still passes; helper matches.
    const rotated = `export default scene({ mode: '2d' }, s => {
      s.text('rot', { text: 'Vertical', position: [0, 0], fontSize: 0.32, rotation: Math.PI / 2 });
      s.wait(1);
    });`;
    await withOfflineScene(rotated, {}, sampler => {
      expect(labelGlyphHeight(sampler.sample(0), 'rot', { width: 1280, height: 720 })).toBeCloseTo(0.32 / 8, 4);
    });
    expect((await run(rotated, [{ kind: 'legible', during: [0, 1] }]))[0].status).toBe('pass');
  });
});

describe('safeArea assertion', () => {
  it('passes centered labels and fails labels intruding into the margin or clipped at an edge', async () => {
    const centered = `export default scene({ mode: '2d' }, s => {
      s.text('ok', { text: 'Centered', position: [0, 0], fontSize: 0.4 });
      s.wait(1);
    });`;
    const [ok] = await run(centered, [{ kind: 'safeArea', during: [0, 1] }]);
    expect(ok.status).toBe('pass');
    expect(ok.limit).toBe(DEFAULT_SAFE_AREA_MARGIN);
    expect(ok.measured!).toBeGreaterThan(0.04);

    // At 1280x720, half height is 360px; 4% margin is 28.8px. Placing a 30px label at y = 345 puts its top past the margin.
    const nearEdge = `export default scene({ mode: '2d' }, s => {
      s.text('edge', { text: 'Too high', space: 'screen', position: [0, 345], fontSize: 30 });
      s.wait(1);
    });`;
    const [failEdge] = await run(nearEdge, [{ kind: 'safeArea', during: [0, 1] }]);
    expect(failEdge.status).toBe('fail');
    expect(failEdge.measured!).toBeLessThan(0.04);
    expect(failEdge.worstAt).toBe(0);
    expect(failEdge.detail).toMatch(/edge.*top/);

    // Clipped completely off the right edge.
    const clipped = `export default scene({ mode: '2d' }, s => {
      s.text('clip', { text: 'Clipped off right', space: 'screen', position: [620, 0], fontSize: 30 });
      s.wait(1);
    });`;
    const [failClip] = await run(clipped, [{ kind: 'safeArea', during: [0, 1] }]);
    expect(failClip.status).toBe('fail');
    expect(failClip.measured!).toBeLessThan(0);
    expect(failClip.detail).toMatch(/clip.*right/);

    // Hidden label (opacity <= 0.05) outside safe area is ignored; opacity 0.1 fails.
    const faded = (op: number) => `export default scene({ mode: '2d' }, s => {
      s.text('f', { text: 'Corner', space: 'screen', position: [620, 0], fontSize: 30, opacity: ${op} });
      s.wait(1);
    });`;
    expect((await run(faded(0.04), [{ kind: 'safeArea', during: [0, 1] }]))[0].status).toBe('pass');
    expect((await run(faded(0.1), [{ kind: 'safeArea', during: [0, 1] }]))[0].status).toBe('fail');

    // ids filtering and hostSceneAssertions helper.
    const mixed = `export default scene({ mode: '2d' }, s => {
      s.text('good', { text: 'Inside', position: [0, 0], fontSize: 0.4 });
      s.text('bad', { text: 'Outside', space: 'screen', position: [620, 0], fontSize: 30 });
      s.wait(1);
    });`;
    const [onlyGood, onlyBad] = await run(mixed, [
      { kind: 'safeArea', during: [0, 1], ids: ['good'] },
      { kind: 'safeArea', during: [0, 1], ids: ['bad'] },
    ]);
    expect(onlyGood.status).toBe('pass');
    expect(onlyBad.status).toBe('fail');
    expect(hostSceneAssertions(5).map(a => a.kind)).toEqual(['legible', 'safeArea']);
    expect(() => validateAssertion({ kind: 'safeArea', during: [0, 1], margin: 0.5 }, 'x')).toThrow(/margin/);
  });

  it('bottom reserves a larger band at the bottom edge only (a subtitle band)', async () => {
    // At 1280x720 a 30 px label centred at y = -260 has its bottom about 85 px (12%) above the frame's bottom edge.
    const low = `export default scene({ mode: '2d' }, s => {
      s.text('low', { text: 'Low label', space: 'screen', position: [0, -260], fontSize: 30 });
      s.text('high', { text: 'High label', space: 'screen', position: [0, 260], fontSize: 30 });
      s.wait(1);
    });`;
    const [plain, band, highOnly] = await run(low, [
      { kind: 'safeArea', during: [0, 1] },
      { kind: 'safeArea', during: [0, 1], bottom: 0.17 },
      { kind: 'safeArea', during: [0, 1], bottom: 0.17, ids: ['high'] },
    ]);
    expect(plain.status).toBe('pass');
    expect(band.status).toBe('fail');
    expect(band.detail).toMatch(/bottom 17\.0%.*low \(bottom clearance/);
    expect(band.detail).not.toMatch(/high \(/);
    expect(highOnly.status).toBe('pass');
    expect(() => validateAssertion({ kind: 'safeArea', during: [0, 1], bottom: 0.6 }, 'x')).toThrow(/bottom/);
  });
});

describe('textClear transition coverage', () => {
  it('fails when one label fades out while another fades in on the same spot, and passes when sequential', async () => {
    // Short 0.16s crossfade tucked between 0.25s grid ticks (1.04..1.20) so old 4fps sampling would have missed it.
    const crossfade = `export default scene({ mode: '2d' }, s => {
      const a = s.text('a', { text: 'Phase One', position: [0, 0], fontSize: 0.5 });
      const b = s.text('b', { text: 'Phase Two', position: [0, 0], fontSize: 0.5, opacity: 0 });
      s.wait(1.04);
      s.play([a.fadeOut(), b.fadeIn()], { duration: 0.16 });
      s.wait(0.8);
    });`;
    const [crossRes] = await run(crossfade, [{ kind: 'textClear', during: [0, 2] }]);
    expect(crossRes.status).toBe('fail');
    expect(crossRes.worstAt!).toBeGreaterThan(1.04);
    expect(crossRes.worstAt!).toBeLessThan(1.2);
    expect(crossRes.detail).toMatch(/a × b/);

    // Sequential fade-out then fade-in on the exact same spot passes cleanly.
    const sequential = `export default scene({ mode: '2d' }, s => {
      const a = s.text('a', { text: 'Phase One', position: [0, 0], fontSize: 0.5 });
      const b = s.text('b', { text: 'Phase Two', position: [0, 0], fontSize: 0.5, opacity: 0 });
      s.wait(0.5);
      s.play(a.fadeOut(), { duration: 0.4 });
      s.play(b.fadeIn(), { duration: 0.4 });
      s.wait(0.7);
    });`;
    const [seqRes] = await run(sequential, [{ kind: 'textClear', during: [0, 2] }]);
    expect(seqRes.status).toBe('pass');

    // Respects the > 0.05 opacity threshold.
    const threshold = (op: number) => `export default scene({ mode: '2d' }, s => {
      s.text('a', { text: 'Overlap', position: [0, 0], fontSize: 0.5, opacity: 1 });
      s.text('b', { text: 'Overlap', position: [0, 0], fontSize: 0.5, opacity: ${op} });
      s.wait(1);
    });`;
    expect((await run(threshold(0.04), [{ kind: 'textClear', during: [0, 1] }]))[0].status).toBe('pass');
    expect((await run(threshold(0.08), [{ kind: 'textClear', during: [0, 1] }]))[0].status).toBe('fail');
  });
});

describe('noOverprint assertion', () => {
  it('flags visible unmapped replacement morphs and substantial cross-label box overprints', async () => {
    // 1) Visible unmapped LaTeX replacement morph on one ID (detectOverlaps cannot catch single-ID morphs).
    const unmappedLatex = `export default scene({ mode: '2d' }, s => {
      const eq = s.latex('eq', { tex: 'x^2 + 1', position: [0, 0], fontSize: 0.6 });
      s.wait(0.5);
      s.play(eq.morphTo({ kind: 'latex', tex: 'y = 2x', fontSize: 0.6 }, { map: {} }), { duration: 0.5 });
      s.wait(0.5);
    });`;
    const [badMorph] = await run(unmappedLatex, [{ kind: 'noOverprint', during: [0, 1.5] }]);
    expect(badMorph.status).toBe('fail');
    expect(badMorph.detail).toMatch(/eq/);

    // 2) Named-part LaTeX morph is a valid transform, not an overprint.
    const mappedLatex = `export default scene({ mode: '2d' }, s => {
      const eq = s.latex('eq', { tex: String.raw\`\\animpart{lhs}{x^2}=\\animpart{rhs}{4}\`, position: [0, 0], fontSize: 0.6 });
      s.wait(0.3);
      s.play(eq.morphTo({ kind: 'latex', tex: String.raw\`\\animpart{lhs}{x}=\\animpart{rhs}{2}\`, fontSize: 0.6 }, { map: { lhs: 'lhs', rhs: 'rhs' } }), { duration: 0.5 });
      s.wait(0.3);
    });`;
    expect((await run(mappedLatex, [{ kind: 'noOverprint', during: [0, 1.1] }]))[0].status).toBe('pass');

    // 3) Fade out -> change at zero opacity -> fade in passes.
    const cleanReplace = `export default scene({ mode: '2d' }, s => {
      const eq = s.latex('eq', { tex: 'x^2 + 1', position: [0, 0], fontSize: 0.6 });
      s.wait(0.3);
      s.play(eq.fadeOut(), { duration: 0.3 });
      s.play(eq.morphTo({ kind: 'latex', tex: 'y = 2x', fontSize: 0.6 }, { map: {} }), { duration: 0.2 });
      s.play(eq.fadeIn(), { duration: 0.3 });
      s.wait(0.3);
    });`;
    expect((await run(cleanReplace, [{ kind: 'noOverprint', during: [0, 1.4] }]))[0].status).toBe('pass');

    // 4) Distinct label drawn inside the bounding box of an existing label (> 30% of smaller box, even inside the hole of 'O').
    const boxOverprint = `export default scene({ mode: '2d' }, s => {
      s.text('ring', { text: 'O', position: [0, 0], fontSize: 2 });
      s.text('dot', { text: '.', position: [0, 0], fontSize: 0.2 });
      s.wait(1);
    });`;
    const [boxRes] = await run(boxOverprint, [{ kind: 'noOverprint', during: [0, 1] }]);
    expect(boxRes.status).toBe('fail');
    expect(boxRes.measured!).toBeGreaterThan(0.3);
    expect(boxRes.detail).toMatch(/ring × dot|dot × ring/);

    // 5) Same-text fontSize morph is valid (renders one layer).
    const scaleText = `export default scene({ mode: '2d' }, s => {
      const t = s.text('t', { text: 'Energy', position: [0, 0], fontSize: 0.4 });
      s.play(t.morphTo({ kind: 'text', text: 'Energy', fontSize: 0.6 }), { duration: 0.5 });
      s.wait(0.5);
    });`;
    expect((await run(scaleText, [{ kind: 'noOverprint', during: [0, 1] }]))[0].status).toBe('pass');
  });
});
