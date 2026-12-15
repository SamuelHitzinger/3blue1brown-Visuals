// Exemplar (bio-schematic kit): translation elongation as a clear diagram, not a molecular render.
// Parts are established and named before the process runs (mRNA with readable codons, the ribosome with its
// P and A sites); then one change at a time: a tRNA arrives and its anticodon pairs with the highlighted codon,
// the growing chain transfers onto the newcomer, the ribosome steps one codon and the empty tRNA leaves.
// Patterns: composite objects as groups moved as one (ribosome, each tRNA with its anticodon and amino acid);
// the same colour for a codon and the anticodon that reads it; a translucent ribosome so the action site
// stays visible; labels beside their referents that leave once their job is done; a mark per beat so each
// change can be placed on the narration (in narrated films use __narration.at('b3') / __narration.word(...)).
export default scene({ mode: '2d', look: 'schematic' }, s => {
  const W = 1.2, y0 = -1.2, x0 = -2.4;                       // codon spacing, mRNA height, first codon (P site)
  const codons = ['AUG', 'GCU', 'UUC', 'GGA', 'AAG', 'UAA'];
  const cx = i => x0 + i * W;

  // Frame the working area: the strand low, room above it for the tRNAs and the growing chain.
  s.play(s.camera.animate({ target: [0.2, -0.1, 0], height: 6.4 }), { duration: 0 });

  // mRNA: a strand with readable codons beneath it.
  const mrna = s.line('mrna', { points: [[-6.2, y0], [6.2, y0]], stroke: Color.TEAL_C, strokeWidth: 0.09, strokeEnd: 0 });
  const codonText = codons.map((c, i) => s.text(`codon-${i}`, { text: c, position: [cx(i), y0 - 0.42], fontSize: 0.34, fill: Color.TEAL_A, opacity: 0 }));
  const ticks = codons.map((_, i) => s.line(`tick-${i}`, { points: [[cx(i) - W / 2, y0 - 0.12], [cx(i) - W / 2, y0 + 0.12]], stroke: Color.TEAL_E, strokeWidth: 0.03, opacity: 0 }));
  const mrnaLabel = s.text('mrna-label', { text: 'mRNA', position: [4.2, y0 + 0.42], fontSize: 0.38, fill: Color.TEAL_C, opacity: 0 });

  // Ribosome: two translucent subunits around the strand, with its P and A sites marked; one group moves as one.
  const large = s.path('ribosome-large', { points: [[x0 - 0.95, y0 + 0.15], [x0 + W + 0.95, y0 + 0.15], [x0 + W + 1.2, y0 + 1.5], [x0 + W + 0.5, y0 + 2.75], [x0 - 0.5, y0 + 2.75], [x0 - 1.2, y0 + 1.5]],
    curve: 'smooth', closed: true, fill: { color: Color.GOLD_E, opacity: 0.16 }, stroke: { color: Color.GOLD_D, opacity: 0.9 }, strokeWidth: 0.04 });
  const small = s.path('ribosome-small', { points: [[x0 - 1.0, y0 - 0.15], [x0 + W + 1.0, y0 - 0.15], [x0 + W + 0.75, y0 - 0.95], [x0 - 0.75, y0 - 0.95]],
    curve: 'smooth', closed: true, fill: { color: Color.GOLD_E, opacity: 0.16 }, stroke: { color: Color.GOLD_D, opacity: 0.9 }, strokeWidth: 0.04 });
  const siteP = s.text('site-p', { text: 'P', position: [x0, y0 - 0.78], fontSize: 0.28, fill: Color.GOLD_B });
  const siteA = s.text('site-a', { text: 'A', position: [x0 + W, y0 - 0.78], fontSize: 0.28, fill: Color.GOLD_B });
  const ribosome = s.group('ribosome', [large, small, siteP, siteA], { isolated: true });
  s.play(ribosome.animate({ opacity: 0 }), { duration: 0 });
  const riboLabel = s.text('ribosome-label', { text: 'ribosome', position: [x0 + W / 2, y0 + 3.2], fontSize: 0.38, fill: Color.GOLD_D, opacity: 0 });

  // A tRNA: stem carrying its anticodon (coloured like the codon it reads) and its amino acid on top.
  const trna = (id, site, anticodon, aaColor) => {
    const stem = s.rectangle(`${id}-stem`, { position: [cx(site), y0 + 0.95], width: 0.78, height: 1.3, fill: { color: Color.PURPLE_E, opacity: 0.9 }, stroke: Color.PURPLE_B, strokeWidth: 0.03 });
    const anti = s.text(`${id}-anticodon`, { text: anticodon, position: [cx(site), y0 + 0.5], fontSize: 0.28, fill: Color.WHITE });
    const aa = s.circle(`${id}-aa`, { position: [cx(site), y0 + 1.95], radius: 0.24, fill: aaColor });
    const g = s.group(id, [stem, anti], { isolated: true });
    return { g, aa, site };
  };
  const enter = (t, from) => { s.play([t.g.moveTo([from[0], from[1], 0]), t.aa.moveTo([cx(t.site) + from[0], y0 + 1.95 + from[1], 0]), t.g.animate({ opacity: 0 }), t.aa.animate({ opacity: 0 })], { duration: 0 }); };
  const arrive = (t, d) => s.play([t.g.moveTo([0, 0, 0]), t.aa.moveTo([cx(t.site), y0 + 1.95, 0]), t.g.animate({ opacity: 1 }), t.aa.animate({ opacity: 1 })], { duration: d, ease: 'smooth' });

  const t1 = trna('trna-1', 0, 'UAC', Color.RED_C), t2 = trna('trna-2', 1, 'CGA', Color.BLUE_C), t3 = trna('trna-3', 2, 'AAG', Color.GREEN_C);
  for (const t of [t1, t2, t3]) enter(t, [1.6, 3.2]);
  const bond1 = s.line('bond-1', { points: [[cx(1), y0 + 1.95], [cx(1), y0 + 2.45]], stroke: Color.GREY_A, strokeWidth: 0.05, opacity: 0 });
  const bond2 = s.line('bond-2', { points: [[cx(2), y0 + 1.95], [cx(2), y0 + 2.45]], stroke: Color.GREY_A, strokeWidth: 0.05, opacity: 0 });
  const bondLabel = s.text('bond-label', { text: 'peptide bond', position: [cx(1) + 1.45, y0 + 2.2], fontSize: 0.32, fill: Color.GREY_A, opacity: 0 });
  const trnaLabel = s.text('trna-label', { text: 'tRNA', position: [cx(0) - 1.55, y0 + 1.0], fontSize: 0.36, fill: Color.PURPLE_B, opacity: 0 });

  // Establish: the strand and its codons, then the ribosome on the first two codons.
  s.mark('strand');
  s.play(mrna.animate({ strokeEnd: 1 }), { duration: 1.6 });
  s.play([...codonText.map(c => c.fadeIn()), ...ticks.map(t => t.animate({ opacity: 1 })), mrnaLabel.fadeIn()], { duration: 0.8 });
  s.wait(0.8);
  s.mark('ribosome');
  s.play([ribosome.animate({ opacity: 1 }), riboLabel.fadeIn()], { duration: 1.0 });
  s.wait(0.8);
  // Named, then retired: the incoming tRNAs pass where the label stood.
  s.play(riboLabel.fadeOut(), { duration: 0.4 });
  // The initiator tRNA sits in the P site, its anticodon on AUG.
  s.mark('initiator');
  arrive(t1, 1.2);
  s.play([trnaLabel.fadeIn(), codonText[0].animate({ fill: Color.RED_B })], { duration: 0.5 });
  s.wait(1.0);
  s.play(trnaLabel.fadeOut(), { duration: 0.4 });

  // One elongation cycle: arrival and pairing → bond → step.
  const cycle = (incoming, outgoing, chain, bond, newSite, codonColor, label, carried = []) => {
    arrive(incoming, 1.3);
    s.play(codonText[newSite].animate({ fill: codonColor }), { duration: 0.4 });
    s.wait(0.6);
    // The chain moves onto the newcomer's amino acid; the new bond draws in.
    s.play([...chain.map((aa, k) => aa.moveTo([cx(newSite), y0 + 2.45 + 0.5 * (chain.length - 1 - k), 0])), bond.animate({ opacity: 1 }), ...carried, ...(label ? [label.fadeIn()] : [])], { duration: 1.1, ease: 'smooth' });
    s.wait(0.8);
    if (label) s.play(label.fadeOut(), { duration: 0.4 });
    // Translocation: the ribosome steps one codon; the emptied tRNA leaves up and left.
    s.play([ribosome.moveTo([(newSite) * W, 0, 0]), outgoing.g.moveTo([-1.6, 2.6, 0]), outgoing.g.animate({ opacity: 0 })], { duration: 1.3, ease: 'smooth' });
    s.wait(0.6);
  };
  // The ribosome's name has done its job; it leaves before the chain grows into its place.
  s.play(riboLabel.fadeOut(), { duration: 0.4 });
  s.mark('cycle-1');
  cycle(t2, t1, [t1.aa], bond1, 1, Color.BLUE_B, bondLabel);
  s.mark('cycle-2');
  cycle(t3, t2, [t1.aa, t2.aa], bond2, 2, Color.GREEN_B, null, [bond1.moveTo([W, 0.5, 0])]);
  s.wait(1.0);
});
