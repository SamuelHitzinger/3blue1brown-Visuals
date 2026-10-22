// Engine-rendered style exemplar: atomic DNA opening inside a crowded, fogged volume.
export default scene({ mode: '3d' }, s => {
  const st = molecularStage(s, { scale: 0.1, camera: { distance: 22, yaw: 0.25, pitch: 0.12 } });
  const dna = st.dna('dna', { path: [[-160, -14, 10], [-50, 12, -15], [60, -8, 8], [170, 10, -6]], basePairs: 96, segments: [{ from: 42, to: 56, state: 'open' }] });
  st.play([dna.open(1)], { duration: 2 });
  st.wait(1);
});
