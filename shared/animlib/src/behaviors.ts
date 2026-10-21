import { applyBindings } from './bindings.js';
import { SpatialFrame, add, sub, mul, dot, planePoint } from './spatial.js';
import type { Behavior, BehaviorContext, BehaviorFactory, BehaviorInput, BehaviorSpec, CompiledScene, ControlDefinition, ElementState, Frame, Vec3 } from './types.js';

function drag(spec: Extract<BehaviorSpec, { type: 'drag' }>): Behavior {
  let held: Vec3 | undefined, origin: Vec3 = [0,0,0], normal: Vec3 = [0,0,1], grab: Vec3 = [0,0,0];
  const points = spec.path?.points;
  const segments = points ? points.length - (spec.path?.closed ? 0 : 1) : 0;
  let segment = 0, pathT = 0;
  const projectSegment = (position: Vec3, index: number) => {
    const a=points![index], direction=sub(points![(index+1)%points!.length],a);
    const t=Math.max(0,Math.min(1,dot(sub(position,a),direction)/dot(direction,direction)));
    const positionOnPath=add(a,mul(direction,t));
    return {index,t,position:positionOnPath,distance:Math.hypot(...sub(position,positionOnPath))};
  };
  const constrain = (position: Vec3, initial = false): Vec3 => {
    if (spec.bounds) return position.map((v,i)=>Math.max(spec.bounds!.min[i],Math.min(spec.bounds!.max[i],v))) as Vec3;
    if (!points) return position;
    let best=projectSegment(position,segment);
    if (initial) {
      for(let i=0;i<segments;i++){const candidate=projectSegment(position,i);if(candidate.distance<best.distance-1e-9)best=candidate;}
    } else {
      // Only enter a neighboring segment after reaching the shared endpoint.
      // A distant pointer event cannot select an unrelated road across the block.
      const neighbor=pathT<=1e-9?segment-1:pathT>=1-1e-9?segment+1:undefined;
      if(neighbor!==undefined&&(spec.path?.closed||neighbor>=0&&neighbor<segments)) {
        const candidate=projectSegment(position,(neighbor+segments)%segments);
        if(candidate.distance<best.distance-1e-9)best=candidate;
      }
    }
    segment=best.index;pathT=best.t;return best.position;
  };
  const axis: Vec3 | undefined = spec.axis ? spec.axis === 'x' ? [1,0,0] : spec.axis === 'y' ? [0,1,0] : [0,0,1] : undefined;
  const point = (event: BehaviorInput): Vec3 | undefined => {
    if (!event.ray) return;
    if (!axis) return planePoint(event.ray, origin, normal);
    // Closest point on the constrained world axis to the pointer ray.
    const d = event.ray.direction, delta = sub(event.ray.origin, origin), a = dot(axis, d), denominator = 1-a*a;
    if (denominator < 1e-8) return;
    return add(origin, mul(axis, (dot(axis, delta)-a*dot(d,delta))/denominator));
  };
  return {
    input(event, context) {
      if (event.type === 'start') {
        origin = context.worldPosition();
        if (spec.bounds) {
          const movable=spec.axis?[spec.axis==='x'?0:spec.axis==='y'?1:2]:spec.plane==='xy'?[0,1]:spec.plane==='xz'?[0,2]:[1,2];
          if(origin.some((v,i)=>!movable.includes(i)&&(v<spec.bounds!.min[i]||v>spec.bounds!.max[i])))return false;
        }
        if(points)origin=constrain(origin,true);
        normal = spec.plane === 'xy' ? [0,0,1] : spec.plane === 'xz' ? [0,1,0] : spec.plane === 'yz' ? [1,0,0] : event.normal ?? [0,0,1];
        const p = point(event); if (!p) return false;
        grab = sub(origin, p); held = constrain(origin,true); context.setWorldPosition(held); return true;
      }
      if (event.type === 'move' && held) { const p = point(event); if (p) { held = constrain(add(p, grab)); context.setWorldPosition(held); } }
      if (event.type === 'end' || event.type === 'cancel') held = undefined;
    },
    update(context) { if (held) context.setWorldPosition(held); },
  };
}

type DragSpec = Extract<BehaviorSpec, { type: 'drag' }>;
type ControlSink = (id: string, value: number) => Promise<void> | void;
const along = (spec: DragSpec) => spec.along as { from: Vec3; to: Vec3 };

