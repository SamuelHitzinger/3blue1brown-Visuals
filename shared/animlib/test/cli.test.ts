import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTopics, lookup, parseTopics } from '../src/cli/docs.js';
import { validateConfig, InputError } from '../src/cli/config.js';
import { bindTarget, loadTargets, machineVerdict, validateTarget } from '../src/cli/targets.js';
import { suggestFor } from '../src/cli/suggest.js';
import { ASSERTION_KINDS, validateAssertion } from '../src/verify/assertions.js';
import { Workbench } from '../src/workbench/workbench.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

describe('docs lookup', () => {
  it('addresses reference sections by number and guides by name, and documents every assertion kind', async () => {
    const topics = await loadTopics(join(ROOT, 'docs'));
    expect(lookup(topics, '14.10').topics[0].id).toBe('ref.14.10');
    const guide = lookup(topics, 'workflow');
    expect(guide.topics.map(t => t.id)).toEqual(expect.arrayContaining(['workflow', 'workflow.units']));
    for (const kind of ASSERTION_KINDS) expect(lookup(topics, `assertions.${kind}`).topics[0]?.id.toLowerCase()).toBe(`assertions.${kind.toLowerCase()}`);
    const limited = lookup(topics, 'dock', 500);
    expect(limited.topics.reduce((n, t) => n + t.text.length, 0)).toBeLessThanOrEqual(500);
    expect(limited.topics[0].truncated).toBe(true);
    expect(lookup(topics, undefined).index!.length).toBe(topics.length);
  });
  it('keeps host-only reference material marked', () => {
    const t = parseTopics('## 1. A\nx\n<!-- host-only -->\n## 2. B\ny\n', 'reference.md', true);
    expect(t.map(x => [x.id, x.hostOnly])).toEqual([['ref.1', false], ['ref.2', true]]);
  });
});

describe('shot config', () => {
  it('resolves paths against the config file and rejects malformed configs with an example', () => {
    const c = validateConfig({ schemaVersion: 'animlib.shot/1', assets: ['structures/rpa.aatm'], viewport: [960, 540] }, join(ROOT, 'x', 'shot.json'));
    expect(c.assets[0].replace(/\\/g, '/')).toMatch(/\/x\/structures\/rpa\.aatm$/);
    expect(() => validateConfig({ schemaVersion: 'animlib.shot/1', asset: [] })).toThrow(/unknown key\(s\) asset.*Expected e\.g\./);
    expect(() => validateConfig({ schemaVersion: 'animlib.shot/1', events: { a: [2, 1] } })).toThrow(InputError);
    expect(() => validateConfig({ schemaVersion: 'shot/0' })).toThrow(/schemaVersion/);
  });
});

describe('targets', () => {
  it('every shipped target validates, and bindings are checked before any assertion runs', async () => {
    const targets = await loadTargets(join(ROOT, 'targets'));
    expect(targets.length).toBeGreaterThanOrEqual(2);
    const t = targets.find(x => x.id === 'wehi-hr/01-title-chromatin')!;
    const config = validateConfig({ schemaVersion: 'animlib.shot/1', roles: { title: 'title' }, events: { 'title-hold': [1, 2] } });
    expect(() => bindTarget(t, config, 6)).toThrow(/role "fibre-near".*not bound[\s\S]*lasts 1\.00 s; the target needs at least 2 s/);
    const ok = validateConfig({ schemaVersion: 'animlib.shot/1', roles: { title: 't', 'fibre-near': 'a', 'fibre-mid': 'b', 'fibre-far': 'c' }, events: { 'title-hold': [1, 4] } });
    const bound = bindTarget(t, ok, 6);
    expect(bound.find(b => b.id === 'fibres-present')!.assertion).toMatchObject({ ids: ['a', 'b', 'c'], during: [0, 6] });
    expect(() => bindTarget(t, ok, 12)).toThrow(/asks for 4–8 s/);
    // Events by marks: resolved against the scene's marks; unknown marks and placeholders are input errors.
    const marked = validateConfig({ schemaVersion: 'animlib.shot/1', roles: { title: 't', 'fibre-near': 'a', 'fibre-mid': 'b', 'fibre-far': 'c' }, events: { 'title-hold': ['mark:shown', 'mark:shown+2.5'] } });
    expect(bindTarget(t, marked, 6, { shown: 1 }).find(b => b.id === 'title-on-screen')!.assertion.during).toEqual([1, 3.5]);
    expect(() => bindTarget(t, marked, 6, { other: 1 })).toThrow(/refers to mark:shown.*marks: other/);
    const todo = validateConfig({ schemaVersion: 'animlib.shot/1', roles: { title: 'TODO: the title text element', 'fibre-near': 'a', 'fibre-mid': 'b', 'fibre-far': 'c' }, events: { 'title-hold': [1, 4] } });
    expect(() => bindTarget(t, todo, 6)).toThrow(/role "title".*still a placeholder/);
    expect(() => validateTarget({ ...t, machineRequirements: [{ id: 'x', required: true, assertion: { kind: 'exists', ids: ['$role:ghost'], during: [0, 1] } }] }, 'x')).toThrow(/unknown role ghost/);
  });
  it('failure outranks unknown; optional requirements never decide', () => {
    const r = (status: 'pass' | 'fail' | 'unknown', required = true) => ({ required, result: { index: 0, kind: 'exists' as const, status, coverage: 1, detail: '' } });
    expect(machineVerdict([r('pass'), r('fail', false)])).toBe('pass');
    expect(machineVerdict([r('unknown'), r('fail')])).toBe('fail');
    expect(machineVerdict([r('pass'), r('unknown')])).toBe('unknown');
  });
});

