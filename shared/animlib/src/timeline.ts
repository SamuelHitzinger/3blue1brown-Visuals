import type { CameraState, ColorValue, CompiledScene, ElementState, Frame, Lifecycle, Track } from "./types.js";
import { paletteResolver } from "./palette.js";
import { applyBindings } from "./bindings.js";
import { applyReactiveProperties } from "./reactive.js";
import {normalizeFocus} from './depth-focus.js';
import { applyControlHandles } from "./behaviors.js";
import { evaluateCameraPath } from "./camera-path.js";
import { applyThermal } from "./thermal.js";
import { getWorldBounds } from "./bounds.js";

/**
 * Camera auto-framing: the camera that fits the union of the elements' world bounds (plus margin) at the given
 * aspect, seen from the current yaw/pitch. Pure: computed from the frame being evaluated.
 */
function fitCamera(frame: Frame, ids: string[], margin: number, aspect: number): { target: [number, number, number]; height: number } | undefined {
  const cam = frame.camera, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const right = [cy, 0, -sy], up = [-sy * sp, cp, -cy * sp];
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], ur = [Infinity, -Infinity], uu = [Infinity, -Infinity];
  for (const id of ids) {
    let b; try { b = getWorldBounds(frame, id); } catch { b = undefined; }
    if (!b) continue;
    for (let k = 0; k < 8; k++) {
      const p = [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]];
      lo = lo.map((v, i) => Math.min(v, p[i])); hi = hi.map((v, i) => Math.max(v, p[i]));
      const r = p[0] * right[0] + p[1] * right[1] + p[2] * right[2], u = p[0] * up[0] + p[1] * up[1] + p[2] * up[2];
      ur = [Math.min(ur[0], r), Math.max(ur[1], r)]; uu = [Math.min(uu[0], u), Math.max(uu[1], u)];
    }
  }
  if (!(hi[0] >= lo[0])) return undefined;
  const height = Math.max(1e-3, Math.max(uu[1] - uu[0], (ur[1] - ur[0]) / aspect) * (1 + 2 * margin));
  return { target: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], height };
}

