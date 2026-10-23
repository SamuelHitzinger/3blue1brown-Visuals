// Shot 11 — reference 1:45–2:11 "Unwind Homologous DNA" → "Search For Homologous Sequence" → "Sequence Match".
// Nucleotide-level close-up inside the RAD51 filament (purple, out of focus around the action). The homologous duplex
// unwinds locally; the invading single strand (pink) tests it: a few bases at a time swing in to pair and back out
// (unsuccessful tries), then a matching stretch zips in and stays — the displaced strand bows out as a D-loop.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, 2, 0], distance: 34, yaw: 0.2, pitch: 0.18 },
    crowd: false,
  });
  const colors = { strand1: Color.GOLD, strand2: Color.ORANGE, invader: Color.PINK, A: Color.PURPLE_B, C: Color.BLUE_B, G: Color.GREEN_B, T: Color.TEAL_B };
  // Homologous duplex: bp 22–58 are where the invader can pair (the invader starts 40 Å off-axis along its own path).
  const dna = st.dna('dna', { basePairs: 80, path: [[-135, 0, 0], [135, 0, 0]], colors,
    segments: [{ from: 18, to: 62, state: 'open', separation: 16, progress: 'unwind' }],
    invasion: { from: 22, to: 58, flank5: 8, flank3: 8, loop: 26, loopDirection: [0, 1, 0.4], path: [[-110, 46, 24], [110, 46, 24]] },
    progress: { unwind: 0, invasion: 0 } });
  // RAD51 filament around the invading strand, soft in the background.
  st.filament('rad51', { instanced: true, subunit: { asset: 'rad51-filament', chains: ['A'] }, count: 22, rise: 15.9, twist: 56.8, radius: 24,
    axis: [[-175, 70, 60], [175, 70, 60]], color: Color.PURPLE_B, recede: 0.35 });
  st.label('Unwind Homologous DNA', { for: dna, side: 'down', hold: 3 });
  st.play([dna.progress({ unwind: 1 })], { duration: 3.5 });
  st.label('Search For Homologous Sequence', { for: dna, side: 'down', hold: 8 });
  // Tests: the zipper front advances a few bases and retreats (no match), several times, then commits.
  for (const [to, back, dur] of [[0.18, 0.04, 1.6], [0.26, 0.08, 1.8], [0.14, 0.02, 1.4], [0.3, 0.1, 1.8]]) {
    st.play([dna.progress({ invasion: to })], { duration: dur * 0.55, ease: 'smooth' });
    st.play([dna.progress({ invasion: back })], { duration: dur * 0.45, ease: 'smooth' });
  }
  st.label('Sequence Match', { for: dna, side: 'down', hold: 4 });
  st.play([dna.progress({ invasion: 1 })], { duration: 4, ease: 'smooth' });
  st.wait(2.5);
});
