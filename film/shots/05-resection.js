// Shot 05 — reference 0:40–0:56 "DNA Break" → "DNA Single-Strand Resection".
// MRN holds the broken end (its coiled-coil arms rise out of frame). Exo1 arrives, then chews the 5′ strand
// toward the left: released nucleotides fly off, and RPA molecules land one after another behind the front while
// the single strand wraps each of them. The duplex keeps writhing throughout.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [-5, 8, 0], distance: 140, yaw: 0, pitch: 0.04 },
    crowd: { density: 0.3, recede: 0.35, behind: 160, palette: ['#3d6a6e', '#4b5f78', '#405f66', '#566578'] },
  });
  // MRN head at the break (Rad50 A/B, Mre11 D/E, Nbs1 F); two coiled-coil arms rise to a zinc hook.
  const mrn = st.structure('mrn', { asset: 'mrn-dna', chains: ['A', 'B', 'D', 'E', 'F'], color: Color.BLUE_D, colorBy: 'molecule', position: [16, -2, 0], rotation: [0, 0, -0.5] });
  const hook = st.blob('hook', { radius: 22, seed: 4, color: Color.BLUE_D, position: [42, 62, -8], thermal: { amplitude: 2.5, frequency: 0.25 } });
  st.tether('arm-a', { from: { of: mrn, site: { position: [10, 40, 12] } }, to: hook, radius: 9, length: 690, color: Color.BLUE_C });
  st.tether('arm-b', { from: { of: mrn, site: { position: [-12, 40, -10] } }, to: hook, radius: 9, length: 700, color: Color.BLUE_C });
  // 330 bp duplex from off-screen left to the break; strand 2 (5′ at the break) is resected over bp 80–329.
  const dna = st.dna('dna', { basePairs: 330, path: [[-1100, -30, 0], [-700, 10, 20], [-300, -20, 0], [0, 0, 0]],
    segments: [{ from: 80, to: 329, state: 'single', keep: 1, trim: {} }],
    dynamic: { holds: [{ basePair: 329, target: { of: mrn, site: { position: [-8, -18, 0] } } }, { basePair: 0, target: [-100, -6, 6] }],
      writhe: { amplitude: 30, wavelength: 600, period: 4 } } });
  const exo = st.structure('exo1', { asset: 'exo1', chains: ['Z'], color: Color.TEAL, colorBy: 'molecule', position: [-10, 48, 20] });
  const rpaStart = [[-40, 50, 25], [-70, 46, -15], [-95, 52, 20], [-125, 44, -10]];
  const rpa = rpaStart.map((p, i) => st.structure('rpa' + i, { asset: 'rpa', chains: ['A', 'B', 'C'], color: Color.BLUE_B, colorBy: 'molecule', position: p }));
  dna.debris({ key: 'resection', count: 160, color: Color.YELLOW, life: 1.8, speed: 70 });
  st.label('DNA Break', { for: mrn, side: 'down', hold: 3 });
  st.wait(2.5);
  // Exo1 drifts in and settles on the end of the duplex beside MRN.
  st.play([exo.moveTo(dna.front('resection').position)], { duration: 3 });
  st.label('DNA Single-Strand Resection', { for: dna, side: 'down', hold: 6 });
  // Resection: the front runs left. Each RPA drifts in while the front passes its stretch, lands, and only then
  // does the freed single strand wrap it (binding follows arrival).
  const T = 10, marks = [0.12, 0.34, 0.56, 0.78];
  let done = 0;
  marks.forEach((frac, i) => {
    const bp = Math.round(329 - frac * 249) + 14;
    st.play([dna.trim(frac), dna.carry(exo, { key: 'resection', offset: 26 }), rpa[i].moveTo(dna.site({ basePair: bp, groove: 'major', offset: 36 }).position)], { duration: frac * T - done, ease: 'linear' });
    st.play([dna.trim(frac + 0.06), dna.carry(exo, { key: 'resection', offset: 26 }), dna.route(bp - 14, bp + 14, { wrap: rpa[i], radius: 30 })], { duration: 0.06 * T, ease: 'linear' });
    done = (frac + 0.06) * T;
  });
  st.play([dna.trim(1), dna.carry(exo, { key: 'resection', offset: 26 })], { duration: T - done, ease: 'linear' });
  st.wait(2);
});
