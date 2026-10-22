// Engine-rendered style exemplar: a protein settling onto the major groove of DNA.
export default scene({ mode: '3d' }, s => {
  const st = molecularStage(s, { scale: 0.1, camera: { distance: 18, yaw: -0.35, pitch: 0.2 } });
  const dna = st.dna('dna', { path: [[-150, 0, 0], [150, 0, 0]], basePairs: 88 });
  const protein = st.blob('protein', { radius: 30, seed: 11, color: Color.TEAL, position: [2, 9, 4] });
  st.play([protein.dock(dna, { site: { basePair: 44, groove: 'major' } })], { duration: 2.5 });
  st.wait(1);
});
