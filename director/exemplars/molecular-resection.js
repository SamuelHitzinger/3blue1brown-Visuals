// Exemplar (molecular kit): several processes run at once on one shared, flexible DNA.
// A protein (MRN) holds the broken end; Exo1 rides the resection front while the front runs left in one
// continuous process; released nucleotides fly off; RPA molecules arrive on their own schedule (parallel lanes)
// as the front passes their stretch, and only then does the freed single strand wrap each of them; the duplex
// writhes throughout, the camera follows the front, and a crowd fills the background.
// Patterns: molecularStage (look, crowd, thermal motion), real structures by asset id + chain ids, dynamic DNA
// (hold / route / trim / carry), s.parallel lanes for concurrent processes (one long process + arrivals timed
// against it), labels with `hold`.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [-5, 3, 0], distance: 140, yaw: 0, pitch: 0.04 },
    crowd: { density: 0.3, recede: 0.35, behind: 160 },
  });
  const mrn = st.structure('mrn', { asset: 'mrn-dna', chains: ['A', 'B', 'D', 'E', 'F'], color: Color.BLUE_D, colorBy: 'molecule', position: [16, -2, 0], rotation: [0, 0, -0.5] });
  // 330 bp duplex from off-screen left to the break; strand 2 is resected over bp 80–329.
  const dna = st.dna('dna', { basePairs: 330, path: [[-1100, -30, 0], [-700, 10, 20], [-300, -20, 0], [0, 0, 0]],
    segments: [{ from: 80, to: 329, state: 'single', keep: 1, trim: {} }],
    dynamic: { holds: [{ basePair: 329, target: { of: mrn, site: { position: [-8, -18, 0] } } }, { basePair: 0, target: [-100, -6, 6] }],
      writhe: { amplitude: 30, wavelength: 600, period: 4 } } });
  const exo = st.structure('exo1', { asset: 'exo1', chains: ['Z'], color: Color.TEAL, colorBy: 'molecule', position: [-10, 48, 20] });
  const rpa = [[-40, 50, 25], [-70, 46, -15], [-95, 52, 20]].map((p, i) => st.structure('rpa' + i, { asset: 'rpa', chains: ['A', 'B', 'C'], color: Color.BLUE_B, colorBy: 'molecule', position: p }));
  dna.debris({ key: 'resection', count: 120, color: Color.YELLOW, life: 1.8, speed: 70 });
  st.label('DNA break', { for: mrn, side: 'down', hold: 3 });
  st.wait(2);
  st.play([exo.moveTo(dna.front('resection').position)], { duration: 2.5 });
  st.label('Resection', { for: dna, side: 'down', hold: 5 });
  // Resection: the front runs left over T seconds (bp 329 → 80) as one process while the camera follows it.
  const T = 8, bpAt = frac => Math.round(329 - frac * 249);
  const end = dna.site({ basePair: bpAt(0.85) }).position;
  s.parallel(
    () => st.play([dna.trim(1), dna.carry(exo, { key: 'resection', offset: 26 }), st.camera.focus([end[0] + 4, 3, 0], { distance: 140 })], { duration: T, ease: 'linear' }),
    // Each RPA drifts in while the front passes its stretch, lands, and only then is wrapped (binding follows arrival).
    ...[0.15, 0.42, 0.69].map((frac, i) => () => {
      const bp = bpAt(frac) + 14;
      st.wait(Math.max(0, frac - 0.1) * T);
      st.play(rpa[i].moveTo(dna.site({ basePair: bp, groove: 'major', offset: 36 }).position), { duration: 0.1 * T });
      st.play(dna.route(bp - 14, bp + 14, { wrap: rpa[i], radius: 30 }), { duration: 0.06 * T });
    }),
  );
  st.wait(1.5);
});
