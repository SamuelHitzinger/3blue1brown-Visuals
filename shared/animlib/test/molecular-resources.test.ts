import { describe, expect, it } from 'vitest';
import { clearAtomCaches, decodeAtomsAsset, prepareAtomSource, prepareAtomSourceSync, registerAtomGenerator, registerAtomTestFixtures, fixtureAtomBuffer,
  validateAtomGenerator, atomGeneratorVersions, computeAtomBounds, quantizeProgress, progressNeighbours, atomsAssetChains } from '../src/molecular-resources.js';
import { AtomStore, collectAtomFrame, prepareSceneAtoms, INSTANCE_FLOATS } from '../src/atom-render.js';
import { createAssetRegistry } from '../src/asset-registry.js';
import { SceneAssets } from '../src/scene-assets.js';
import { compileSource, evaluateScene, getWorldBounds, getScreenBounds } from '../src/core.js';
import { cameraRay, pick } from '../src/spatial.js';
import { buildDrawItems } from '../src/render-geometry.js';
import { paletteResolver } from '../src/palette.js';
import { encodeAATM, twoChainAtoms } from './atoms-fixture.js';

registerAtomTestFixtures();
const compile = (body: string, input = {}) => compileSource(`export default scene({ mode: '3d' }, s => { ${body} });`, input, { executionLimitMs: 5000 });

describe('AATM decoding', () => {
  it('decodes positions, radii, chains, elements and residues with conservative bounds', () => {
    const atoms = decodeAtomsAsset(twoChainAtoms());
    expect(atoms.count).toBe(4); expect(atoms.chainIds).toEqual(['A', 'B']);
    expect([...atoms.chains]).toEqual([0, 0, 1, 1]); expect([...atoms.elements]).toEqual([0, 1, 2, 3]); expect([...atoms.groups]).toEqual([1, 1, 2, 3]);
    expect(atoms.radii[1]).toBeCloseTo(1.74); expect(atoms.bounds.min[0]).toBeCloseTo(-1.9); expect(atoms.bounds.max[0]).toBeCloseTo(14.02);
    expect(atoms.header.provenance?.accession).toBe('TEST');
  });
  it('builds the chain catalog in one pass over the atoms', () => {
    const chains = Array.from({ length: 40 }, (_, c) => ({ id: `C${c}`, name: `Chain ${c}`, entity: '1', kind: 'protein' as const }));
    const decoded = decodeAtomsAsset(encodeAATM(Array.from({ length: 400 }, (_, i) => ({ position: [i % 7, Math.floor(i / 10), (i * 13) % 5] as [number, number, number], chain: Math.floor(i / 10), radius: 1 + (i % 3) * 0.3 })), chains));
    let reads = 0;
    const counted = new Proxy(decoded.chains, { get: (target, key) => { if (typeof key === 'string' && /^\d+$/.test(key)) reads++; const v = Reflect.get(target, key); return typeof v === 'function' ? v.bind(target) : v; } });
    const summary = atomsAssetChains({ ...decoded, chains: counted });
    expect(reads).toBeLessThanOrEqual(decoded.count);
    summary.forEach((chain, c) => {
      const members = Array.from({ length: decoded.count }, (_, i) => i).filter(i => decoded.chains[i] === c);
      expect(chain.atomCount).toBe(members.length);
      const min = [0, 1, 2].map(a => Math.min(...members.map(i => decoded.positions[3 * i + a] - decoded.radii[i])));
      const max = [0, 1, 2].map(a => Math.max(...members.map(i => decoded.positions[3 * i + a] + decoded.radii[i])));
      expect(chain.bounds).toEqual({ min, max });
    });
  });
  it('rejects malformed files', () => {
    const good = twoChainAtoms();
    const corrupt = (edit: (b: Uint8Array, v: DataView) => void) => { const b = good.slice(); edit(b, new DataView(b.buffer)); return () => decodeAtomsAsset(b); };
    expect(corrupt(b => { b[0] = 66; })).toThrow(/magic/);
    expect(corrupt((_, v) => v.setUint32(4, 2, true))).toThrow(/version/);
    expect(() => decodeAtomsAsset(good.slice(0, good.length - 4))).toThrow(/length/);
    expect(corrupt((_, v) => v.setUint32(8, 1e9, true))).toThrow(/header length/);
    const json = JSON.parse(new TextDecoder().decode(good.subarray(12, 12 + new DataView(good.buffer).getUint32(8, true))));
    const radiusAt = (12 + JSON.stringify(json).length + 3 & ~3) + 12 * 4;
    expect(corrupt((_, v) => v.setFloat32(radiusAt, -1, true))).toThrow(/radius/);
    expect(() => decodeAtomsAsset(encodeAATM([{ position: [0, 0, 0], chain: 3 }]))).toThrow(/chain/);
  });
});

