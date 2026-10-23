// Shot 04 — reference 0:22–0:40 "DNA" → "DNA-Cutting Enzyme" → "DNA Break Repair Activation".
// A nucleosome fibre crosses the frame, carrying arm-bearing complexes that sway with it; background fibres drift.
// The cutter searches near the fibre, settles on a linker and cuts: the fibre is two ropes joined end to end,
// and releasing the join lets the broken ends recoil apart. Two MRN heads take the ends; their long coiled-coil
// arms meet at the zinc hook and bridge the gap.
export default scene({ mode: '3d', orbit: false }, s => {
  const st = molecularStage(s, {
    camera: { target: [0, 6, 0], distance: 250, yaw: 0, pitch: 0.08 },
    crowd: { density: 0.22, recede: 0.45, behind: 300, palette: ['#2d3f6a', '#3a3f6e', '#2f4a66', '#4a3a5e'] },
  });
  const colors = { strand1: Color.ORANGE, strand2: Color.RED_C, A: Color.GOLD, C: Color.ORANGE, G: Color.GOLD, T: Color.RED_C, protein: Color.BLUE_C };
  const fibre = { nucleosomes: 7, linker: 45, arrangement: 'string', colors, representation: 'atoms' };
  // Right half first (the left half's end is held to its start until the cut).
  const right = st.chromatin('right', { ...fibre, path: [[0, 420, -60], [160, 160, 0], [450, -10, -20], [1150, 30, 0]],
    dynamic: { holds: [{ at: 0, target: [0, 4, 0] }, { at: 1, target: [100, 4, 0] }], writhe: { amplitude: 55, period: 5 } } });
  const left = st.chromatin('left', { ...fibre, path: [[-1150, -40, 0], [-450, 10, 20], [-160, -150, 0], [0, -420, 60]],
    dynamic: { holds: [{ at: 0, target: [-100, -4, 0] }, { at: 1, target: { dna: right, at: 0 } }], writhe: { amplitude: 55, period: 5 } } });
  // Background fibres (they sway too).
  st.chromatin('far-1', { nucleosomes: 12, linker: 30, arrangement: 'zigzag', colors: { ...colors, protein: Color.BLUE_E }, recede: 0.35, path: [[-1600, -380, -700], [0, -380, -650], [1600, -460, -720]], dynamic: { writhe: { amplitude: 60, period: 7 } } });
  st.chromatin('far-2', { nucleosomes: 12, linker: 30, arrangement: 'zigzag', colors: { ...colors, protein: Color.BLUE_E }, recede: 0.45, path: [[-1600, -60, -1200], [0, -100, -1250], [1600, -200, -1200]], dynamic: { writhe: { amplitude: 60, period: 8 } } });
  // Every element exists from frame zero (no births): riders, their arms and the MRN bridge are created before
  // time first advances, then docked/started in one instantaneous play.
  // Arm-bearing complexes riding the fibre; their flexible arms wave from tip blobs that wander.
  const riders = [[left, 0.25, 1.2], [left, 0.62, -1.0], [right, 0.3, 1.6], [right, 0.7, -0.6]];
  const kit_offset = (p, ang, d) => [p[0] + 0.3 * d, p[1] + Math.cos(ang) * d, p[2] + Math.sin(ang) * d];
  const starts = [];
  riders.forEach(([fib, at, ang], i) => {
    const p = kit_offset(fib.pointAt(at), ang, 7.5);
    const body = st.structure('complex-' + i, { asset: 'mrn-dna', chains: ['D', 'E'], color: Color.BLUE_B, colorBy: 'molecule', position: p });
    const tip = st.blob('tip-' + i, { radius: 14, seed: 3 + i, color: Color.BLUE_B, position: kit_offset(fib.pointAt(at), ang, 32) });
    st.tether('arm-' + i, { from: body, to: tip, radius: 7, length: 420, color: Color.BLUE_B });
    starts.push(body.dock(fib, { site: { at, radius: 75, angle: ang } }), tip.wander({ amplitude: 60 }));
  });
  // MRN repair complex at the cut site: two heads whose coiled-coil arms meet at a zinc hook.
  const joint0 = left.pointAt(1);
  const mrnL = st.structure('mrn-l', { asset: 'mrn-dna', chains: ['A', 'B', 'D', 'E', 'F'], color: Color.BLUE_C, colorBy: 'molecule', position: [joint0[0] - 34, joint0[1] - 26, joint0[2] + 22] });
  const mrnR = st.structure('mrn-r', { asset: 'mrn-dna', chains: ['A', 'B', 'D', 'E', 'F'], color: Color.BLUE_C, colorBy: 'molecule', position: [joint0[0] + 34, joint0[1] + 20, joint0[2] + 22] });
  const hook = st.blob('hook', { radius: 18, seed: 9, color: Color.BLUE_C, position: [joint0[0] + 4, joint0[1] + 14, joint0[2] + 34] });
  st.tether('bridge-l', { from: mrnL, to: hook, radius: 8, length: 640, color: Color.BLUE_C });
  st.tether('bridge-r', { from: mrnR, to: hook, radius: 8, length: 640, color: Color.BLUE_C });
  st.play(starts, { duration: 0 });
  st.label('DNA', { for: right, side: 'up', hold: 3.5 });
  st.wait(3.5);
  // The cutter searches near the fibre (changes direction and orientation), then settles on the linker at the joint.
  const joint = left.pointAt(1);
  const cas9 = st.structure('cas9', { asset: 'cas9', chains: ['A', 'B'], color: Color.GREEN_C, colorBy: 'molecule', position: [joint[0] + 18, joint[1] + 55, joint[2] + 25] });
  st.label('DNA-Cutting Enzyme', { for: cas9, side: 'up', hold: 5 });
  st.play([cas9.moveTo([joint[0] - 14, joint[1] + 26, joint[2] + 12], { drift: 30, bend: 0.4 })], { duration: 2.2 });
  st.play([cas9.moveTo([joint[0] + 10, joint[1] + 16, joint[2] - 4], { drift: 20, bend: 0.5 })], { duration: 1.6 });
  // While the cutter settles, the MRN heads close in on either side of the site and grip the DNA there.
  st.play([cas9.moveTo([joint[0] + 1, joint[1] + 9, joint[2] + 3], { drift: 6 }), mrnL.moveTo([joint[0] - 6, joint[1] - 5, joint[2] + 3]), mrnR.moveTo([joint[0] + 6, joint[1] + 5, joint[2] + 3])], { duration: 1.4 });
  st.play([left.hold(1, mrnL), right.hold(0, mrnR)], { duration: 0.8 });
  // Cut: the join lets go; both ends recoil toward their own rest shapes while the cutter leaves. Each MRN head
  // takes a broken end and travels with it, so the bridge between them stays connected through the separation.
  // Where the heads carry the ends (the ends follow the heads once held).
  const endL = [joint[0] - 8, joint[1] - 30, joint[2] + 6], endR = [joint[0] + 8, joint[1] + 32, joint[2] - 4];
  st.play([left.free(1, { dna: right, at: 0 }), right.free(0, [0, 4, 0]), cas9.release({ distance: 260, direction: [-0.6, 1, 0.7] }), mrnL.moveTo([endL[0] - 4, endL[1] - 10, endL[2] + 6]), mrnR.moveTo([endR[0] + 4, endR[1] + 10, endR[2] + 6])], { duration: 1.6 });
  st.play([hook.moveTo([(endL[0] + endR[0]) / 2 + 10, (endL[1] + endR[1]) / 2 + 4, (endL[2] + endR[2]) / 2 + 26])], { duration: 2 });
  st.label('DNA Break Repair Activation', { for: hook, side: 'up', hold: 4 });
  st.wait(3.5);
});