const smoother = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const easings: Record<Track["ease"], (t: number) => number> = {
  linear: t => t, smooth: t => t * t * (3 - 2 * t), in: t => t * t, out: t => 1 - (1 - t) ** 2,
  smoother, rushInto: t => 2 * smoother(t / 2), rushFrom: t => 2 * smoother(t / 2 + 0.5) - 1,
  // Back-out: about 10% past the target, then settles; exactly 0 and 1 at the ends.
  overshoot: t => t <= 0 ? 0 : 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
export function easeAt(progress: number, ease: Track["ease"]): number {
  return (easings[ease] ?? easings.linear)(Math.max(0, Math.min(1, progress)));
}
/** Properties allowed to pass their target with an overshooting ease. */
const overshootable = new Set(["position", "rotation", "scale", "viewportOffset"]);

const copy = (value: unknown): unknown => Array.isArray(value) ? value.map(copy) : value !== null && typeof value === "object" ? structuredClone(value) : value;
function interpolate(from: unknown, to: unknown, t: number): unknown {
  if (t === 0) return copy(from);
  if (t === 1) return copy(to);
  if (typeof from === "number" && typeof to === "number") return from + (to - from) * t;
  if (Array.isArray(from) && Array.isArray(to)) return from.map((x, i) => interpolate(x, to[i], t));
  return t < 1 ? from : to;
}

type TimedEvent = { time: number; index: number; event: Lifecycle } | { time: number; index: number; track: Track };
// Scenes whose shaders animate from time (atoms) carry it on the frame; others keep their exact frame shape.
const shaderTime = new WeakMap<Lifecycle[], boolean>();
function animatesInShader(scene: CompiledScene): boolean {
  let value = shaderTime.get(scene.lifecycle);
  if (value === undefined) { value = [...scene.initial, ...scene.lifecycle.flatMap(e => e.elements ?? [])].some(e => e.geometry.kind === 'atoms'); shaderTime.set(scene.lifecycle, value); }
  return value;
}
// Compiled timelines are immutable; reactive updates replace bindings/controls only.
const timelines = new WeakMap<Track[], { lifecycle: Lifecycle[]; count: number; events: TimedEvent[] }>();
function timeline(scene: CompiledScene): TimedEvent[] {
  const cached = timelines.get(scene.tracks);
  if (cached?.lifecycle === scene.lifecycle && cached.count === scene.lifecycle.length + scene.tracks.length) return cached.events;
  const events: TimedEvent[] = [
    ...scene.lifecycle.map((event, index) => ({ time: event.time, index, event })),
    ...scene.tracks.map((track, index) => ({ time: track.start, index: scene.lifecycle.length + index, track })),
  ].sort((a, b) => a.time - b.time || a.index - b.index);
  timelines.set(scene.tracks, { lifecycle: scene.lifecycle, count: events.length, events });
  return events;
}

/** Pure evaluation: seek and normal playback return the same frame for the same inputs.
 * Elements are shallow copies: nested compiled data is shared and replaced, never mutated. */
export function evaluateScene(scene: CompiledScene, requestedTime: number, options: { bindings?: boolean } = {}): Frame {
  const palette = paletteResolver(scene.options.palette);
  const time = Math.max(0, Math.min(scene.duration, requestedTime));
  const elements = new Map(scene.initial.map(e => [e.id, { ...e }]));
  let camera = structuredClone(scene.camera);
  let cameraAnimated = false;
  const views = new Map((scene.views ?? []).map(v => [v.id, { ...structuredClone(v), cameraAnimated: false }]));

  for (const item of timeline(scene)) {
    if (item.time > time) break;
    if ("event" in item) {
      const event = item.event;
      if (event.type === "add") for (const e of event.elements ?? []) elements.set(e.id, { ...e });
      else if (event.type === "remove") {
        for (const id of event.ids) elements.delete(id);
        for (const e of elements.values()) if (e.geometry.children) e.geometry = { ...e.geometry, children: e.geometry.children.filter(id => !event.ids.includes(id)) };
      }
      else for (const id of event.ids) { const e = elements.get(id); if (e) { e.persistent = true; delete e.transient; } }
      continue;
    }
    const track = item.track;
    const eased = easeAt(track.duration === 0 ? 1 : (time - track.start) / track.duration, track.ease), t = Math.min(1, eased);
    if (track.action.type === "camera") {
      const view = track.action.view ? views.get(track.action.view) : undefined;
      const targetCamera = view?.camera ?? camera;
      if (time < track.start + track.duration) {
        if (view) view.cameraAnimated = true; else cameraAnimated = true;
      }
      if (track.action.path) { Object.assign(targetCamera, evaluateCameraPath(track.action.path, t)); continue; }
      for (const [key, target] of Object.entries(track.action.properties ?? {})) {
        const k = key as keyof CameraState;
        if(k==='focus'){
          const from=normalizeFocus(track.cameraFrom?.focus),to=normalizeFocus(target);
          if(t===1){targetCamera.focus=to;continue;}
          if(!from&&!to){delete targetCamera.focus;continue;}
          const start=from??{...to!,aperture:0},end=to??{...from!,aperture:0};
          targetCamera.focus={distance:start.distance+(end.distance-start.distance)*t,aperture:start.aperture+(end.aperture-start.aperture)*t,samples:start.samples};
          continue;
        }
        (targetCamera as unknown as Record<string, unknown>)[k] = interpolate(track.cameraFrom?.[k], target, t);
      }
      continue;
    }
    for (const id of track.action.ids) {
      const e = elements.get(id), from = track.from[id];
      if (!e || !from) continue;
      if (track.action.type === "morph") {
        const to = track.action.geometry!;
        e.geometry = t === 1 ? to : from.geometry;
        if (t < 1) e.morph = { from: from.geometry, to, progress: t, map: track.action.map };
        else delete e.morph;
      } else if (track.action.type === "numbers") {
        const numbers = { ...e.geometry.numbers };
        for (const [key,target] of Object.entries(track.action.values ?? {})) {
          numbers[key] = interpolate(from.geometry.numbers?.[key],target,t) as number;
        }
        e.geometry = { ...e.geometry, numbers };
      } else for (const [key, target] of Object.entries(track.action.properties ?? {})) {
        if (key === 'progress') {
          const begin = from.geometry.progress ?? {}, end = target as Record<string, number>, progress = { ...e.geometry.progress };
          for (const name of Object.keys(end)) progress[name] = interpolate(begin[name] ?? 0, end[name], t) as number;
          e.geometry = { ...e.geometry, progress }; continue;
        }
        const start=key==='viewportOffset'?from.viewportOffset??[0,0]:key==='strokeEnd'?from.strokeEnd??1:key==='strokeStart'||key==='dashOffset'||key==='recede'?from[key]??0:from[key as keyof ElementState];
        const value = key === "fill" || key === "stroke" ? palette.interpolate(start as ColorValue, target as ColorValue, t)
          : interpolate(start, target, overshootable.has(key) ? eased : t);
        (e as unknown as Record<string, unknown>)[key] = key === "scale" ? Math.max(0, value as number) : value;
      }
    }
  }
  for (const binding of scene.reactiveBindings ?? []) {
    const target = elements.get(binding.target);
    if (target) { target.geometry = { ...target.geometry }; applyReactiveProperties(target, binding.properties); }
  }
  applyControlHandles(scene, elements);
  for (const e of elements.values()) {
    palette.validateFrame(e.fill); palette.validateFrame(e.stroke);
    if (e.thermal) applyThermal(e, time);
  }
  const frame = { ...(scene.options.lighting !== undefined ? { lighting: structuredClone(scene.options.lighting) } : {}), ...(animatesInShader(scene) ? { time } : {}), elements: [...elements.values()], camera, cameraAnimated, views: [...views.values()] };
  const bound = options.bindings === false ? frame : applyBindings(frame, scene.bindings);
  // Auto-framing, fitted on the frame with attachments applied. Camera tracks in time order (authoring order breaks
  // ties); the latest follow at or before `time` is active until the next main-camera track. It blends in from the
  // previous follow's live fit when it directly succeeds one, else from the scripted camera; a following scripted
  // track blends out from the live fit. All fits come from this frame, so the camera stays continuous and pure.
  const cameraTracks = scene.tracks.map((track, index) => ({ track, index })).filter(x => x.track.action.type === 'camera' && !x.track.action.view)
    .sort((a, b) => a.track.start - b.track.start || a.index - b.index).map(x => x.track);
  let at = -1;
  for (let k = 0; k < cameraTracks.length; k++) if (cameraTracks[k].start <= time && cameraTracks[k].action.follow) at = k;
  if (at >= 0) {
    const follow = cameraTracks[at], prev = cameraTracks[at - 1], next = cameraTracks.slice(at + 1).find(tr => !tr.action.follow);
    const nextFollow = cameraTracks[at + 1]?.action.follow ? cameraTracks[at + 1] : undefined;
    const fitOf = (tr: Track) => fitCamera(bound, tr.action.follow!.ids, tr.action.follow!.margin, tr.action.follow!.aspect);
    const wIn = follow.duration > 0 ? easeAt((time - follow.start) / follow.duration, follow.ease) : 1;
    const wOut = next && (!nextFollow || next.start < nextFollow.start) && time >= next.start ? 1 - (next.duration > 0 ? easeAt((time - next.start) / next.duration, next.ease) : 1) : 1;
    const f = fitOf(follow);
    if (f) {
      // Base: the previous follow's live fit when this one directly succeeds it, else the scripted camera.
      const p = prev?.action.follow ? fitOf(prev) : undefined;
      const base = p ? { target: p.target, height: p.height } : { target: bound.camera.target, height: bound.camera.height };
      const mixed = { target: base.target.map((v, i) => v + (f.target[i] - v) * wIn) as [number, number, number], height: base.height * Math.pow(f.height / base.height, wIn) };
      bound.camera.target = bound.camera.target.map((v, i) => v + (mixed.target[i] - v) * wOut) as [number, number, number];
      bound.camera.height = bound.camera.height * Math.pow(mixed.height / bound.camera.height, wOut);
      bound.cameraAnimated = true;
    }
  }
  return bound;
}
