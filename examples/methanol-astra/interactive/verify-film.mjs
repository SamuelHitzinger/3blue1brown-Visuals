import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { compileSource as oldCompile, evaluateScene as oldEvaluate } from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import { compileSource, evaluateScene } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/core.js';
import { palette } from './palette.mjs';
let oldPrevious, previous;
const report = [];
function normalizeElement(e, modern) {
  const result = { ...e };
  for (const key of ['fill', 'stroke']) if (modern && typeof result[key] === 'string' && result[key] !== 'none') {
    result[key] = palette.colors[result[key]];
  }
  // New runtime adds explicit default metadata without changing original geometry.
  delete result.view;
  return result;
}
for (const id of ['s01', 's02', 's03']) {
  const old = await oldCompile(await fs.readFile(new URL(`../generated/${id}.js`, import.meta.url), 'utf8'), { previous: oldPrevious }, { executionLimitMs: 20000 });
  const current = await compileSource(await fs.readFile(new URL(`./${id}.js`, import.meta.url), 'utf8'), { previous, palette }, { executionLimitMs: 20000 });
  assert.equal(current.duration, old.duration);
  const times = [0, 1, 10, 18, 20, 25, 30, 39.99, 40];
  for (const time of times) {
    const a = oldEvaluate(old, time), b = evaluateScene(current, time);
    assert.deepEqual(b.camera, a.camera, `${id} camera at ${time}`);
    assert.deepEqual(b.elements.map(e => normalizeElement(e, true)), a.elements.map(e => normalizeElement(e, false)), `${id} element state at ${time}`);
  }
  report.push({ scene: id, duration: current.duration, times, result: 'exact camera and element states after resolving native palette tokens' });
  oldPrevious = oldEvaluate(old, old.duration); previous = evaluateScene(current, current.duration);
}
await fs.writeFile(new URL('../../../output/methanol-interactive/film-equivalence.json', import.meta.url), JSON.stringify({ totalDuration: report.reduce((sum, item) => sum + item.duration, 0), report, limits: 'Representative native state equivalence; renderer and interactive behavior require independent native browser review.' }, null, 2));
console.log(JSON.stringify(report));
