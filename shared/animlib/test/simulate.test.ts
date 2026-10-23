import { describe, expect, it } from 'vitest';
import { createSimulation } from '../src/diagrams/simulate.js';
import { compileSource } from '../src/compiler.js';
import { withOfflineScene } from '../src/offline-sampling.js';

describe('s.simulate (baked RK4 trajectories)', () => {
  it('matches a harmonic oscillator analytically, between steps too', () => {
    const w = 2.3, sim = createSimulation({ initial: [1, 0], derivative: (_t, [x, v]) => [v, -w * w * x], duration: 10, dt: 1 / 120 });
    let worst = 0;
    for (let t = 0; t <= 10; t += 0.0137) worst = Math.max(worst, Math.abs(sim.value(t, 0) - Math.cos(w * t)));
    expect(worst).toBeLessThan(1e-6);
  });

  it('conserves energy on a Kepler orbit and seeks in any order', () => {
    const GM = 1, sim = createSimulation({ initial: [1, 0, 0, 1.2], duration: 30, dt: 1 / 400,
      derivative: (_t, [x, y, vx, vy]) => { const r3 = Math.hypot(x, y) ** 3; return [vx, vy, -GM * x / r3, -GM * y / r3]; } });
    const energy = (s: number[]) => 0.5 * (s[2] ** 2 + s[3] ** 2) - GM / Math.hypot(s[0], s[1]);
    const e0 = energy(sim.at(0));
    for (const t of [29.9, 3.3, 17.1, 0.4]) expect(Math.abs(energy(sim.at(t)) - e0) / Math.abs(e0)).toBeLessThan(1e-6);
    expect(sim.at(12.5)).toEqual(sim.at(12.5));
  });

  it('validates inputs and bounds work', () => {
    expect(() => createSimulation({ initial: [1], derivative: () => [Number.NaN], duration: 1 })).toThrow(/finite/);
    expect(() => createSimulation({ initial: [1], derivative: () => [1, 2], duration: 1 })).toThrow(/array of 1/);
    expect(() => createSimulation({ initial: new Array(300).fill(0), derivative: (_t, y) => y, duration: 1 })).toThrow(/1–256/);
    expect(() => createSimulation({ initial: [0], derivative: () => [1], duration: 1000, dt: 0.001 })).toThrow(/300,000/);
  });

  it('works inside a scene: bindings sample the baked trajectory', async () => {
    const source = `export default scene({ mode: '2d' }, s => {
      const orbit = s.simulate({ initial: [2, 0, 0, 0.8], duration: 8, derivative: (t, [x, y, vx, vy]) => { const r3 = Math.hypot(x, y) ** 3; return [vx, vy, -x / r3, -y / r3]; } });
      const planet = s.circle('planet', { radius: 0.1, fill: Color.BLUE });
      s.bind(planet, [s.time], t => { const [x, y] = orbit.at(t); return { position: [x, y, 0] }; });
      s.wait(8);
    });`;
    await compileSource(source, {});
    await withOfflineScene(source, {}, sampler => {
      const p = (t: number) => sampler.sample(t).elements.find(e => e.id === 'planet')!.position;
      expect(p(0)[0]).toBeCloseTo(2, 9);
      // Faster than circular speed at r = 2: the planet climbs outward along an ellipse.
      expect(Math.hypot(p(4)[0], p(4)[1])).toBeGreaterThan(2.05);
    });
  });
});

describe('s.simulate validation (review round 3)', () => {
  it('always takes at least one finite step and rejects holes and nonfinite times', () => {
    const sim = createSimulation({ initial: [1], derivative: () => [1], duration: 1e-6, dt: 1e6 });
    expect(sim.steps).toBe(1);
    expect(Number.isFinite(sim.value(1e-6, 0))).toBe(true);
    expect(() => createSimulation({ initial: new Array(1), derivative: () => [1], duration: 1 })).toThrow(/initial\[0\]/);
    expect(() => sim.at(Number.NaN)).toThrow(/finite/);
  });
});
