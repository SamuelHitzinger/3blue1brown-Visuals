/** Backend-neutral atom draw lists: element/instance transforms, culling, LOD selection, progress blending. */
import type { Bounds3D, CameraState, ColorPalette, ElementState, Frame, Vec3 } from './types.js';
import { project, rotate } from './geometry.js';
import { ATOM_LIMITS, atomDeformerFor, atomSourceFor, atomsGeometry, hash01, instanceCount, prepareAtomSourceSync, progressNeighbours, quatRotate, sourceIdentity, stableJSON,
  type AtomAssetResolver, type AtomBuffer, type AtomLevel, type PreparedAtomDeformer } from './molecular-resources.js';
import type { CompiledScene, Geometry } from './types.js';
import { applyCurveWarp, bindCurveWarp, curveWarpBounds, type CurveWarpBinding } from './molecular/curve-warp.js';

/** Six vec4 per instance: affine rows (local Å → world), wiggle, thermal/opacity, seed/viewport offset. */
export const INSTANCE_FLOATS = 24;
export interface AtomDraw {
  /** GPU resource key: buffer identity, or a shared mutable-state slot for progress-driven (re-uploaded) buffers. */
  key: string;
  identity: string;
  /** Identity of the static attributes (colors, groups, count): unchanged means only positions/radii need uploading. */
  staticIdentity: string;
  level: AtomLevel & { groups?: Uint32Array };
  /** Offset (in instances) into the frame's packed instance data. */
  first: number;
  count: number;
}
export interface AtomFrame { draws: AtomDraw[][]; instances: Float32Array<ArrayBuffer>; drawnAtoms: number }
export interface ResolvedAtoms { buffer: AtomBuffer; key: string; staticIdentity: string }
/** An element's atoms before any mutable state is materialized: bounds (for culling) are known up front. */
export interface PendingAtoms { bounds: Bounds3D; resolve(): ResolvedAtoms }
export interface AtomStoreOptions { /** Mutable per-frame array budget in bytes (default ATOM_LIMITS.mutableBytes). */ mutableBytes?: number }