describe('target bindings keep each check meaningful (package review round 1)', () => {
  it('rejects wrong role kinds, shared elements, missing required flags, and order-dependent events', async () => {
    const targets = await loadTargets(join(ROOT, 'targets'));
    const t06 = targets.find(x => x.id === 'wehi-hr/06-nucleotide-closeup')!, t01 = targets.find(x => x.id === 'wehi-hr/01-title-chromatin')!;
    const roles06 = { dna: 'dna', retained: 'dna@strand1:0-159', exo1: 'exo1', 'rpa-a': 'rpa0', 'rpa-a-footprint': 'dna@strand1:128-152', 'rpa-b': 'rpa1', 'rpa-b-footprint': 'dna@strand1:78-102' };
    const events06 = { resection: [1, 9], 'rpa-a-bound': [7, 12], 'rpa-b-bound': [10, 12] };
    const cfg = (roles: Record<string, string>, events: Record<string, number[]> = events06) => validateConfig({ schemaVersion: 'animlib.shot/1', roles, events });
    expect(bindTarget(t06, cfg(roles06), 12).find(b => b.id === 'retained-strand-continuous')!.assertion).toMatchObject({ kind: 'strandIntegrity', whole: true });
    // A selection role bound to a bare element would switch the material check to axis strain: refused.
    expect(() => bindTarget(t06, cfg({ ...roles06, retained: 'dna' }), 12)).toThrow(/role "retained" needs an atom selection/);
    expect(() => bindTarget(t06, cfg({ ...roles06, 'rpa-b': 'rpa0' }), 12)).toThrow(/"rpa-a" and "rpa-b" are both bound to "rpa0"/);
    // One element cannot play the title and all three fibres.
    expect(() => bindTarget(t01, cfg({ title: 'c', 'fibre-near': 'c', 'fibre-mid': 'c', 'fibre-far': 'c' }, { 'title-hold': [1, 4] }), 6)).toThrow(/both bound to "c"/);
    // Ordering is checked once all spans are known, whatever order the target lists its events in.
    const reversed = { ...t06, events: Object.fromEntries(Object.entries(t06.events).reverse()) };
    expect(() => bindTarget(reversed, cfg(roles06, { ...events06, 'rpa-b-bound': [5, 12] }), 12)).toThrow(/"rpa-b-bound" must start after "rpa-a-bound"/);
    // Templates and optional metadata are validated at load time (package review round 2).
    expect(() => validateTarget({ ...t06, machineRequirements: [{ ...t06.machineRequirements[0], assertion: { ...t06.machineRequirements[0].assertion, kind: 'typo' } }] }, 'x')).toThrow(/kind must be one of/);
    for (const bad of [{ capabilities: 'invalid' }, { coverage: 42 }, { assets: { id: 'x' } }, { recipes: true }, { reference: 42 }, { duration: [0, Infinity] }]) expect(() => validateTarget({ ...t06, ...bad } as never, 'x')).toThrow();
    for (const limit of [200, 250, 300, 1000]) { const r = lookup(await loadTopics(join(ROOT, 'docs')), 'carry', limit); expect(r.topics.reduce((n, t) => n + t.text.length, 0)).toBeLessThanOrEqual(limit); }
    const { required: _r, ...noRequired } = t06.machineRequirements[0];
    expect(() => validateTarget({ ...t06, machineRequirements: [noRequired as never, ...t06.machineRequirements.slice(1)] }, 'x')).toThrow(/needs "required": true or false/);
  });
  it('checks named labels and whole strands themselves', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const { evaluateAssertions } = await import('../src/verify/assertions.js');
    const scene = `export default scene({ mode: '2d' }, s => { s.circle('c', { radius: 1 }); s.wait(2); });`;
    const [named, any] = await withOfflineScene(scene, {}, sampler => evaluateAssertions([
      { kind: 'legible', during: [0, 2], ids: ['c'] }, { kind: 'legible', during: [0, 2] },
    ], { sample: t => sampler.sample(t), duration: sampler.scene.duration }));
    expect(named.status).toBe('fail');
    expect(named.detail).toMatch(/c is a circle, not a text label/);
    expect(any.status).toBe('pass');
    expect(() => validateAssertion({ kind: 'strandIntegrity', id: 'dna', during: [0, 1] }, 'x')).toThrow(/must select strand material/);
    const dna = `export default scene({ mode: '3d', orbit: false }, s => { const st = molecularStage(s, { crowd: false, thermal: false }); st.dna('dna', { basePairs: 30, dynamic: true }); st.wait(1); });`;
    const [part, whole] = await withOfflineScene(dna, {}, sampler => evaluateAssertions([
      { kind: 'strandIntegrity', id: 'dna@strand1:5-29', during: [0, 1], whole: true }, { kind: 'strandIntegrity', id: 'dna@strand1:0-29', during: [0, 1], whole: true },
    ], { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry, scene: sampler.scene }));
    expect(part.status).toBe('fail');
    expect(part.detail).toMatch(/covers base pairs 5–29; this check needs the whole molecule \(0–29\)/);
    expect(whole.status).toBe('pass');
  }, 120_000);
});