/** Handle position for a control value: linear on `along`, min at `from`. */
export function controlHandlePosition(spec: DragSpec, control: ControlDefinition): Vec3 {
  const { from, to } = along(spec), min = control.min!, max = control.max!;
  const t = max > min ? Math.max(0, Math.min(1, (Number(control.value) - min) / (max - min))) : 0;
  return add(from, mul(sub(to, from), t));
}
/** Clamp and snap a control value the way a native range input does. */
export function snapControl(control: ControlDefinition, value: number): number {
  const min = control.min!, max = control.max!;
  if (control.step) value = min + Math.round((value - min) / control.step) * control.step;
  return Number(Math.max(min, Math.min(max, value)).toPrecision(12));
}
/** Pin control handles to their sliders' values, before attachments resolve. */
export function applyControlHandles(scene: CompiledScene, elements: Map<string, ElementState>): void {
  for (const { target, behavior: b } of scene.behaviors ?? []) {
    const e = b.type === 'drag' && b.control !== undefined ? elements.get(target) : undefined;
    const control = e && scene.controls.find(c => c.id === (b as DragSpec).control);
    if (control) e.position = controlHandlePosition(b as DragSpec, control);
  }
}

/** Drag a handle along a segment, writing the projected value to its reactive slider. */
function controlDrag(spec: DragSpec, control: () => ControlDefinition | undefined, sink?: ControlSink): Behavior {
  const { from, to } = along(spec), direction = sub(to, from), length2 = dot(direction, direction);
  let held = false, grab = 0, value: number | undefined, pending: number | undefined, settled: number | undefined;
  // Parameter of the point on the infinite segment line closest to the pointer ray.
  const parameter = (event: BehaviorInput): number | undefined => {
    if (!event.ray) return;
    const u = mul(direction, 1 / Math.sqrt(length2)), d = event.ray.direction, delta = sub(event.ray.origin, from);
    const a = dot(u, d), denominator = 1 - a * a;
    if (denominator < 1e-8) return;
    return (dot(u, delta) - a * dot(d, delta)) / denominator / Math.sqrt(length2);
  };
  const current = () => { const c = control(); return c && typeof c.value === 'number' ? c : undefined; };
  const fraction = (c: ControlDefinition, v: number) => c.max! > c.min! ? (v - c.min!) / (c.max! - c.min!) : 0;
  const send = (c: ControlDefinition, next: number) => {
    value = snapControl(c, next);
    if (value === (pending ?? c.value)) return;
    const sent = pending = value; settled = undefined;
    // Settled or failed requests stop overriding the committed slider value.
    void Promise.resolve(sink?.(c.id, sent)).catch(() => undefined).finally(() => { settled = sent; });
  };
  const release = (c: ControlDefinition) => { if (!held && (pending === c.value || pending === settled)) pending = undefined; };
  return {
    input(event, context) {
      const c = current(); if (!c) return false;
      if (event.type === 'start') {
        const t = parameter(event); if (t === undefined) return false;
        grab = fraction(c, pending ?? c.value as number) - t; held = true; value = pending ?? c.value as number;
        context.setWorldPosition(controlHandlePosition(spec, { ...c, value })); return true;
      }
      if (event.type === 'move' && held) {
        const t = parameter(event);
        if (t !== undefined) send(c, c.min! + Math.max(0, Math.min(1, t + grab)) * (c.max! - c.min!));
      }
      if (event.type === 'key' && /^Arrow(Left|Right|Up|Down)$/.test(event.key ?? '')) {
        const step = c.step ?? (c.max! - c.min!) / 100, sign = /Right|Up/.test(event.key!) ? 1 : -1;
        send(c, (pending ?? c.value as number) + sign * step); return true;
      }
      if (event.type === 'end' || event.type === 'cancel') { held = false; release(c); }
    },
    update(context) {
      const c = current(); if (!c) return false;
      release(c);
      // Show the requested value while its reactive update is in flight.
      const shown = held ? value : pending;
      context.setWorldPosition(shown === undefined ? context.authoredWorldPosition() : controlHandlePosition(spec, { ...c, value: shown }));
      return false;
    },
  };
}

function spring(spec: Extract<BehaviorSpec, { type: 'spring' }>): Behavior {
  let velocity: Vec3 = [0,0,0];
  const stiffness = spec.stiffness ?? 65, damping = spec.damping ?? 9;
  return { update(context) {
    if (context.held) { velocity = [0,0,0]; return false; }
    const target = context.authoredWorldPosition();
    let offset = sub(context.worldPosition(), target);
    // Limit both damping and elastic terms per substep, including overdamped springs.
    const maxStep = Math.min(1/240, 0.5/damping, 0.5/Math.sqrt(stiffness));
    let remaining = Math.min(0.04, context.dt);
    while (remaining > 0) {
      const dt = Math.min(remaining, maxStep); remaining -= dt;
      velocity = add(velocity, mul(add(mul(offset, -stiffness), mul(velocity, -damping)), dt));
      offset = add(offset, mul(velocity, dt));
    }
    const active = Math.hypot(...offset) > 0.001 || Math.hypot(...velocity) > 0.008;
    if (!active) { offset = [0,0,0]; velocity = [0,0,0]; }
    context.setWorldPosition(add(target, offset));
    return active;
  } };
}

