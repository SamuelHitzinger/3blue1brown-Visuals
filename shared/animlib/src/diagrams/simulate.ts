/**
 * Baked physical simulation: a fixed-step RK4 integration of dy/dt = f(t, y) at build time, returned as a
 * seekable trajectory. `at(t)` interpolates with cubic Hermite splines through the stored states and
 * derivatives (C¹, fourth-order consistent), so bindings can sample any time in any order. Self-contained
 * (installed by source in the scene VM).
 */
export interface SimulationOptions {
  /** Initial state vector (1–256 numbers). */
  initial: readonly number[];
  /** Pure derivative f(t, y) → dy/dt (same length as y). */
  derivative: (t: number, y: number[]) => number[];
  /** Simulated seconds from t = 0. */
  duration: number;
  /** Fixed step (default min(1/240, duration/100)). */
  dt?: number;
}
export interface Simulation {
  readonly duration: number; readonly dt: number; readonly steps: number; readonly dimension: number;
  /** State at time t (clamped to [0, duration]). */
  at(t: number): number[];
  /** One component of the state at time t. */
  value(t: number, index: number): number;
}

export function createSimulation(options: SimulationOptions): Simulation {
  if (!options || typeof options.derivative !== 'function') throw new Error('s.simulate({ initial, derivative, duration }) needs a derivative function f(t, y) → dy/dt');
  const initial = options.initial;
  if (!Array.isArray(initial) || initial.length < 1 || initial.length > 256) throw new Error('s.simulate initial must be an array of 1–256 numbers');
  const finite = (v: number, what: string) => { if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e9) throw new Error(`s.simulate: ${what} must be finite (|x| ≤ 1e9)`); return v; };
  const n = initial.length, duration = finite(options.duration, 'duration');
  if (!(duration > 0 && duration <= 3600)) throw new Error('s.simulate duration must be in (0, 3600] seconds');
  const dt = options.dt === undefined ? Math.min(1 / 240, duration / 100) : finite(options.dt, 'dt');
  if (!(dt > 0)) throw new Error('s.simulate dt must be positive');
  const steps = Math.max(1, Math.ceil(duration / dt - 1e-9)), h = duration / steps;
  if (steps * n > 300000) throw new Error(`s.simulate: ${steps} steps × ${n} components exceeds 300,000 stored values; use a larger dt or a shorter duration`);
  const Y = new Float64Array((steps + 1) * n), F = new Float64Array((steps + 1) * n);
  const f = (t: number, y: number[]): number[] => {
    const d = options.derivative(t, y);
    if (!Array.isArray(d) || d.length !== n) throw new Error(`s.simulate: derivative must return an array of ${n} numbers`);
    for (let i = 0; i < n; i++) finite(d[i], `derivative[${i}] at t=${t.toFixed(4)}`);
    return d;
  };
  // Indexed: a sparse array's holes must fail validation, not be skipped by map.
  let y = Array.from({ length: n }, (_, i) => finite(initial[i], `initial[${i}]`));
  for (let k = 0; ; k++) {
    const t = k * h, d = f(t, y);
    for (let i = 0; i < n; i++) { Y[k * n + i] = y[i]; F[k * n + i] = d[i]; }
    if (k === steps) break;
    const add = (a: number[], b: number[], s: number) => a.map((v, i) => v + s * b[i]);
    const k2 = f(t + h / 2, add(y, d, h / 2)), k3 = f(t + h / 2, add(y, k2, h / 2)), k4 = f(t + h, add(y, k3, h));
    y = y.map((v, i) => finite(v + h / 6 * (d[i] + 2 * k2[i] + 2 * k3[i] + k4[i]), `state[${i}] at t=${(t + h).toFixed(4)}`));
  }
  const component = (t: number, i: number): number => {
    if (typeof t !== 'number' || !Number.isFinite(t)) throw new Error('s.simulate: sample time must be finite');
    const c = Math.max(0, Math.min(duration, t)), k = Math.min(steps - 1, Math.floor(c / h)), u = (c - k * h) / h;
    const y0 = Y[k * n + i], y1 = Y[(k + 1) * n + i], f0 = F[k * n + i] * h, f1 = F[(k + 1) * n + i] * h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * f0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * f1;
  };
  return Object.freeze({
    duration, dt: h, steps, dimension: n,
    at: (t: number) => Array.from({ length: n }, (_, i) => component(t, i)),
    value: (t: number, index: number) => { if (!Number.isInteger(index) || index < 0 || index >= n) throw new Error(`s.simulate value index must be in [0, ${n - 1}]`); return component(t, index); },
  });
}