describe('preparation, coloring and caches', () => {
  it('colors by chain/element/molecule from palette tokens with deterministic value jitter, cached by identity', async () => {
    const registry = await createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms() }]);
    const descriptor = registry.catalog[0] as { kind: string; hash: string; chains: { id: string; atomCount: number }[] };
    expect(descriptor).toMatchObject({ kind: 'atoms', count: 4, chains: [{ id: 'A', atomCount: 2, kind: 'protein' }, { id: 'B', atomCount: 2, kind: 'dna' }] });
    const lease = registry.acquire([{ id: 'pair', hash: descriptor.hash }]);
    const source = { type: 'asset' as const, ref: { id: 'pair', hash: descriptor.hash }, bounds: { min: [0, 0, 0] as [number, number, number], max: [0, 0, 0] as [number, number, number] } };
    const byChain = await prepareAtomSource({ source, appearance: { colorBy: 'chain', chainColors: { A: 'RED', B: 'BLUE' } } }, lease);
    expect([...byChain.colors.slice(0, 3)]).toEqual([0xfc, 0x62, 0x55]); expect([...byChain.colors.slice(8, 11)]).toEqual([0x58, 0xc4, 0xdd]);
    const jittered = prepareAtomSourceSync({ source, appearance: { colorBy: 'molecule', color: 'GREY_C', valueJitter: 0.3 } }, lease);
    expect(new Set([0, 1, 2, 3].map(i => jittered.colors[4 * i])).size).toBeGreaterThan(1);
    expect(prepareAtomSourceSync({ source, appearance: { colorBy: 'molecule', color: 'GREY_C', valueJitter: 0.3 } }, lease)).toBe(jittered);
    const filtered = prepareAtomSourceSync({ source: { ...source, chains: ['B'] }, appearance: { colorBy: 'element' } }, lease);
    expect(filtered.count).toBe(2); expect(filtered.positions[0]).toBe(10); expect([...filtered.colors.slice(0, 3)]).toEqual([0xe6, 0x5a, 0x4c]);
    lease.dispose();
    expect(() => lease.resolveAtoms!(source.ref)).toThrow(/disposed/);
  });
  it('hashes atoms assets without SubtleCrypto (pure-JS SHA-256) and verifies caller sha256s', async () => {
    const reference = (await createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms() }])).catalog[0] as { hash: string };
    const crypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
    try {
      const registry = await createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms() }]);
      expect((registry.catalog[0] as { hash: string }).hash).toBe(reference.hash);
      await expect(createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms(), sha256: reference.hash }])).resolves.toBeDefined();
      await expect(createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms(), sha256: '0'.repeat(64) }])).rejects.toThrow(/hash mismatch/);
    } finally { if (crypto) Object.defineProperty(globalThis, 'crypto', crypto); }
    await expect(createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms(), sha256: '0'.repeat(64) }])).rejects.toThrow(/hash mismatch/);
  });
  it('runs registered generators once per quantized progress and validates their output', () => {
    clearAtomCaches();
    let calls = 0;
    registerAtomGenerator('counted', 2, (params, progress) => { calls++; return fixtureAtomBuffer({ count: params.count }, progress); }, p => { if ((p as { count: number }).count > 100) throw new Error('too many'); });
    const source = { type: 'generator' as const, name: 'counted', version: 2, params: { count: 50 } };
    const a = prepareAtomSourceSync({ source, progress: { opening: 0.5 } }), b = prepareAtomSourceSync({ source, progress: { opening: 0.505 } });
    expect(a).toBe(b); expect(calls).toBe(1);
    prepareAtomSourceSync({ source, progress: { opening: 0.6 } }); expect(calls).toBe(2);
    expect(quantizeProgress({ opening: 0.505 })).toEqual({ opening: 0.5 });
    expect(progressNeighbours({ opening: 0.51 })).toMatchObject({ lower: { opening: 0.5 }, upper: { opening: 0.53125 } });
    expect(() => validateAtomGenerator('counted', 2, { count: 500 })).toThrow(/too many/);
    expect(() => validateAtomGenerator('counted', 1, { count: 5 })).toThrow(/version 2/);
    expect(atomGeneratorVersions()).toMatchObject({ counted: 2, fixture: 1 });
    registerAtomGenerator('broken', 1, () => ({ count: 2, positions: new Float32Array(3), radii: new Float32Array(2), colors: new Uint8Array(8), groups: new Uint32Array(2), bounds: { min: [0, 0, 0], max: [0, 0, 0] }, identity: 'x' }), () => {});
    expect(() => prepareAtomSourceSync({ source: { type: 'generator', name: 'broken', version: 1, params: {} } })).toThrow(/positions/);
  });
  it('blends neighbouring progress states for smooth animation without re-generating every frame', () => {
    const store = new AtomStore();
    const geometry = { kind: 'atoms', source: { type: 'generator', name: 'fixture', version: 1, params: { count: 40 } }, scale: 0.1, colorBy: 'molecule', valueJitter: 0, progress: { opening: 0.25 + 0.5 / 32 } } as never;
    const blended = store.resolve(geometry, undefined, 'slot').buffer;
    const lower = prepareAtomSourceSync({ source: (geometry as { source: never }).source, progress: { opening: 0.25 } });
    const upper = prepareAtomSourceSync({ source: (geometry as { source: never }).source, progress: { opening: 0.25 + 1 / 32 } });
    expect(blended.positions[0]).toBeCloseTo((lower.positions[0] + upper.positions[0]) / 2, 5);
    expect(store.resolve(geometry, undefined, 'slot').buffer).toBe(blended);
  });
  it('enforces per-scene prepared and drawn atom budgets at preparation', async () => {
    const big = await compile(`s.atoms('a', { source: { generator: 'fixture', params: { count: 2100000 } } }); s.atoms('b', { source: { generator: 'fixture', params: { count: 2100000, seed: 2 } } });`);
    await expect(prepareSceneAtoms([big], undefined)).rejects.toThrow(/atom budget exceeded/);
    const drawn = await compile(`s.atoms('a', { source: { generator: 'fixture', params: { count: 5000 } }, instances: { transforms: Array.from({ length: 5000 }, () => [0,0,0, 0,0,0,1, 1]).flat() } });`);
    await expect(prepareSceneAtoms([drawn], undefined)).rejects.toThrow(/drawn atom budget/);
    const ok = await compile(`s.atoms('a', { source: { generator: 'fixture', params: { count: 3000 } }, instances: { transforms: Array.from({ length: 100 }, () => [0,0,0, 0,0,0,1, 1]).flat() } });`);
    await expect(prepareSceneAtoms([ok], undefined)).resolves.toBeUndefined();
  }, 30000);
  it('computes bounds over atom spheres', () => {
    expect(computeAtomBounds(new Float32Array([0, 0, 0, 2, 0, 0]), new Float32Array([1, 0.5]), 2)).toEqual({ min: [-1, -1, -1], max: [2.5, 1, 1] });
  });
});

