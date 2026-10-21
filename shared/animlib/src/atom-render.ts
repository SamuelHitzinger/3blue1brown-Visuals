/** Backend-neutral atom draw lists: element/instance transforms, culling, LOD selection, progress blending. */
import type { CameraState, ColorPalette, ElementState, Frame, Vec3 } from './types.js';
import { project, rotate } from './geometry.js';
import { ATOM_LIMITS, atomSourceFor, atomsGeometry, hash01, instanceCount, prepareAtomSourceSync, progressNeighbours, quatRotate, sourceIdentity, type AtomAssetResolver, type AtomBuffer, type AtomLevel } from './molecular-resources.js';
import type { CompiledScene, Geometry } from './types.js';

/** Six vec4 per instance: affine rows (local Å → world), wiggle, thermal/opacity, seed/viewport offset. */
export const INSTANCE_FLOATS = 24;
export interface AtomDraw {
  /** GPU resource key: buffer identity, or a per-element slot for progress-driven (re-uploaded) buffers. */
  key: string;
  identity: string;
  level: AtomLevel & { groups?: Uint32Array };
  /** Offset (in instances) into the frame's packed instance data. */
  first: number;
  count: number;
}
export interface AtomFrame { draws: AtomDraw[][]; instances: Float32Array<ArrayBuffer>; drawnAtoms: number }

/** Resolves prepared buffers for compiled geometry. Synchronous: preparation (I/O) happened before playback. */
export class AtomStore {
  private blends = new Map<string, AtomBuffer>();
  constructor(public assets?: AtomAssetResolver) {}
  resolve(geometry: Geometry, palette: ColorPalette | undefined, slot: string): { buffer: AtomBuffer; key: string } {
    const g = atomsGeometry(geometry);
    if (g.source.type !== 'generator' || !g.progress) { const buffer = prepareAtomSourceSync(atomSourceFor(geometry, palette), this.assets); return { buffer, key: buffer.identity }; }
    const { lower, upper, t } = progressNeighbours(g.progress);
    const a = prepareAtomSourceSync(atomSourceFor(geometry, palette, lower), this.assets);
    if (t === 0) return { buffer: a, key: slot };
    const b = prepareAtomSourceSync(atomSourceFor(geometry, palette, upper), this.assets);
    if (a.count !== b.count) return { buffer: t < 0.5 ? a : b, key: slot };
    // Neighbouring quantized states blend linearly; the GPU slot re-uploads positions only.
    const identity = `${a.identity}~${b.identity}@${t.toFixed(4)}`, cached = this.blends.get(slot);
    if (cached?.identity === identity) return { buffer: cached, key: slot };
    const positions = new Float32Array(a.positions.length);
    for (let i = 0; i < positions.length; i++) positions[i] = a.positions[i] + (b.positions[i] - a.positions[i]) * t;
    const buffer = { ...a, positions, identity, lods: undefined };
    this.blends.set(slot, buffer);
    return { buffer, key: slot };
  }
  /** Keep only blend slots used by the latest frame. */
  retain(slots: Set<string>): void { for (const key of this.blends.keys()) if (!slots.has(key)) this.blends.delete(key); }
}

