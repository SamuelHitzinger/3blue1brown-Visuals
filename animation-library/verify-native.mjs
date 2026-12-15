import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { compileSource, evaluateScene } from '../output/methanol-astra/vendor/shared/animlib/dist/core.js';

const [topic, candidate = 'proof'] = process.argv.slice(2);
if (!topic || !/^[a-z0-9-]+$/.test(topic) || !/^[a-z0-9-]+$/.test(candidate)) throw new Error('Usage: node animation-library/verify-native.mjs TOPIC [proof|scene]');
const root = resolve('animation-library');
const dir = resolve(root, 'topics', topic);
const catalog = JSON.parse(await readFile(resolve(root, 'catalogue.json'), 'utf8'));
const entry = catalog.find(value => value.id === topic);
if (!entry?.skillVersion) throw new Error('Topic must declare its consumed skill version in catalogue.json');
const source = await readFile(resolve(dir, candidate + '.js'), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
const compiled = await compileSource(source, { seed: 1, executionLimitMs: 20000 });
const second = await compileSource(source, { seed: 1, executionLimitMs: 20000 });
const times = Array.from(new Set([0, .25, compiled.duration / 4, compiled.duration / 2, 3 * compiled.duration / 4, compiled.duration]));
const records = times.map(time => {
  const frame = evaluateScene(compiled, time);
  const other = evaluateScene(second, time);
  const serialized = JSON.stringify(frame);
  if (serialized !== JSON.stringify(other)) throw new Error(`Non-deterministic native state at ${time}`);
  const ids = frame.elements.map(e => e.id);
  if (ids.length !== new Set(ids).size) throw new Error('Duplicate element IDs');
  return { time, objects: ids.length, stateSha256: hash(serialized) };
});
const sha = hash(source);
const archive = resolve(dir, 'candidates', `${candidate}-${sha.slice(0, 12)}.js`);
await mkdir(dirname(archive), { recursive: true });
await writeFile(archive, source);
await writeFile(resolve(dir, candidate + '-initial.json'), JSON.stringify(evaluateScene(compiled, 0)));
await writeFile(resolve(dir, candidate + '-endpoint.json'), JSON.stringify(evaluateScene(compiled, compiled.duration)));
const skillHashes = {};
for (const skill of ['ani1','orch1']) {
  const snapshot = resolve(root, 'skill-history', entry.skillVersion, skill.toUpperCase() + '.md');
  skillHashes[skill] = hash(await readFile(snapshot));
}
const report = { topic, candidate, sourceSha256: sha, archivedSource: archive, skillVersion: entry.skillVersion, skillHashes, nativeDuration: compiled.duration, checks: { compile: 'passed', repeatCompileAndSeekState: 'passed', uniqueIds: 'passed' }, sampledStates: records, limitations: ['Native execution only; live perceptual review belongs to independent parent reviewer.'] };
await writeFile(resolve(dir, candidate + '-native-verification.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
