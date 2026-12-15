export default function author(a) {
  const entry = a.reactants();
  const temporary = [];
  const keepTemporary = h => (temporary.push(h), h);
  const lab = (id, tex, p, size = .36, color = a.C.ink) =>
    keepTemporary(a.label('s02-' + id, tex, p, size, color, 0));
  const line = (id, p, q, color = a.C.muted, radius = .018) =>
    keepTemporary(a.bond('s02-' + id, p, q, 0, color, radius));
  const show = hs => hs.map(h => h.animate({ opacity: 1 }));
  const hide = hs => hs.map(h => h.animate({ opacity: 0 }));

  // Translate each molecular group rigidly. In particular, keep BOTH O2 rods.
  function translated(centers) {
    const p = { ...a.methanol(1, centers[0]).positions,
      ...a.methanol(2, centers[1]).positions };
    for (let j = 0; j < 3; j++) {
      p['O' + (3 + j * 2)] = a.add(centers[j + 2], [-.6, 0, 0]);
      p['O' + (4 + j * 2)] = a.add(centers[j + 2], [.6, 0, 0]);
    }
    return { positions: p, bonds: entry.bonds };
  }
  function inventoryActions(layout) {
    const p = layout.positions;
    const actions = a.moveAtoms(layout);
    entry.bonds.forEach(([u, v], i) => {
      if (i < 10) actions.push(a.get('r-bond-' + i).morphTo(a.rod(p[u], p[v])));
      else {
        actions.push(a.get('r-bond-' + i).morphTo(a.rod(a.add(p[u], [0, -.075, 0]), a.add(p[v], [0, -.075, 0]), .045)));
        actions.push(a.get('r-double-' + i).morphTo(a.rod(a.add(p[u], [0, .075, 0]), a.add(p[v], [0, .075, 0]), .045)));
      }
    });
    return actions;
  }

  // The first frame is exactly the accepted predecessor; no t=0 rewrites.
  a.until(.3);
  a.play(hide(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)), .7);
  const contact = lab('contact', '\\text{Contact alone is not enough}', [0, 4.15, 0], .42);
  const vapor = lab('vapor', '\\text{Methanol vapor + oxygen}', [0, 3.6, 0], .32, a.C.muted);
  const close = translated([[-2.6, 1.8, 0], [-2.6, -1.8, 0], [-.35, 2.65, 0], [2, .1, 1], [-.35, -2.5, 0]]);
  a.play([...inventoryActions(close), ...show([contact, vapor])], 2);
  const apart = translated([[-3.2, 1.8, 0], [-3.2, -1.8, 0], [.4, 2.65, 0], [2.3, .1, 1], [.4, -2.5, 0]]);
  a.play(inventoryActions(apart), 1);
  a.until(5);

  // Keep the real molecular inventory in the same world below the energy model.
  const lower = translated([[-6.6, -2.75, 0], [-3.3, -2.75, .3], [.5, -3, 0], [3.5, -3, 1], [6.5, -3, 0]]);
  a.play([...inventoryActions(lower), ...hide([contact, vapor])], 2);
  const curveY = x => .65 + 2.65 * Math.exp(-Math.pow((x + .35) / 1.65, 2)) - .35 * (x + 4.8) / 9.6;
  const point = x => [x, curveY(x), .18];
  const curve = [];
  for (let i = 0; i < 72; i++) {
    const x = -4.8 + 9.6 * i / 72, nx = -4.8 + 9.6 * (i + 1) / 72;
    curve.push(line('curve-' + i, point(x), point(nx), a.C.ink, .023));
  }
  const energyAxis = line('energy-axis', [-5.5, -.1, 0], [-5.5, 3.5, 0]);
  const progressAxis = line('progress-axis', [-5.5, -.1, 0], [5.4, -.1, 0]);
  const energy = lab('energy', '\\text{Energy}', [-5.5, 3.9, 0], .32);
  const progress = lab('progress', '\\text{Reaction progress}', [3.7, -.5, 0], .32);
  const schematic = lab('schematic', '\\text{Schematic barrier}', [-3.1, -.55, 0], .29, a.C.muted);
  const barrier = lab('barrier', '\\text{Activation barrier}', [1.8, 4.0, 0], .37);
  const leader = line('barrier-leader', [.1, 3.25, .05], [1.25, 3.7, .05], a.C.muted, .011);
  const marker = keepTemporary(a.obj('s02-energy-marker', 'sphere', {
    position: point(-4.8), radius: .13, fill: a.C.energy, stroke: 'none', opacity: 0,
  }));
  const barrierObjects = [...curve, energyAxis, progressAxis, energy, progress, schematic, barrier, leader, marker];
  a.play(show(barrierObjects), .7);
  // A low-energy attempt turns back before the top. The marker is an energy
  // diagram token, never an atom or a simulated molecular trajectory.
  function traverse(from, to, duration, steps = 24) {
    for (let i = 1; i <= steps; i++) a.play(marker.moveTo(point(from + (to - from) * i / steps)), duration / steps, 'linear');
  }
  traverse(-4.8, -2.15, 1.3);
  traverse(-2.15, -4.8, 1);
  const insufficient = lab('insufficient', '\\text{Insufficient energy}', [-3.35, 2.45, 0], .32, a.C.energy);
  a.play(show([insufficient]), .4);
  a.until(12);

  // Added energy is attached to the starting state, then the SAME marker crosses.
  const ignition = lab('ignition', '\\text{Ignition adds energy}', [-3.6, 4.65, 0], .37, a.C.energy);
  const pulse = [line('ignition-shaft', [-4.8, 1, .15], [-4.8, 3.6, .15], a.C.energy, .032),
    line('ignition-head-a', [-4.8, 3.6, .15], [-5.02, 3.28, .15], a.C.energy, .032),
    line('ignition-head-b', [-4.8, 3.6, .15], [-4.58, 3.28, .15], a.C.energy, .032)];
  a.play([...hide([insufficient]), ...show([ignition, ...pulse])], 1);
  traverse(-4.8, 4.8, 4, 64);
  a.until(19);
  a.play(hide([...barrierObjects, ignition, ...pulse]), 1);

  // These are named carbon-containing species in a network, not balanced
  // elementary reactions. The full atom inventory remains visibly untouched.
  const networkTitle = lab('network-title', '\\text{Selected carbon intermediates}', [0, 3.95, 0], .41);
  const networkLimit = lab('network-limit', '\\text{Radical partners and many steps omitted}', [0, -.15, 0], .33, a.C.muted);
  const radical = lab('radical-steps', '\\text{Oxidation proceeds through radical steps}', [0, 4.65, 0], .35);
  const formulas = ['\\mathrm{CH_3OH}', '\\mathrm{CH_2O}', '\\mathrm{HCO}^{\\bullet}', '\\mathrm{CO}', '\\mathrm{CO_2}'];
  const xs = [-5.9, -2.9, 0, 2.8, 5.55];
  const species = formulas.map((tex, i) => lab('species-' + i, tex, [xs[i], .75, 0], .48));
  const models = [[], [], [], [], []];
  function modelAtom(i, id, element, p) {
    models[i].push(keepTemporary(a.obj('s02-model-' + id, 'sphere', {
      position: p, radius: element === 'H' ? .17 : .28, fill: a.C[element], stroke: 'none', opacity: 0,
    })));
  }
  function modelBond(i, id, p, q, order = 1) {
    for (let j = 0; j < order; j++) {
      const delta = a.sub(q, p), normal = a.norm([-delta[1], delta[0], 0]);
      const offset = a.mul(normal, (j - (order - 1) / 2) * .12);
      models[i].push(line('model-bond-' + id + '-' + j, a.add(p, offset), a.add(q, offset), '#A7B0C1', .035));
    }
  }
  // Independent explanatory copies; no correspondence to the inventory atoms.
  // Formaldehyde is planar around carbon. CO and CO2 are linear.
  const fc = [-2.9, 2.15, 0], fo = [-2.9, 3.2, 0], fh1 = [-3.7, 1.68, 0], fh2 = [-2.1, 1.68, 0];
  modelAtom(1, 'formaldehyde-C', 'C', fc); modelAtom(1, 'formaldehyde-O', 'O', fo);
  modelAtom(1, 'formaldehyde-H1', 'H', fh1); modelAtom(1, 'formaldehyde-H2', 'H', fh2);
  modelBond(1, 'formaldehyde-CO', fc, fo, 2); modelBond(1, 'formaldehyde-CH1', fc, fh1); modelBond(1, 'formaldehyde-CH2', fc, fh2);
  const cc = [2.28, 2.25, 0], co = [3.32, 2.25, 0];
  modelAtom(3, 'carbon-monoxide-C', 'C', cc); modelAtom(3, 'carbon-monoxide-O', 'O', co);
  modelBond(3, 'carbon-monoxide-CO', cc, co, 3);
  const dc = [5.75, 2.25, 0], do1 = [4.7, 2.25, 0], do2 = [6.8, 2.25, 0];
  modelAtom(4, 'carbon-dioxide-C', 'C', dc); modelAtom(4, 'carbon-dioxide-O1', 'O', do1); modelAtom(4, 'carbon-dioxide-O2', 'O', do2);
  modelBond(4, 'carbon-dioxide-CO1', dc, do1, 2); modelBond(4, 'carbon-dioxide-CO2', dc, do2, 2);
  const arrows = [];
  for (let i = 0; i < 4; i++) {
    const left = xs[i] + (i === 0 ? 1.07 : .83), right = xs[i + 1] - .83;
    arrows.push([
      line('path-' + i, [left, .75, 0], [right, .75, 0], a.C.ink, .017),
      line('path-head-a-' + i, [right, .75, 0], [right - .15, .87, 0], a.C.ink, .017),
      line('path-head-b-' + i, [right, .75, 0], [right - .15, .63, 0], a.C.ink, .017),
    ]);
  }
  a.play(show([networkTitle, networkLimit, radical, species[0]]), 1);
  a.until(22);
  a.play(show([...arrows[0], species[1], ...models[1]]), 1);
  a.until(25);
  a.play(show([...arrows[1], species[2]]), 1);
  a.until(27);
  a.play(show([...arrows[2], species[3], ...models[3]]), 1);
  a.until(29);
  a.play(show([...arrows[3], species[4], ...models[4]]), 1);
  a.until(32);
  a.play(hide([networkTitle, networkLimit, radical, ...species, ...arrows.flat(), ...models.flat()]), 2);
  a.play([...inventoryActions(entry),
    a.s.camera.animate({ target: [0, 0, 0], height: 10.8, distance: 26, yaw: .12, pitch: .12, perspective: 1 }),
    ...show(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)),
  ], 4);
  a.finish(40);
}
