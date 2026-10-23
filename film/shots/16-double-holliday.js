// Shot 16 — reference 3:07–3:24 "Double Holliday Junction" → dissolution.
// Wide view: two duplexes cross at two junctions with an eye-shaped loop between them; nucleosome fibres frame the
// shot. Convergent branch migration: the dissolution complexes at the junctions run toward each other while the
// duplexes' material slides through them, so the loop shrinks; the junctions meet and let go, and the duplexes
// drift apart. Everything keeps writhing.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, 0, 0], distance: 420, yaw: 0, pitch: 0.05 },
    crowd: { density: 0.18, recede: 0.55, behind: 600, palette: ['#2f5b66', '#36566b', '#2d4f5c', '#3d5a66'] },
  });
  const pale = { strand1: '#ead7a8', strand2: '#d9bf86', A: '#f0e2b8', C: '#e0c890', G: '#f0e2b8', T: '#e0c890' };
  const fibreColors = { strand1: Color.ORANGE, strand2: Color.GOLD_E, A: Color.GOLD, C: Color.ORANGE, G: Color.GOLD, T: Color.ORANGE, protein: Color.TEAL_D };
  // Framing chromatin (upper right, lower left), swaying.
  st.chromatin('fibre-top', { nucleosomes: 34, linker: 40, arrangement: 'string', colors: fibreColors, representation: 'rope', path: [[-2600, 760, -300], [0, 640, -250], [2600, 820, -300]], dynamic: { writhe: { amplitude: 140, period: 6 } } });
  st.chromatin('fibre-bottom', { nucleosomes: 34, linker: 40, arrangement: 'string', colors: fibreColors, representation: 'rope', path: [[-2600, -820, -200], [0, -660, -250], [2600, -760, -300]], dynamic: { writhe: { amplitude: 140, period: 7 } } });
  // Junction complexes (BLM–TOP3A–RMI): they grip both duplexes at a crossing.
  const j1 = st.structure('junction-1', { asset: 'top3a-rmi1', color: Color.BLUE_B, colorBy: 'molecule', position: [-42, 2, 0] });
  const j2 = st.structure('junction-2', { asset: 'top3a-rmi1', color: Color.PURPLE_B, colorBy: 'molecule', position: [42, -2, 0] });
  // Each duplex's rest shape is its separated course (A arcs above, B below); the junction holds pull both down to the
  // crossings, making the eye between them and the V's outside. Releasing them lets the duplexes part.
  const N = 1500, a1 = 560, a2 = 940;
  const dynA = { step: 10, writhe: { amplitude: 90, wavelength: 900, period: 5 }, holds: [{ basePair: 0, target: [-212, 85, -10] }, { basePair: N - 1, target: [212, 85, -10] }, { basePair: a1, target: j1 }, { basePair: a2, target: j2 }] };
  const dynB = { step: 10, writhe: { amplitude: 90, wavelength: 900, period: 5.5 }, holds: [{ basePair: 0, target: [-212, -85, 10] }, { basePair: N - 1, target: [212, -85, 10] }, { basePair: a1, target: j1 }, { basePair: a2, target: j2 }] };
  const B = st.dna('duplex-b', { basePairs: N, representation: 'rope', colors: pale, path: [[-2480, -450, 100], [0, -470, 0], [2480, -450, 100]], dynamic: dynB });
  const A = st.dna('duplex-a', { basePairs: N, representation: 'rope', colors: pale, path: [[-2480, 450, -100], [0, 470, 0], [2480, 450, -100]], dynamic: { ...dynA, avoid: [B] } });
  st.label('Double Holliday Junction', { for: B, side: 'down', hold: 6 });
  st.wait(2);
  // Convergent branch migration: both junctions run inward; the material between them is reeled out.
  const mid = (a1 + a2) / 2;
  st.play([j1.moveTo([-4, 1, 0]), j2.moveTo([4, -1, 0]), A.slide(a1, mid - 12), A.slide(a2, mid + 12), B.slide(a1, mid - 12), B.slide(a2, mid + 12)], { duration: 11, ease: 'smooth' });
  // Dissolution: the junctions let go; the two duplexes separate.
  // The products part: the junction grips let go and each duplex is drawn back toward its own side.
  st.play([A.free(mid - 12), A.free(mid + 12), B.free(mid - 12), B.free(mid + 12), j1.release({ distance: 300, direction: [-0.3, 1, 0.4] }), j2.release({ distance: 300, direction: [0.3, -1, 0.4] }),
    A.free(0, [-212, 85, -10]), A.free(N - 1, [212, 85, -10]), B.free(0, [-212, -85, 10]), B.free(N - 1, [212, -85, 10]),
    A.hold(0, [-248, 45, -10]), A.hold(N - 1, [248, 45, -10]), B.hold(0, [-248, -45, 10]), B.hold(N - 1, [248, -45, 10])], { duration: 3.5 });
  st.wait(2);
});