interface TargetState { offset: Vec3; instances: Behavior[]; held: boolean; }

/** Per-player live state, separate from compiled scenes and deterministic handoff frames. */
export class BehaviorRuntime {
  private scene?: CompiledScene;
  private targets = new Map<string, TargetState>();
  private authored?: Frame;
  private displayed?: Frame;
  private time = 0;
  active = false;
  /** `onControl` receives values from control handles (the player forwards them to setControl). */
  constructor(private readonly factories: Record<string, BehaviorFactory> = {}, private readonly onControl?: ControlSink) {}

  validate(scenes: CompiledScene[]): void {
    for (const scene of scenes) for (const { behavior: b } of scene.behaviors ?? []) {
      if (b.type === 'custom' && !Object.hasOwn(this.factories, b.name)) throw new Error(`Unregistered behavior: ${b.name}`);
    }
  }
  reset(): void {
    for (const target of this.targets.values()) for (const instance of target.instances) instance.dispose?.();
    this.targets.clear(); this.scene = undefined; this.authored = this.displayed = undefined; this.active = false;
  }
  private create(id: string): TargetState {
    const instances = (this.scene?.behaviors ?? []).filter(b => b.target === id).map(({ behavior: b }) => b.type === 'spring' ? spring(b)
      : b.type === 'custom' ? this.factories[b.name](structuredClone(b.options))
      : b.control === undefined ? drag(b) : controlDrag(b, () => this.scene?.controls.find(c => c.id === b.control), this.onControl));
    return { offset: [0,0,0], instances, held: false };
  }
  get inputTargets(): Set<string> { return new Set([...this.targets].filter(([, s]) => s.instances.some(b => b.input)).map(([id]) => id)); }
  get heldTarget(): string | undefined { return [...this.targets].find(([, s]) => s.held)?.[0]; }
  private context(id: string, dt: number): BehaviorContext {
    const frame = this.displayed!, element = frame.elements.find(e => e.id === id)!, authored = this.authored!.elements.find(e => e.id === id)!;
    const state = this.targets.get(id)!, spatial = new SpatialFrame(frame);
    return {
      time: this.time, dt, held: state.held, authored, element, frame,
      worldPosition: () => spatial.world(id),
      authoredWorldPosition: () => {
        // The baseline position follows the live parent transform, if any.
        const current = element.position; element.position = authored.position;
        const world = spatial.world(id); element.position = current; return world;
      },
      setWorldPosition: position => {
        if (!position.every(Number.isFinite)) throw new Error('Behavior position must be finite');
        element.position = spatial.local(id, position, true);
        state.offset = sub(element.position, authored.position);
      },
    };
  }
  evaluate(scene: CompiledScene, frame: Frame, time: number, dt: number): Frame {
    if (scene !== this.scene) { this.reset(); this.scene = scene; }
    if (!scene.behaviors?.length) { this.active = false; return applyBindings(frame, scene.bindings); }
    this.authored = frame; this.displayed = structuredClone(frame); this.time = time; this.active = false;
    const ids = new Set(frame.elements.map(e => e.id));
    for (const [id, target] of this.targets) if (!ids.has(id)) { for (const b of target.instances) b.dispose?.(); this.targets.delete(id); }
    for (const { target } of scene.behaviors ?? []) if (ids.has(target) && !this.targets.has(target)) this.targets.set(target, this.create(target));
    const space = new SpatialFrame(this.displayed);
    // Resolve live sources and bound ancestors before converting child world positions.
    return applyBindings(this.displayed, scene.bindings, id => {
      const state = this.targets.get(id); if (!state) return;
      const e = space.elements.get(id)!; e.position = add(e.position, state.offset);
      for (const behavior of state.instances) this.active = Boolean(behavior.update?.(this.context(id, dt))) || this.active;
    });
  }
  input(id: string, event: BehaviorInput): boolean {
    const target = this.targets.get(id); if (!target || !this.displayed || !this.authored) return false;
    let claimed = false;
    for (const instance of target.instances) claimed = Boolean(instance.input?.(event, this.context(id, 0))) || claimed;
    if (event.type === 'start' && claimed) target.held = true;
    if (event.type === 'end' || event.type === 'cancel') target.held = false;
    return claimed;
  }
}
