import { describe, expect, it } from 'vitest';
import { stage, molecularStageSource, molecularStageFactories, createMolecularKit, createChoreography, buildDna, dnaFillFront, validateDnaParams, validateHelicalAssemblyParams, validateCrowdSpeciesParams, validateBlobParams, generateBlob, createMolecularStage, BLOB_PARAM_KEYS, DNA_PARAM_KEYS, HELICAL_ASSEMBLY_PARAM_KEYS } from '../src/molecular/index.js';

type Bind = { id: string; cb: (t: number) => { position: number[]; rotation: number[] } };
function mockScene() {
  const atoms: { id: string; props: any; time: number }[] = [], plays: { actions: any[]; timing: any; time: number }[] = [], binds: Bind[] = [];
  let cursor = 0;
  const s: any = {
    time: Object.freeze({ time: true }),
    atoms: (id: string, props: any) => { atoms.push({ id, props: JSON.parse(JSON.stringify(props)), time: cursor }); return { id, animate: (p: any) => ({ ids: [id], type: 'animate', properties: p }), fadeIn: () => ({ ids: [id], type: 'animate', properties: { opacity: 1 }, fromOpacity: 0 }), fadeOut: () => ({ ids: [id], type: 'animate', properties: { opacity: 0 } }) }; },
    play: (actions: any, timing: any) => { plays.push({ actions: Array.isArray(actions) ? actions : [actions], timing, time: cursor }); cursor += timing.duration; },
    wait: (seconds: number) => { cursor += seconds; },
    bind: (handle: any, deps: any[], cb: Bind['cb']) => { expect(deps).toEqual([s.time]); binds.push({ id: handle.id, cb }); },
    camera: { animate: (p: any) => ({ type: 'camera', ids: [], properties: p }) },
  };
  return { s, atoms, plays, binds, cursor: () => cursor };
}
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bindOf = (m: ReturnType<typeof mockScene>, id: string) => { const b = m.binds.find(x => x.id === id); if (!b) throw new Error(`no binding for ${id}`); return b.cb; };
const kit = createMolecularKit();
const rotate = (e: number[], v: number[]) => kit.qRotate(kit.qFromEuler(e as [number, number, number]), v as [number, number, number]);

/** A small generic scene: a protein finds a site on DNA, rides it, then leaves. */
function exampleScene(make: (s: any, o: any) => any) {
  const m = mockScene();
  const st = make(m.s, { scale: 0.1, seed: 4, camera: { distance: 60 } });
  const dna = st.dna('dna', { basePairs: 120, segments: [{ from: 50, to: 70, state: 'open' }] });
  const protein = st.blob('protein', { radius: 30, position: [30, 25, 0], sites: { face: { position: [0, -30, 0], normal: [0, -1, 0] } } });
  const fil = st.filament('fil', { count: 10, assembled: 0, position: [0, -30, 0] });
  st.play([protein.dock(dna, { site: { basePair: 40, groove: 'major' }, ownSite: 'face' }), dna.open()], { duration: 4 });
  st.play([dna.moveTo([5, 2, 0]), fil.assemble()], { duration: 3, ease: 'linear' });
  st.wait(1);
  st.play(protein.release({ distance: 80 }), { duration: 2 });
  return { m, st, dna, protein, fil };
}