/** Deformer progress is cached at this resolution (per progress key). */
export const DEFORM_STEPS = 1024;
const fineProgress = (progress: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.keys(progress).sort().map(k => [k, Math.round(progress[k] * DEFORM_STEPS) / DEFORM_STEPS]));
const lerpInto = (out: Float32Array, a: Float32Array, b: Float32Array, t: number) => { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
const reuse = (previous: Float32Array | undefined, length: number) => previous?.length === length ? previous : new Float32Array(length);
/** Bytes of the mutable arrays (positions, radii, every LOD level) one deformed state of `buffer` holds. */
export const mutableStateBytes = (buffer: AtomBuffer): number =>
  buffer.positions.byteLength + buffer.radii.byteLength + (buffer.lods ?? []).reduce((n, l) => n + l.positions.byteLength + l.radii.byteLength, 0);
/** Bytes a linear blend of two same-count quantized neighbours holds (LOD levels whose counts differ are not blended). */
const blendBytes = (a: AtomBuffer, b: AtomBuffer): number =>
  a.positions.byteLength + a.radii.byteLength + (a.lods ?? []).reduce((n, la, i) => n + (b.lods?.[i]?.count === la.count ? la.positions.byteLength + la.radii.byteLength : 0), 0);
/** Deformers only drive sources whose LOD levels they can update. */
const deformable = (prepared: PreparedAtomDeformer | undefined): prepared is PreparedAtomDeformer =>
  Boolean(prepared && (!prepared.colored.lods?.length || prepared.deformer.lods));
const mib = (bytes: number) => `${(bytes / 2 ** 20).toFixed(1)} MiB`;

/** One mutable (deformed or blended) atom state, shared by every element showing the same source at the same progress. */
interface MutableState {
  /** Stable GPU slot: a reused state keeps its key, so renderers rewrite positions/radii in place. */
  id: number;
  group: string;
  /** State currently held (undefined while being written). */
  key?: string;
  bytes: number;
  /** Element slots using this state in the current frame. */
  claims: Set<string>;
  buffer?: AtomBuffer;
  staticIdentity?: string;
  positions?: Float32Array; radii?: Float32Array; lods?: AtomLevel[]; previous?: Readonly<Record<string, number>>;
}
type Plan =
  | { kind: 'static'; buffer: AtomBuffer }
  | { kind: 'deform'; prepared: PreparedAtomDeformer; progress: Record<string, number> }
  | { kind: 'blend'; a: AtomBuffer; b: AtomBuffer; t: number; group: string };

/** Resolves prepared buffers for compiled geometry. Synchronous: preparation (I/O) happened before playback.
 * Mutable progress state is pooled per (source + appearance, quantized progress), allocated lazily (only for
 * elements that survive culling) and bounded in bytes before any allocation. */
export class AtomStore {
  private pools = new Map<string, MutableState[]>();
  private byKey = new Map<string, MutableState>();
  private affinity = new Map<string, MutableState>();
  private nextId = 0;
  private bytes = 0;
  private readonly budget: number;
  constructor(public assets?: AtomAssetResolver, options: AtomStoreOptions = {}) { this.budget = options.mutableBytes ?? ATOM_LIMITS.mutableBytes; }
  /** Bytes currently held in mutable atom states. */
  get mutableBytes(): number { return this.bytes; }
  resolve(geometry: Geometry, palette: ColorPalette | undefined, slot: string): ResolvedAtoms { return this.lookup(geometry, palette, slot).resolve(); }
  /** Bounds now; mutable state only when `resolve` is called. A bent centreline (`centerline`) re-poses the rest state. */
  lookup(geometry: Geometry, palette: ColorPalette | undefined, slot: string): PendingAtoms {
    const plan = this.plan(geometry, palette), rest = this.pending(plan, slot), g = atomsGeometry(geometry);
    if (!g.axis || !g.centerline) return rest;
    const base = plan.kind === 'static' ? plan.buffer : plan.kind === 'deform' ? plan.prepared.colored : plan.a;
    const warp = warpBindings(base, g.axis, g.warpRigid), curve = g.centerline, seat = g.seat?.some(w => w > 0) ? g.seat : undefined, vacate = g.vacate?.some(w => w > 0) ? g.vacate : undefined;
    return { bounds: curveWarpBounds(warp.levels[0], curve), resolve: () => this.warp(`${slot}#curve`, rest.resolve(), warp, curve, base, seat, vacate) };
  }
  private pending(plan: Plan, slot: string): PendingAtoms {
    if (plan.kind === 'static') { const buffer = plan.buffer; return { bounds: buffer.bounds, resolve: () => ({ buffer, key: buffer.identity, staticIdentity: buffer.identity }) }; }
    if (plan.kind === 'deform') return { bounds: plan.prepared.colored.bounds, resolve: () => this.deform(slot, plan.prepared, plan.progress) };
    const { a, b } = plan;
    // A blended sphere stays inside the union of its endpoint spheres' bounds.
    const bounds = { min: a.bounds.min.map((v, i) => Math.min(v, b.bounds.min[i])) as Vec3, max: a.bounds.max.map((v, i) => Math.max(v, b.bounds.max[i])) as Vec3 };
    return { bounds, resolve: () => this.blend(slot, plan, bounds) };
  }
  private plan(geometry: Geometry, palette: ColorPalette | undefined): Plan {
    const g = atomsGeometry(geometry);
    if (g.source.type !== 'generator' || !g.progress) return { kind: 'static', buffer: prepareAtomSourceSync(atomSourceFor(geometry, palette), this.assets) };
    const { lower, upper, t } = progressNeighbours(g.progress);
    // Deformers (prepared before playback) update positions/radii in place; between quantized steps one is
    // created on demand rather than regenerating two neighbours.
    const input = atomSourceFor(geometry, palette), prepared = atomDeformerFor(input, this.assets, t !== 0);
    if (deformable(prepared)) return { kind: 'deform', prepared, progress: g.progress };
    const a = prepareAtomSourceSync(atomSourceFor(geometry, palette, lower), this.assets);
    if (t === 0) return { kind: 'static', buffer: a };
    const b = prepareAtomSourceSync(atomSourceFor(geometry, palette, upper), this.assets);
    if (a.count !== b.count) return { kind: 'static', buffer: t < 0.5 ? a : b };
    return { kind: 'blend', a, b, t, group: `blend:${sourceIdentity(g.source)}` };
  }
  private warp(slot: string, rest: ResolvedAtoms, warp: WarpBindings, curve: number[], base: AtomBuffer, seat?: number[], vacate?: number[]): ResolvedAtoms {
    const key = `curve:${rest.buffer.identity}@${hashNumbers(curve)}${seat ? `/seat:${hashNumbers(seat)}` : ''}${vacate ? `/vacate:${hashNumbers(vacate)}` : ''}`;
    const s = this.acquire(`curve:${base.identity}`, key, slot, mutableStateBytes(base));
    if (s.key !== key) {
      const src = rest.buffer;
      if (!s.positions || s.positions.length !== src.positions.length) s.positions = new Float32Array(src.positions.length);
      // Seating applies at full detail (rigid units); coarse levels keep their helical radius.
      const bounds = applyCurveWarp(warp.levels[0], src.positions, src.count, curve, s.positions, 0, seat);
      const lods = src.lods?.map((level, i) => {
        const binding = warp.levels[i + 1], prev = s.lods?.[i];
        if (!binding || binding.params.length !== level.count) return level;
        const positions = prev?.positions.length === level.positions.length ? prev.positions : new Float32Array(level.positions.length);
        applyCurveWarp(binding, level.positions, level.count, curve, positions);
        return { ...level, positions, ...(vacate ? { radii: vacated(level.radii, binding.params, vacate, prev?.radii !== level.radii ? prev?.radii : undefined) } : {}) };
      });
      s.lods = lods;
      // Vacated material shrinks to nothing (radius 0 is absent to renderers and measurements alike).
      if (vacate) s.radii = vacated(src.radii, warp.levels[0].params, vacate, s.radii);
      const pad = Math.max(...Array.from(src.radii.subarray(0, Math.min(src.count, 4096)), r => r), 0);
      s.buffer = { ...src, positions: s.positions, ...(vacate ? { radii: s.radii! } : {}), ...(lods ? { lods } : {}), identity: key,
        bounds: { min: bounds.min.map(v => v - pad) as Vec3, max: bounds.max.map(v => v + pad) as Vec3 } };
      s.staticIdentity = rest.staticIdentity; this.hold(s, key);
    }
    return { buffer: s.buffer!, key: `atoms-state:${s.id}`, staticIdentity: s.staticIdentity! };
  }
  private deform(slot: string, prepared: PreparedAtomDeformer, progress: Record<string, number>): ResolvedAtoms {
    const { deformer, colored } = prepared;
    const q = fineProgress(progress), key = `${colored.identity}@${stableJSON(q)}`;
    const s = this.acquire(colored.identity, key, slot, mutableStateBytes(colored));
    if (s.key !== key) {
      try {
        if (!s.positions) {
          s.positions = colored.positions.slice(); s.radii = colored.radii.slice(); s.previous = deformer.baseProgress;
          s.lods = colored.lods?.map(level => ({ ...level, positions: level.positions.slice(), radii: level.radii.slice() }));
        }
        deformer.update(q, s.positions, s.radii!, s.previous, s.lods);
      } catch (error) { this.drop(s); throw error; }
      s.previous = q; this.hold(s, key);
      // Colors, groups and topology stay those of the prepared buffer; base bounds enclose every state.
      s.buffer = { ...colored, positions: s.positions, radii: s.radii!, ...(s.lods ? { lods: s.lods } : {}), identity: key };
      s.staticIdentity = colored.identity;
    }
    return { buffer: s.buffer!, key: `atoms-state:${s.id}`, staticIdentity: s.staticIdentity! };
  }
  private blend(slot: string, plan: Extract<Plan, { kind: 'blend' }>, bounds: Bounds3D): ResolvedAtoms {
    const { a, b, t } = plan;
    // Neighbouring quantized states blend linearly (positions, radii and every LOD level); colors stay the lower one's.
    const identity = `${a.identity}~${b.identity}@${t.toFixed(4)}`, bytes = blendBytes(a, b);
    const s = this.acquire(plan.group, identity, slot, bytes);
    if (s.key !== identity) {
      // A reused state may change size between neighbours; the growth is budgeted before allocating.
      if (bytes > s.bytes) this.reserve(bytes - s.bytes, 0);
      this.bytes += bytes - s.bytes; s.bytes = bytes;
      const old = s.buffer;
      const lods = a.lods?.map((la, i) => {
        const lb = b.lods?.[i];
        if (!lb || lb.count !== la.count) return t < 0.5 || !lb ? la : lb;
        const prev = old?.lods?.[i];
        return { ...la, positions: lerpInto(reuse(prev?.positions, la.positions.length), la.positions, lb.positions, t), radii: lerpInto(reuse(prev?.radii, la.count), la.radii, lb.radii, t) };
      });
      s.buffer = { ...a, positions: lerpInto(reuse(old?.positions, a.positions.length), a.positions, b.positions, t), radii: lerpInto(reuse(old?.radii, a.count), a.radii, b.radii, t),
        ...(lods ? { lods } : {}), bounds, identity };
      s.staticIdentity = a.identity; this.hold(s, identity);
    }
    return { buffer: s.buffer!, key: `atoms-state:${s.id}`, staticIdentity: s.staticIdentity! };
  }
  /** Shared state for `key`: an exact match, else this element's previous state (if no other element claimed it
   * this frame), else any unclaimed state of the group, else a new one (budget-checked before allocation). */
  private acquire(group: string, key: string, slot: string, bytes: number): MutableState {
    const exact = this.byKey.get(key);
    if (exact) return this.claim(exact, slot);
    const pool = this.pools.get(group) ?? [];
    const mine = this.affinity.get(slot);
    let state = mine && pool.includes(mine) && [...mine.claims].every(c => c === slot) ? mine : pool.find(s => s.claims.size === 0);
    if (state) { if (state.key !== undefined) this.byKey.delete(state.key); state.key = undefined; return this.claim(state, slot); }
    this.reserve(bytes, 1);
    state = { id: this.nextId++, group, bytes, claims: new Set() };
    pool.push(state); this.pools.set(group, pool); this.bytes += bytes;
    return this.claim(state, slot);
  }
  private claim(state: MutableState, slot: string): MutableState { state.claims.add(slot); this.affinity.set(slot, state); return state; }
  private hold(state: MutableState, key: string): void { state.key = key; this.byKey.set(key, state); }
  /** Make room for `bytes` more (evicting states unused this frame) or fail before anything is allocated. */
  private reserve(bytes: number, adding: number): void {
    if (this.bytes + bytes <= this.budget) return;
    for (const pool of [...this.pools.values()]) for (const s of [...pool]) if (!s.claims.size && this.bytes + bytes > this.budget) this.drop(s);
    if (this.bytes + bytes <= this.budget) return;
    const states = [...this.pools.values()].reduce((n, p) => n + p.length, 0) + adding;
    throw new Error(`Atoms: mutable atom buffer budget exceeded: this frame needs ${states.toLocaleString('en-US')} distinct animated atom states `
      + `(${mib(this.bytes + bytes)}, limit ${mib(this.budget)}); give identical elements the same progress (one shared track) or animate fewer copies`);
  }
  private drop(state: MutableState): void {
    const pool = this.pools.get(state.group); if (!pool?.includes(state)) return;
    pool.splice(pool.indexOf(state), 1); if (!pool.length) this.pools.delete(state.group);
    if (state.key !== undefined && this.byKey.get(state.key) === state) this.byKey.delete(state.key);
    for (const c of state.claims) if (this.affinity.get(c) === state) this.affinity.delete(c);
    this.bytes -= state.bytes;
  }
  /** End of frame: free states no element used, keep affinity only for slots still shown. */
  retain(slots: Set<string>): void {
    for (const pool of [...this.pools.values()]) for (const s of [...pool]) if (!s.claims.size) this.drop(s);
    for (const pool of this.pools.values()) for (const s of pool) s.claims.clear();
    for (const slot of [...this.affinity.keys()]) if (!slots.has(slot)) this.affinity.delete(slot);
  }
}

/** Rest-axis bindings of a base buffer and its LOD levels, per axis. */
interface WarpBindings { levels: CurveWarpBinding[] }
const warpCache = new WeakMap<AtomBuffer, Map<string, WarpBindings>>();
function warpBindings(base: AtomBuffer, axis: number[], rigid?: 'group' | 'subunit'): WarpBindings {
  let byAxis = warpCache.get(base); if (!byAxis) warpCache.set(base, byAxis = new Map());
  const key = `${rigid ?? 'atom'}:${axis.join(',')}`, hit = byAxis.get(key); if (hit) return hit;
  // Rigid units come from the full-detail groups; LOD levels (no groups) bend per bead.
  const units = rigid && base.groups ? (rigid === 'subunit' ? Uint32Array.from(base.groups, g => g >>> 12) : base.groups) : undefined;
  const levels = [base, ...(base.lods ?? [])].map((level, i) => bindCurveWarp(axis, level.positions, level.count, i === 0 ? units : undefined));
  const out = { levels }; byAxis.set(key, out); return out;
}
/** Radii scaled by 1 − the vacate weight of the node nearest each atom's centreline parameter (a rigid unit goes
 * or stays whole; written into `out` when it fits). */
function vacated(radii: Float32Array, params: Float32Array, weights: number[], out?: Float32Array): Float32Array {
  const r = out && out.length === radii.length ? out : new Float32Array(radii.length), n = weights.length;
  for (let a = 0; a < radii.length; a++) r[a] = radii[a] * (1 - weights[Math.max(0, Math.min(n - 1, Math.round(params[a])))]);
  return r;
}
/** FNV-1a over the float bits: identifies a curve state. */
function hashNumbers(values: readonly number[]): string {
  const f = new Float32Array(values), u = new Uint32Array(f.buffer); let h = 0x811c9dc5, g = 0x01000193;
  for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 0x01000193) >>> 0; g = Math.imul(g ^ u[i], 0x85ebca6b) >>> 0; }
  return h.toString(36) + g.toString(36);
}

