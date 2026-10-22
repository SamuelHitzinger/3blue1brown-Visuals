import { describe, expect, it } from 'vitest';
import { atomsAssetChains, clearAtomCaches, decodeAtomsAsset, prepareAtomSourceSync, sourceIdentity, type AtomSourceDescriptor } from '../src/molecular-resources.js';
import { validateAtomsGeometry } from '../src/atoms-validation.js';
import { validateAssetCatalog } from '../src/asset-catalog.js';
import { createAssetRegistry } from '../src/asset-registry.js';
import { SceneAssets } from '../src/scene-assets.js';
import { prepareSceneAtoms } from '../src/atom-render.js';
import { compileSource } from '../src/core.js';
import { createChoreography, createMolecularKit, molecularStageSource, stage } from '../src/molecular/index.js';
import { encodeAATM } from './atoms-fixture.js';

const compile = (body: string, input = {}) => compileSource(`export default scene({ mode: '3d' }, s => { ${body} });`, input, { executionLimitMs: 5000 });
const kit = createMolecularKit();
type V3 = [number, number, number];

/** Chain A: residues 10–15 (2 atoms each, along x); chain B: residues 1–2; chain C: no author numbering. */
function domainAtoms(numbers = true): Uint8Array {
  const atoms = [
    ...Array.from({ length: 12 }, (_, i) => ({ position: [i * 4, 0, 0] as V3, chain: 0, element: i % 3, residue: Math.floor(i / 2) })),
    { position: [0, 10, 0] as V3, chain: 1, residue: 6 }, { position: [4, 10, 0] as V3, chain: 1, residue: 7 },
    { position: [0, -10, 0] as V3, chain: 2, residue: 8 },
  ];
  return encodeAATM(atoms, [
    { id: 'A', name: 'Motor', entity: '1', kind: 'protein', residueStart: 0, residueCount: 6, ...(numbers ? { residueNumbers: [10, 11, 12, 13, 14, 15] } : {}) },
    { id: 'B', name: 'Light', entity: '2', kind: 'protein', residueStart: 6, residueCount: 2, ...(numbers ? { residueNumbers: [1, 2] } : {}) },
    { id: 'C', name: 'Ligand', entity: '3', kind: 'ligand', residueStart: 8, residueCount: 1 },
  ]);
}
const registryOf = (bytes = domainAtoms()) => createAssetRegistry([{ id: 'motor', kind: 'atoms', version: 1, bytes }]);

describe('AATM author residue numbers', () => {
  it('decodes optional residueNumbers and exposes per-chain residueRange in the catalog', async () => {
    const decoded = decodeAtomsAsset(domainAtoms());
    expect(decoded.header.chains[0].residueNumbers).toEqual([10, 11, 12, 13, 14, 15]);
    const chains = atomsAssetChains(decoded);
    expect(chains.map(c => c.residueRange)).toEqual([[10, 15], [1, 2], undefined]);
    const registry = await registryOf();
    expect(() => validateAssetCatalog(registry.catalog)).not.toThrow();
    // Files without residueNumbers stay valid and expose no range.
    expect(atomsAssetChains(decodeAtomsAsset(domainAtoms(false))).every(c => c.residueRange === undefined)).toBe(true);
  });
  it('rejects inconsistent residueNumbers and catalog ranges', async () => {
    const chains = (numbers: unknown[]) => [{ id: 'A', name: 'A', kind: 'protein', residueStart: 0, residueCount: 2, residueNumbers: numbers as number[] }];
    const two = [{ position: [0, 0, 0] as V3, residue: 0 }, { position: [1, 0, 0] as V3, residue: 1 }];
    expect(() => decodeAtomsAsset(encodeAATM(two, chains([1])))).toThrow(/residueNumbers/);
    expect(() => decodeAtomsAsset(encodeAATM(two, chains([1, 2.5])))).toThrow(/residueNumbers/);
    expect(() => decodeAtomsAsset(encodeAATM([{ position: [0, 0, 0], residue: 0 }, { position: [1, 0, 0], residue: 5 }], chains([1, 2])))).toThrow(/outside chain/);
    const catalog = (await registryOf()).catalog;
    const bad = (range: unknown) => () => validateAssetCatalog(catalog.map(a => a.kind === 'atoms' ? { ...a, chains: a.chains.map(c => ({ ...c, residueRange: range })) } : a) as never);
    expect(bad([5, 1])).toThrow(/residue range/); expect(bad([1.5, 2])).toThrow(/residue range/); expect(bad([1])).toThrow(/residue range/);
  });
});

