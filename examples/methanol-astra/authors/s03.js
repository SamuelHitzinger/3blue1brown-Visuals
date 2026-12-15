export default function author(a) {
  const r = a.reactants(), p = a.products();
  const show = hs => hs.map(h => h.animate({ opacity: 1 }));
  const hide = hs => hs.map(h => h.animate({ opacity: 0 }));
  const lab = (id, tex, pos, size = .36, color = a.C.ink) => a.label('s03-' + id, tex, pos, size, color, 0);
  const line = (id, from, to, color = a.C.muted, radius = .018) => a.bond('s03-' + id, from, to, 0, color, radius);

  // Replay supplies the accepted predecessor. Never rewrite its first frame.
  a.until(.3);
  a.play(hide(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)), .7);
  const complete = lab('complete', '\\text{Complete combustion}', [0, 4.45, 0], .43);
  const schematic = lab('accounting', '\\text{Atom accounting: schematic, not one collision}', [0, -4.1, 0], .34);
  const invariant = [
    lab('count-c', '\\mathrm{C}:2', [-2.1, -4.7, 0], .36, a.C.C),
    lab('count-h', '\\mathrm{H}:8', [0, -4.7, 0], .36, a.C.H),
    lab('count-o', '\\mathrm{O}:8', [2.1, -4.7, 0], .36, a.C.O),
  ];
  a.play(show([complete, schematic, ...invariant]), .8);
  a.until(4.2);
  const oldBonds = r.bonds.map((_, i) => a.get('r-bond-' + i));
  for (let i = 10; i < 13; i++) oldBonds.push(a.get('r-double-' + i));
  a.play(hide(oldBonds), .8);

  // The accepted proof's operation, expanded to an eight-second reading pace.
  // Only the original spheres move. Their element color and opacity never change.
  a.play(a.moveAtoms(p), 8);
  const productBonds = [];
  const bondDefinitions = [];
  p.bonds.forEach(([u, v], i) => {
    const offsets = i < 4 ? [[0, -.075, 0], [0, .075, 0]] : [[0, 0, 0]];
    offsets.forEach((offset, j) => {
      const radius = i < 4 ? .045 : .075;
      const h = a.bond('s03-product-bond-' + i + '-' + j,
        a.add(p.positions[u], offset), a.add(p.positions[v], offset), 0, '#A7B0C1', radius);
      productBonds.push(h); bondDefinitions.push({ h, u, v, offset, radius });
    });
  });
  const co2 = lab('co2-count', '2\\,\\mathrm{CO_2}', [-4, 3.5, 0], .5);
  const water = lab('water-count', '4\\,\\mathrm{H_2O(g)}', [3.8, 3.5, 0], .5);
  const linear = lab('linear', '\\text{linear}', [-4, .9, 0], .32, a.C.muted);
  const bent = lab('bent', '\\text{bent}', [3.8, .9, 0], .32, a.C.muted);
  a.play([...show([...productBonds, co2, water, linear, bent]), ...hide([complete])], 1);
  a.until(16);
  // Formula records the already visible inventory, with two local group labels.
  const equation = lab('balanced-equation', '2\\,\\mathrm{CH_3OH}+3\\,\\mathrm{O_2}\\;\\longrightarrow\\;2\\,\\mathrm{CO_2}+4\\,\\mathrm{H_2O(g)}', [0, 4.6, 0], .47);
  a.play(show([equation]), 1);
  a.until(20);

  // Rigid molecular translations make space for a related construction above.
  // CO2 bond lengths and each water's approximately 105-degree angle stay fixed.
  const lower = { positions: {}, bonds: p.bonds };
  for (const [id, pos] of Object.entries(p.positions)) {
    let offset;
    if (id === 'C1' || id === 'O1' || id === 'O2') offset = [-1, -3.55, 0];
    else if (id === 'C2' || id === 'O3' || id === 'O4') offset = [-1, -1.25, 0];
    else {
      const index = id[0] === 'O' ? Number(id.slice(1)) - 5 : Math.floor((Number(id.slice(1)) - 1) / 2);
      offset = [-.6, index < 2 ? -3.5 : -1.5, 0];
    }
    lower.positions[id] = a.add(pos, offset);
  }
  a.play([
    ...a.moveAtoms(lower),
    ...bondDefinitions.map(({ h, u, v, offset, radius }) => h.morphTo(a.rod(a.add(lower.positions[u], offset), a.add(lower.positions[v], offset), radius))),
    co2.moveTo([-5, -.35, 0]), water.moveTo([3.2, .05, 0]),
    ...hide([equation, schematic, ...invariant, linear, bent]),
  ], 2);

  // This is a bond-energy ledger, not an all-bonds-broken reaction trajectory.
  const qualifier = lab('ledger-qualifier', '\\text{Qualitative bond-energy bookkeeping}', [0, 4.7, 0], .36);
  const y0 = 2.2, yHigh = 3.85, yLow = .45;
  const initial = line('initial-level', [-3.1, y0, 0], [5.0, y0, 0]);
  const high = line('high-level', [-2.5, yHigh, 0], [.5, yHigh, 0]);
  const final = line('final-level', [.0, yLow, 0], [5.0, yLow, 0]);
  const startLabel = lab('initial-label', '\\text{initial}', [-3.85, y0, 0], .29, a.C.muted);
  const endLabel = lab('final-label', '\\text{final}', [-.8, yLow, 0], .29, a.C.muted);
  const cost = [lab('cost-a', '\\text{Breaking bonds}', [-4.8, 3.35, 0], .35), lab('cost-b', '\\text{costs energy}', [-4.8, 2.88, 0], .35, a.C.energy)];
  const release = [lab('release-a', '\\text{Forming bonds}', [2.5, 3.65, 0], .35), lab('release-b', '\\text{releases more}', [2.5, 3.18, 0], .35, a.C.energy)];
  const netLabel = [lab('net-a', '\\text{Energy to}', [6.2, 1.55, 0], .35, a.C.energy), lab('net-b', '\\text{surroundings}', [6.2, 1.08, 0], .35, a.C.energy)];
  const marker = a.obj('s03-energy-token', 'sphere', { position: [-2.5, y0, .08], radius: .105, fill: a.C.energy, stroke: 'none', opacity: 0 });
  function arrow(id, x, from, to) {
    const sign = Math.sign(to - from), tip = from + sign * .025;
    return { x, from, to, sign,
      shaft: line(id + '-shaft', [x, from, .05], [x, tip, .05], a.C.energy, .032),
      ha: line(id + '-head-a', [x, tip, .05], [x - .16, tip - sign * .24, .05], a.C.energy, .032),
      hb: line(id + '-head-b', [x, tip, .05], [x + .16, tip - sign * .24, .05], a.C.energy, .032),
    };
  }
  function grow(q, duration, follow = false) {
    const n = 36;
    for (let i = 1; i <= n; i++) {
      const y = q.from + (q.to - q.from) * i / n;
      const actions = [q.shaft.morphTo(a.rod([q.x, q.from, .05], [q.x, y, .05], .032)),
        q.ha.morphTo(a.rod([q.x, y, .05], [q.x - .16, y - q.sign * .24, .05], .032)),
        q.hb.morphTo(a.rod([q.x, y, .05], [q.x + .16, y - q.sign * .24, .05], .032))];
      if (follow) actions.push(marker.moveTo([q.x, y, .08]));
      a.play(actions, duration / n, 'linear');
    }
  }
  const up = arrow('cost', -2.5, y0, yHigh);
  const down = arrow('release', .5, yHigh, yLow);
  const net = arrow('net', 4.6, y0, yLow);
  const parts = q => [q.shaft, q.ha, q.hb];
  a.play(show([qualifier, initial, startLabel, marker, ...cost, ...parts(up)]), 1);
  grow(up, 3, true);
  a.play(show([high]), .3);
  a.until(27);
  a.play([marker.moveTo([.5, yHigh, .08]), ...show([...release, ...parts(down)])], .5);
  grow(down, 4, true);
  a.play(show([final, endLabel]), .5);
  a.until(33);
  a.play(show([...parts(net), ...netLabel]), .5);
  grow(net, 1.5);
  // The net arrow measures the leftover downward change against the same start.
  // Keep the earned product structures and the unequal ledger through the end.
  a.finish(40);
}