const IDENTITY_Q = [0, 0, 0, 1, 1];
/** clearView crowds: sightline disk radius (fraction of view height), its fade feather (fraction of the radius), the
 * near-lens band (fraction of camera distance), and the largest protagonist they keep clear (screen radius / height). */
export const CLEAR_VIEW = Object.freeze({ corridor: 0.2, feather: 0.6, lens: 0.12, hero: 0.45 });
const smooth01 = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** One visible instance awaiting a frame-wide LOD decision. */
interface Candidate { level: number; desired: number; priority: number; data: number[] }
/** One element's visible instances in one view. */
interface ElementBatch { view: number; hero: boolean; key: string; staticIdentity: string; buffer: AtomBuffer; levels: AtomLevel[]; candidates: Candidate[] }
type Collector = { batches: ElementBatch[]; slots: Set<string> };

/** Gather one view's visible atom instances. Pixel ratio converts CSS projection scale into device pixels for LOD choice. */
function gatherAtoms(frame: Frame, camera: CameraState, width: number, height: number, view: string | undefined, viewIndex: number, store: AtomStore,
  palette: ColorPalette | undefined, pixelRatio: number, out: Collector): void {
  const parents = new Map<string, ElementState>();
  for (const e of frame.elements) if (e.geometry.kind === 'group') for (const child of e.geometry.children ?? []) parents.set(child, e);
  // Protagonists first: their projected disks tell background crowds what not to cover.
  const clears = (e: ElementState) => !!atomsGeometry(e.geometry).clearView;
  const ordered = [...frame.elements.filter(e => e.geometry.kind === 'atoms' && !clears(e)), ...frame.elements.filter(e => e.geometry.kind === 'atoms' && clears(e))];
  const heroes: { x: number; y: number; r: number; depth: number }[] = [];
  // Screen grid of protagonist disks (with their fade reach), built once all protagonists of this view are known.
  const cell = Math.max(32, height / 8);
  let heroGrid: Map<number, number[]> | undefined, heroStamp = new Int32Array(0), stamp = 0;
  const heroCells = (): Map<number, number[]> => {
    if (heroGrid) return heroGrid;
    heroGrid = new Map(); heroStamp = new Int32Array(heroes.length);
    heroes.forEach((h, k) => {
      const reach = h.r * (0.85 + CLEAR_VIEW.feather);
      for (let cx = Math.floor((h.x - reach) / cell); cx <= Math.floor((h.x + reach) / cell); cx++) for (let cy = Math.floor((h.y - reach) / cell); cy <= Math.floor((h.y + reach) / cell); cy++) {
        const key = (cx & 0xffff) * 65536 + (cy & 0xffff), list = heroGrid!.get(key); if (list) list.push(k); else heroGrid!.set(key, [k]);
      }
    });
    return heroGrid;
  };
  for (const element of ordered) {
    if (element.geometry.kind !== 'atoms' || element.view !== view || element.space !== 'world') continue;
    const chain: ElementState[] = [element]; const seen = new Set([element.id]);
    for (let p = parents.get(element.id); p && !seen.has(p.id); p = parents.get(p.id)) { chain.push(p); seen.add(p.id); }
    const opacity = chain.reduce((n, e) => n * e.opacity, 1), recede = Math.max(...chain.map(e => e.recede ?? 0));
    if (opacity <= 0.002 || chain.some(e => e.scale === 0)) continue;
    const g = atomsGeometry(element.geometry);
    const slot = JSON.stringify([view ?? '', element.id]);
    const pending = store.lookup(element.geometry, palette, slot);
    const world = (p: Vec3): Vec3 => { for (const s of chain) p = rotate(p.map(v => v * s.scale) as Vec3, s.rotation).map((v, i) => v + s.position[i]) as Vec3; return p; };
    const origin = world([0, 0, 0]), basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => world(a as Vec3).map((v, i) => v - origin[i]) as Vec3);
    const chainScale = chain.reduce((n, e) => n * e.scale, 1);
    const viewportOffset = [0, 1].map(axis => chain.reduce((sum, e) => sum + (e.viewportOffset?.[axis] ?? 0), 0));
    const b = pending.bounds, centerA = b.min.map((v, i) => (v + b.max[i]) / 2) as Vec3;
    const radiusA = Math.hypot(...b.max.map((v, i) => v - centerA[i])) + (g.wiggle?.amplitude ?? 0);
    const transforms = g.instances?.transforms, seeds = g.instances?.seeds, count = transforms ? transforms.length / 8 : 1;
    const thermal = transforms ? element.thermal : undefined;
    // Cull first: mutable progress state is materialized only for elements with a visible instance.
    const visible: { i: number; linear: Vec3[]; translation: Vec3; unit: number; scale: number; px: number; fade: number }[] = [];
    // Sightline corridor: a cone from the eye to the camera target projects to a fixed disk around the frame center.
    const corridor = g.clearView ? CLEAR_VIEW.corridor * height : 0;
    for (let i = 0; i < count; i++) {
      const t = transforms ? transforms.slice(i * 8, i * 8 + 8) : [0, 0, 0, ...IDENTITY_Q];
      const qn = Math.hypot(t[3], t[4], t[5], t[6]) || 1, q = [t[3] / qn, t[4] / qn, t[5] / qn, t[6] / qn], s = t[7] * g.scale;
      // Instance linear map in element space, then the chain basis.
      const local = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => quatRotate(q, (a as Vec3).map(v => v * s) as Vec3));
      const linear = local.map(c => [0, 1, 2].map(r => c[0] * basis[0][r] + c[1] * basis[1][r] + c[2] * basis[2][r])) as Vec3[];
      const translation = [0, 1, 2].map(r => origin[r] + t[0] * basis[0][r] + t[1] * basis[1][r] + t[2] * basis[2][r]) as Vec3;
      const unit = s * chainScale, jitter = (thermal?.amplitude ?? 0) + (thermal ? radiusA * unit * Math.min(1, thermal.rotation) : 0);
      const center = [0, 1, 2].map(r => translation[r] + centerA[0] * linear[0][r] + centerA[1] * linear[1][r] + centerA[2] * linear[2][r]) as Vec3;
      const p = project(center, camera, width, height), radius = radiusA * unit + jitter;
      // Conservative view culling against the projected bounding sphere.
      const depthMargin = p.depth + radius;
      if (depthMargin <= 0.01 || p.depth - radius > camera.distance * 100) continue;
      if (p.visible) {
        const r = radius * p.scale, ox = viewportOffset[0] * width, oy = -viewportOffset[1] * height;
        if (p.x + ox + r < 0 || p.x + ox - r > width || p.y + oy + r < 0 || p.y + oy - r > height) continue;
      }
      const scale = p.visible ? p.scale : height / camera.height;
      let fade = 1;
      if (g.clearView) {
        // Crowd yields to the camera: instances wholly in front of the target that overlap the sightline, or that
        // nearly touch the lens, fade out (they are far in front of the focal plane, so the fade reads as defocus).
        // Every condition is feathered (screen distance and depth), so continuous camera moves never pop instances.
        const r = radius * scale, off = Math.hypot(p.x - width / 2, p.y - height / 2) - r - corridor;
        const inFront = (depth: number) => smooth01((depth - p.depth) / Math.max(radius, 1e-6));
        fade = smooth01((p.depth - radius - CLEAR_VIEW.lens * camera.distance) / (CLEAR_VIEW.lens * camera.distance));
        fade = Math.min(fade, 1 - inFront(camera.distance) * (1 - smooth01(off / (CLEAR_VIEW.feather * corridor) + 1)));
        if (fade > 0.002 && heroes.length) {
          const grid = heroCells(); stamp++;
          for (let cx = Math.floor((p.x - r) / cell); cx <= Math.floor((p.x + r) / cell) && fade > 0.002; cx++) for (let cy = Math.floor((p.y - r) / cell); cy <= Math.floor((p.y + r) / cell) && fade > 0.002; cy++) {
            for (const k of grid.get((cx & 0xffff) * 65536 + (cy & 0xffff)) ?? []) {
              if (heroStamp[k] === stamp) continue; heroStamp[k] = stamp;
              const hero = heroes[k], gate = inFront(hero.depth); if (gate <= 0) continue;
              const gap = Math.hypot(p.x - hero.x, p.y - hero.y) - r - hero.r * 0.85;
              fade = Math.min(fade, 1 - gate * (1 - smooth01(gap / (CLEAR_VIEW.feather * hero.r) + 1)));
            }
          }
        }
        if (fade <= 0.002) continue;
      }
      // A single molecule of modest screen size is a protagonist the crowd must not cover (large bodies are scenery).
      if (!g.clearView && !transforms && p.visible && radius * scale < CLEAR_VIEW.hero * height) heroes.push({ x: p.x, y: p.y, r: radius * scale, depth: p.depth });
      visible.push({ i, linear, translation, unit, scale, px: radius * scale * pixelRatio, fade });
    }
    if (!visible.length) continue;
    const { buffer, key, staticIdentity } = pending.resolve();
    if (key.startsWith('atoms-state:')) out.slots.add(slot);
    const levels: AtomLevel[] = [buffer, ...(buffer.lods ?? [])];
    const avgRadius = buffer.count ? buffer.radii.reduce((n, r) => n + r, 0) / buffer.count : 1.8;
    const candidates: Candidate[] = visible.map(({ i, linear, translation, unit, scale, px, fade }) => {
      if (fade < 1) {
        // Crowd fades shrink the molecule about its centre: a held dithered opacity would show a stipple pattern.
        const c = [0, 1, 2].map(r => centerA[0] * linear[0][r] + centerA[1] * linear[1][r] + centerA[2] * linear[2][r]);
        translation = [0, 1, 2].map(r => translation[r] + c[r] * (1 - fade)) as Vec3;
        linear = linear.map(col => col.map(v => v * fade) as Vec3); unit *= fade;
      }
      const atomPx = avgRadius * unit * scale * pixelRatio;
      let desired = 0; while (desired < levels.length - 1 && atomPx < 1.2 / 2 ** desired) desired++;
      const row = (r: number) => [linear[0][r], linear[1][r], linear[2][r], translation[r]];
      // Small positive seeds keep the shaders' float hashes precise.
      const seed = (((seeds?.[i] ?? i) + (element.thermal?.seed ?? 0)) % 4096 + 4096) % 4096 + hash01(i, 3);
      return { level: desired, desired, priority: px, data: [...row(0), ...row(1), ...row(2),
        g.wiggle?.amplitude ?? 0, g.wiggle?.frequency ?? 0, g.wiggle?.speed ?? 0, unit,
        thermal?.amplitude ?? 0, thermal?.rotation ?? 0, thermal?.frequency ?? 0, opacity,
        seed, viewportOffset[0], viewportOffset[1], recede] };
    });
    // Only background crowds yield detail first; instanced assemblies (filament lattices) keep hero priority.
    out.batches.push({ view: viewIndex, hero: !g.clearView, key, staticIdentity, buffer, levels, candidates });
  }
}
/**
 * Frame-wide LOD allocation under the drawn-atom budget. Every visible instance first reserves its coarsest
 * level; the rest of the budget refines heroes (non-instanced elements, largest projected first) to their
 * desired level, then crowds one level per pass (largest projected first). Only when even the coarsest levels
 * exceed the budget are instances dropped, crowd and smallest first, so a hero never vanishes while its
 * coarsest level fits. Element order never matters.
 */
