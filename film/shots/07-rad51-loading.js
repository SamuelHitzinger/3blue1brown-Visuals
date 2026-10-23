// Shot 07 — reference 1:05–1:22 "BRCA" → "Single-Strand DNA Filament".
// The BRCA1–PALB2–BRCA2 complex sits at the junction of the duplex (lower left) and the RPA-coated single strand
// (rising to the right). RAD51 protomers arrive one after another from the solution and assemble a filament on the
// same strand, outward from BRCA2; as the growing end reaches each RPA, the RPA lets go and its wrapped strand is
// drawn straight into the filament.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [-6, 6, 0], distance: 150, yaw: 0.1, pitch: 0.06 },
    crowd: { density: 0.3, recede: 0.35, behind: 160, palette: ['#3d6a6e', '#4b5f78', '#405f66', '#566578'] },
  });
  // One strand coordinate: bp 0–109 duplex, 110–359 single strand (strand 1 kept).
  const dna = st.dna('dna', { basePairs: 360, path: [[-640, -260, 0], [-360, -90, 10], [-80, 20, 0], [300, 150, -10], [560, 260, 0]],
    segments: [{ from: 110, to: 359, state: 'single', keep: 1 }],
    colors: { strand1: Color.YELLOW, A: Color.PINK, C: Color.PURPLE_B, G: Color.PINK, T: Color.BLUE_B },
    dynamic: { flexibility: 'single', step: 4, stiffness: 0.45, writhe: { amplitude: 16, wavelength: 260, period: 3.5 },
      holds: [{ basePair: 0, target: [-66, -27, 0] }, { basePair: 359, target: [62, 27, -2] }] } });
  // BRCA complex at the junction: BRCA2 (red), PALB2 (orange), BRCA1–BARD1 (salmon), flexible linkers (green).
  const brca2 = st.structure('brca2', { asset: 'brca2', chains: ['A', 'B'], color: Color.RED_C, colorBy: 'molecule', position: [-34, -4, 6] });
  const palb2 = st.structure('palb2', { asset: 'palb2', chains: ['A'], color: Color.GOLD_E, colorBy: 'molecule', position: [-42, -16, 12] });
  const brca1 = st.structure('brca1', { asset: 'brca1-bard1-nuc', chains: ['A', 'B'], color: Color.MAROON_B, colorBy: 'molecule', position: [-27, -17, -6] });
  for (const [i, from, to, len] of [[0, brca2, palb2, 260], [1, palb2, brca1, 240], [2, brca2, brca1, 300], [3, brca1, [-14, -30, 4], 220]])
    st.tether('linker-' + i, { from, to, radius: 4.5, length: len, color: Color.GREEN_C });
  // RPA heterotrimers already coat the single strand, each wrapping ~30 nt.
  const rpaBp = [165, 225, 285, 335], rpa = rpaBp.map((bp, i) => st.structure('rpa' + i, { asset: 'rpa', chains: ['A', 'B', 'C'], color: Color.BLUE_B, colorBy: 'molecule',
    position: dna.site({ basePair: bp, groove: 'major', offset: 34 }).position }));
  st.play([dna.hold(110, { of: brca2, site: { position: [18, -30, 0] } }), ...rpaBp.map((bp, i) => dna.route(bp - 13, bp + 13, { wrap: rpa[i], radius: 30 }))], { duration: 0.6 });
  // RAD51 on the same strand coordinate. Bound ssDNA is stretched 1.5×, so the helix rise is 10.6 Å in rest
  // coordinates (15.9 Å once stretched): 3 nt per protomer, 78 protomers over bp 112 → 356.
  const count = 78, restRise = 10.6;
  const fil = st.filament('rad51', { on: dna, from: 112, to: 356, subunit: { asset: 'rad51-filament', chains: ['A'] }, subunitRadius: 38,
    count, rise: restRise, twist: 56.8, radius: 24, color: '#8a44e8', assembled: 0, approachDistance: 160, arrivalSpan: 4 });
  st.label('BRCA', { for: brca2, side: 'left', hold: 4 });
  st.wait(1.8);
  // Growth: as the end passes each RPA, that stretch of strand is stretched into the filament, the RPA lets go
  // (drifts off) and its wrapped strand is drawn in. Chunks do not overlap (stretches multiply).
  const T = 11, bounds = [112, ...rpaBp.map(bp => bp + 13), 356], reachOf = bp => Math.min(1, ((bp - 112) * 3.38) / (count * restRise));
  let done = 0;
  st.label('Single-Strand DNA Filament', { for: fil, side: 'up', hold: 5 });
  rpaBp.forEach((bp, i) => {
    const f = reachOf(bounds[i + 1]);
    // The far end pays out as the bound strand lengthens (it is not anchored off-screen).
    st.play([fil.assemble(Math.round(f * count)), dna.stretch(bounds[i], bounds[i + 1], 1.5), ...(i === 0 ? [dna.free(359)] : [])], { duration: f * T - done, ease: 'linear' });
    st.play([fil.assemble(Math.min(count, Math.round(f * count) + 3)), dna.unroute(bp - 13), rpa[i].release({ distance: 90, direction: [0.2, 1, 0.5] })], { duration: 0.1 * T, ease: 'linear' });
    done = f * T + 0.1 * T;
  });
  st.play([fil.assemble(count), dna.stretch(bounds[4], 356, 1.5)], { duration: Math.max(0.5, T + 1.5 - done), ease: 'linear' });
  st.wait(1.5);
});