describe('molecular stage facade', () => {
  it('emits contract atoms descriptors with good defaults', () => {
    const { m } = exampleScene(stage);
    const dna = m.atoms.find(a => a.id === 'dna')!;
    expect(dna.props.source).toMatchObject({ generator: 'dna', version: 1 });
    expect(() => validateDnaParams(dna.props.source.params)).not.toThrow();
    expect(dna.props).toMatchObject({ scale: 0.1, colorBy: 'molecule', valueJitter: 0, progress: { opening: 0 } });
    expect(dna.props.thermal).toMatchObject({ frequency: 0.3 });
    expect(dna.props.thermal.amplitude).toBeCloseTo(0.12, 6);
    const fil = m.atoms.find(a => a.id === 'fil')!;
    expect(fil.props.progress).toEqual({ assembled: 0 });
    expect(() => validateHelicalAssemblyParams(fil.props.source.params)).not.toThrow();
    expect(() => validateBlobParams(m.atoms.find(a => a.id === 'protein')!.props.source.params)).not.toThrow();
    // Crowd is on by default, created before time first advances, as instanced species.
    const crowd = m.atoms.filter(a => a.id.startsWith('crowd-'));
    expect(crowd.length).toBeGreaterThan(1);
    for (const c of crowd) {
      expect(c.time).toBe(0);
      expect(c.props.instances.transforms.length).toBe(8 * c.props.instances.seeds.length);
      expect(() => validateCrowdSpeciesParams(c.props.source.params)).not.toThrow();
      expect(c.props.thermal.amplitude).toBeGreaterThan(dna.props.thermal.amplitude);
    }
    // Camera set once at creation.
    expect(m.plays[0]).toMatchObject({ timing: { duration: 0 }, actions: [{ type: 'camera' }] });
  });

  it('preserves every constructor generator parameter that shares a name with a style key', () => {
    const m = mockScene(), st = stage(m.s, { crowd: false, thermal: false });
    st.blob('small', { radius: 10, seed: 3, valueJitter: 0.2, color: '#808080', position: [1, 0, 0] });
    st.blob('large', { radius: 60, seed: 3, position: [9, 0, 0] });
    st.filament('fil', { count: 4, radius: 45, subunitRadius: 18, assembled: 2 });
    st.dna('dna', { basePairs: 12, valueJitter: 0.1, color: 'RED', progress: { opening: 0 } });
    const params = (id: string) => m.atoms.find(a => a.id === id)!.props.source.params;
    expect(params('small')).toEqual({ seed: 3, radius: 10, valueJitter: 0.2, color: '#808080' });
    expect(params('large')).toMatchObject({ radius: 60 });
    expect(params('fil')).toMatchObject({ count: 4, radius: 45 });
    expect(params('fil')).not.toHaveProperty('subunitRadius');
    expect(params('dna')).toMatchObject({ basePairs: 12, valueJitter: 0.1 });
    expect(() => validateBlobParams(params('small'))).not.toThrow();
    expect(() => validateHelicalAssemblyParams(params('fil'))).not.toThrow();
    expect(() => validateDnaParams(params('dna'))).not.toThrow();
    // Collision radii follow the generated geometry.
    const extent = (id: string) => { const b = generateBlob(params(id)).bounds; return Math.max(...b.max.map((v, i) => v - b.min[i])) / 2; };
    expect(extent('large') / extent('small')).toBeGreaterThan(4);
    // Every generator key that is facade-owned is so deliberately (progress is driven via props.progress).
    const { facadeKeys } = createMolecularStage({ kit, choreography: createChoreography(kit) });
    expect(BLOB_PARAM_KEYS.filter(k => facadeKeys.blob.includes(k))).toEqual([]);
    expect(DNA_PARAM_KEYS.filter(k => facadeKeys.dna.includes(k))).toEqual(['progress']);
    expect(HELICAL_ASSEMBLY_PARAM_KEYS.filter(k => facadeKeys.filament.includes(k))).toEqual(['progress']);
  });
  it('keeps the crowd clear of the protagonists', () => {
    const { m, st } = exampleScene(stage);
    const dnaG = buildDna({ basePairs: 120 });
    for (const c of m.atoms.filter(a => a.id.startsWith('crowd-'))) {
      const t = c.props.instances.transforms, center = c.props.position;
      for (let i = 0; i < t.length; i += 8) {
        // Instance translations are element-local world units.
        const world = [center[0] + t[i], center[1] + t[i + 1], center[2] + t[i + 2]];
        // Distance to the DNA axis (straight along x through the origin at t = 0).
        if (Math.abs(world[0]) < dnaG.model.basePairs * 3.38 * 0.05) expect(Math.hypot(world[1], world[2])).toBeGreaterThan(1.6 + 2.5 - 1e-6);
      }
    }
  });

  it('marks crowds to yield to the live camera and allows one crowd per region', () => {
    const { m } = exampleScene(stage);
    const crowds = m.atoms.filter(a => a.id.startsWith('crowd-'));
    expect(crowds.length).toBeGreaterThan(0);
    for (const c of crowds) expect(c.props.clearView).toBe(true);
    const m2 = mockScene(), st = stage(m2.s, { scale: 0.1, seed: 2, crowd: false });
    st.blob('a', { radius: 20 });
    st.crowd({ center: [0, 0, 0], volume: [20, 10, 10] }); st.crowd({ center: [60, 0, 0], volume: [20, 10, 10] });
    const ids = m2.atoms.map(a => a.id).filter(id => id.startsWith('crowd-'));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some(id => id.startsWith('crowd-1-'))).toBe(true);
  });

  it('fills a crowd inside an enclosing membrane, never in the bilayer, and keeps a small vesicle empty', () => {
    const m = mockScene(), st = stage(m.s, { scale: 0.1, seed: 3, crowd: false });
    st.membrane('cell', { radius: 2000 });
    st.blob('protein', { radius: 30, position: [0, 0, 0] });
    st.membrane('vesicle', { radius: 120, position: [45, 0, 0] });
    st.crowd({ density: 0.2 });
    let inside = 0;
    for (const c of m.atoms.filter(a => a.id.startsWith('crowd-'))) {
      const t = c.props.instances.transforms, o = c.props.position;
      for (let i = 0; i < t.length; i += 8) {
        const w = [o[0] + t[i], o[1] + t[i + 1], o[2] + t[i + 2]], rCell = Math.hypot(...w), rVes = Math.hypot(w[0] - 45, w[1], w[2]);
        if (rCell < 200) inside++;
        expect(Math.abs(rCell - 200)).toBeGreaterThan(2);
        expect(rVes).toBeGreaterThan(12);
      }
    }
    expect(inside).toBeGreaterThan(100);
  });

  it('couples camera height to distance so a distance alone zooms', () => {
    const m = mockScene(), cams: any[] = [];
    m.s.camera.animate = (p: any) => { cams.push(p); return { type: 'camera', ids: [], properties: p }; };
    const st = stage(m.s, { scale: 0.1, crowd: false, camera: { distance: 100 } });
    expect(cams[0]).toMatchObject({ distance: 100, height: 36 });
    st.camera.focus([0, 0, 0], { height: 9 });
    expect(cams[1]).toMatchObject({ distance: 25, height: 9 });
    st.camera.focus([0, 0, 0], { distance: 10, height: 2 });
    expect(cams[2]).toMatchObject({ distance: 10, height: 2 });
  });

  it('reuses a small bank of blob shapes for anonymous molecules', () => {
    const m = mockScene(), st = stage(m.s, { crowd: false });
    for (let i = 0; i < 40; i++) st.blob(`b${i}`, { radius: 20 });
    const seeds = new Set(m.atoms.map(a => a.props.source.params.seed));
    expect(seeds.size).toBeLessThanOrEqual(6);
  });

  it('instances a static filament at exactly the assembled subunit poses', () => {
    const m = mockScene(), st = stage(m.s, { scale: 0.1, crowd: false, thermal: false });
    st.filament('track', { instanced: true, count: 30, rise: 9.2, twist: 27.7, radius: 100, subunit: { blob: { radius: 20 } } });
    const props = m.atoms.find(a => a.id === 'track')!.props;
    expect(props.source).toMatchObject({ generator: 'subunit', params: { subunit: { blob: { radius: 20 } } } });
    expect(props.thermal).toBeUndefined();
    const poses = kit.helicalPoses({ axis: [[-9.2 * 29 / 2, 0, 0], [9.2 * 29 / 2 + 1e-3, 0, 0]], count: 30, rise: 9.2, twist: 27.7, radius: 100 });
    const t = props.instances.transforms;
    expect(t.length).toBe(30 * 8);
    for (let u = 0; u < 30; u++) for (let k = 0; k < 3; k++) expect(t[8 * u + k]).toBeCloseTo(poses[u].position[k] * 0.1, 6);
    expect(() => st.filament('bad', { instanced: true, assembled: 2 })).toThrow(/static/);
    expect(() => st.filament('typo', { instanced: true, riise: 3 })).toThrow(/riise/);
    expect(() => st.filament('neg', { instanced: true, rise: -1 })).toThrow(/rise/);
    st.filament('s1', { instanced: true, seed: 1 }); st.filament('s2', { instanced: true, seed: 2 });
    const seedOf = (id: string) => m.atoms.find(a => a.id === id)!.props.source.params.seed;
    expect([seedOf('s1'), seedOf('s2')]).toEqual([1, 2]);
  });

  it('docks continuously onto a DNA site, rides along, and releases', () => {
    const { m, dna, protein } = exampleScene(stage);
    const cb = bindOf(m, 'protein');
    let previous = cb(0);
    expect(dist(previous.position, [30, 25, 0])).toBeLessThan(1e-9);
    let maxStep = 0;
    for (let t = 0.01; t <= 10.0001; t += 0.01) {
      const next = cb(t);
      expect(next.position.every(Number.isFinite)).toBe(true);
      maxStep = Math.max(maxStep, dist(next.position, previous.position));
      previous = next;
    }
    expect(maxStep).toBeLessThan(0.4); // world units per 10 ms: no pops
    // At docking end the protein's face site coincides with the DNA major-groove site.
    const atDock = cb(4), site = dna.site({ basePair: 40, groove: 'major' }, 4);
    const face = [atDock.position[0] + rotate(atDock.rotation, [0, -3, 0])[0], atDock.position[1] + rotate(atDock.rotation, [0, -3, 0])[1], atDock.position[2] + rotate(atDock.rotation, [0, -3, 0])[2]];
    expect(dist(face, site.position)).toBeLessThan(1e-6);
    // Faces oppose: protein face normal = −site normal.
    const n = rotate(atDock.rotation, [0, -1, 0]);
    expect(n[0] * site.normal[0] + n[1] * site.normal[1] + n[2] * site.normal[2]).toBeCloseTo(-1, 6);
    // While the DNA drifts, the docked protein keeps its relative pose.
    const dnaCb = bindOf(m, 'dna');
    for (const t of [5, 6.5, 8]) {
      const d = dnaCb(t), p = cb(t);
      const rel = kit.qRotate(kit.qConj(kit.qFromEuler(d.rotation as [number, number, number])), kit.sub(p.position as [number, number, number], d.position as [number, number, number]));
      const rel4 = kit.qRotate(kit.qConj(kit.qFromEuler(dnaCb(4).rotation as [number, number, number])), kit.sub(cb(4).position as [number, number, number], dnaCb(4).position as [number, number, number]));
      expect(dist(rel, rel4)).toBeLessThan(1e-6);
    }
    expect(dist(dnaCb(7).position, [5, 2, 0])).toBeLessThan(1e-9);
    // After release it ends 8 world units (80 Å) away from where it started releasing.
    expect(dist(cb(10).position, cb(8).position)).toBeGreaterThan(7);
    expect(dist(cb(12).position, cb(10).position)).toBe(0);
    expect(protein.pose(10).position).toEqual(cb(10).position);
  });

  it('is seekable: bindings are pure functions of time', () => {
    const { m } = exampleScene(stage);
    const cb = bindOf(m, 'protein');
    const times = [9.3, 0.4, 7.1, 3.99, 2.2, 9.3, 0];
    const first = times.map(t => cb(t));
    const { m: again } = exampleScene(stage);
    const cb2 = bindOf(again, 'protein');
    expect([...times].reverse().map(t => cb2(t)).reverse()).toEqual(first);
  });

  it('forwards progress and engine actions while keeping the clock in step', () => {
    const { m, st } = exampleScene(stage);
    const open = m.plays.find(p => p.actions.some(a => a.properties?.progress?.opening === 1))!;
    expect(open.time).toBe(0); expect(open.timing.duration).toBe(4);
    const assemble = m.plays.find(p => p.actions.some(a => a.properties?.progress?.assembled === 10))!;
    expect(assemble.timing).toEqual({ duration: 3, ease: 'linear' });
    expect(st.now()).toBe(m.cursor());
    expect(st.now()).toBe(10);
  });

  it('runs identically from its installable self-contained source', () => {
    const vmStage = new Function(`${molecularStageSource()}; return molecularStage;`)();
    const host = exampleScene(stage), vm = exampleScene(vmStage);
    expect(vm.m.atoms).toEqual(host.m.atoms);
    for (const t of [0.5, 3.2, 6, 9.9]) expect(bindOf(vm.m, 'protein')(t)).toEqual(bindOf(host.m, 'protein')(t));
    for (const factory of Object.values(molecularStageFactories)) expect(() => new Function(`return (${factory.toString()})`)()).not.toThrow();
  });

  it('anchors match generated DNA geometry', () => {
    const m = mockScene();
    const st = stage(m.s, { crowd: false });
    const path: [number, number, number][] = [[0, 0, 0], [200, 80, 0], [400, 0, 60]];
    const h = st.dna('curvy', { path, position: [1, 2, 3] });
    const g = buildDna({ path });
    for (const bp of [0, 37, g.model.basePairs - 1]) {
      const a = h.anchor(bp), o = [g.model.o[3 * bp], g.model.o[3 * bp + 1], g.model.o[3 * bp + 2]];
      expect(dist(a, [1 + o[0] * 0.1, 2 + o[1] * 0.1, 3 + o[2] * 0.1])).toBeLessThan(1e-9);
    }
  });

  it('approaches partners with clearance and stops at the requested gap', () => {
    const m = mockScene();
    const st = stage(m.s, { crowd: false, thermal: false });
    const a = st.structure('a', { asset: 'atoms:example', radius: 40 });
    const b = st.blob('b', { radius: 20, position: [-30, 0, 0] });
    st.play(b.approach(a, { gap: 10 }), { duration: 5 });
    const cb = bindOf(m, 'b');
    for (let t = 0; t <= 5; t += 0.05) expect(Math.hypot(...cb(t).position)).toBeGreaterThan((40 + 23) * 0.1 - 1e-6);
    expect(Math.hypot(...cb(5).position)).toBeCloseTo((40 + 23 + 10) * 0.1, 6);
    expect(m.atoms[0].props.thermal).toBeUndefined();
    expect(m.atoms[0].props.source).toEqual({ asset: 'atoms:example' });
  });

  it('fits the crowd around chromatin and junction protagonists', () => {
    const m = mockScene();
    const st = stage(m.s, { crowd: { density: 0.1, seed: 2 } });
    expect(st.look).toMatchObject({ background: '#071226', fog: { color: '#071226' }, depthOfField: { maxBlur: 0.014 } });
    st.chromatin('fibre', { nucleosomes: 6, arrangement: 'string' });
    st.dna('hj', { topology: 'junction', junction: { arms: [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]].map(d => ({ direction: d, basePairs: 20 })) }, position: [0, 60, 0] });
    st.wait(1);
    const crowd = m.atoms.filter(a => a.id.startsWith('crowd-'));
    expect(crowd.length).toBeGreaterThan(0);
    for (const c of crowd) {
      const t = c.props.instances.transforms;
      for (let i = 0; i < t.length; i += 8) {
        const w = [c.props.position[0] + t[i], c.props.position[1] + t[i + 1], c.props.position[2] + t[i + 2]];
        if (Math.abs(w[0]) < 30) expect(Math.hypot(w[1], w[2])).toBeGreaterThan(10);        // fibre radius ~10.5 nm
        expect(Math.hypot(w[0], w[1] - 60, w[2])).toBeGreaterThan(2.4 - 1e-6);            // junction centre
      }
    }
  });

  it('drives DNA synthesis / resection: progress keys, dna.fill / dna.trim, and a front that matches the generator', () => {
    const m = mockScene();
    const st = stage(m.s, { crowd: false, thermal: false });
    const path: [number, number, number][] = [[0, 0, 0], [150, 60, 0], [300, 0, 40]];
    const segments = [{ from: 20, to: 60, state: 'single', fill: {} }, { from: 70, to: 85, state: 'single', keep: 2, trim: { progress: 'resect' } }];
    const dna = st.dna('dna', { path, basePairs: 90, segments, position: [1, 2, 3] });
    expect(m.atoms[0].props.progress).toEqual({ synthesis: 0, resect: 0 });
    expect(() => validateDnaParams(m.atoms[0].props.source.params)).not.toThrow();
    const g = buildDna({ path, basePairs: 90, segments: segments as never });
    // Front at any requested value equals the generator's boundary (world = position + 0.1 · local Å).
    let last = Infinity;
    for (let k = 0; k <= 10; k++) { const p = k / 10;
      dna.fill(p);
      const f = dna.front(), ref = dnaFillFront(g.model, 'synthesis', p)!;
      expect(f.basePair).toBeCloseTo(ref.basePair, 9);
      expect(dist(f.position, [1 + ref.position[0] * 0.1, 2 + ref.position[1] * 0.1, 3 + ref.position[2] * 0.1])).toBeLessThan(1e-9);
      expect(f.basePair).toBeLessThanOrEqual(last + 1e-9); last = f.basePair;      // strand 2: 5'→3' runs toward bp 20
      expect(Math.hypot(...f.normal)).toBeCloseTo(1, 9); expect(Math.hypot(...f.tangent)).toBeCloseTo(1, 9);
    }
    expect(dna.front('resect').basePair).toBe(70);
    // Progress actions carry only their own keys (concurrent fill and trim tracks do not conflict).
    expect(dna.trim(1, 'resect')).toEqual(expect.objectContaining({ ids: ['dna'], properties: { progress: { resect: 1 } } }));
    expect(dna.front('resect').basePair).toBe(85);
    expect(() => dna.front('opening')).toThrow(/no segment fill \/ trim or invasion.fill driven by progress "opening"/);
    expect(() => st.dna('plain', { basePairs: 12 }).fill()).toThrow(/plain.fill\(\): no segment fill \/ trim or invasion.fill is driven by progress "synthesis"/);
    expect(() => dna.trim(1)).toThrow(/"resection"/);
    expect(() => st.dna('c', { topology: 'chromatin', segments: [{ from: 1, to: 5, state: 'single', fill: {} }] }).front()).toThrow(/not a duplex/);
    const inv = st.dna('inv', { basePairs: 50, invasion: { from: 10, to: 30, fill: { basePairs: 6, progress: 'extend' } } });
    expect(m.atoms.find(a => a.id === 'inv')!.props.progress).toEqual({ invasion: 0, extend: 0 });
    expect(inv.front('extend').basePair).toBe(25);
  });

  it('follows played fill tracks over time and carries an enzyme on the front', () => {
    const m = mockScene();
    const st = stage(m.s, { crowd: false, thermal: false });
    const dna = st.dna('dna', { basePairs: 80, segments: [{ from: 10, to: 69, state: 'single', keep: 2, fill: {} }] });
    const pol = st.blob('pol', { radius: 30, position: [0, 8, 0] });
    st.play(pol.moveTo(dna.front().position), { duration: 1 });
    st.play([dna.fill(0.5), dna.carry(pol, { offset: 12 })], { duration: 4, ease: 'linear' });
    st.play([dna.fill(1), dna.carry(pol, { offset: 12 })], { duration: 2 });
    const cb = bindOf(m, 'pol'), g = buildDna({ basePairs: 80, segments: [{ from: 10, to: 69, state: 'single', keep: 2, fill: {} }] });
    // Time-sampled fronts follow the engine's interpolation (linear, then smooth).
    expect(dna.front('synthesis', 3).basePair).toBeCloseTo(dnaFillFront(g.model, 'synthesis', 0.25)!.basePair, 9);
    expect(dna.front('synthesis', 6).basePair).toBeCloseTo(dnaFillFront(g.model, 'synthesis', 0.75)!.basePair, 9);
    expect(dna.front('synthesis', 0.5).basePair).toBe(10);
    // The carried enzyme ends each play exactly on the front (offset along the normal), and moves forward monotonically.
    for (const t of [5, 7]) { const f = dna.front('synthesis', t); expect(dist(cb(t).position, kit.add(f.position, kit.scale(f.normal, 1.2)))).toBeLessThan(1e-9); }
    let x = -Infinity;
    for (let t = 1; t <= 7; t += 0.05) { const px = dna.front('synthesis', t).position[0]; expect(px).toBeGreaterThanOrEqual(x - 1e-9); x = px; }
    expect(() => dna.carry(pol, { key: 'nope' })).toThrow(/driven by progress "nope"/);
  });

  it('reports authoring mistakes clearly', () => {
    const m = mockScene();
    expect(() => stage({ play() {}, wait() {} })).toThrow(/s.atoms/);
    const st = stage(m.s, { crowd: false });
    const p = st.blob('p');
    expect(() => st.play([p.moveTo([1, 0, 0]), p.wander()], { duration: 1 })).toThrow(/two motions/);
    expect(() => st.blob('p')).toThrow(/Duplicate/);
    expect(() => st.structure('x', {})).toThrow(/asset/);
    expect(() => p.site('nowhere')).toThrow(/no site/);
    expect(() => st.dna('c', { topology: 'chromatin' }).anchor(3)).toThrow(/not a duplex/);
  });

  it('exposes choreography samplers with zero end velocity and exact docking', () => {
    const ch = createChoreography(kit);
    const from = { position: [50, 40, 0] as [number, number, number], rotation: kit.qIdentity() };
    const { sample, final } = ch.dock(from, { site: { position: [0, 10, 0], normal: [0, 1, 0] }, moverRadius: 8, partnerRadius: 10 });
    expect(dist(sample(1).position, final.position)).toBeLessThan(1e-9);
    expect(dist(sample(0).position, from.position)).toBeLessThan(1e-9);
    expect(dist(sample(1e-4).position, sample(0).position)).toBeLessThan(1e-3);
    expect(dist(sample(1).position, sample(1 - 1e-4).position)).toBeLessThan(1e-3);
    const frames = ch.keyframes(sample, 2, 10);
    expect(frames.length).toBe(21);
    expect(frames[20].time).toBe(2);
  });
});