export function allocateAtomLevels(batches: readonly { hero: boolean; levels: readonly { count: number }[]; candidates: Candidate[] }[], budget: number): number {
  const items = batches.flatMap(batch => batch.candidates.map(c => ({ c, levels: batch.levels, hero: batch.hero })));
  let total = 0;
  for (const it of items) { it.c.level = it.levels.length - 1; total += it.levels[it.c.level].count; }
  const byPriority = [...items].sort((x, y) => Number(y.hero) - Number(x.hero) || y.c.priority - x.c.priority);
  for (let k = byPriority.length - 1; k >= 0 && total > budget; k--) { const it = byPriority[k]; total -= it.levels[it.c.level].count; it.c.level = -1; }
  const live = byPriority.filter(it => it.c.level >= 0);
  for (const it of live) if (it.hero) {
    for (let level = it.c.desired; level < it.c.level; level++) {
      const delta = it.levels[level].count - it.levels[it.c.level].count;
      if (total + delta <= budget) { total += delta; it.c.level = level; break; }
    }
  }
  const crowd = live.filter(it => !it.hero);
  for (let changed = true; changed;) {
    changed = false;
    for (const it of crowd) if (it.c.level > it.c.desired) {
      const delta = it.levels[it.c.level - 1].count - it.levels[it.c.level].count;
      if (total + delta <= budget) { total += delta; it.c.level--; changed = true; }
    }
  }
  return total;
}
/** Pack every view's draws for one frame. */
export function collectAtomFrame(frame: Frame, views: { camera: CameraState; width: number; height: number; id?: string; screen?: boolean }[], store: AtomStore,
  palette: ColorPalette | undefined, pixelRatio: number): AtomFrame | undefined {
  if (!frame.elements.some(e => e.geometry.kind === 'atoms')) { store.retain(new Set()); return; }
  const out: Collector = { batches: [], slots: new Set() };
  try {
    views.forEach((v, index) => { if (!v.screen) gatherAtoms(frame, v.camera, v.width, v.height, v.id || undefined, index, store, palette, pixelRatio, out); });
  } finally { store.retain(out.slots); }
  const drawnAtoms = allocateAtomLevels(out.batches, ATOM_LIMITS.drawnAtoms);
  const instances: number[] = [], draws: AtomDraw[][] = views.map(() => []);
  // Each element's instances are appended level by level so each level is one contiguous draw.
  for (const batch of out.batches) batch.levels.forEach((level, index) => {
    const chosen = batch.candidates.filter(c => c.level === index); if (!chosen.length) return;
    const first = instances.length / INSTANCE_FLOATS;
    for (const c of chosen) for (const v of c.data) instances.push(v);
    const { key, buffer, staticIdentity } = batch;
    draws[batch.view].push({ key: index === 0 ? key : `${key}#${index}`, identity: index === 0 ? buffer.identity : `${buffer.identity}#${index}`,
      staticIdentity: index === 0 ? staticIdentity : `${staticIdentity}#${index}`, level: index === 0 ? { ...level, groups: buffer.groups } : level, first, count: chosen.length });
  });
  return { draws, instances: new Float32Array(instances), drawnAtoms };
}
/** Prepare (generate/decode/color) and budget-check every atom source a scene can show, before playback. */
export async function prepareSceneAtoms(scenes: readonly CompiledScene[], palette: ColorPalette | undefined, assets?: AtomAssetResolver): Promise<void> {
  for (const scene of scenes) {
    const states = [...scene.initial, ...scene.lifecycle.flatMap(e => e.elements ?? []), ...scene.tracks.flatMap(t => Object.values(t.from))];
    const seen = new Map<string, number>(); let instances = 0, drawn = 0;
    const visit = (geometry: Geometry, progress?: Record<string, number>, countInstances = false) => {
      const buffer = prepareAtomSourceSync(atomSourceFor(geometry, palette, progress), assets), source = sourceIdentity(atomsGeometry(geometry).source);
      seen.set(source, Math.max(seen.get(source) ?? 0, buffer.count));
      if (!countInstances) return buffer;
      instances += instanceCount(geometry);
      drawn += (buffer.lods?.at(-1)?.count ?? buffer.count) * instanceCount(geometry);
      return buffer;
    };
    const counted = new Set<string>();
    for (const e of states) if (e.geometry.kind === 'atoms') { visit(e.geometry, undefined, !counted.has(e.id)); counted.add(e.id); }
    // Progress tracks per element: [track, start progress, target], the signature of its progress over time.
    const tracked = new Map<string, unknown[]>();
    scene.tracks.forEach((track, index) => {
      const progress = (track.action.properties as { progress?: Record<string, number> } | undefined)?.progress;
      if (progress) for (const [id, from] of Object.entries(track.from)) if (from.geometry.kind === 'atoms') {
        visit(from.geometry, { ...from.geometry.progress, ...progress });
        // Animated progress plays through the generator's deformer (built here, never during a frame).
        atomDeformerFor(atomSourceFor(from.geometry, palette), assets);
        const list = tracked.get(id) ?? []; list.push([index, from.geometry.progress ?? {}, progress]); tracked.set(id, list);
      }
    });
    const total = [...seen.values()].reduce((a, b) => a + b, 0);
    if (total > ATOM_LIMITS.sceneAtoms) throw new Error(`Scene atom budget exceeded: ${total.toLocaleString('en-US')} prepared atoms (limit 4,000,000)`);
    if (instances > ATOM_LIMITS.instances) throw new Error('Scene atoms instance budget exceeded (20,000)');
    if (drawn > ATOM_LIMITS.drawnAtoms) throw new Error(`Scene drawn atom budget exceeded: ${drawn.toLocaleString('en-US')} coarsest-level atoms across instances (limit 24,000,000); add LOD levels or fewer instances`);
    checkMutableAtoms(states, tracked, palette, assets);
  }
}
/**
 * Mutable-array budget: elements with the same source + appearance and the same progress signature (static
 * progress and progress tracks) always show the same state and share one; distinct signatures per source bound
 * the states a frame can need. Checked before playback allocates anything.
 */
