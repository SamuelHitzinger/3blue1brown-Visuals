// Recipe: a title over drifting chromatin (nucleosome strings in dark haze).
// Patterns shown: st.chromatin at three depths with dynamic writhe (recede = haze), fibre length computed to fill
// its path, a slow camera drift with st.camera.focus, a screen-space title that fades in, holds and fades out,
// and continuous motion from frame zero (nothing is born or removed mid-shot).
// Units: positions and the camera (target, distance) are world units (nm); paths in Å; times in seconds.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, 0, 0], distance: 260, yaw: 0, pitch: 0.06 },
    crowd: { density: 0.12, recede: 0.55, behind: 400, palette: ['#22325a', '#2a3360', '#1f3a58'] },
  });
  const colors = { strand1: Color.ORANGE, strand2: Color.RED_C, A: Color.GOLD, C: Color.ORANGE, G: Color.GOLD, T: Color.RED_C, protein: Color.BLUE_C };
  // A fibre is nucleosomes × spacing long and follows its path from the first point: size it to fill the path.
  // Atom budgets: a generated molecule may hold 400,000 atoms; distant fibres use representation 'rope' (cheap).
  const length = pts => pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
  const fibre = (id, arrangement, linker, path, extra) => {
    const spacing = arrangement === 'string' ? 70 + 1.86 * linker : 40 + 1.18 * linker;
    return st.chromatin(id, { nucleosomes: Math.ceil(length(path) / spacing), linker, arrangement, colors, path, ...extra });
  };
  fibre('fibre-near', 'string', 40, [[-1100, -120, 40], [-300, -60, 80], [400, -150, 30], [1100, -40, 60]], { dynamic: { writhe: { amplitude: 60, period: 6 } } });
  fibre('fibre-mid', 'zigzag', 35, [[-1300, 260, -400], [0, 320, -360], [1300, 220, -420]], { colors: { ...colors, protein: Color.BLUE_D }, representation: 'rope', recede: 0.3, dynamic: { writhe: { amplitude: 50, period: 7 } } });
  fibre('fibre-far', 'zigzag', 30, [[-1700, -320, -1000], [0, -260, -1050], [1700, -360, -980]], { colors: { ...colors, protein: Color.BLUE_E }, representation: 'rope', recede: 0.5, dynamic: { writhe: { amplitude: 40, period: 8 } } });
  const title = s.text('title', { text: 'DNA Break Repair', space: 'screen', position: [0, 20], fontSize: 60, opacity: 0 });
  // The camera drifts slowly (a few tens of Å) for the whole shot while the title fades in, holds, and fades out.
  s.parallel(
    () => st.play(st.camera.focus([40, 10, 0], { distance: 240, yaw: 0.05, pitch: 0.06 }), { duration: 6, ease: 'linear' }),
    // s.mark names moments, so shot.json can bind target events to them and stay right when the timing changes.
    () => { st.wait(0.8); st.play(title.fadeIn(), { duration: 0.8 }); s.mark('title-shown'); st.wait(2.6); s.mark('title-hiding'); st.play(title.fadeOut(), { duration: 0.8 }); st.wait(1); },
  );
});