describe('scene integration', () => {
  it('compiles asset sources against the catalog and leases them through SceneAssets', async () => {
    const registry = await createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms() }]);
    const scene = await compile(`s.atoms('m', { source: { asset: 'pair', chains: ['B'] }, chainColors: { B: Color.TEAL } });`, { assetCatalog: registry.catalog });
    const g = scene.lifecycle[0].elements![0].geometry;
    expect(g.source).toMatchObject({ type: 'asset', ref: { id: 'pair' }, chains: ['B'] });
    expect(g.colorBy).toBe('chain');
    await expect(compile(`s.atoms('m', { source: { asset: 'pair', chains: ['Z'] } });`, { assetCatalog: registry.catalog })).rejects.toThrow(/Unknown chain Z/);
    await expect(compile(`s.atoms('m', { source: { asset: 'nope' } });`, { assetCatalog: registry.catalog })).rejects.toThrow(/Missing atoms asset/);
    const assets = new SceneAssets(registry); assets.prepare(scene);
    await prepareSceneAtoms([scene], undefined, assets);
    expect(registry.stats().leases).toBe(1);
    const frame = evaluateScene(scene, 0), store = new AtomStore(assets);
    const atomFrame = collectAtomFrame(frame, [{ camera: frame.camera, width: 800, height: 450 }], store, undefined, 1)!;
    expect(atomFrame.draws[0]).toHaveLength(1); expect(atomFrame.draws[0][0].level.count).toBe(2);
    expect(atomFrame.instances.length).toBe(INSTANCE_FLOATS);
    assets.dispose(); expect(registry.stats().leases).toBe(0);
  });
  it('accepts molecular stage handles wherever the engine expects an element', async () => {
    const scene = await compile(`const st = molecularStage(s, { crowd: false, thermal: false });
      const a = st.blob('a', { radius: 10, seed: 1 }), b = st.blob('b', { radius: 10, seed: 2, position: [40, 0, 0] });
      const label = s.text('label', { text: 'A', fontSize: 0.4 });
      s.nextTo(label, a, 'up');
      s.group('pair', [a, b]);
      s.keep(a);
      st.wait(1);`);
    const ids = scene.lifecycle.flatMap(e => e.elements ?? []).map(e => e.id);
    expect(ids).toEqual(expect.arrayContaining(['a', 'b', 'label', 'pair']));
  });
  it('resolves nested atoms-asset dependencies (filament subunits) through the scene lease', async () => {
    clearAtomCaches();
    const registry = await createAssetRegistry([{ id: 'pair', kind: 'atoms', version: 1, bytes: twoChainAtoms() }, { id: 'other', kind: 'atoms', version: 1, bytes: encodeAATM([{ position: [0, 0, 0] }]) }]);
    const scene = await compile(`const st = molecularStage(s, { crowd: false, thermal: false });
      st.filament('fil', { count: 5, subunit: { asset: 'pair', chains: ['B'] }, subunitRadius: 8, assembled: 2 });
      st.play(st.get('fil').assemble(), { duration: 1, ease: 'linear' });`, { assetCatalog: registry.catalog });
    const g = scene.lifecycle.flatMap(e => e.elements ?? []).find(e => e.id === 'fil')!.geometry;
    const pair = registry.catalog.find(a => a.id === 'pair')!;
    expect(g.source).toMatchObject({ type: 'generator', name: 'helical-assembly', params: { subunit: { asset: 'pair', chains: ['B'] } }, assets: [{ id: 'pair', hash: pair.hash }] });
    await expect(compile(`s.atoms('f', { source: { generator: 'helical-assembly', params: { subunit: { asset: 'missing' } } } });`, { assetCatalog: registry.catalog })).rejects.toThrow(/Missing atoms asset: missing/);
    await expect(compile(`s.atoms('f', { source: { generator: 'helical-assembly', params: { subunit: { asset: 'pair', chains: ['Z'] } } } });`, { assetCatalog: registry.catalog })).rejects.toThrow(/Unknown chain Z/);
    await expect(compile(`s.atoms('f', { source: { generator: 'helical-assembly', params: { count: 2000, subunit: { asset: 'pair' } } } });`, { assetCatalog: registry.catalog })).resolves.toBeDefined();
    // A forged descriptor that drops or swaps the dependency fails host validation.
    const forged = (source: unknown) => ({ ...scene, lifecycle: scene.lifecycle.map(e => ({ ...e, elements: e.elements?.map(x => x.id === 'fil' ? { ...x, geometry: { ...x.geometry, source } } : x) })) }) as typeof scene;
    expect(() => new SceneAssets(registry).prepare(forged({ ...g.source, assets: undefined }))).toThrow(/dependency/);
    const other = registry.catalog.find(a => a.id === 'other')!;
    expect(() => new SceneAssets(registry).prepare(forged({ ...g.source, assets: [{ id: 'other', hash: other.hash }] }))).toThrow(/dependency|match/);
    // The engine leases the subunit with the scene, passes the chain-filtered buffer, and keys caches by its hash.
    const assets = new SceneAssets(registry); assets.prepare(scene);
    await prepareSceneAtoms([scene], undefined, assets);
    const buffer = prepareAtomSourceSync({ source: g.source!, progress: { assembled: 5 } }, assets);
    expect(buffer.count).toBe(5 * 2);
    expect(buffer.identity).toContain(pair.hash);
    const store = new AtomStore(assets), frame = evaluateScene(scene, 0.5);
    const atomFrame = collectAtomFrame(frame, [{ camera: frame.camera, width: 800, height: 450 }], store, undefined, 1)!;
    expect(atomFrame.draws[0][0].level.count).toBe(10);
    assets.dispose(); expect(registry.stats().leases).toBe(0);
    // Without a lease the dependency cannot be resolved.
    clearAtomCaches();
    expect(() => prepareAtomSourceSync({ source: g.source!, progress: { assembled: 5 } })).toThrow(/lease/);
  });
  it('derives world/screen bounds and sphere picks for atoms, including instances', async () => {
    const scene = await compile(`s.atoms('m', { source: { atoms: [[0,0,0],[10,0,0]] }, scale: 0.1, position: [1, 0, 0] });
      s.atoms('crowd', { source: { atoms: [[0,0,0]] }, scale: 0.1, instances: { transforms: [0,3,0, 0,0,0,1, 1, 0,-3,0, 0,0,0,1, 2] } });
      s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [1.5, 0, 0], distance: 10 }), { duration: 0 });`);
    const frame = evaluateScene(scene, 0);
    const b = getWorldBounds(frame, 'm')!;
    expect(b.min[0]).toBeCloseTo(1 - 0.19, 5); expect(b.max[0]).toBeCloseTo(1 + 1 + 0.19, 5);
    const crowd = getWorldBounds(frame, 'crowd')!;
    expect(crowd.max[1]).toBeCloseTo(3.19, 5); expect(crowd.min[1]).toBeCloseTo(-3 - 0.38, 5);
    expect(getScreenBounds(frame, 'm', { width: 800, height: 450 })).toBeTruthy();
    const ray = (x: number, y: number) => cameraRay(x, y, frame.camera, 800, 450);
    const hit = (x: number, y: number) => pick(frame, ray(x, y), new Set(['m', 'crowd']), frame.camera, 800, 450, undefined, [x, y]);
    // Atom centers project at x = 400 ± (0.5 world units × 450/8 px per unit); the gap between them is empty.
    const unit = 450 / 8;
    expect(hit(400 - 0.5 * unit, 225)?.id).toBe('m'); expect(hit(400 + 0.5 * unit, 225)?.id).toBe('m'); expect(hit(400, 225)).toBeUndefined();
    expect(hit(400 - 1.5 * unit, 225 - 3 * unit)?.id).toBe('crowd'); expect(hit(400 - 1.5 * unit, 225 + 3 * unit)?.id).toBe('crowd');
    expect(buildDrawItems(frame, frame.camera, 800, 450, paletteResolver())).toEqual([]);
  });
  it('draws a feathered glow halo behind text, excluded from layout bounds', async () => {
    const scene = await compileSource(`export default scene({}, s => { s.text('plain', { text: 'Hi' }); s.text('glow', { text: 'Hi', glow: { opacity: 0.6 }, position: [0, 2, 0] }); });`);
    const frame = evaluateScene(scene, 0), items = buildDrawItems(frame, frame.camera, 800, 450, paletteResolver());
    const halo = items.filter(i => i.component === 'glow');
    expect(halo.length).toBeGreaterThan(0);
    expect(halo.every(i => i.elementId === 'glow' && i.transparent)).toBe(true);
    const plain = getWorldBounds(frame, 'plain')!, glow = getWorldBounds(frame, 'glow')!;
    expect(glow.max[0] - glow.min[0]).toBeCloseTo(plain.max[0] - plain.min[0], 6);
  });
});