function checkMutableAtoms(states: readonly ElementState[], tracked: Map<string, unknown[]>, palette: ColorPalette | undefined, assets?: AtomAssetResolver): void {
  const groups = new Map<string, { bytes: number; signatures: Set<string> }>();
  for (const e of states) {
    if (e.geometry.kind !== 'atoms') continue;
    const g = atomsGeometry(e.geometry), tracks = tracked.get(e.id) ?? [];
    if (g.source.type !== 'generator' || !g.progress && !tracks.length) continue;
    const input = atomSourceFor(e.geometry, palette), prepared = atomDeformerFor(input, assets, false);
    let group: string, bytes: number;
    if (deformable(prepared)) { group = prepared.colored.identity; bytes = mutableStateBytes(prepared.colored); }
    else {
      // Without a deformer only progress between quantized steps (animated, or static off-step) blends.
      if (!tracks.length && progressNeighbours(g.progress).t === 0) continue;
      group = `blend:${sourceIdentity(g.source)}`; bytes = mutableStateBytes(prepareAtomSourceSync(input, assets));
    }
    const entry = groups.get(group) ?? { bytes, signatures: new Set<string>() };
    entry.bytes = Math.max(entry.bytes, bytes); entry.signatures.add(stableJSON([fineProgress(g.progress ?? {}), tracks])); groups.set(group, entry);
  }
  let count = 0, bytes = 0;
  for (const entry of groups.values()) { count += entry.signatures.size; bytes += entry.signatures.size * entry.bytes; }
  if (bytes > ATOM_LIMITS.mutableBytes) throw new Error(`Scene mutable atom buffer budget exceeded: ${count.toLocaleString('en-US')} distinct animated atom states need ${mib(bytes)} of per-frame arrays `
    + `(limit ${mib(ATOM_LIMITS.mutableBytes)}); animate identical elements with one shared track (same progress) or use fewer animated copies`);
}