const IDENTITY_Q = [0, 0, 0, 1, 1];
/** Collect atoms for one view. Pixel ratio converts CSS projection scale into device pixels for LOD choice. */
export function collectAtomDraws(frame: Frame, camera: CameraState, width: number, height: number, view: string | undefined, store: AtomStore,
  palette: ColorPalette | undefined, pixelRatio: number, out: { instances: number[]; drawn: number; slots: Set<string> }): AtomDraw[] {
  const draws: AtomDraw[] = [];
  const parents = new Map<string, ElementState>();
  for (const e of frame.elements) if (e.geometry.kind === 'group') for (const child of e.geometry.children ?? []) parents.set(child, e);
  for (const element of frame.elements) {
    if (element.geometry.kind !== 'atoms' || element.view !== view || element.space !== 'world') continue;
    const chain: ElementState[] = [element]; const seen = new Set([element.id]);
    for (let p = parents.get(element.id); p && !seen.has(p.id); p = parents.get(p.id)) { chain.push(p); seen.add(p.id); }
    const opacity = chain.reduce((n, e) => n * e.opacity, 1);
    if (opacity <= 0.002 || chain.some(e => e.scale === 0)) continue;
    const g = atomsGeometry(element.geometry);
    const slot = JSON.stringify([view ?? '', element.id]);
    const { buffer, key } = store.resolve(element.geometry, palette, slot);
    if (key === slot) out.slots.add(slot);
    const world = (p: Vec3): Vec3 => { for (const s of chain) p = rotate(p.map(v => v * s.scale) as Vec3, s.rotation).map((v, i) => v + s.position[i]) as Vec3; return p; };
    const origin = world([0, 0, 0]), basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => world(a as Vec3).map((v, i) => v - origin[i]) as Vec3);
    const chainScale = chain.reduce((n, e) => n * e.scale, 1);
    const viewportOffset = [0, 1].map(axis => chain.reduce((sum, e) => sum + (e.viewportOffset?.[axis] ?? 0), 0));
    const b = buffer.bounds, centerA = b.min.map((v, i) => (v + b.max[i]) / 2) as Vec3;
    const radiusA = Math.hypot(...b.max.map((v, i) => v - centerA[i])) + (g.wiggle?.amplitude ?? 0);
    const transforms = g.instances?.transforms, seeds = g.instances?.seeds, count = transforms ? transforms.length / 8 : 1;
    const thermal = transforms ? element.thermal : undefined;
    const levels: AtomLevel[] = [buffer, ...(buffer.lods ?? [])];
    const avgRadius = buffer.count ? buffer.radii.reduce((n, r) => n + r, 0) / buffer.count : 1.8;
    // Per-level instance data, appended level by level so each level is one contiguous draw.
    const perLevel: number[][] = levels.map(() => []);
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
      const atomPx = avgRadius * unit * (p.visible ? p.scale : height / camera.height) * pixelRatio;
      let level = 0; while (level < levels.length - 1 && atomPx < 1.2 / 2 ** level) level++;
      const row = (r: number) => [linear[0][r], linear[1][r], linear[2][r], translation[r]];
      // Small positive seeds keep the shaders' float hashes precise.
      const seed = (((seeds?.[i] ?? i) + (element.thermal?.seed ?? 0)) % 4096 + 4096) % 4096 + hash01(i, 3);
      perLevel[level].push(...row(0), ...row(1), ...row(2),
        g.wiggle?.amplitude ?? 0, g.wiggle?.frequency ?? 0, g.wiggle?.speed ?? 0, unit,
        thermal?.amplitude ?? 0, thermal?.rotation ?? 0, thermal?.frequency ?? 0, opacity,
        seed, viewportOffset[0], viewportOffset[1], 0);
    }
    levels.forEach((level, index) => {
      const data = perLevel[index]; if (!data.length) return;
      const first = out.instances.length / INSTANCE_FLOATS, n = data.length / INSTANCE_FLOATS;
      for (const v of data) out.instances.push(v);
      draws.push({ key: index === 0 ? key : `${key}#${index}`, identity: buffer.identity, level: index === 0 ? { ...level, groups: buffer.groups } : level, first, count: n });
      out.drawn += level.count * n;
    });
  }
  return draws;
}
/** Pack every view's draws for one frame. */
export function collectAtomFrame(frame: Frame, views: { camera: CameraState; width: number; height: number; id?: string; screen?: boolean }[], store: AtomStore,
  palette: ColorPalette | undefined, pixelRatio: number): AtomFrame | undefined {
  if (!frame.elements.some(e => e.geometry.kind === 'atoms')) { store.retain(new Set()); return; }
  const out = { instances: [] as number[], drawn: 0, slots: new Set<string>() };
  const draws = views.map(v => v.screen ? [] : collectAtomDraws(frame, v.camera, v.width, v.height, v.id || undefined, store, palette, pixelRatio, out));
  store.retain(out.slots);
  return { draws, instances: new Float32Array(out.instances), drawnAtoms: out.drawn };
}
/** Prepare (generate/decode/color) and budget-check every atom source a scene can show, before playback. */
export async function prepareSceneAtoms(scenes: readonly CompiledScene[], palette: ColorPalette | undefined, assets?: AtomAssetResolver): Promise<void> {
  for (const scene of scenes) {
    const states = [...scene.initial, ...scene.lifecycle.flatMap(e => e.elements ?? []), ...scene.tracks.flatMap(t => Object.values(t.from))];
    const seen = new Map<string, number>(); let instances = 0, drawn = 0;
    const visit = (geometry: Geometry, progress?: Record<string, number>, countInstances = false) => {
      const buffer = prepareAtomSourceSync(atomSourceFor(geometry, palette, progress), assets), source = sourceIdentity(atomsGeometry(geometry).source);
      seen.set(source, Math.max(seen.get(source) ?? 0, buffer.count));
      if (!countInstances) return;
      instances += instanceCount(geometry);
      drawn += (buffer.lods?.at(-1)?.count ?? buffer.count) * instanceCount(geometry);
    };
    const counted = new Set<string>();
    for (const e of states) if (e.geometry.kind === 'atoms') { visit(e.geometry, undefined, !counted.has(e.id)); counted.add(e.id); }
    for (const track of scene.tracks) {
      const progress = (track.action.properties as { progress?: Record<string, number> } | undefined)?.progress;
      if (progress) for (const from of Object.values(track.from)) if (from.geometry.kind === 'atoms') visit(from.geometry, { ...from.geometry.progress, ...progress });
    }
    const total = [...seen.values()].reduce((a, b) => a + b, 0);
    if (total > ATOM_LIMITS.sceneAtoms) throw new Error(`Scene atom budget exceeded: ${total.toLocaleString('en-US')} prepared atoms (limit 4,000,000)`);
    if (instances > ATOM_LIMITS.instances) throw new Error('Scene atoms instance budget exceeded (20,000)');
    if (drawn > ATOM_LIMITS.drawnAtoms) throw new Error(`Scene drawn atom budget exceeded: ${drawn.toLocaleString('en-US')} coarsest-level atoms across instances (limit 24,000,000); add LOD levels or fewer instances`);
  }
}
