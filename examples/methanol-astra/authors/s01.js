export default function author(a) {
  const single = a.methanol(1);
  const reactants = a.reactants();
  a.play(a.s.camera.animate({ target: [0, 0, 0], height: 5.5, distance: 20,
    yaw: .55, pitch: .12, perspective: 1 }), 0);
  a.makeInventory(single, 0, 'r');
  const formula = a.label('s01-methanol', '\\mathrm{CH_3OH}', [0, -1.85, 0], .5, a.C.ink, 0);
  a.play([
    ...Object.keys(single.positions).flatMap(id => a.atomFade(id, 1)),
    ...single.bonds.map((_, i) => a.get('r-bond-' + i).animate({ opacity: 1 })),
    formula.animate({ opacity: 1 }),
  ], 1.5);
  a.until(3);

  // Name the visible O-H group where it sits on this molecule.
  const hydroxyl = a.label('s01-hydroxyl', '\\text{hydroxyl }\\mathrm{O{-}H}', [2.35, -.9, 0], .3, a.C.ink, 0);
  const leader = a.bond('s01-hydroxyl-leader', [.65, -.77, .15], [1.25, -.9, .15], 0, a.C.muted, .012);
  a.play([hydroxyl.animate({ opacity: 1 }), leader.animate({ opacity: 1 })], .7);
  a.until(9);
  a.play([hydroxyl.animate({ opacity: 0 }), leader.animate({ opacity: 0 })], 1);

  // The off-plane pair of carbon-bound hydrogens exchanges front/back order.
  const depth = a.label('s01-tetrahedral', '\\text{Four bonds around C}', [3.2, .75, 0], .3, a.C.ink, 0);
  a.play([depth.animate({ opacity: 1 }), a.s.camera.animate({ yaw: -.72, pitch: .24 })], 7);
  a.until(19);
  a.play([depth.animate({ opacity: 0 }), formula.animate({ opacity: 0 })], 1);

  // Move the same first molecule as a rigid unit; widen to receive the inventory.
  const firstTarget = a.methanol(1, [-4.2, 2, 0]);
  a.play([...a.layoutActions(firstTarget, 'r'),
    a.s.camera.animate({ target: [0, 0, 0], height: 10.8, distance: 26,
      yaw: .12, pitch: .12, perspective: 1 }),
  ], 4);

  const second = a.methanol(2, [-4.2, -2, 0]);
  for (const [id, pos] of Object.entries(second.positions)) a.atom(id, id[0], pos, 0);
  second.bonds.forEach(([u, v], i) => a.bond('r-bond-' + (i + 5), second.positions[u], second.positions[v], 0));
  a.play([
    ...Object.keys(second.positions).flatMap(id => a.atomFade(id, 1)),
    ...second.bonds.map((_, i) => a.get('r-bond-' + (i + 5)).animate({ opacity: 1 })),
  ], 1.5);
  a.until(26);

  for (let i = 10; i < 13; i++) {
    const [u, v] = reactants.bonds[i];
    a.atom(u, 'O', reactants.positions[u], 0);
    a.atom(v, 'O', reactants.positions[v], 0);
    const lower = [0, -.075, 0], upper = [0, .075, 0];
    const lo = a.bond('r-bond-' + i, a.add(reactants.positions[u], lower), a.add(reactants.positions[v], lower), 0, '#A7B0C1', .045);
    const hi = a.bond('r-double-' + i, a.add(reactants.positions[u], upper), a.add(reactants.positions[v], upper), 0, '#A7B0C1', .045);
    a.play([...a.atomFade(u, 1), ...a.atomFade(v, 1), lo.animate({ opacity: 1 }), hi.animate({ opacity: 1 })], 1);
    if (i < 12) a.until(a.now() + .5);
  }
  a.until(31);
  const fuelCount = a.label('s01-fuel-count', '2\\,\\mathrm{CH_3OH}', [-4.2, 4.05, 0], .5, a.C.ink, 0);
  const oxygenCount = a.label('s01-oxygen-count', '3\\,\\mathrm{O_2}', [3.9, 4.05, 0], .5, a.C.ink, 0);
  a.play([fuelCount.animate({ opacity: 1 }), oxygenCount.animate({ opacity: 1 })], 1);
  a.until(34);
  const air = a.label('s01-air', '\\text{Reactive oxygen from air}', [3.9, -4.15, 0], .32, a.C.ink, 0);
  const omitted = a.label('s01-nitrogen-omitted', '\\mathrm{N_2}\\text{ omitted}', [3.9, -4.65, 0], .28, a.C.muted, 0);
  a.play([air.animate({ opacity: 1 }), omitted.animate({ opacity: 1 })], 1);
  a.finish(40);
}