describe('host scene contract and handle collections', () => {
  it('keeps carried entities and retires cleaned-up ones declared by the host prelude', async () => {
    const { compileSource, evaluateScene } = await import('../src/core.js');
    const scene = await compileSource(`globalThis.__sceneContract=Object.freeze({keep:['a'],remove:['b']});
      export default scene({}, s => { s.circle('a'); s.circle('b'); s.circle('c'); s.wait(1); });`);
    const end = evaluateScene(scene, 1), ids = end.elements.map(e => e.id);
    expect(end.elements.find(e => e.id === 'a')!.persistent).toBe(true);
    expect(ids).not.toContain('b'); expect(ids).toContain('c');
  });
  it('accepts arrays of handles in s.group, s.keep and s.remove', async () => {
    const { compileSource, evaluateScene } = await import('../src/core.js');
    const scene = await compileSource(`export default scene({}, s => { const xs = [s.circle('a'), [s.circle('b')]]; s.group('g', xs); s.keep(xs); const ys = [s.circle('c'), s.circle('d')]; s.wait(1); s.remove(ys); });`);
    const end = evaluateScene(scene, 1), ids = end.elements.map(e => e.id);
    expect(ids).toEqual(expect.arrayContaining(['a', 'b', 'g'])); expect(ids).not.toContain('c');
  });
});

