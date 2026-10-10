// Keep three simultaneous topic pairs, counterbalancing within-topic condition order.
// Run only after the single-change screen and independent visual gate.
const topicOrders = [
  ['rna', ['r2-control-repeat', 'standard'], ['r2-timing-repeat', 'timing-prelude']],
  ['binary', ['r2-timing-repeat', 'timing-prelude'], ['r2-control-repeat', 'standard']],
  ['derivative', ['r2-control-repeat', 'standard'], ['r2-timing-repeat', 'timing-prelude']],
] as const;
const topic = process.argv[2];
if (topic && !topicOrders.some(order => order[0] === topic)) throw new Error('Unknown repeat topic');
await Promise.all(topicOrders.filter(order => !topic || order[0] === topic).map(async ([topic, ...conditions]) => {
  for (const [variant, profile] of conditions) {
    const child = Bun.spawn([process.execPath, `${import.meta.dir}/scene-speed.ts`, 'run', variant,
      'gpt-6-astra', 'validated-reference', 'full', topic, profile],
      {stdout:'inherit',stderr:'inherit',env:process.env});
    if (await child.exited !== 0) process.exitCode = 1;
  }
}));
