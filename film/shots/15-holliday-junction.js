// Shot 15 — reference 2:45–3:07 "Holliday Junction".
// A four-way junction (two duplexes exchanging strands) held by the dissolvasome: BLM helicase (violet), TOP3A
// (teal) and RMI (magenta) sit on the crossing. The core wanders and turns; the four arms are independent ropes
// anchored at the core, so they swing and writhe separately while the proteins jitter. The camera pushes in.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, 0, 0], distance: 70, yaw: 0.25, pitch: 0.2 },
    crowd: { density: 0.3, recede: 0.4, behind: 160, palette: ['#1f3f66', '#24497a', '#1d3a5c', '#2a4f80'] },
  });
  const colors = { strand1: Color.GOLD, strand2: Color.YELLOW, A: Color.PINK, C: Color.BLUE_B, G: Color.PURPLE_B, T: Color.TEAL_B };
  // An invisible core carries the crossing; the dissolvasome rides it.
  const core = st.blob('core', { radius: 6, seed: 1, color: Color.GOLD, opacity: 0 });
  const hj = st.junctionArms('hj', { holder: core, basePairs: 80, colors, dynamic: { writhe: { amplitude: 30, wavelength: 270, period: 3.5 } } });
  const blm = st.structure('blm', { asset: 'blm', chains: ['A'], color: Color.PURPLE_C, colorBy: 'molecule', position: [-3.6, 1.2, -4.2] });
  const top3a = st.structure('top3a', { asset: 'top3a-rmi1', chains: ['A'], color: Color.TEAL_C, colorBy: 'molecule', position: [2.2, 4.4, -4.6] });
  const rmi = st.structure('rmi', { asset: 'top3a-rmi1', chains: ['B'], color: Color.MAROON_B, colorBy: 'molecule', position: [1.4, -3.8, -4.2] });
  st.play([blm.attachTo(core), top3a.attachTo(core), rmi.attachTo(core)], { duration: 0 });
  st.label('Holliday Junction', { for: hj.arms[2], side: 'down', hold: 7 });
  // The core turns slowly and wanders; arms swing after it; the camera pushes in to the crossing.
  st.play([core.wander({ amplitude: 25, turn: 0.35 }), s.camera.path([{ target: [0, 0, 0], yaw: 0.25, pitch: 0.2, distance: 70, height: 25 }, { target: [0, 0, 0], yaw: 0.05, pitch: 0.12, distance: 46, height: 16.6 }])], { duration: 10 });
  st.play([core.wander({ amplitude: 18, turn: 0.3 }), s.camera.path([{ target: [0, 0, 0], yaw: 0.05, pitch: 0.12, distance: 46, height: 16.6 }, { target: [1, 1, 0], yaw: -0.1, pitch: 0.06, distance: 36, height: 13 }])], { duration: 8 });
});
