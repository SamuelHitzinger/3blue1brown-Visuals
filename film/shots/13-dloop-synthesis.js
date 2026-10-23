// Shot 13 — reference 2:11–2:29 "DNA Break" → "DNA Replication".
// Close-up of the D-loop: the invading strand (pale) is paired inside the homologous duplex, whose displaced strand
// arches above as an open bubble with RAD51 still on it. Pol δ on its PCNA clamp sits on the invading strand's
// 3′ end and copies the template: free nucleotides drift in and vanish into the growing strand, and the polymerase
// advances with the front (its orientation following the DNA), while everything jitters.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [-2, 4, 0], distance: 46, yaw: 0.12, pitch: 0.1 },
    crowd: { density: 0.25, recede: 0.45, behind: 120, palette: ['#3a4a3a', '#4a4a3a', '#3a4a4a', '#4a3f3a'] },
  });
  const colors = { strand1: Color.GOLD, strand2: Color.ORANGE, invader: '#d7e6f2', A: Color.PURPLE_B, C: Color.BLUE_B, G: Color.PINK, T: Color.TEAL_B };
  // Donor duplex across the frame; bp 30–94 are invaded; the invader's 3′-most 40 nt are synthesized during the shot.
  const dloop = st.dna('dloop', { basePairs: 124, path: [[-209, -20, 0], [209, -20, 0]], colors,
    invasion: { from: 30, to: 94, flank5: 26, loop: 110, loopDirection: [0, 1, -0.35], path: [[-330, -140, 40], [-215, -36, 10]], fill: { basePairs: 40 } },
    progress: { invasion: 1, synthesis: 0 } });
  // RAD51 left on the displaced strand (top right), Pol δ + PCNA at the invading 3′ end.
  st.structure('rad51', { asset: 'rad51-crystal', chains: ['A', 'B', 'C'], color: Color.PURPLE, colorBy: 'molecule', position: [12, 16, -10] });
  const pol = st.structure('pol', { asset: 'pol-delta', chains: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], colorBy: 'chain',
    chainColors: { A: Color.TEAL, B: Color.BLUE_C, C: Color.BLUE_D, D: Color.TEAL_E, E: Color.TEAL_B, F: Color.TEAL_B, G: Color.TEAL_B }, position: [-12, -26, 8] });
  dloop.debris({ key: 'synthesis', incoming: true, count: 40, color: Color.ORANGE, life: 1.4, speed: 90 });
  st.label('DNA Break', { for: dloop, side: 'up', hold: 3 });
  st.play([pol.moveTo([dloop.front('synthesis').position[0], dloop.front('synthesis').position[1] - 2.6, dloop.front('synthesis').position[2] + 4.2])], { duration: 2.5 });
  st.label('DNA Replication', { for: pol, side: 'down', hold: 8 });
  st.play([dloop.fill(1), dloop.carry(pol, { key: 'synthesis', offset: 48, side: [0, -0.55, 1] }), s.camera.path([{ target: [-2, 4, 0], yaw: 0.12, pitch: 0.1, distance: 46, height: 16.6 }, { target: [4, 3, 0], yaw: 0.05, pitch: 0.08, distance: 44, height: 15.8 }])], { duration: 12, ease: 'linear' });
  st.wait(2);
});
