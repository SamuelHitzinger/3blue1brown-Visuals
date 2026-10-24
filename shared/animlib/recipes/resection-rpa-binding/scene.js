// Recipe: close-up of resection — Exo1 rides the front removing one strand, RPA binds the exposed single strand.
// Patterns shown: dynamic DNA with a trimmed single-stranded segment (front runs from the broken end), the enzyme
// carried at the front (dna.carry), RPA docked in binding mode behind the front (the protein sits as in its
// deposited complex and the bound stretch becomes the experimental strand), concurrent lanes with s.parallel.
// Rules this follows: bind only where the strand is already single (dock after the front passes the footprint);
// footprints (25 nt + 4 lead-out each side) keep ≥ 6 free nucleotides between them; one strand end free (binding
// extends the bound stretch ~6 nm per RPA, so a strand held at both ends would overstretch); dynamic.step 1.
// Units (the usual trap): positions, hold targets and the camera are world units (nm); paths and sites are Å.
// Times in seconds; base pairs 0-based.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [-2, 1, 0], distance: 60, yaw: 0, pitch: 0.05 },
    crowd: { density: 0.25, recede: 0.4, behind: 80, palette: ['#3d6a6e', '#4b5f78', '#405f66'] },
  });
  // 160 bp: a duplex on the left, strand 2 resected over bp 40–159 starting at the broken end (bp 159).
  const dna = st.dna('dna', { basePairs: 160, path: [[-270, 0, 0], [0, 8, 0], [270, -4, 0]],
    segments: [{ from: 40, to: 159, state: 'single', keep: 1, trim: {} }],
    dynamic: { flexibility: 'single', step: 1, holds: [{ basePair: 0, target: [-27, 0, 0] }], writhe: { amplitude: 14, wavelength: 300, period: 4 } } });
  const exo = st.structure('exo1', { asset: 'exo1', chains: ['Z'], color: Color.TEAL, colorBy: 'molecule', position: [30, 6, 2], rotation: [0, 0, 0.2], thermal: { amplitude: 0.5, rotation: 0.015 } });
  const rpa = [[19, 6, 3], [3.5, 6.5, -2.5]].map((p, i) => st.structure('rpa' + i, { asset: 'rpa', chains: ['A', 'B', 'C'], color: Color.BLUE_B, colorBy: 'molecule', position: p }));
  dna.debris({ key: 'resection', count: 120, color: Color.YELLOW, life: 1.6, speed: 60 });
  st.label('Exo1', { for: exo, side: 'up', hold: 3 });
  // Exo1 settles on the broken end, then the front runs left for 8 s while RPAs bind behind it. (Alternative:
  // dna.carry(exo, { key, register: { chains: ['A', 'B'] } }) seats Exo1 by its deposited duplex — a truer grip,
  // but its atoms overlap the generated duplex by ~0.4 nm.)
  // Exo1 rides the front on a fixed side, 46 Å out (its surface touches the duplex end without clashing); the carry
  // itself brings it in over the first 1.5 s (settle) while the front is still at the broken end.
  const exoCarry = { key: 'resection', side: [0, 1, -0.1], offset: 46.5 };
  st.play(dna.carry(exo, { ...exoCarry, settle: 1.5 }), { duration: 1.5 });
  const T = 8;
  s.mark('resection-start');
  s.parallel(
    () => { st.play(dna.trim(1), { duration: T, ease: 'linear' }); s.mark('resection-end'); },
    // Exo1 stays carried after the cut stops, so it follows the strand while the second RPA reshapes it.
    () => st.play(dna.carry(exo, exoCarry), { duration: 0.74 * T + 3.5 + 1.5, ease: 'linear' }),
    // standoff 0: the protein approaches straight onto the strand instead of swinging out along the site normal.
    // RPA 0 centred on bp 140 (footprint with lead-outs 124–156): the front passes bp 124 at ~29% of the run.
    () => { st.wait(0.32 * T); st.play(rpa[0].dock(dna, { site: { basePair: 140 }, binding: { chain: 'K', strand: 1 }, standoff: 0 }), { duration: 3.5 }); s.mark('rpa-a-docked'); st.label('RPA', { for: rpa[0], side: 'up', hold: 2.5 }); },
    // RPA 1 centred on bp 90 (74–106, 17 free nucleotides from RPA 0 — the hard minimum is 6, but neighbours that
    // close strain the strand when the second one grips): the front passes bp 74 at ~71% of the run.
    () => { st.wait(0.74 * T); st.play(rpa[1].dock(dna, { site: { basePair: 90 }, binding: { chain: 'K', strand: 1 }, standoff: 0 }), { duration: 3.5 }); s.mark('rpa-b-docked'); st.wait(1.5); },
  );
});