describe('stage labels', () => {
  it('shows one label at a time, fading out before the next fades in', async () => {
    const { withOfflineScene } = await import('../src/core.js');
    const source = `export default scene({ mode: '3d', orbit: false }, s => { const st = molecularStage(s, { crowd: false, thermal: false });
      const a = st.blob('a', { radius: 20 }), b = st.blob('b', { radius: 20, position: [8, 0, 0] });
      st.label('First', { for: a }); st.wait(1); st.label('Second', { for: b, side: 'right' }); st.play(b.moveTo([10, 2, 0]), { duration: 2 }); st.wait(4); });`;
    await withOfflineScene(source, {}, sampler => {
      let sawFirst = false, sawSecond = false;
      for (let t = 0; t <= 7; t += 0.05) {
        const f = sampler.sample(t), op = (id: string) => f.elements.find(e => e.id === id)?.opacity ?? 0;
        expect(Math.min(op('label-1'), op('label-2'))).toBeLessThan(1e-6);
        sawFirst ||= op('label-1') > 0.99; sawSecond ||= op('label-2') > 0.99;
      }
      expect(sawFirst && sawSecond).toBe(true);
      expect(sampler.sample(7).elements.find(e => e.id === 'label-2')!.opacity).toBe(0);
    });
  });
});

describe('review round 1 regressions (efficiency)', () => {
  it('retires an inherited entity named in the host contract, and labels a carried molecule', async () => {
    const { compileSource, evaluateScene } = await import('../src/core.js');
    const first = await compileSource(`export default scene({ mode: '3d', orbit: false }, s => { const a = s.circle('a'); const m = s.atoms('m', { source: { atoms: [[0,0,0],[3,0,0]] } }); s.keep(a); s.keep(m); s.wait(1); });`);
    const previous = evaluateScene(first, 1);
    const second = await compileSource(`globalThis.__sceneContract=Object.freeze({keep:[],remove:['a']});
      export default scene({ mode: '3d', orbit: false }, s => { const st = molecularStage(s, { crowd: false });
        st.label('Molecule', { for: s.previous.get('m') }); s.keep(s.previous.get('a')); st.wait(2); });`, { previous });
    const end = evaluateScene(second, 2), ids = end.elements.map(e => e.id);
    expect(ids).not.toContain('a'); expect(ids).toContain('label-1');
  });
});