describe('multiscale molecular cinema', () => {
  it('animates recede and carries it to the atom instances', async () => {
    const scene = await compile(`const m = s.atoms('m', { source: { atoms: [[0,0,0],[4,0,0]] } });
      s.play(m.animate({ recede: 0.8 }), { duration: 2 });`);
    const store = new AtomStore();
    const at = (t: number) => { const frame = evaluateScene(scene, t); return collectAtomFrame(frame, [{ camera: frame.camera, width: 800, height: 450 }], store, undefined, 1)!; };
    expect(at(0).instances[23]).toBeCloseTo(0); expect(at(1).instances[23]).toBeGreaterThan(0.05); expect(at(2).instances[23]).toBeCloseTo(0.8);
    await expect(compile(`s.circle('c', { recede: 0.5 });`)).rejects.toThrow(/recede/);
    await expect(compile(`const m = s.atoms('m', { source: { atoms: [[0,0,0]] } }); s.play(m.animate({ recede: 2 }), { duration: 1 });`)).rejects.toThrow(/recede|range/);
  });
  it('fades clearView crowd instances in the camera sightline, for any camera pose', async () => {
    // Camera looks down -z at the origin from distance 20; one instance sits on the sightline, one off to the side.
    const scene = await compile(`s.atoms('crowd', { source: { atoms: [[0,0,0]] }, scale: 0.2, clearView: true, instances: { transforms: [0,0,10, 0,0,0,1, 1, 1.5,0,10, 0,0,0,1, 1, 0,0,-10, 0,0,0,1, 1] } });
      s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [0, 0, 0], distance: 20, height: 8, perspective: 1 }), { duration: 0 });`);
    const frame = evaluateScene(scene, 0);
    const out = collectAtomFrame(frame, [{ camera: frame.camera, width: 800, height: 800 }], new AtomStore(), undefined, 1)!;
    const xs = Array.from({ length: out.instances.length / INSTANCE_FLOATS }, (_, i) => out.instances[i * INSTANCE_FLOATS + 3]);
    expect(xs.sort()).toEqual([0, 1.5]); // the sightline blocker is gone; the side and background instances remain
    const plain = await compile(`s.atoms('crowd', { source: { atoms: [[0,0,0]] }, scale: 0.5, instances: { transforms: [0,0,10, 0,0,0,1, 1] } });
      s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [0, 0, 0], distance: 20, height: 8, perspective: 1 }), { duration: 0 });`);
    const f2 = evaluateScene(plain, 0);
    expect(collectAtomFrame(f2, [{ camera: f2.camera, width: 800, height: 800 }], new AtomStore(), undefined, 1)!.instances.length).toBe(INSTANCE_FLOATS);
  });
  it('builds bounded lipid membranes at any size, with cutaways', async () => {
    const { generateMembrane, membraneLayout } = await import('../src/molecular/index.js');
    const vesicle = generateMembrane({ radius: 400, seed: 2, lods: false });
    expect(membraneLayout({ radius: 400 }).leaflets).toHaveLength(2);
    expect(vesicle.count).toBeGreaterThan(50000);
    const cell = membraneLayout({ radius: 40000 });
    expect(cell.beads).toBeLessThanOrEqual(210000); expect(cell.leaflets).toHaveLength(1);
    const cut = generateMembrane({ radius: 400, seed: 2, lods: false, cutaway: { direction: [0, 1, 0], angle: 60 } });
    expect(cut.count).toBeLessThan(vesicle.count * 0.8);
    for (let i = 0; i < cut.count; i++) expect(cut.positions[3 * i + 1] / Math.hypot(cut.positions[3 * i], cut.positions[3 * i + 1], cut.positions[3 * i + 2])).toBeLessThan(Math.cos(Math.PI / 3) + 0.05);
    const sheet = generateMembrane({ shape: 'sheet', size: [600, 400], seed: 1, lods: false });
    expect(Math.abs(sheet.bounds.max[1] - sheet.bounds.min[1])).toBeLessThan(80);
    expect(() => generateMembrane({ shape: 'sheet', cutaway: { direction: [0, 1, 0], angle: 30 } })).toThrow(/sphere/);
  });
  it('centres a subunit exactly as the helical assembly places it', async () => {
    const { generateSubunit, generateHelicalAssembly } = await import('../src/molecular/index.js');
    const { createMolecularKit } = await import('../src/molecular/kit.js');
    const kit = createMolecularKit();
    const params = { subunit: { blob: { radius: 14 } }, seed: 3 };
    const sub = generateSubunit({ ...params, lods: false }), asm = generateHelicalAssembly({ ...params, count: 4, rise: 30, twist: 40, radius: 25 });
    const poses = kit.helicalPoses({ axis: [[-45, 0, 0], [45 + 1e-3, 0, 0]], count: 4, rise: 30, twist: 40, radius: 25 });
    for (const u of [0, 3]) for (const i of [0, sub.count - 1]) {
      const p = kit.add(poses[u].position, kit.qRotate(poses[u].rotation, [sub.positions[3 * i], sub.positions[3 * i + 1], sub.positions[3 * i + 2]]));
      for (let k = 0; k < 3; k++) expect(asm.positions[3 * (u * sub.count + i) + k]).toBeCloseTo(p[k], 3);
    }
  });
  it('coarsens large radius-sized blobs into bounded beads', async () => {
    const { generateBlob } = await import('../src/molecular/index.js');
    const small = generateBlob({ radius: 25, seed: 3, lods: false }), big = generateBlob({ radius: 150, seed: 3, lods: false });
    expect(big.count).toBeLessThan(80000);
    expect(big.radii[0]).toBeGreaterThan(small.radii[0] * 1.5);
    expect(generateBlob({ atoms: 60000, seed: 3, lods: false }).count).toBeGreaterThan(55000);
  });
});