describe('unknown API names', () => {
  it('suggests the real builder, global or handle method, and says where a misplaced method lives', async () => {
    expect((await suggestFor({ message: 'not a function', line: 1, column: 5 }, `s.circel('c', {});`))!.candidates[0].symbol).toBe('s.circle');
    expect((await suggestFor({ message: "'molecularStag' is not defined", line: 1, column: 1 }, 'x'))!.candidates[0].symbol).toBe('molecularStage');
    expect((await suggestFor({ message: "'circel' is not defined", line: 1, column: 1 }, 'x'))!.candidates.map(c => c.symbol)).toContain('s.circle');
    expect((await suggestFor({ message: 'not a function', line: 1, column: 1 }, `p.dok(dna, {});`))!.candidates.map(c => c.symbol)).toContain('handle.dock');
    expect((await suggestFor({ message: 'not a function', line: 1, column: 1 }, `st.camera.animate({});`))!.owners).toContain('s.camera.animate');
  });
});

describe('recipes', () => {
  it('the title recipe compiles and passes its target machine checks', async () => {
    const dir = join(ROOT, 'recipes', 'title-over-chromatin');
    // shot.json as `animlib new --target` writes it: the recipe's own bindings for the target (events by s.mark).
    const meta = JSON.parse(await readFile(join(dir, 'recipe.json'), 'utf8'));
    const source = await readFile(join(dir, 'scene.js'), 'utf8'), config = validateConfig({ ...JSON.parse(await readFile(join(dir, 'shot.json'), 'utf8')), ...meta.bindings['wehi-hr/01-title-chromatin'] }, join(dir, 'shot.json'));
    const wb = new Workbench(undefined, { width: config.viewport[0], height: config.viewport[1] }, { seed: config.input.seed });
    const report = await wb.compile(source);
    expect(report.ok).toBe(true);
    const t = (await loadTargets(join(ROOT, 'targets'))).find(x => x.id === 'wehi-hr/01-title-chromatin')!;
    expect(Object.keys(report.marks!)).toEqual(expect.arrayContaining(['title-shown', 'title-hiding']));
    const bound = bindTarget(t, config, report.duration!, report.marks);
    const results = await wb.check(source, bound.map(b => b.assertion));
    expect(machineVerdict(bound.map((b, i) => ({ required: b.required, result: results[i] })))).toBe('pass');
  }, 120_000);
});
