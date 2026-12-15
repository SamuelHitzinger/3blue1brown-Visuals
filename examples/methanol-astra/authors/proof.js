export default function author(a) {
  const r = a.reactants();
  const p = a.products();
  a.play(a.s.camera.animate({
    target: [0, 0, 0], height: 10.8, distance: 26,
    yaw: .12, pitch: .12, perspective: 1,
  }), 0);

  // One persistent inventory: 2 C + 8 H + 8 O. Only connectivity changes.
  a.makeInventory(r, 1, 'r');
  const reactantBonds = r.bonds.map((_, i) => a.get('r-bond-' + i));
  for (let i = 10; i < r.bonds.length; i++) {
    const [u, v] = r.bonds[i];
    const low = [0, -.075, 0], high = [0, .075, 0];
    a.play(a.get('r-bond-' + i).morphTo(a.rod(a.add(r.positions[u], low), a.add(r.positions[v], low), .045)), 0);
    reactantBonds.push(a.bond('proof-o2-second-' + i,
      a.add(r.positions[u], high), a.add(r.positions[v], high), 1, '#A7B0C1', .045));
  }
  a.screen('proof-accounting', '\\text{Atom accounting: schematic, not one collision}', 0, 455, 32);
  a.until(1);
  a.play(reactantBonds.map(h => h.animate({ opacity: 0 })), .5);

  // The entire molecular world changes while each atom keeps its own ID.
  a.play([
    ...a.moveAtoms(p),
    a.s.camera.animate({ yaw: -.18 }),
  ], 3);

  const productBonds = [];
  p.bonds.forEach(([u, v], i) => {
    const offsets = i < 4 ? [[0, -.075, 0], [0, .075, 0]] : [[0, 0, 0]];
    offsets.forEach((offset, j) => productBonds.push(a.bond('proof-product-bond-' + i + '-' + j,
      a.add(p.positions[u], offset), a.add(p.positions[v], offset), 0, '#A7B0C1', i < 4 ? .045 : .075)));
  });
  const labels = [
    a.label('proof-co2-1', '\\mathrm{CO_2}', [-4, 1.35, 0], .46, a.C.ink, 0),
    a.label('proof-co2-2', '\\mathrm{CO_2}', [-4, -3.15, 0], .46, a.C.ink, 0),
    ...[0, 1, 2, 3].map(i => a.label('proof-water-' + i, '\\mathrm{H_2O}',
      [2.1 + (i % 2) * 3.4, 1.18 - Math.floor(i / 2) * 4.2, (i % 2) * .35], .46, a.C.ink, 0)),
  ];
  a.play([...productBonds, ...labels].map(h => h.animate({ opacity: 1 })), .5);
  a.finish(6);
}
