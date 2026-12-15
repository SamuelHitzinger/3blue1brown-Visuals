// Exemplar (math kit): one underlying transformation drives every dependent visual.
// A shear acts on the grid, the basis vectors, a marked unit square and a test vector together; a readout
// shows the determinant staying 1 while the square slants. Patterns: plane + plane.map on s.time (one map, every
// child follows), a quiet unmapped copy for comparison, a smooth time profile in the map, short labels
// beside their referents (bound to the same profile when the referent moves), a camera cut to a closer
// framing inside the same scene (state carries over).
export default scene({ mode: '2d', look: 'schematic' }, s => {
  const opts = { xRange: [-4, 4], yRange: [-3, 3], ticks: false };
  // Reference copy: never mapped.
  s.plane('rest', { ...opts, grid: { stroke: Color.GREY, opacity: 0.15 }, axes: { stroke: Color.GREY, opacity: 0.4 } });
  const p = s.plane('grid', { ...opts, axes: false, grid: { stroke: Color.BLUE, opacity: 0.35 } });
  p.path('square', [[0, 0], [1, 0], [1, 1], [0, 1]], { closed: true, fill: { color: Color.YELLOW, opacity: 0.35 }, stroke: Color.YELLOW });
  p.vector('e1', [1, 0], { stroke: Color.GREEN });
  p.vector('e2', [0, 1], { stroke: Color.RED });
  p.vector('v', [-1, 2], { stroke: Color.WHITE });
  // Shear amount k(t): 0 until 1 s, eases to 1 by 4 s, holds, eases back to 0.5 by 9 s.
  const ease = u => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
  const k = t => ease((t - 1) / 3) - 0.5 * ease((t - 6.5) / 2.5);
  p.map([s.time], ([x, y], t) => [x + k(t) * y, y]);
  const e1 = s.latex('e1-label', { tex: String.raw`\hat{\imath}`, position: [0.55, -0.35], fontSize: 0.45, fill: Color.GREEN });
  const e2 = s.latex('e2-label', { tex: String.raw`\hat{\jmath}`, position: [-0.35, 0.6], fontSize: 0.45, fill: Color.RED });
  // The ĵ label rides the sheared tip of e2: bound to the same k(t).
  s.bind(e2, [s.time], t => ({ position: [k(t) - 0.35, 0.6, 0] }));
  // A readout that must survive camera moves lives in screen space (1080p px), pinned inside the 4% safe margin
  // and large enough to read (glyph height ≥ 2.8% of the frame: ≥ ~32 px).
  const det = s.latex('det', { tex: String.raw`\det\begin{bmatrix}1 & \animnum{k}\\0 & 1\end{bmatrix} = 1`, numbers: { k: 0 }, numberFormat: { decimals: 2, digits: 1 },
    space: 'screen', fontSize: 40 });
  s.pin(det, 'upLeft', { margin: 100 });
  s.play([e1.fadeIn(), e2.fadeIn(), det.fadeIn()], { duration: 0.8 });
  s.play(det.countTo({ k: 1 }), { duration: 3.2 });
  s.wait(2.5);
  // Cut: closer on the square while the shear relaxes (same system, same time).
  s.play(s.camera.animate({ target: [0.9, 0.6, 0], height: 3.4 }), { duration: 0 });
  s.play(det.countTo({ k: 0.5 }), { duration: 2.5 });
  s.wait(1.5);
});