describe('flexible tethers', () => {
  it('keeps a bead chain attached to two moving molecules at every seek time', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const source = `export default scene({ mode: '3d' }, s => { const st = molecularStage(s, { crowd: false, thermal: false });
      const a = st.blob('a', { radius: 20, position: [0, 0, 0] }), b = st.blob('b', { radius: 20, position: [10, 0, 0] });
      st.tether('link', { from: a, to: { of: b, site: { position: [0, 30, 0] } }, beads: 12 });
      st.play(b.moveTo([25, 5, 0]), { duration: 2 }); });`;
    const frames = await withOfflineScene(source, {}, sampler => Object.fromEntries([0, 0.5, 1, 2].map(t => [t, sampler.sample(t)])));
    const ends = (t: number) => {
      const frame = frames[t], link = frame.elements.find(e => e.id === 'link')!;
      const tr = (link.geometry as { instances: { transforms: number[] } }).instances.transforms, n = tr.length / 8;
      return { first: tr.slice(0, 3), last: tr.slice(8 * (n - 1), 8 * (n - 1) + 3), b: frame.elements.find(e => e.id === 'b')!.position };
    };
    for (const t of [0, 1, 2, 0.5]) {
      const e = ends(t);
      expect(Math.hypot(...e.first.map((v, k) => v - [0, 0, 0][k]))).toBeLessThan(1e-6);
      expect(Math.hypot(...e.last.map((v, k) => v - (e.b[k] + [0, 3, 0][k])))).toBeLessThan(1e-6);
    }
    expect(ends(2).last[0]).toBeGreaterThan(ends(0).last[0] + 10);
  });
  it('rejects reactive instances that change count', async () => {
    await expect(compile(`const m = s.atoms('m', { source: { atoms: [[0,0,0]] }, instances: { transforms: [0,0,0, 0,0,0,1, 1] } });
      s.bind(m, [s.time], t => ({ instances: { transforms: [0,0,0, 0,0,0,1, 1, 1,0,0, 0,0,0,1, 1] } })); s.wait(1);`)).rejects.toThrow(/instance count/);
  });
});