describe('residue-range atoms sources', () => {
  it('filters by author residue number, keeping chains, chain IDs, elements and groups, with distinct identities', async () => {
    clearAtomCaches();
    const registry = await registryOf(), hash = registry.catalog[0].hash, lease = registry.acquire([{ id: 'motor', hash }]);
    const base = { type: 'asset' as const, ref: { id: 'motor', hash }, bounds: { min: [0, 0, 0] as V3, max: [0, 0, 0] as V3 } };
    const head: AtomSourceDescriptor = { ...base, residues: [{ chain: 'A', from: 13, to: 15 }] };
    const buffer = prepareAtomSourceSync({ source: head, appearance: { colorBy: 'element' } }, lease);
    expect(buffer.count).toBe(6); expect(buffer.positions[0]).toBe(24);
    expect([...buffer.groups]).toEqual([3, 3, 4, 4, 5, 5]); expect([...buffer.chains!]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(buffer.chainIds).toEqual(['A', 'B', 'C']); expect([...buffer.elements!]).toEqual([0, 1, 2, 0, 1, 2]);
    // Two ranges on two chains; with `chains`, listed chains without a range stay whole.
    expect(prepareAtomSourceSync({ source: { ...base, residues: [{ chain: 'A', from: 10, to: 10 }, { chain: 'B', from: 2, to: 2 }] } }, lease).count).toBe(3);
    expect(prepareAtomSourceSync({ source: { ...base, chains: ['A', 'C'], residues: [{ chain: 'A', from: 10, to: 11 }] } }, lease).count).toBe(5);
    const core: AtomSourceDescriptor = { ...base, residues: [{ chain: 'A', from: 10, to: 12 }] };
    expect(sourceIdentity(core)).not.toBe(sourceIdentity(head));
    expect(sourceIdentity(base)).toBe(`asset:motor:${hash}:`);
    expect(prepareAtomSourceSync({ source: core }, lease)).not.toBe(prepareAtomSourceSync({ source: head }, lease));
    expect(() => prepareAtomSourceSync({ source: { ...base, residues: [{ chain: 'A', from: 100, to: 200 }] } }, lease)).toThrow(/no atoms/);
    lease.dispose();
    const old = await registryOf(domainAtoms(false)), oldLease = old.acquire([{ id: 'motor', hash: old.catalog[0].hash }]);
    expect(() => prepareAtomSourceSync({ source: { ...base, ref: { id: 'motor', hash: old.catalog[0].hash }, residues: [{ chain: 'A', from: 10, to: 12 }] } }, oldLease)).toThrow(/republish/);
  });
  it('compiles residues with conservative chain bounds and validates them at the VM boundary', async () => {
    const registry = await registryOf(), catalog = registry.catalog;
    const scene = await compile(`s.atoms('head', { source: { asset: 'motor', residues: [{ chain: 'A', from: 13, to: 15 }] } });`, { assetCatalog: catalog });
    const g = scene.lifecycle[0].elements![0].geometry;
    const chainA = (catalog[0] as { chains: { bounds: unknown }[] }).chains[0];
    expect(g.source).toMatchObject({ type: 'asset', residues: [{ chain: 'A', from: 13, to: 15 }], bounds: chainA.bounds });
    expect(() => validateAtomsGeometry(g, catalog)).not.toThrow();
    const assets = new SceneAssets(registry); assets.prepare(scene);
    await expect(prepareSceneAtoms([scene], undefined, assets)).resolves.toBeUndefined();
    assets.dispose();
    const fails = (source: string, pattern: RegExp, input = { assetCatalog: catalog }) => expect(compile(`s.atoms('x', { source: ${source} });`, input)).rejects.toThrow(pattern);
    await fails(`{ asset: 'motor', residues: [{ chain: 'Z', from: 1, to: 2 }] }`, /Unknown chain Z/);
    await fails(`{ asset: 'motor', chains: ['B'], residues: [{ chain: 'A', from: 10, to: 12 }] }`, /one of source.chains/);
    await fails(`{ asset: 'motor', residues: [{ chain: 'A', from: 12, to: 10 }] }`, /from <= to/);
    await fails(`{ asset: 'motor', residues: Array.from({ length: 65 }, (_, i) => ({ chain: 'A', from: i, to: i })) }`, /1–64/);
    await fails(`{ asset: 'motor', residues: [{ chain: 'C', from: 1, to: 1 }] }`, /republish/);
    await fails(`{ asset: 'motor', residues: [{ chain: 'A', from: 10, to: 12 }] }`, /republish/, { assetCatalog: (await registryOf(domainAtoms(false))).catalog });
    // Host validation: forged bounds or ranges fail even without the runtime.
    const forged = (source: object) => () => validateAtomsGeometry({ ...g, source: { ...g.source!, ...source } } as never, catalog);
    expect(forged({ bounds: { min: [0, 0, 0], max: [1, 1, 1] } })).toThrow(/bounds/);
    expect(forged({ residues: [{ chain: 'A', from: 3, to: 1 }] })).toThrow(/from <= to/);
    expect(forged({ residues: [{ chain: 'A', from: 1, to: 3, extra: 1 }] })).toThrow(/Unsupported/);
    expect(forged({ residues: [{ chain: 'C', from: 1, to: 1 }] })).toThrow(/republish/);
  });
  it('exposes the atoms descriptor to scenes through s.atomsInfo', async () => {
    const registry = await registryOf();
    const scene = await compile(`const info = s.atomsInfo('motor'); s.text('t', { text: info.chains.map(c => c.id + ':' + (c.residueRange ? c.residueRange.join('-') : '')).join(' ') });`, { assetCatalog: registry.catalog });
    expect(JSON.stringify(scene.lifecycle)).toContain('A:10-15 B:1-2 C:');
    await expect(compile(`s.atomsInfo('nope');`, { assetCatalog: registry.catalog })).rejects.toThrow(/Missing atoms asset/);
  });
});

type Bind = { id: string; cb: (t: number) => { position: number[]; rotation: number[] } };
function mockScene(info?: unknown) {
  const atoms: { id: string; props: any }[] = [], binds: Bind[] = [];
  const s: any = {
    time: Object.freeze({ time: true }),
    atoms: (id: string, props: any) => { atoms.push({ id, props: JSON.parse(JSON.stringify(props)) }); return { id }; },
    play: () => {}, wait: () => {},
    bind: (handle: any, _deps: any[], cb: Bind['cb']) => { binds.push({ id: handle.id, cb }); },
    atomsInfo: () => info,
    camera: { animate: (p: any) => ({ type: 'camera', ids: [], properties: p }) },
  };
  return { s, atoms, binds };
}
const near = (a: number[], b: number[], eps = 1e-9) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < eps;
/** World position of a local point (world units) under a bound pose. */
const place = (pose: { position: number[]; rotation: number[] }, local: V3) => kit.add(pose.position as V3, kit.qRotate(kit.qFromEuler(pose.rotation as V3), local));

describe('hinge motion and domains', () => {
  it('hinges about a fixed pivot with a smooth, slightly overshooting settle', () => {
    const ch = createChoreography(kit);
    const from = { position: [5, 0, 0] as V3, rotation: kit.qIdentity() };
    const sample = ch.hinge(from, { pivot: [0, 1, 0], axis: [0, 0, 1], angle: Math.PI / 2 });
    const pivotWorld = (u: number) => kit.add(sample(u).position, kit.qRotate(sample(u).rotation, [0, 1, 0]));
    for (const u of [0, 0.3, 0.75, 1]) expect(near(pivotWorld(u), [5, 1, 0])).toBe(true);
    expect(near(sample(0).position, from.position)).toBe(true);
    const tip = (u: number) => kit.add(sample(u).position, kit.qRotate(sample(u).rotation, [1, 1, 0]));
    expect(near(tip(1), [5, 2, 0])).toBe(true);
    expect(ch.hingeProgress(0.75)).toBeCloseTo(1.08, 12); expect(ch.hingeProgress(1)).toBe(1);
    expect(ch.hingeProgress(0.5)).toBeLessThan(1.08);
    // At rest at both ends and C¹ through the overshoot peak.
    for (const u of [0, 1, 0.75]) expect(Math.abs(ch.hingeProgress(Math.min(1, u + 1e-5)) - ch.hingeProgress(Math.max(0, u - 1e-5)))).toBeLessThan(1e-6);
    expect(ch.hingeProgress(0.75, 'smooth')).toBeLessThan(1); expect(ch.hingeProgress(0.4, 'linear')).toBe(0.4);
  });
  it('splits a structure into a core and attached domains that follow the core while hinging', () => {
    // Thermal jitter shares the core's rendered motion (checked on rendered frames below); here the geometry alone.
    const jitter = mockScene(); stage(jitter.s, { crowd: false }).domains('j', { asset: 'motor', parts: { a: { residues: [{ chain: 'A', from: 10, to: 12 }] }, b: { residues: [{ chain: 'A', from: 13, to: 15 }] } } });
    expect(jitter.atoms[0].props.thermal).toBeDefined(); expect(jitter.atoms[1].props.thermal).toBeUndefined();
    const m = mockScene();
    const st = stage(m.s, { crowd: false, scale: 0.1, thermal: false });
    const { whole, parts } = st.domains('kin', { asset: 'motor', position: [2, 0, 0], parts: { core: { residues: [{ chain: 'A', from: 10, to: 12 }] }, head: { residues: { chain: 'A', from: 13, to: 15 }, color: 'YELLOW' } } });
    expect(whole).toBeUndefined();
    expect(m.atoms.map(a => a.id)).toEqual(['kin-core', 'kin-head']);
    expect(m.atoms[1].props).toMatchObject({ source: { asset: 'motor', residues: [{ chain: 'A', from: 13, to: 15 }] }, color: 'YELLOW', colorBy: 'molecule', position: [2, 0, 0] });
    st.play(parts.core.moveTo([12, 0, 0]), { duration: 2 });
    st.play([parts.head.hinge({ pivot: [24, 0, 0], axis: [0, 0, 1], angle: 90 }), parts.core.moveTo([12, 20, 0])], { duration: 2 });
    const core = m.binds.find(b => b.id === 'kin-core')!.cb, head = m.binds.find(b => b.id === 'kin-head')!.cb;
    // Before the hinge the head rides rigidly with the core.
    for (const t of [0, 1, 2]) { expect(near(head(t).position, core(t).position, 1e-9)).toBe(true); expect(head(t).rotation.map(v => +v.toFixed(9))).toEqual(core(t).rotation.map(v => +v.toFixed(9))); }
    // During and after it, the pivot (24 Å → 2.4 world units, element-local) stays glued to the moving core.
    for (const t of [2.5, 3.5, 4, 6]) expect(near(place(head(t), [2.4, 0, 0]), place(core(t), [2.4, 0, 0]), 1e-9)).toBe(true);
    // End: a 90° turn about +z relative to the core; overshoot at 75% of the motion.
    const tipRel = (t: number) => kit.sub(place(head(t), [3.4, 0, 0]), place(core(t), [2.4, 0, 0]));
    expect(near(tipRel(4), [0, 1, 0], 1e-9)).toBe(true);
    expect(Math.atan2(tipRel(3.5)[1], tipRel(3.5)[0])).toBeCloseTo(Math.PI / 2 * 1.08, 9);
    // Seekable: bindings are pure functions of time.
    expect([5, 2.2, 3.7].map(t => head(t))).toEqual([3.7, 2.2, 5].map(t => head(t)).reverse());
  });
  it('adds the remainder as the core with rest: true and validates authoring mistakes', () => {
    const info = { chains: [{ id: 'A', residueRange: [10, 15] }, { id: 'B', residueRange: [1, 2] }, { id: 'C' }] };
    const m = mockScene(info);
    const st = stage(m.s, { crowd: false });
    const out = st.domains('kin', { asset: 'motor', parts: { neck: { residues: [{ chain: 'A', from: 12, to: 13 }] } }, rest: true });
    expect(Object.keys(out.parts)).toEqual(['neck']); expect(out.whole!.id).toBe('kin-rest');
    expect(m.atoms[0].props.source).toEqual({ asset: 'motor', chains: ['A', 'B', 'C'], residues: [{ chain: 'A', from: 10, to: 11 }, { chain: 'A', from: 14, to: 15 }] });
    expect(m.binds.map(b => b.id)).toEqual(['kin-neck']);
    const m2 = mockScene(info), st2 = stage(m2.s, { crowd: false });
    st2.domains('k', { asset: 'motor', chains: ['A'], parts: { all: { residues: [{ chain: 'A', from: 10, to: 12 }] }, b: { residues: [{ chain: 'A', from: 13, to: 15 }] } }, rest: false });
    expect(() => st2.domains('x', { asset: 'motor', chains: ['A'], parts: { a: { residues: [{ chain: 'A', from: 0, to: 99 }] } }, rest: true })).toThrow(/cover every residue/);
    expect(() => st2.domains('y', { asset: 'motor', parts: {} })).toThrow(/parts/);
    expect(() => st2.domains('y', { asset: 'motor', residues: [], parts: { a: { residues: [{ chain: 'A', from: 1, to: 2 }] } } })).toThrow(/per part/);
    expect(() => st2.domains('y', { asset: 'motor', chains: ['B'], parts: { a: { residues: [{ chain: 'A', from: 1, to: 2 }] } } })).toThrow(/not in chains/);
    const h = st2.get('k-b')!;
    expect(() => h.hinge({ axis: [0, 0, 1], angle: 10 })).toThrow(/pivot, axis, angle/);
    expect(() => h.hinge({ pivot: [0, 0, 0], axis: [0, 0, 0], angle: 10 })).toThrow(/nonzero/);
    expect(() => h.hinge({ pivot: 'nowhere', axis: [0, 0, 1], angle: 10 })).toThrow(/no site/);
  });
  it('compiles domains and hinges end to end, identically from the installable source', async () => {
    const registry = await registryOf();
    const body = `const st = molecularStage(s, { crowd: false });
      const { whole, parts } = st.domains('kin', { asset: 'motor', parts: { head: { residues: [{ chain: 'A', from: 13, to: 15 }] } }, rest: true, sites: { hinge: { position: [24, 0, 0], normal: [0, 0, 1] } } });
      st.play(parts.head.hinge({ pivot: 'hinge', axis: [0, 0, 1], angle: -40 }), { duration: 2 });`;
    const scene = await compile(body, { assetCatalog: registry.catalog });
    const elements = scene.lifecycle.flatMap(e => e.elements ?? []);
    expect(elements.find(e => e.id === 'kin-rest')!.geometry.source).toMatchObject({ chains: ['A', 'B', 'C'], residues: [{ chain: 'A', from: 10, to: 12 }] });
    const assets = new SceneAssets(registry); assets.prepare(scene);
    await expect(prepareSceneAtoms([scene], undefined, assets)).resolves.toBeUndefined();
    assets.dispose();
    const vmStage = new Function(`${molecularStageSource()}; return molecularStage;`)();
    const run = (make: any) => { const m = mockScene({ chains: [{ id: 'A', residueRange: [10, 15] }] }); const st = make(m.s, { crowd: false }); const { parts } = st.domains('d', { asset: 'motor', parts: { a: { residues: [{ chain: 'A', from: 10, to: 12 }] }, b: { residues: [{ chain: 'A', from: 13, to: 15 }] } } }); st.play(parts.b.hinge({ pivot: [24, 0, 0], axis: [0, 1, 0], angle: 30 }), { duration: 1 }); return m; };
    const host = run(stage), vm = run(vmStage);
    expect(vm.atoms).toEqual(host.atoms);
    for (const t of [0.2, 0.75, 1.5]) expect(vm.binds[0].cb(t)).toEqual(host.binds[0].cb(t));
  });
});

describe('round-2 review regressions', () => {
  it('keeps a hinged domain on its pivot in rendered frames, with thermal jitter on', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const { rotate } = await import('../src/geometry.js');
    const registry = await registryOf();
    const source = `export default scene({ mode: '3d' }, s => { const st = molecularStage(s, { crowd: false, seed: 5, thermal: { rotation: 0.05 } });
      const { parts } = st.domains('kin', { asset: 'motor', parts: { head: { residues: [{ chain: 'A', from: 13, to: 15 }] } }, rest: true, sites: { hinge: { position: [24, 0, 0], normal: [0, 0, 1] } } });
      st.play(parts.head.hinge({ pivot: 'hinge', axis: [0, 0, 1], angle: -90 }), { duration: 2 }); st.wait(1); });`;
    await withOfflineScene(source, {}, sampler => {
      for (const t of [0.5, 1.4, 2, 2.7]) {
        const f = sampler.sample(t), world = (id: string) => { const e = f.elements.find(x => x.id === id)!; return rotate([2.4, 0, 0], e.rotation).map((v, k) => v + e.position[k]); };
        const a = world('kin-rest'), b = world('kin-head');
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(1e-3);
      }
    }, { modelAssets: registry });
  });
  it('keeps the pivot with an unanimated, rotated core (authored Euler angles)', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const { rotate } = await import('../src/geometry.js');
    const registry = await registryOf();
    const source = `export default scene({ mode: '3d' }, s => { const st = molecularStage(s, { crowd: false, seed: 5, thermal: { rotation: 0.05 } });
      const { parts } = st.domains('kin', { asset: 'motor', rotation: [0, 2, 0], parts: { head: { residues: [{ chain: 'A', from: 13, to: 15 }] } }, rest: true });
      st.play(parts.head.hinge({ pivot: [24, 0, 0], axis: [0, 0, 1], angle: -60 }), { duration: 2 }); st.wait(1); });`;
    await withOfflineScene(source, {}, sampler => {
      for (const t of [0.5, 1.4, 2.6]) {
        const f = sampler.sample(t), world = (id: string) => { const e = f.elements.find(x => x.id === id)!; return rotate([2.4, 0, 0], e.rotation).map((v, k) => v + e.position[k]); };
        const a = world('kin-rest'), b = world('kin-head');
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(1e-3);
      }
    }, { modelAssets: registry });
  });
  it('carries an enzyme along the synthesis front without jumps, even with an offset', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const source = `export default scene({ mode: '3d' }, s => { const st = molecularStage(s, { crowd: false, thermal: false });
      const dna = st.dna('dna', { basePairs: 30, segments: [{ from: 4, to: 26, state: 'single', fill: {} }] });
      const pol = st.blob('pol', { radius: 20, position: [0, 4, 0] });
      st.play([dna.fill(1), dna.carry(pol, { offset: 14 })], { duration: 3, ease: 'linear' }); });`;
    await withOfflineScene(source, {}, sampler => {
      let prev: number[] | undefined, worst = 0;
      for (let t = 0.5; t <= 3; t += 0.004) {
        const p = sampler.sample(t).elements.find(e => e.id === 'pol')!.position;
        if (prev) worst = Math.max(worst, Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]));
        prev = p;
      }
      expect(worst).toBeLessThan(0.05);
    });
  });
});
