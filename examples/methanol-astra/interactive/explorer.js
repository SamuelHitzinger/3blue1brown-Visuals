// Native exploratory companion; the generated 120-second film is unchanged.
// Coordinates, color identities and vector helper pattern derive from generated/s01.js.
export default scene({ mode: '3d', orbit: true, end: 'hold', background: Color.BLACK }, s => {
  const molecule = s.select('molecule', {
    label: 'Molecule', default: 'methanol',
    options: ['methanol', 'oxygen', 'carbon dioxide', 'water'],
  });
  const labels = s.toggle('labels', { label: 'Atom labels', default: true });
  const representation = s.select('representation', {
    label: 'Representation', default: 'ball-and-stick',
    options: ['ball-and-stick', 'space-filling'],
  });
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const mul = (a, k) => a.map(x => x * k);
  const norm = a => mul(a, 1 / Math.hypot(...a));
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];

  // Film's methanol geometry, in the same model units.
  const methanol = [
    ['C1', [-.0503, .6685, 0]], ['O1', [-.0503, -.7585, 0]],
    ['H1', [-1.0807, 1.0417, 0]], ['H2', [.465, 1.0417, .8924]],
    ['H3', [.465, 1.0417, -.8924]], ['H4', [.8544, -1.0677, 0]],
  ];
  // Derive symmetric water coordinates from the angle, instead of rounding its arms.
  const halfWaterAngle = 104.5 * Math.PI / 360;
  const waterX = .96 * Math.sin(halfWaterAngle);
  const waterY = .96 * Math.cos(halfWaterAngle);
  const models = {
    methanol: { atoms: methanol, formula: '\\mathrm{CH_3OH}',
      bonds: [['C1','O1',1], ['C1','H1',1], ['C1','H2',1], ['C1','H3',1], ['O1','H4',1]] },
    oxygen: { atoms: [['O1',[-.6,0,0]], ['O2',[.6,0,0]]], formula: '\\mathrm{O_2}',
      bonds: [['O1','O2',2]] },
    'carbon dioxide': { atoms: [['C1',[0,0,0]], ['O1',[-1.16,0,0]], ['O2',[1.16,0,0]]],
      formula: '\\mathrm{CO_2}', bonds: [['C1','O1',2], ['C1','O2',2]] },
    water: { atoms: [['O1',[0,0,0]], ['H1',[-waterX,waterY,0]], ['H2',[waterX,waterY,0]]],
      formula: '\\mathrm{H_2O}', bonds: [['O1','H1',1], ['O1','H2',1]] },
  };
  const model = models[molecule];
  const positions = Object.fromEntries(model.atoms);
  const filling = representation === 'space-filling';
  const radii = filling ? { C: .85, O: .76, H: .60 } : { C: .43, O: .41, H: .27 };
  const colors = { C: Color.BLUE, O: Color.RED, H: Color.WHITE };

  s.play(s.camera.animate({ target: [0,0,0], height: 5.5, distance: 20,
    yaw: .55, pitch: .12, perspective: 1 }), { duration: 0 });

  if (!filling) {
    model.bonds.forEach(([a, b, order]) => {
      const u = norm(sub(positions[b], positions[a]));
      const side = norm(cross(u, Math.abs(u[2]) < .9 ? [0,0,1] : [0,1,0]));
      for (let strand = 0; strand < order; strand++) {
        const offset = order === 2 ? (strand === 0 ? -.11 : .11) : 0;
        const sideways = mul(side, offset);
        // The parallel rod axis meets each sphere's surface at this offset.
        const from = add(add(positions[a], sideways), mul(u, Math.sqrt(radii[a[0]]**2 - offset**2)));
        const to = add(add(positions[b], sideways), mul(u, -Math.sqrt(radii[b[0]]**2 - offset**2)));
        s.line3D('bond-' + a + '-' + b + '-' + strand, {
          points: [from, to], stroke: Color.GREY_B, strokeWidth: order === 2 ? .08 : .12,
        });
      }
    });
  }
  model.atoms.forEach(([id, position]) => {
    const element = id[0], radius = radii[element];
    s.sphere('atom-' + id, { position, radius, fill: colors[element], stroke: Color.NONE });
    if (labels) s.latex('label-' + id, {
      tex: '\\mathrm{' + element + '}', position,
      fontSize: element === 'H' && !filling ? .24 : .30,
      fill: element === 'H' ? Color.GREY_D : Color.GREY_E, stroke: Color.NONE,
      billboard: true, billboardOffset: [0,0,radius + .025],
    });
  });
  // Native glyph-contour left extents at 34 px, measured by layoutLatexGeometry.
  // Anchor to the canvas corner, then inset the actual ink by 24 px at every aspect.
  const formulaLeftExtent = { methanol: 56.5182, oxygen: 18.7442,
    'carbon dioxide': 31.0182, water: 32.5482 }[molecule];
  s.latex('molecule-formula', { tex: model.formula,
    position: [24 + formulaLeftExtent, -39, 0], viewportOffset: [-.5,.5],
    space: 'screen', fontSize: 34, fill: Color.WHITE, stroke: Color.NONE });
  s.latex('model-note', { tex: filling ? '\\text{schematic radii}' : '\\text{schematic model}',
    position: [24 + (filling ? 54.995 : 60.1545), -70, 0], viewportOffset: [-.5,.5],
    space: 'screen', fontSize: 17, fill: Color.GREY_B, stroke: Color.NONE });
  s.wait(1);
});
