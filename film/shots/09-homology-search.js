// Shot 09 — reference 1:30–1:44 "Homologous DNA" / "Single-Strand DNA".
// The RAD51 nucleoprotein filament lies across the frame; a homologous duplex hangs over it as a loop, rises into
// an arch across the filament, folds down and wraps it in lobes that hand off along its length (sampling).
// Camera locked (the reference holds the filament steady while the donor reshapes).
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, -2, 0], distance: 80, yaw: 0, pitch: 0.06 },
    crowd: { density: 0.32, recede: 0.3, behind: 140, palette: ['#3f6a70', '#4a5f7a', '#3d6066', '#58687a'] },
  });
  // Single strand (207 nt ≈ 700 Å) inside the filament; it barely writhes (the filament is stiff).
  const ss = st.dna('ssdna', { basePairs: 207, segments: [{ from: 0, to: 206, state: 'single', keep: 1 }], path: [[-350, 0, 0], [350, 0, 0]],
    colors: { strand1: Color.PINK, A: Color.PINK, C: Color.MAROON_B, G: Color.PINK, T: Color.MAROON_B },
    dynamic: { stiffness: 0.9, writhe: { amplitude: 6, wavelength: 700, period: 7 } } });
  const fil = st.filament('rad51', { on: ss, from: 0, to: 206, subunit: { asset: 'rad51-filament', chains: ['A'] }, subunitRadius: 38,
    count: 45, rise: 15.9, twist: 56.8, radius: 24, color: Color.PURPLE_B });
  // Homologous duplex (330 bp ≈ 1115 Å), ends held off-screen above; it hangs below the filament as a loop.
  const donor = st.dna('donor', { basePairs: 330, path: [[-300, 330, -40], [-230, 60, 50], [-120, -105, 90], [40, -125, 90], [190, -80, 50], [270, 120, 0], [320, 340, -40]],
    dynamic: { avoid: [fil], holds: [{ basePair: 0, target: [-30, 34, -4] }, { basePair: 329, target: [32, 34, -4] }],
      writhe: { amplitude: 45, wavelength: 700, period: 4.5 } } });
  st.label('Homologous DNA', { for: donor, side: 'up', hold: 4 });
  st.wait(2.5);
  // Arch: the middle of the donor is laid over the top-front of the filament.
  st.play([donor.route(140, 190, { along: ss, from: 80, to: 130, radius: 62, turns: 0, phase: 1.1 })], { duration: 3 });
  st.label('Single-Strand DNA', { for: fil, side: 'down', hold: 3 });
  st.wait(1);
  // Fold down into lobes: the arch lets go while two stretches wrap the filament at different places.
  st.play([donor.unroute(140), donor.route(95, 135, { along: ss, from: 40, to: 75, radius: 62, turns: 0.7, phase: 0.6 }),
    donor.route(205, 245, { along: ss, from: 130, to: 165, radius: 62, turns: -0.7, phase: 2.4 })], { duration: 3.5 });
  st.wait(1);
  // Sampling: one contact releases while a neighbouring stretch takes over further along.
  st.play([donor.unroute(95), donor.route(150, 185, { along: ss, from: 85, to: 120, radius: 62, turns: 0.6, phase: 1.4 })], { duration: 3 });
  st.wait(2);
});
