// Exemplar (molecular kit): several processes run at once on one shared, flexible DNA.
// A protein (MRN) holds the broken end; Exo1 rides the resection front while the front runs left; released
// nucleotides fly off; RPA molecules arrive one after another behind the front and only then does the freed
// single strand wrap each of them; the duplex writhes throughout and a crowd fills the background.
// Patterns: molecularStage (look, crowd, thermal motion), real structures by asset id + chain ids, dynamic DNA
// (hold / route / trim / carry), arrivals scheduled against the process they depend on (binding follows
// arrival), labels with `hold`, and long linear plays for continuous processes.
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
  // The front runs left over T seconds; each RPA lands as the front passes its stretch, then gets wrapped.
  const T = 8, marks = [0.15, 0.42, 0.69];
  let done = 0;
  marks.forEach((frac, i) => {
    const bp = Math.round(329 - frac * 249) + 14;
    // The camera keeps the front in frame: it pans with the work, as part of the same play.
    const ahead = dna.site({ basePair: bp - 20 }).position;
    st.play([dna.trim(frac), dna.carry(exo, { key: 'resection', offset: 26 }), rpa[i].moveTo(dna.site({ basePair: bp, groove: 'major', offset: 36 }).position),
      st.camera.focus([ahead[0] + 4, 3, 0], { distance: 140 })], { duration: frac * T - done, ease: 'linear' });
    st.play([dna.trim(frac + 0.06), dna.carry(exo, { key: 'resection', offset: 26 }), dna.route(bp - 14, bp + 14, { wrap: rpa[i], radius: 30 })], { duration: 0.06 * T, ease: 'linear' });
    done = (frac + 0.06) * T;
  });
  st.play([dna.trim(1), dna.carry(exo, { key: 'resection', offset: 26 })], { duration: T - done, ease: 'linear' });
  st.wait(1.5);
});
