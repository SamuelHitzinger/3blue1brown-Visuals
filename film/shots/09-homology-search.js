// Shot 09 — reference 1:30–1:44 "Homologous DNA" / "Single-Strand DNA".
// The RAD51 nucleoprotein filament lies across the frame; a homologous duplex hangs over it as a loop, rises into
// an arch across the filament, folds down and wraps it in lobes that hand off along its length (sampling).
// Camera locked (the reference holds the filament steady while the donor reshapes).
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, -4, 0], distance: 88, yaw: 0, pitch: 0.06 },
    crowd: { density: 0.32, recede: 0.3, behind: 140, palette: ['#3f6a70', '#4a5f7a', '#3d6066', '#58687a'] },
  });
  // Single strand inside the filament, stretched 1.5× by RAD51 (138 nt: 466 Å at rest, ≈700 Å bound); it barely
  // writhes (the filament is stiff). Filament rise 10.6 Å in rest coordinates = 15.9 Å once stretched: 3 nt/protomer.
  const ss = st.dna('ssdna', { basePairs: 138, segments: [{ from: 0, to: 137, state: 'single', keep: 1 }], path: [[-233, 0, 0], [233, 0, 0]],
    colors: { strand1: Color.PINK, A: Color.PINK, C: Color.MAROON_B, G: Color.PINK, T: Color.MAROON_B },
    dynamic: { stiffness: 0.9, writhe: { amplitude: 6, wavelength: 700, period: 7 }, holds: [{ basePair: 0, target: [-35, 0, 0] }, { basePair: 137, target: [35, 0, 0] }] } });
  const fil = st.filament('rad51', { on: ss, from: 0, to: 137, subunit: { asset: 'rad51-filament', chains: ['A'] }, subunitRadius: 38,
    count: 44, rise: 10.6, twist: 56.8, radius: 24, color: Color.PURPLE_B });
  // Homologous duplex (330 bp ≈ 1115 Å), ends held off-screen above; it hangs below the filament as a loop.
  const donor = st.dna('donor', { basePairs: 330, path: [[-250, 210, 90], [-230, 60, 100], [-120, -105, 100], [40, -125, 100], [190, -80, 100], [270, 60, 100], [260, 210, 90]],
    dynamic: { avoid: [fil], holds: [{ basePair: 0, target: [-33, 18, 9] }, { basePair: 329, target: [34, 18, 9] }],
      writhe: { amplitude: 45, wavelength: 700, period: 4.5 } } });
  st.play([ss.stretch(0, 137, 1.5)], { duration: 0 });
  st.label('Homologous DNA', { for: donor, side: 'up', hold: 4 });
  st.wait(2.5);
  // Contacts never share material: each stretch of the donor is free on both sides (no node pulled two ways).
  // Arch: 60 bp of the donor lie over the top-front of the filament.
  st.play([donor.route(145, 200, { along: ss, from: 54, to: 82, radius: 62, turns: 0, phase: 1.1 })], { duration: 3 });
  st.label('Single-Strand DNA', { for: fil, side: 'down', hold: 3 });
  st.wait(1);
  // Fold down into lobes: the arch lets go while two stretches (60 bp each) wrap half a turn at different places.
  st.play([donor.unroute(145), donor.route(75, 135, { along: ss, from: 18, to: 50, radius: 62, turns: 0.5, phase: 0.8 }),
    donor.route(210, 270, { along: ss, from: 88, to: 120, radius: 62, turns: -0.5, phase: 4.0 })], { duration: 3.5 });
  st.wait(1);
  // Sampling: the left contact releases while the stretch between the lobes takes hold further along the filament.
  st.play([donor.unroute(75), donor.route(145, 192, { along: ss, from: 56, to: 82, radius: 62, turns: 0.45, phase: 1.4 })], { duration: 3 });
  st.wait(2);
});
