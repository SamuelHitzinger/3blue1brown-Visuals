// Exemplar (physics kit): one state function drives every dependent visual.
// Two equal masses between walls, joined by a weak coupling spring. Mass A starts displaced; energy flows to
// B and back (beats). Masses, the three springs, both energy bars and both position traces all evaluate the
// same closed-form solution x(t) — nothing is animated independently, so the picture can't contradict the
// physics. Patterns: state(t) as a pure function; s.bind(handle, [s.time], …) for positions and geometry
// ('points' of fixed count); fixed-count history traces; labels placed once beside their referents;
// readouts in screen space; a camera move inside the same scene.
export default scene({ mode: '2d', look: 'schematic' }, s => {
  // Physics (SI-like units, 1 world unit = 1 m). Normal modes of equal masses m, wall springs k, coupling kc.
  const m = 1, k = 4, kc = 0.6, a = 0.8;
  const w1 = Math.sqrt(k / m), w2 = Math.sqrt((k + 2 * kc) / m);
  const state = t => {
    const c1 = Math.cos(w1 * t), c2 = Math.cos(w2 * t), s1 = Math.sin(w1 * t), s2 = Math.sin(w2 * t);
    const x1 = a / 2 * (c1 + c2), x2 = a / 2 * (c1 - c2);
    const v1 = -a / 2 * (w1 * s1 + w2 * s2), v2 = -a / 2 * (w1 * s1 - w2 * s2);
    // Energy of each oscillator (coupling energy is small and shared; shown separately would clutter).
    const e1 = 0.5 * m * v1 * v1 + 0.5 * k * x1 * x1, e2 = 0.5 * m * v2 * v2 + 0.5 * k * x2 * x2;
    return { x1, x2, e1, e2 };
  };
  const E = 0.5 * k * a * a;
  // Layout: walls at ±4, rest positions at ±1.3, track at y = 1.
  const y = 1, wallL = -4, wallR = 4, rest1 = -1.3, rest2 = 1.3, half = 0.35;
  s.rectangle('wall-left', { position: [wallL - 0.15, y], width: 0.3, height: 1.6, fill: Color.GREY_D });
  s.rectangle('wall-right', { position: [wallR + 0.15, y], width: 0.3, height: 1.6, fill: Color.GREY_D });
  s.line('floor', { points: [[wallL, y - half - 0.05], [wallR, y - half - 0.05]], stroke: { color: Color.GREY, opacity: 0.5 }, strokeWidth: 0.03 });
  const massA = s.rectangle('mass-a', { position: [rest1, y], width: 2 * half, height: 2 * half, fill: Color.BLUE });
  const massB = s.rectangle('mass-b', { position: [rest2, y], width: 2 * half, height: 2 * half, fill: Color.ORANGE });
  s.bind(massA, [s.time], t => ({ position: [rest1 + state(t).x1, y, 0] }));
  s.bind(massB, [s.time], t => ({ position: [rest2 + state(t).x2, y, 0] }));
  // A spring between two x positions: fixed point count so the binding keeps its shape contract.
  const coils = 10, springPoints = (x0, x1, amp) => Array.from({ length: coils * 2 + 3 }, (_, i) => {
    if (i === 0) return [x0, y]; if (i === coils * 2 + 2) return [x1, y];
    const u = (i - 0.5) / (coils * 2 + 1);
    return [x0 + (x1 - x0) * u, y + (i % 2 ? amp : -amp)];
  });
  const springL = s.path('spring-left', { points: springPoints(wallL, rest1 - half, 0.18), stroke: Color.GREY_B, strokeWidth: 0.04 });
  const springC = s.path('spring-coupling', { points: springPoints(rest1 + half, rest2 - half, 0.12), stroke: Color.YELLOW, strokeWidth: 0.03 });
  const springR = s.path('spring-right', { points: springPoints(rest2 + half, wallR, 0.18), stroke: Color.GREY_B, strokeWidth: 0.04 });
  s.bind(springL, [s.time], t => ({ points: springPoints(wallL, rest1 + state(t).x1 - half, 0.18) }));
  s.bind(springC, [s.time], t => { const st = state(t); return { points: springPoints(rest1 + st.x1 + half, rest2 + st.x2 - half, 0.12) }; });
  s.bind(springR, [s.time], t => ({ points: springPoints(rest2 + state(t).x2 + half, wallR, 0.18) }));
  // Energy bars (bottom left), heights ∝ energy share.
  const bar = (x, h) => [[x - 0.25, -2.6], [x + 0.25, -2.6], [x + 0.25, -2.6 + h], [x - 0.25, -2.6 + h]];
  const barA = s.path('energy-a', { points: bar(-3.2, 2), closed: true, fill: Color.BLUE, stroke: Color.NONE });
  const barB = s.path('energy-b', { points: bar(-2.4, 0.001), closed: true, fill: Color.ORANGE, stroke: Color.NONE });
  s.bind(barA, [s.time], t => ({ points: bar(-3.2, Math.max(0.001, 2 * state(t).e1 / E)) }));
  s.bind(barB, [s.time], t => ({ points: bar(-2.4, Math.max(0.001, 2 * state(t).e2 / E)) }));
  // Position traces x1(t), x2(t) over the last 6 s (right), fixed 120-point history.
  const N = 120, span = 6, trace = (t, which, offset) => Array.from({ length: N }, (_, i) => {
    const tau = Math.max(0, t - span + span * i / (N - 1));
    return [-1 + 4.5 * (tau - Math.max(0, t - span)) / span, offset + 0.9 * state(tau)[which] / a];
  });
  const traceA = s.path('trace-a', { points: trace(0, 'x1', -1.4), stroke: Color.BLUE, strokeWidth: 0.03 });
  const traceB = s.path('trace-b', { points: trace(0, 'x2', -2.6), stroke: Color.ORANGE, strokeWidth: 0.03 });
  s.bind(traceA, [s.time], t => ({ points: trace(t, 'x1', -1.4) }));
  s.bind(traceB, [s.time], t => ({ points: trace(t, 'x2', -2.6) }));
  const labelA = s.text('label-a', { text: 'A', position: [rest1, y + 0.75], fontSize: 0.32 });
  const labelB = s.text('label-b', { text: 'B', position: [rest2, y + 0.75], fontSize: 0.32 });
  s.bind(labelA, [s.time], t => ({ position: [rest1 + state(t).x1, y + 0.75, 0] }));
  s.bind(labelB, [s.time], t => ({ position: [rest2 + state(t).x2, y + 0.75, 0] }));
  const energy = s.text('energy-label', { text: 'energy', position: [-2.8, -2.95], fontSize: 0.26, fill: Color.GREY_B });
  const coupling = s.text('coupling-label', { text: 'weak coupling', position: [0, y + 0.55], fontSize: 0.24, fill: Color.YELLOW });
  s.play([energy.fadeIn(), coupling.fadeIn()], { duration: 0.6 });
  s.wait(2.4);
  s.play(coupling.fadeOut(), { duration: 0.6 });
  // Beat period 2π/(w2 − w1) ≈ 22 s: A hands all its energy to B by ~11 s, and it starts flowing back.
  s.wait(8);
  s.play(s.camera.animate({ target: [0, -0.4, 0], height: 7 }), { duration: 2 });
  s.wait(5.4);
});