describe('round-1 review regressions', () => {
  it('tether ends follow the rendered transform, including thermal jitter', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const { rotate } = await import('../src/geometry.js');
    const source = `export default scene({ mode: '3d' }, s => { const st = molecularStage(s, { crowd: false, seed: 3 });
      const a = st.blob('a', { radius: 20 }), b = st.blob('b', { radius: 20, position: [10, 0, 0] });
      st.tether('link', { from: a, to: { of: b, site: { position: [0, 30, 0] } }, beads: 10 });
      st.play(b.moveTo([25, 5, 0]), { duration: 2 }); });`;
    await withOfflineScene(source, {}, sampler => {
      for (const t of [0.3, 1.1, 1.9]) {
        const f = sampler.sample(t), get = (id: string) => f.elements.find(e => e.id === id)!;
        const tr = (get('link').geometry as { instances: { transforms: number[] } }).instances.transforms, n = tr.length / 8;
        const a = get('a'), b = get('b'), site = rotate([0, 3, 0], b.rotation).map((v, k) => v + b.position[k]);
        expect(Math.hypot(...[0, 1, 2].map(k => tr[k] - a.position[k]))).toBeLessThan(1e-4);
        expect(Math.hypot(...[0, 1, 2].map(k => tr[8 * (n - 1) + k] - site[k]))).toBeLessThan(1e-4);
      }
    });
  });
  it('fades crowd instances continuously across the target depth (no popping)', async () => {
    const at = async (z: number) => {
      const scene = await compile(`s.atoms('crowd', { source: { atoms: [[0,0,0]] }, scale: 0.2, clearView: true, instances: { transforms: [0,0,${z}, 0,0,0,1, 1] } });
        s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [0, 0, 0], distance: 20, height: 8, perspective: 1 }), { duration: 0 });`);
      const f = evaluateScene(scene, 0), out = collectAtomFrame(f, [{ camera: f.camera, width: 800, height: 800 }], new AtomStore(), undefined, 1)!;
      return out.instances.length ? out.instances[15] : 0; // wiggle.w = instance scale after fading
    };
    const near = await at(0.37909), nearer = await at(0.37911);
    expect(Math.abs(near - nearer)).toBeLessThan(0.01);
  });
  it('keeps instance seeds when a reactive update omits them', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    await withOfflineScene(`export default scene({ mode: '3d' }, s => { const m = s.atoms('m', { source: { atoms: [[0,0,0]] }, instances: { transforms: [0,0,0, 0,0,0,1, 1], seeds: [123] } });
      s.bind(m, [s.time], t => ({ instances: { transforms: [t,0,0, 0,0,0,1, 1] } })); s.wait(1); });`, {}, sampler => {
      expect((sampler.sample(0.5).elements[0].geometry as { instances: { seeds?: number[] } }).instances.seeds).toEqual([123]);
    });
  });
});
