// Engine-rendered style exemplar: a helical protein filament growing subunit by subunit along DNA.
export default scene({ mode: '3d' }, s => {
  const st = molecularStage(s, { scale: 0.1, camera: { distance: 24, yaw: 0.45, pitch: 0.18 } });
  const fil = st.filament('filament', { subunit: { blob: { radius: 18 } }, count: 18, rise: 16, twist: 58, radius: 22, axis: [[-150, 0, 0], [150, 0, 0]], assembled: 4, palette: [Color.PURPLE] });
  st.play([fil.assemble(14)], { duration: 3, ease: 'linear' });
  st.wait(1);
});
