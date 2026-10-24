import { createSimulation } from './diagrams/simulate.js';
import { createSampledState } from './diagrams/sampled-state.js';
import { createNucleicBuilders } from './nucleic-structures.js';
import { createNucleicProcessingBuilders } from './nucleic-processing.js';
import { createNucleicTranscriptionCycleBuilders } from './nucleic-transcription-cycle.js';
import { createNucleicTranslationBuilders } from './nucleic-translation.js';
import { createPeptideBuilders } from './peptide-motion.js';
import type { AnimationAction, CameraState, CompileInput, CompiledScene, ControlDefinition, ControlValue, ElementHandle, ElementProps, ElementState, ElementStyle, Geometry, ReactiveDependency, ReactiveProperties, ReactiveUpdate, SceneContext, SceneOptions, SliderHandle, SliderOptions, Vec2, Vec3, ViewState } from "./types.js";
import { createSurfaceBuilders } from "./surfaces.js";
import { createSolidBuilders } from "./solids.js";
import { createMoleculeBuilders } from './molecules.js';
import { createAssetBuilders } from './asset-builders.js';
import { createMolecularBackboneBuilders } from './molecular-backbone.js';
import { createCoordinateBuilders } from './diagrams/coordinates.js';
import { createGraphAlgorithms, createGraphBuilders } from './diagrams/graphs.js';
import { createCollectionBuilders } from './diagrams/collections.js';
import { createCompactQueueBuilders } from './diagrams/compact-queue.js';

/** Self-contained builder factories. compiler.ts installs these by source inside QuickJS. */
export const meshFactories = { createSurfaceBuilders, createSolidBuilders, createMoleculeBuilders };
export const domainFactories = { createCompactQueueBuilders, createNucleicTranslationBuilders, createNucleicTranscriptionCycleBuilders, createNucleicProcessingBuilders,
  createPeptideBuilders, createSampledState, createSimulation, createAssetBuilders, createCoordinateBuilders, createGraphAlgorithms, createGraphBuilders, createCollectionBuilders,
  createMolecularBackboneBuilders, createNucleicBuilders };
type MeshBuilders = ReturnType<typeof createSurfaceBuilders> & ReturnType<typeof createSolidBuilders> & ReturnType<typeof createMoleculeBuilders>;
type DomainFactories = typeof domainFactories;

/** Self-contained on purpose: the function is installed inside QuickJS, never eval'd by the host. */
export function buildScene(options: SceneOptions, builder: (context: SceneContext) => void, input: CompileInput = {}, installReactive?: (update: (values: Record<string, ControlValue>, changed: string[], time?: number) => ReactiveUpdate[]) => void, meshBuilders: MeshBuilders = {...createSurfaceBuilders(), ...createSolidBuilders(), ...createMoleculeBuilders()}, factories: DomainFactories = domainFactories): CompiledScene {
  const algorithms = factories.createGraphAlgorithms();
  const molecular = factories.createMolecularBackboneBuilders(meshBuilders);
  const nucleic = factories.createNucleicBuilders(molecular);
  const processing = factories.createNucleicProcessingBuilders();
  const transcriptionCycle = factories.createNucleicTranscriptionCycleBuilders();
  const translation = factories.createNucleicTranslationBuilders();
  const peptide = factories.createPeptideBuilders();
  const assets = factories.createAssetBuilders(input.assetCatalog);
  const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
  const vector = (value: number[] = [0, 0, 0]): Vec3 => [value[0] ?? 0, value[1] ?? 0, value[2] ?? 0];
  const rotation = (value: number | number[] = 0): Vec3 => typeof value === "number" ? [0, 0, value] : vector(value);
  const viewport = (value: Vec2): Vec2 => { if(!Array.isArray(value)||value.length!==2)throw new Error("Viewport offset requires two coordinates");return [value[0],value[1]]; };
  const finite = (value: number, label: string) => {
    if (!Number.isFinite(value) || Math.abs(value) > 1e6) throw new Error(`${label} must be a finite number with magnitude <= 1,000,000`);
    return value;
  };
  const numericFormat = (format: Geometry["numberFormat"]): void => {
    if(format===undefined)return;
    if(!format||typeof format!=="object"||Array.isArray(format))throw new Error("Invalid numeric format");
    const decimals=format.decimals===undefined?2:format.decimals,digits=format.digits===undefined?1:format.digits;
    if(!Number.isInteger(decimals)||decimals<0||decimals>4||!Number.isInteger(digits)||digits<1||digits>6)throw new Error("Numeric format requires decimals 0–4 and digits 1–6");
  };
  const sides = ['up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight'];
  const idCheck = (id: string) => { if (typeof id !== "string" || !id || id.length > 256 || id.startsWith("@")) throw new Error("IDs must be nonempty strings <=256 characters, without an @ prefix"); };
  const mode = options.mode ?? "2d";
  const defaultCamera: CameraState = { yaw: mode === "3d" ? 0.55 : 0, pitch: mode === "3d" ? 0.35 : 0, target: [0, 0, 0], height: 8, distance: 12, perspective: mode === "3d" ? 1 : 0 };
  const camera = clone(input.previous?.camera ?? defaultCamera);
  let cameraNow = clone(camera);
  const views = new Map<string, ViewState>((input.previous?.views ?? []).map(v => [v.id, { id: v.id, rect: clone(v.rect), camera: clone(v.camera), orbit: v.orbit, ...(v.orbitHitTest ? {orbitHitTest:v.orbitHitTest} : {}) }]));
  const viewCameras = new Map([...views].map(([id, view]) => [id, clone(view.camera)]));
  const declaredViews = new Set<string>();
  let currentView: string | undefined;
  const previousElements = input.previous?.elements ?? [];
  const originalParents = new Map<string, ElementState>();
  for (const e of previousElements) for (const child of e.geometry.children ?? []) originalParents.set(child, e);
  const persistentIds = new Set(previousElements.filter(e => e.persistent).map(e => e.id));
  const rotateVector = (v: Vec3, r: Vec3): Vec3 => {
    let [x,y,z] = v;
    let c=Math.cos(r[0]), sn=Math.sin(r[0]); [y,z]=[y*c-z*sn,y*sn+z*c];
    c=Math.cos(r[1]); sn=Math.sin(r[1]); [x,z]=[x*c+z*sn,-x*sn+z*c];
    c=Math.cos(r[2]); sn=Math.sin(r[2]); return [x*c-y*sn,x*sn+y*c,z];
  };
  const quaternion = ([x,y,z]: Vec3): number[] => {
    const cx=Math.cos(x/2),cy=Math.cos(y/2),cz=Math.cos(z/2),sx=Math.sin(x/2),sy=Math.sin(y/2),sz=Math.sin(z/2);
    return [sx*cy*cz-cx*sy*sz,cx*sy*cz+sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];
  };
  const combineRotation = (parent: Vec3, child: Vec3): Vec3 => {
    const [a,b,c,d]=quaternion(parent),[e,f,g,h]=quaternion(child);
    const x=d*e+a*h+b*g-c*f,y=d*f-a*g+b*h+c*e,z=d*g+a*f-b*e+c*h,w=d*h-a*e-b*f-c*g;
    return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)),Math.asin(Math.max(-1,Math.min(1,2*(w*y-z*x)))),Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))];
  };
  const initial = clone(previousElements.filter(e => e.persistent)).map(e => {
    e.viewportOffset ??= [0,0];
    // An unfinished color transition in a handoff frame settles on its nearer token.
    for (const key of ['fill', 'stroke'] as const) {
      const c = e[key] as { color: string; mix?: string; amount: number; opacity?: number };
      if (c && typeof c === 'object' && c.mix !== undefined) {
        const name = (c.amount < 0.5 ? c.color : c.mix) as ElementState['fill'];
        e[key] = c.opacity === undefined ? name : { color: name, opacity: c.opacity } as ElementState['fill'];
      }
    }
    // Keeping one child does not implicitly keep its siblings. Bake departing
    // ancestors until the next durable ancestor, preserving the child's visual pose.
    let parent = originalParents.get(e.id);
    const visited = new Set<string>();
    while (parent && !parent.persistent) {
      if (visited.has(parent.id)) throw new Error(`Group cycle at ${parent.id}`);
      visited.add(parent.id);
      e.position = rotateVector(e.position.map(v => v*parent!.scale) as Vec3,parent.rotation).map((v,i)=>v+parent!.position[i]) as Vec3;
      e.rotation = combineRotation(parent.rotation,e.rotation);
      e.scale *= parent.scale; e.opacity *= parent.opacity;
      if (parent.castShadow === false) e.castShadow = false;
      if(parent.viewportOffset)e.viewportOffset=[(e.viewportOffset?.[0]??0)+parent.viewportOffset[0],(e.viewportOffset?.[1]??0)+parent.viewportOffset[1]];
      parent = originalParents.get(parent.id);
    }
    if (e.geometry.children) e.geometry.children = e.geometry.children.filter(id => persistentIds.has(id));
    return e;
  });
  const states = new Map(initial.map(e => [e.id, clone(e)]));
  const inherited = new Set(initial.map(e => e.id));
  const used = new Set(states.keys());
  const groups = new Set(initial.flatMap(e => e.geometry.children ?? []));
  const controls: ControlDefinition[] = [];
  const tracks: CompiledScene["tracks"] = [];
  const lifecycle: CompiledScene["lifecycle"] = [];
  const behaviors: NonNullable<CompiledScene["behaviors"]> = [];
  const bindings: NonNullable<CompiledScene["bindings"]> = [];
  const callbacks: { target: string; slot?: number; controls: string[]; dependencies: ReactiveDependency[]; time?: true; callback: (...values: number[]) => ReactiveProperties; keys?: string[] }[] = [];
  const reactiveHandles = new Set<SliderHandle>();
  const elementHandles = new WeakMap<ElementHandle, string>();
  // molecularStage handles wrap an engine handle in `.element`; accept them wherever a handle is expected.
  const asHandle = <T,>(x: T): T => { const w = x as unknown as { element?: ElementHandle } | undefined;
    return w && typeof w === 'object' && !elementHandles.has(w as unknown as ElementHandle) && w.element && elementHandles.has(w.element) ? w.element as unknown as T : x; };
  const timeHandle = Object.freeze({ time: true as const, [Symbol.toPrimitive]() { throw new Error("Read s.time through a binding"); } });
  let building = true;
  let cursor = 0;
  // Concurrent scheduling (parallel / at / stagger): `horizon` is the latest authored time; `scheduled` turns on the
  // chronological normalization pass (single-lane scenes keep their exact authored from-states).
  let horizon = 0, scheduled = false;
  const marks = new Map<string, number>();
  const advance = (to: number) => { cursor = to; if (cursor > horizon) horizon = cursor; if (cursor > 86400) throw new Error("Scene duration limit exceeded (24 hours)"); };
  // Raw inputs that depend on the state at a track's start; re-resolved chronologically when scheduled.
  const rawRotations = new Map<number, { id: string; target: Vec3 }>();
  const rawCameraPaths = new Map<number, AnimationAction & { fromCurrent?: boolean }>();
  const CAMERA_FIELDS = ['target', 'yaw', 'pitch', 'distance', 'height', 'perspective'] as const;
  const resolveCameraPath = (raw: AnimationAction & { fromCurrent?: boolean }, now: CameraState | undefined): AnimationAction => {
    if (!now || !Array.isArray(raw.path) || raw.path.length < 1 || raw.path.length > 64) throw new Error('camera.path requires 1–64 keys');
    let previous: Record<string, unknown> = Object.fromEntries(CAMERA_FIELDS.map(f => [f, clone(now[f])]));
    const keys = [...(raw.fromCurrent === false ? [] : [{ ...previous }]), ...raw.path].map(key => {
      if (!key || typeof key !== 'object') throw new Error('camera.path keys must be objects');
      const extra = Object.keys(key).filter(k => k !== 'at' && !(CAMERA_FIELDS as readonly string[]).includes(k));
      if (extra.length) throw new Error(`Unknown camera.path key field: ${extra[0]}`);
      const { at, ...fieldsOnly } = clone(key) as import('./types.js').CameraPathKey;
      previous = { ...previous, ...fieldsOnly }; if (key.target) previous.target = vector(key.target as number[]);
      return { ...previous, ...(at !== undefined ? { at } : {}) } as import('./types.js').CameraPathKey;
    });
    if (keys.length < 2) throw new Error('camera.path needs at least two keys (including the current camera)');
    keys.forEach((key, i) => { key.at = i === 0 ? 0 : i === keys.length - 1 ? 1 : key.at ?? i / (keys.length - 1); });
    const last = keys.at(-1)!;
    const { fromCurrent: _fromCurrent, ...resolved } = raw;
    return { ...resolved, path: keys, properties: Object.fromEntries(CAMERA_FIELDS.map(f => [f, clone(last[f])])) as Partial<CameraState> };
  };
  /** Applies an action's end state to an element state (the same rules play() uses while authoring). */
  const applyEnd = (e: ElementState, action: AnimationAction) => {
    if (action.type === 'morph') { e.geometry = clone(action.geometry!); return; }
    if (action.type === 'numbers') { e.geometry = { ...e.geometry, numbers: { ...e.geometry.numbers, ...clone(action.values ?? {}) } }; return; }
    const { progress, ...rest } = clone(action.properties ?? {}) as Partial<ElementState> & { progress?: Record<string, number> };
    if (progress !== undefined) e.geometry = { ...e.geometry, progress: { ...e.geometry.progress, ...progress } };
    Object.assign(e, rest);
  };
  /** Write channels of an action: properties, with atom progress per named control and geometry for morphs/counters. */
  // Hierarchical: a morph replaces the whole geometry (counters and atom progress included); `countTo` writes
  // geometry.numbers; atom progress writes geometry.progress.<name>. Related channels conflict.
  const channels = (action: AnimationAction): string[] => action.type === 'morph' ? ['geometry'] : action.type === 'numbers' ? ['geometry.numbers']
    : Object.entries(action.properties ?? {}).flatMap(([k, v]) => k === 'progress' && v && typeof v === 'object' ? Object.keys(v).map(n => `geometry.progress.${n}`) : [k]);
  const related = (a: string, b: string) => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);
  /**
   * Concurrent schedules are authored out of time order. Re-derive every track's starting state from the
   * timeline itself: process tracks by start time, carry each element's (and camera's) state forward, reject
   * overlapping writes to one channel, and re-resolve inputs that depend on the start state (shortest
   * rotations, camera paths starting from the current camera).
   */
  const normalizeSchedule = () => {
    const births = new Map<string, { time: number; state: ElementState }>();
    for (const e of initial) births.set(e.id, { time: 0, state: clone(e) });
    for (const event of [...lifecycle].sort((a, b) => a.time - b.time)) if (event.type === 'add') for (const e of event.elements ?? []) if (!births.has(e.id)) births.set(e.id, { time: event.time, state: clone(e) });
    const current = new Map<string, ElementState>(), reservations = new Map<string, { channel: string; start: number; end: number }[]>();
    const cameras = new Map<string, CameraState>([['', clone(camera)], ...[...views].map(([id, view]) => [id, clone(view.camera)] as [string, CameraState])]);
    const order = tracks.map((track, index) => ({ track, index })).sort((a, b) => a.track.start - b.track.start || a.index - b.index);
    // Tracks arrive in chronological order (start, then authoring order). An interval [s, e) conflicts with any
    // related reservation it overlaps; an instantaneous write at p conflicts with an interval that is already
    // running at p (s <= p < e, the interval coming first). Instantaneous writes at one time are a sequence.
    const claim = (owner: string, channel: string, track: CompiledScene["tracks"][number]) => {
      const list = reservations.get(owner) ?? [], start = track.start, end = track.start + track.duration, eps = 1e-9;
      for (const r of list) {
        if (!related(r.channel, channel) || r.end - r.start <= eps) continue;
        const clash = track.duration > eps ? start < r.end - eps && r.start < end - eps : r.start - eps <= start && start < r.end - eps;
        if (clash) throw new Error(`Conflicting animations for ${owner}/${channel}: ${owner}/${r.channel} runs ${r.start.toFixed(2)}–${r.end.toFixed(2)} s, another starts at ${start.toFixed(2)} s`);
      }
      list.push({ channel, start, end });
      reservations.set(owner, list);
    };
    const removals = new Map<string, number>();
    for (const event of lifecycle) if (event.type === 'remove') for (const id of event.ids) removals.set(id, Math.min(removals.get(id) ?? Infinity, event.time));
    for (const [id, at] of removals) { const birth = births.get(id); if (birth && at < birth.time - 1e-9) throw new Error(`${id} is removed at ${at.toFixed(2)} s, before it is created at ${birth.time.toFixed(2)} s`); }
    for (const event of lifecycle) if (event.type === 'keep') for (const id of event.ids) {
      const birth = births.get(id), removed = removals.get(id);
      if ((birth && event.time < birth.time - 1e-9) || (removed !== undefined && event.time > removed + 1e-9)) throw new Error(`${id} is kept at ${event.time.toFixed(2)} s, outside its lifetime`);
    }
    for (const { track, index } of order) {
      const action = track.action;
      if (action.type === 'camera') {
        const view = action.view ?? '', cam = cameras.get(view)!;
        for (const key of [...Object.keys(action.properties ?? {}), ...(action.follow ? ['target', 'height'] : [])]) claim(`@camera:${view}`, key, track);
        const raw = rawCameraPaths.get(index);
        if (raw) track.action = clone(resolveCameraPath(raw, cam));
        track.cameraFrom = clone(cam);
        cameras.set(view, { ...cam, ...clone(track.action.properties ?? {}) } as CameraState);
        continue;
      }
      for (const id of action.ids) {
        const birth = births.get(id);
        if (!birth) throw new Error(`Element ${id} is animated but never created`);
        if (track.start < birth.time - 1e-9) throw new Error(`${id} is animated at ${track.start.toFixed(2)} s, before it is created at ${birth.time.toFixed(2)} s`);
        const removed = removals.get(id);
        if (removed !== undefined && track.start + track.duration > removed + 1e-9) throw new Error(`${id} is animated until ${(track.start + track.duration).toFixed(2)} s, after it is removed at ${removed.toFixed(2)} s`);
        const state = current.get(id) ?? clone(birth.state);
        current.set(id, state);
        for (const channel of channels(action)) claim(id, channel, track);
        const raw = rawRotations.get(index);
        if (raw && raw.id === id) {
          const turn = (to: number, from: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
          track.action = { ...track.action, properties: { ...track.action.properties, rotation: raw.target.map((v, i) => turn(v, state.rotation[i])) as Vec3 } };
        }
        const from = clone(state);
        if (track.action.fromOpacity !== undefined) from.opacity = track.action.fromOpacity;
        track.from[id] = from;
        applyEnd(state, track.action);
      }
    }
  };
  let exiting: ElementHandle | undefined;
  // Removed elements, kept so a lane authored afterwards can still animate them at earlier times (normalization
  // then checks the whole lifetime chronologically). Single-lane scenes never see a live ghost.
  const ghosts = new Map<string, { state: ElementState; at: number }>();
  const live = (id: string, until = cursor): ElementState | undefined => {
    const e = states.get(id); if (e) return e;
    const g = ghosts.get(id);
    return g && until <= g.at + 1e-9 && cursor < g.at - 1e-9 ? g.state : undefined;
  };

  const descendants = (id: string, path = new Set<string>()): string[] => {
    if (path.has(id)) throw new Error(`Group cycle at ${id}`);
    const e = live(id);
    if (!e) throw new Error(`Element ${id} is missing or was removed`);
    path.add(id);
    const result = [id, ...(e.geometry.children ?? []).flatMap(child => descendants(child, new Set(path)))];
    return [...new Set(result)];
  };

  const validateIds = (ids: readonly string[]): void => {
    const planned = new Set<string>();
    for (const id of ids) {
      idCheck(id);
      if (used.has(id) || planned.has(id)) throw new Error(`Duplicate element ID: ${id}`);
      planned.add(id);
    }
    if (used.size + planned.size > 2000) throw new Error("Scene element limit exceeded (2000)");
  };
  /** Handles in a possibly nested array (e.g. the handles st.crowd returns); holes are rejected, never skipped. */
  const handleList = (items: unknown, message: string, depth = 0): ElementHandle[] => {
    if (!Array.isArray(items) || depth > 4) throw new Error(message);
    const out: ElementHandle[] = [];
    for (let i = 0; i < items.length; i++) {
      if (!(i in items)) throw new Error(message);
      if (Array.isArray(items[i])) out.push(...handleList(items[i], message, depth + 1)); else out.push(items[i] as ElementHandle);
    }
    return out;
  };
  const validateGroup = (children: readonly ElementHandle[], newIds: readonly string[] = []): string[] => {
    const childIds = Array.from(handleList(children, "Groups require handles from this scene"), raw => {
      const child = asHandle(raw);
      if (!child || elementHandles.get(child) !== child.id) throw new Error("Groups require handles from this scene");
      return child.id;
    });
    if (new Set(childIds).size !== childIds.length) throw new Error("Duplicate group child handle");
    for (const child of childIds) if (states.get(child)?.view !== currentView) throw new Error("Groups must contain elements from the same view");
    for (const child of childIds) {
      descendants(child);
      if (groups.has(child)) throw new Error(`Element ${child} already has a parent group`);
    }
    validateIds(newIds);
    return childIds;
  };

  const handle = (id: string): ElementHandle => {
    const result: ElementHandle = {
    id,
    animate: properties => {
      const normalized = { ...properties };
      if (properties.position) normalized.position = vector(properties.position);
      if (properties.rotation !== undefined) normalized.rotation = rotation(properties.rotation);
      if (properties.viewportOffset !== undefined) normalized.viewportOffset = viewport(properties.viewportOffset);
      return { ids: [id], type: "animate", properties: normalized as Partial<ElementState> };
    },
    moveTo: position => ({ ids: [id], type: "animate", properties: { position: vector(position) } }),
    rotateTo: (value, rotateOptions = {}) => ({ ids: [id], type: "animate", properties: { rotation: rotation(value) }, ...(rotateOptions.shortest ? { shortest: true } : {}) }),
    scaleTo: scale => ({ ids: [id], type: "animate", properties: { scale } }),
    fadeIn: () => ({ ids: [id], type: "animate", properties: { opacity: 1 }, fromOpacity: 0 }),
    fadeOut: () => ({ ids: [id], type: "animate", properties: { opacity: 0 } }),
    morphTo: (geometry, morphOptions = {}) => { if(geometry.asset || descendants(id).some(id=>states.get(id)?.geometry.asset)) throw new Error('Referenced model assets cannot morph'); numericFormat(geometry.numberFormat);return { ids: [id], type: "morph", geometry: clone(geometry), map: morphOptions.map }; },
    countTo: values => ({ ids: [id], type: "numbers", values: clone(values) }),
    };
    elementHandles.set(result, id);
    return result;
  };

  const add = (kind: Geometry["kind"], id: string, props: ElementProps = {}, internal = false): ElementHandle => {
    if (!internal) validateIds([id]);
    else {
      if (used.has(id)) throw new Error(`Duplicate element ID: ${id}`);
      if (used.size >= 2000) throw new Error("Scene element limit exceeded (2000)");
    }
    used.add(id);
    const { position, rotation: r, scale, opacity, recede, fill, stroke, strokeWidth, strokeProfile, strokeStart, strokeEnd, dashArray, dashOffset, space, castShadow, billboard, billboardOffset, viewportOffset, thermal, ...geometry } = props;
    numericFormat(geometry.numberFormat);
    const element: ElementState = {
      id, geometry: { kind, ...clone(geometry) }, position: vector(position), rotation: rotation(r),
      scale: scale ?? 1, opacity: opacity ?? 1, fill: fill === undefined ? (kind === "line" || kind === "arrow" ? "none" : (input.palette?.foreground ?? "WHITE")) : fill,
      stroke: stroke === undefined ? (kind === "line" || kind === "arrow" ? (input.palette?.foreground ?? "WHITE") : "none") : stroke, strokeWidth: strokeWidth ?? (space === "screen" ? 1 : 0.04),
      ...(strokeProfile !== undefined ? { strokeProfile } : {}),
      ...(strokeStart !== undefined ? { strokeStart } : {}),
      ...(strokeEnd !== undefined ? { strokeEnd } : {}),
      ...(dashArray !== undefined ? { dashArray: clone(dashArray) } : {}),
      ...(dashOffset !== undefined ? { dashOffset } : {}),
      ...(castShadow !== undefined ? { castShadow } : {}),
      ...(thermal !== undefined ? { thermal: clone(thermal) } : {}),
      ...(recede !== undefined ? { recede } : {}),
      space: space ?? "world", ...(billboard !== undefined ? { billboard } : {}), ...(billboardOffset !== undefined ? { billboardOffset:vector(billboardOffset) } : {}), viewportOffset: viewportOffset !== undefined ? viewport(viewportOffset) : [0,0], ...(currentView ? { view: currentView } : {}), persistent: false,
    };
    states.set(id, element);
    lifecycle.push({ time: cursor, type: "add", ids: [id], elements: [clone(element)] });
    return handle(id);
  };

  // Constructor callbacks and sampling options stay inside the builder. Only
  // ordinary mesh data and supported style properties cross the VM boundary.
  const generatedMesh = (id: string, geometry: Geometry, props: ElementStyle & Pick<Geometry, "texture" | "material" | "clipPlanes" | "outline">): ElementHandle => {
    const style: ElementStyle = {};
    for (const key of ["position", "rotation", "scale", "opacity", "fill", "stroke", "strokeWidth", "strokeProfile", "space", "castShadow", "billboard", "billboardOffset", "viewportOffset", "thermal"] as const) {
      if (props[key] !== undefined) Object.assign(style, { [key]: props[key] });
    }
    const { kind: _kind, ...mesh } = geometry;
    return add("mesh", id, { ...mesh, ...style, ...(props.clipPlanes !== undefined ? { clipPlanes: props.clipPlanes } : {}), ...(props.outline !== undefined ? { outline: props.outline } : {}), ...(props.texture !== undefined ? { texture: props.texture } : {}), ...(props.material !== undefined ? { material: props.material } : {}) });
  };

  const control = (id: string, definition: Omit<ControlDefinition, "id" | "label" | "value"> & { label?: string }): ControlValue => {
    idCheck(id);
    if (controls.some(c => c.id === id)) throw new Error(`Duplicate control ID: ${id}`);
    if (controls.length >= 100) throw new Error("Scene control limit exceeded (100)");
    let value = Object.hasOwn(input.controls ?? {}, id) ? input.controls![id] : definition.default;
    if (definition.kind === "slider") {
      const min = finite(definition.min!, "slider min"), max = finite(definition.max!, "slider max");
      const step = definition.step ?? 0.01;
      if (min > max || !(step > 0) || !Number.isFinite(step)) throw new Error(`Invalid bounds or step for slider ${id}`);
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Slider ${id} requires a finite number`);
      value = Math.min(max, Math.max(min, value));
    } else if (definition.kind === "toggle") {
      if (typeof value !== "boolean") throw new Error(`Toggle ${id} requires a boolean`);
    } else if (!definition.options?.includes(String(value))) {
      if (definition.options?.includes(String(definition.default))) value = definition.default;
      else throw new Error(`Select ${id} has an invalid default`);
    }
    controls.push({ ...clone(definition), id, label: definition.label ?? id, value });
    return value;
  };

  let sceneLook = options.look;
  const context: SceneContext = {
    look(value) { sceneLook = value; },
    view: (id, spec, build) => {
      idCheck(id);
      if (currentView !== undefined) throw new Error("Views cannot be nested");
      if (declaredViews.has(id)) throw new Error(`Duplicate view ID: ${id}`);
      if (declaredViews.size >= 32) throw new Error("Scene view limit exceeded (32)");
      declaredViews.add(id);
      const inheritedCamera = views.get(id)?.camera;
      const viewCamera: CameraState = { yaw: 0.55, pitch: 0.35, target: [0,0,0], height: 8, distance: 12, perspective: 1, ...clone(inheritedCamera ?? {}), ...clone(spec.camera ?? {}) };
      views.delete(id);
      if (spec.orbitHitTest !== undefined && spec.orbitHitTest !== 'geometry') throw new Error('orbitHitTest must be "geometry"');
      views.set(id, { id, rect: clone(spec.rect), orbit: spec.orbit ?? true, camera: viewCamera, ...(spec.orbitHitTest ? {orbitHitTest:spec.orbitHitTest} : {}) });
      viewCameras.set(id, clone(viewCamera));
      currentView = id;
      const { view: _view, ...scoped } = context;
      // A captured view builder must retain its ownership after this callback
      // returns (and when used inside another view). Do not let it add objects to
      // whichever view happens to be active at call time.
      for (const key of Object.keys(scoped)) {
        const value = (scoped as unknown as Record<string, unknown>)[key];
        if (typeof value !== "function") continue;
        (scoped as unknown as Record<string, unknown>)[key] = (...args: unknown[]) => {
          const priorView = currentView;
          currentView = id;
          try { return value(...args); }
          finally { currentView = priorView; }
        };
      }
      scoped.camera = {
        animate: properties => ({ type: "camera", ids: [], view: id, properties }),
        to3D: properties => ({ type: "camera", ids: [], view: id, properties: { perspective: 1, yaw: 0.55, pitch: 0.35, ...properties } }),
        to2D: properties => ({ type: "camera", ids: [], view: id, properties: { perspective: 0, yaw: 0, pitch: 0, ...properties } }),
        path: (keys, pathOptions = {}) => ({ type: "camera", ids: [], view: id, path: clone(keys), ...(pathOptions.fromCurrent === false ? { fromCurrent: false } : {}) } as AnimationAction),
        follow: () => { throw new Error("s.camera.follow frames the main camera; inside a view, use camera.animate or camera.path"); },
      };
      try {
        const result: unknown = build(scoped);
        if (result && typeof (result as { then?: unknown }).then === "function") throw new Error("View builders must be synchronous");
      } finally { currentView = undefined; }
    },
    circle: (id, props) => add("circle", id, { radius: 0.5, ...props }),
    sphere: (id, props) => add("sphere", id, { radius: 0.5, ...props }),
    rectangle: (id, props) => add("rectangle", id, { width: 1, height: 1, ...props }),
    path: (id, props) => add("path", id, props),
    line: (id, props) => add("line", id, { points: [[0, 0], [1, 0]], ...props }),
    arrow: (id, props) => add("arrow", id, { points: [[0, 0], [1, 0]], ...props }),
    line3D: (id, props) => add("line", id, { points: [[0,0,0],[1,0,0]], ...props, strokeProfile: "round" }),
    arrow3D: (id, props) => add("arrow", id, { points: [[0,0,0],[1,0,0]], ...props, strokeProfile: "round" }),
    text: (id, props) => add("text", id, { fontSize: props.space === "screen" ? 16 : 0.4, ...props }),
    latex: (id, props) => add("latex", id, { fontSize: props.space === "screen" ? 24 : 0.6, ...props }),
    mesh: (id, props) => add("mesh", id, props),
    image: (id,props) => generatedMesh(id,assets.image(props),props),
    modelInfo: id => assets.modelInfo(id),
    atomsInfo: id => assets.atomsInfo(id),
    model: (id, props) => {
      idCheck(id);
      if (!props || typeof props.asset !== 'string') throw new Error('Model requires an asset ID');
      if (props.source !== undefined && props.source !== 'prepared' && props.source !== 'glb') throw new Error('Invalid model source');
      const prepared = input.assetCatalog?.some(asset => asset.kind === 'model' && asset.id === props.asset);
      const metadata = Object.hasOwn(input.models ?? {}, props.asset) ? input.models![props.asset] : undefined;
      if (props.source === undefined && prepared && metadata) throw new Error(`Ambiguous model asset: ${props.asset}. Specify source: 'prepared' or 'glb'.`);
      const modelHandle = (element: ElementHandle) => Object.assign(element, {
        tintTo: (color: import('./types.js').ColorValue): AnimationAction => ({ type: 'animate', ids: descendants(element.id).filter(id => ['mesh', 'model'].includes(states.get(id)!.geometry.kind)), properties: { fill: color } }),
      });
      if (props.source === 'prepared' || props.source === undefined && prepared) {
        if ('tint' in props) throw new Error('Prepared models use fill instead of tint');
        const style = props as import('./asset-types.js').PreparedModelProps;
        const parts = assets.model(style);
        validateIds([id, ...parts.map(part => `${id}.${part.id}`)]);
        const children = parts.map(part => generatedMesh(`${id}.${part.id}`, part.geometry, {
          fill:style.fill,stroke:style.stroke,strokeWidth:style.strokeWidth,strokeProfile:style.strokeProfile,material:style.material,
          texture:style.texture,clipPlanes:style.clipPlanes,outline:style.outline,space:style.space,
        }));
        for (const child of children) groups.add(child.id);
        const root = add('group',id,{children:children.map(child=>child.id),position:style.position,rotation:style.rotation,scale:style.scale,
          opacity:style.opacity,space:style.space,castShadow:style.castShadow,viewportOffset:style.viewportOffset,billboard:style.billboard,billboardOffset:style.billboardOffset});
        return Object.assign(modelHandle(root), { part: (key: string) => {
          const index = parts.findIndex(part => part.id === key);
          if (index < 0) throw new Error(`Unknown model part: ${key}`);
          return modelHandle(children[index]);
        } });
      }
      if (!metadata) throw new Error(`Unknown model asset: ${props.asset}`);
      const { asset, tint, source: _source, ...style } = props as import('./model-types.js').GLBModelProps;
      if (Object.keys(style).some(k => !['position','rotation','scale','opacity','castShadow'].includes(k))) throw new Error('Unsupported model property');
      const handles = new Map<string, ElementHandle>();
      const partId = (part: string) => `${id}/${part}`;
      for (const part of [...metadata.parts].reverse()) {
        const children = part.primitives.map(index => add('model', `${id}/primitive-${index}`, {
          model: { asset, primitive: index, bounds: clone(metadata.primitives[index].bounds) },
          fill: tint ?? 'WHITE', stroke: 'none',
        }));
        children.push(...metadata.parts.filter(p => p.parent === part.id).map(p => handles.get(p.id)!));
        const group = context.group(partId(part.id), children);
        // Group origins preserve imported node pivots. Imported static rotations/scales are baked in host geometry.
        const position = vector(part.position);
        states.get(group.id)!.position = position;
        lifecycle.at(-1)!.elements![0].position = clone(position);
        handles.set(part.id, group);
      }
      const root = context.group(id, metadata.parts.filter(p => !p.parent).map(p => handles.get(p.id)!));
      const state = states.get(id)!;
      if (style.position) state.position = vector(style.position);
      if (style.rotation !== undefined) state.rotation = rotation(style.rotation);
      if (style.scale !== undefined) state.scale = style.scale;
      if (style.opacity !== undefined) state.opacity = style.opacity;
      if (style.castShadow !== undefined) state.castShadow = style.castShadow;
      lifecycle.at(-1)!.elements![0] = clone(state);
      return Object.assign(modelHandle(root), { part: (key: string) => {
        const matches = metadata.parts.filter(p => p.id === key || p.name === key);
        if (matches.length !== 1) throw new Error(`Unknown or ambiguous model part: ${key}. Use its node ID.`);
        return modelHandle(handles.get(matches[0].id)!);
      } });
    },
    surface: (id, props) => generatedMesh(id, meshBuilders!.surface(props), props),
    parametricSurface: (id, props) => generatedMesh(id, meshBuilders!.parametricSurface(props), props),
    box: (id, props = {}) => generatedMesh(id, meshBuilders!.box(props), props),
    cylinder: (id, props = {}) => generatedMesh(id, meshBuilders!.cylinder(props), props),
    cone: (id, props = {}) => generatedMesh(id, meshBuilders!.cone(props), props),
    torus: (id, props = {}) => generatedMesh(id, meshBuilders!.torus(props), props),
    tube: (id, props) => generatedMesh(id, meshBuilders!.tube(props), props),
    molecule: (id, props) => {
      idCheck(id);
      const meshes = meshBuilders!.molecule(props);
      const children = meshes.map((geometry, i) => generatedMesh(`${id}/batch-${i}`, geometry, {
        fill: props.fill, stroke: props.stroke, strokeWidth: props.strokeWidth, strokeProfile: props.strokeProfile, material: props.material, space: props.space,
      }));
      for (const child of children) groups.add(child.id);
      return add('group', id, {children: children.map(child => child.id), position: props.position, rotation: props.rotation,
        scale: props.scale, opacity: props.opacity, space: props.space, castShadow: props.castShadow, viewportOffset: props.viewportOffset});
    },
    atoms: (id, props) => {
      idCheck(id);
      if (!props || typeof props !== 'object' || !props.source || typeof props.source !== 'object') throw new Error('s.atoms requires source: { asset } | { generator, params } | { atoms }');
      const src = props.source as Record<string, unknown>;
      let source: Geometry['source'];
      if (typeof src.asset === 'string') {
        const asset = input.assetCatalog?.find(a => a.kind === 'atoms' && a.id === src.asset) as import('./asset-types.js').AtomsAssetDescriptor | undefined;
        if (!asset) throw new Error(`Missing atoms asset: ${src.asset}`);
        if (src.chains !== undefined && (!Array.isArray(src.chains) || !src.chains.length || src.chains.length > 4096)) throw new Error('atoms chains must be a nonempty array of chain IDs');
        const chains = src.chains === undefined ? undefined : (src.chains as string[]).map(c => { const chain = asset.chains.find(x => x.id === c); if (!chain) throw new Error(`Unknown chain ${c} in atoms asset ${asset.id}; chains: ${asset.chains.map(x => x.id).join(', ')}`); return chain; });
        // Residue ranges (author numbering, inclusive) restrict the chains they name; bounds stay those of the kept chains.
        let residues: { chain: string; from: number; to: number }[] | undefined, used = chains;
        if (src.residues !== undefined) {
          if (!Array.isArray(src.residues) || !src.residues.length || src.residues.length > 64) throw new Error('atoms residues must list 1–64 { chain, from, to } ranges (author residue numbers, inclusive)');
          const pool = chains ?? asset.chains;
          residues = (src.residues as Record<string, unknown>[]).map(r => {
            if (!r || typeof r !== 'object' || Object.keys(r).some(k => !['chain', 'from', 'to'].includes(k))) throw new Error('atoms residues entries are { chain, from, to }');
            const chain = pool.find(x => x.id === r.chain);
            if (!chain) throw new Error(`Unknown chain ${String(r.chain)} in atoms residues of ${asset.id}${chains ? ' (it must be one of source.chains)' : ''}; chains: ${pool.map(x => x.id).join(', ')}`);
            if (!Number.isInteger(r.from) || !Number.isInteger(r.to) || (r.from as number) > (r.to as number) || Math.abs(r.from as number) > 1e7 || Math.abs(r.to as number) > 1e7) throw new Error(`atoms residues ${chain.id}: from and to must be integer author residue numbers with from <= to`);
            if (!chain.residueRange) throw new Error(`Atoms asset ${asset.id} chain ${chain.id} has no author residue numbers; republish the structure (publish_model representation "atoms") to select residues`);
            return { chain: chain.id, from: r.from as number, to: r.to as number };
          });
          if (!chains) used = pool.filter(c => residues!.some(r => r.chain === c.id));
        }
        const bounds = used ? { min: [0, 1, 2].map(i => Math.min(...used.map(c => c.bounds.min[i]))), max: [0, 1, 2].map(i => Math.max(...used.map(c => c.bounds.max[i]))) } : asset.bounds;
        source = { type: 'asset', ref: { id: asset.id, hash: asset.hash }, ...(chains ? { chains: chains.map(c => c.id) } : {}), ...(residues ? { residues } : {}), bounds: clone(bounds) as import('./types.js').Bounds3D };
      } else if (typeof src.generator === 'string') {
        const version = src.version ?? input.atomGenerators?.[src.generator];
        if (version === undefined) throw new Error(`Unknown atom generator: ${src.generator}${input.atomGenerators ? `; registered: ${Object.keys(input.atomGenerators).join(', ') || 'none'}` : ''}`);
        if (src.params !== undefined && (!src.params || typeof src.params !== 'object' || Array.isArray(src.params))) throw new Error('atoms generator params must be an object');
        const params = clone((src.params ?? {}) as Record<string, unknown>);
        // Nested `{ asset, chains? }` objects (e.g. a filament subunit) are atoms-asset dependencies: resolve
        // them against the catalog now so the host leases them with the scene and keys caches by content hash.
        const dependencies: { id: string; hash: string }[] = [];
        const visit = (value: unknown, depth: number) => {
          if (depth > 8 || !value || typeof value !== 'object') return;
          if (Array.isArray(value)) { for (const v of value) visit(v, depth + 1); return; }
          const o = value as Record<string, unknown>;
          if (typeof o.asset === 'string') {
            const asset = input.assetCatalog?.find(a => a.kind === 'atoms' && a.id === o.asset) as import('./asset-types.js').AtomsAssetDescriptor | undefined;
            if (!asset) throw new Error(`Missing atoms asset: ${o.asset} (generator ${src.generator} params)`);
            for (const c of Array.isArray(o.chains) ? o.chains : []) if (!asset.chains.some(x => x.id === c)) throw new Error(`Unknown chain ${c} in atoms asset ${asset.id}; chains: ${asset.chains.map(x => x.id).join(', ')}`);
            if (!dependencies.some(d => d.id === asset.id)) dependencies.push({ id: asset.id, hash: asset.hash });
          }
          for (const v of Object.values(o)) visit(v, depth + 1);
        };
        visit(params, 0);
        source = { type: 'generator', name: src.generator, version: version as number, params, ...(dependencies.length ? { assets: dependencies } : {}) };
      } else if (Array.isArray(src.atoms)) {
        if (src.atoms.length < 1 || src.atoms.length > 2000) throw new Error('Inline atoms are a small fixture (1–2,000 atoms); use an asset or generator for real molecules');
        source = { type: 'inline', atoms: clone(src.atoms as number[][]) };
      } else throw new Error('s.atoms requires source: { asset } | { generator, params } | { atoms }');
      const w = props.wiggle;
      const atomScale = props.scale ?? 0.1;
      if (!Number.isFinite(atomScale) || atomScale <= 0) throw new Error('atoms scale (world units per Å) must be positive');
      const element = add('atoms', id, {
        source, colorBy: props.colorBy ?? (source.type === 'asset' ? 'chain' : 'molecule'), valueJitter: props.valueJitter ?? 0.12,
        ...(props.color !== undefined ? { color: props.color } : {}), ...(props.chainColors !== undefined ? { chainColors: clone(props.chainColors) } : {}),
        ...(w ? { wiggle: { amplitude: w.amplitude ?? 0.3, frequency: w.frequency ?? 0.12, speed: w.speed ?? 1 } } : {}),
        ...(props.instances !== undefined ? { instances: clone(props.instances) } : {}), ...(props.progress !== undefined ? { progress: clone(props.progress) } : {}),
        ...(props.clearView !== undefined ? { clearView: props.clearView } : {}),
        ...(props.axis !== undefined ? { axis: clone(props.axis) } : {}), ...(props.centerline !== undefined ? { centerline: clone(props.centerline) } : {}), ...(props.warpRigid !== undefined ? { warpRigid: props.warpRigid } : {}), ...(props.seat !== undefined ? { seat: clone(props.seat) } : {}), ...(props.vacate !== undefined ? { vacate: clone(props.vacate) } : {}), ...(props.handoffs !== undefined ? { handoffs: clone(props.handoffs) } : {}),
        position: props.position, rotation: props.rotation, opacity: props.opacity, recede: props.recede, thermal: props.thermal, viewportOffset: props.viewportOffset, castShadow: props.castShadow, stroke: 'none',
      });
      // Geometry scale is Å→world; the element scale stays separately animatable.
      states.get(id)!.geometry.scale = atomScale; lifecycle.at(-1)!.elements![0].geometry.scale = atomScale;
      return element;
    },
    molecularBackbone: (id, props) => {
      idCheck(id);
      const children = molecular.molecularBackbone(props).meshes.map((geometry,i)=>generatedMesh(`${id}/batch-${i}`,geometry,{
        fill:props.fill,stroke:props.stroke,strokeWidth:props.strokeWidth,strokeProfile:props.strokeProfile,material:props.material,space:props.space,
      }));
      for(const child of children)groups.add(child.id);
      return add('group',id,{children:children.map(child=>child.id),position:props.position,rotation:props.rotation,scale:props.scale,opacity:props.opacity,space:props.space,castShadow:props.castShadow,viewportOffset:props.viewportOffset});
    },
    nucleicDuplex: (props, opening) => nucleic.nucleicDuplex(props, opening),
    nucleicTranscript: (props, time) => nucleic.nucleicTranscript(props, time),
    nucleicSplice: (props, progress) => processing.nucleicSplice(props, progress),
    nucleicThread: (props, progress) => processing.nucleicThread(props, progress),
    nucleicTranscriptionCycle: (props, time) => transcriptionCycle.nucleicTranscriptionCycle(props, time),
    nucleicTranslationCycle: (props, time) => translation.nucleicTranslationCycle(props, time),
    peptidePose: (spec, phi, psi) => peptide.peptidePose(spec, phi, psi),
    molecularBackboneGeometry: props => molecular.molecularBackbone(props),
    articulatedChainPose: (spec,time) => molecular.articulatedChainPose(spec,time),
    sampledState: options => factories.createSampledState(options),
    simulate: options => factories.createSimulation(options),
    plane: (id,options) => factories.createCoordinateBuilders(context).plane(id,options),
    graph: (id,data,options) => factories.createGraphBuilders(context,algorithms).graph(id,data,options),
    collection: (id,items,options) => factories.createCollectionBuilders(context).collection(id,items,options),
    compactQueue: (id,items,options) => factories.createCompactQueueBuilders(context).compactQueue(id,items,options),
    dijkstra: (data,source) => algorithms.dijkstra(data,source),
    behavior: (target, behavior) => {
      target = asHandle(target);
      descendants(target.id);
      const spec = clone(behavior);
      if (behavior && behavior.type === 'drag' && (behavior.control !== undefined || behavior.along !== undefined)) {
        // A handle drives a reactive slider; the compiled declaration stores its ID.
        const id = typeof behavior.control === 'string' ? behavior.control : behavior.control?.id;
        const slider = controls.find(c => c.id === id);
        if (!slider?.reactive) throw new Error("drag control requires a reactive slider handle (s.slider(id, { reactive: true, ... })) declared earlier");
        const along = behavior.along;
        if (!along || !Array.isArray(along.from) || !Array.isArray(along.to)) throw new Error("drag control requires along: { from: [x, y, z], to: [x, y, z] }");
        if (groups.has(target.id)) throw new Error('A drag control handle must be a top-level element, not a group child');
        Object.assign(spec, { control: id, along: { from: vector(along.from), to: vector(along.to) } });
      }
      behaviors.push({ target: target.id, behavior: spec });
    },
    attach: (target, source, spec = {}) => {
      target = asHandle(target); source = asHandle(source);
      descendants(target.id); descendants(source.id);
      if (spec.side !== undefined && !sides.includes(spec.side)) throw new Error(`side must be one of ${sides.join(', ')}`);
      bindings.push({ type: "attach", target: target.id, source: source.id, ...(spec.anchor !== undefined ? {anchor:spec.anchor} : {}), ...(spec.offset ? { offset: vector(spec.offset) } : {}),
        ...(spec.side !== undefined ? { side: spec.side } : {}), ...(spec.buffer !== undefined ? { buffer: finite(spec.buffer, 'buffer') } : {}) });
    },
    nextTo: (target, source, side = 'right', spec = {}) => context.attach(asHandle(target), asHandle(source), { ...spec, side }),
    pin: (target, to, spec = {}) => {
      target = asHandle(target);
      descendants(target.id);
      if (to !== 'center' && !sides.includes(to as never)) throw new Error(`pin anchor must be center or one of ${sides.join(', ')}`);
      if (states.get(target.id)!.space !== 'screen') throw new Error("pin requires a space: 'screen' element; use nextTo or attach for world labels");
      bindings.push({ type: 'pin', target: target.id, to, ...(spec.margin !== undefined ? { margin: finite(spec.margin, 'margin') } : {}) });
    },
    connect: (target, from, to, spec = {}) => {
      target = asHandle(target); from = asHandle(from); to = asHandle(to);
      descendants(target.id); descendants(from.id); descendants(to.id);
      bindings.push({ type: "connect", target: target.id, from: from.id, to: to.id, ...clone(spec) });
    },
    validateGroup: (children, newIds) => { validateGroup(children, newIds); },
    group: (id, children, spec = {}) => {
      const childIds = validateGroup(children, [id]);
      const group = add("group", id, { children: childIds, space: states.get(childIds[0])?.space ?? "world", ...clone(spec) });
      for (const child of childIds) groups.add(child);
      return group;
    },
    play: (actionList, timing) => {
      const duration = finite(timing.duration, "duration");
      if (duration < 0) throw new Error("Animation duration must be nonnegative");
      const shortestRaw = new Map<AnimationAction, { id: string; target: Vec3 }>();
      const actions = (Array.isArray(actionList) ? actionList : [actionList]).map(action => {
        if (!action?.shortest) return action;
        // Replace the target with the equivalent angle nearest the current one.
        const { shortest: _shortest, ...rest } = action, target = (action.properties as Partial<ElementState>)?.rotation;
        const current = live(action.ids[0])?.rotation;
        if (!target || !current || action.ids.length !== 1) return rest;
        const turn = (to: number, from: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
        const resolved = { ...rest, properties: { ...action.properties, rotation: target.map((v, i) => turn(v, current[i])) as Vec3 } };
        shortestRaw.set(resolved, { id: action.ids[0], target: [...target] as Vec3 });
        return resolved;
      });
      const writes = new Set<string>();
      const cameraRaw = new Map<number, AnimationAction & { fromCurrent?: boolean }>();
      for (const [index, action] of actions.entries()) if (action?.type === 'camera' && (action as { path?: unknown }).path) {
        // Resolve omitted key fields and timing against the camera at this play() call.
        const raw = action as AnimationAction & { fromCurrent?: boolean };
        cameraRaw.set(index, clone(raw));
        actions[index] = resolveCameraPath(raw, raw.view ? viewCameras.get(raw.view) : cameraNow);
      }
      for (const [actionIndex, action] of actions.entries()) {
        if (action.type === "camera" && action.view !== undefined && !viewCameras.has(action.view)) throw new Error(`Unknown camera view: ${action.view}`);
        if(action.type==="morph")numericFormat(action.geometry?.numberFormat);
        if (tracks.length >= 10000) throw new Error("Animation track limit exceeded (10000)");
        const from: Record<string, ElementState> = Object.create(null);
        const actionChannels = action.type === "camera" ? [...Object.keys(action.properties ?? {}), ...(action.follow ? ['target', 'height'] : [])] : channels(action);
        for (const id of action.type === "camera" ? [`@camera:${action.view ?? ""}`] : action.ids) {
          for (const channel of actionChannels) {
            const clash = [...writes].find(w => w.startsWith(`${id}\u0000`) && related(w.slice(id.length + 1), channel));
            if (clash) throw new Error(`Conflicting animations for ${id}/${channel} in the same play() (also writes ${id}/${clash.slice(id.length + 1)})`);
            writes.add(`${id}\u0000${channel}`);
          }
          if (action.type !== "camera") {
            const e = live(id, cursor + duration);
            if (!e) throw new Error(`Element ${id} is missing or was removed`);
            from[id] = clone(e);
            if (action.fromOpacity !== undefined) from[id].opacity = action.fromOpacity;
          }
        }
        tracks.push({ start: cursor, duration, ease: timing.ease ?? "smooth", action: clone(action), from,
          ...(action.type === "camera" ? { cameraFrom: clone(action.view ? viewCameras.get(action.view) : cameraNow) } : {}) });
        const shortest = shortestRaw.get(action), path = cameraRaw.get(actionIndex);
        if (shortest) rawRotations.set(tracks.length - 1, shortest);
        if (path) rawCameraPaths.set(tracks.length - 1, path);
        if (action.type === "camera") {
          if (action.view) {
            if (!viewCameras.has(action.view)) throw new Error(`Unknown camera view: ${action.view}`);
            viewCameras.set(action.view, { ...viewCameras.get(action.view)!, ...clone(action.properties ?? {}) });
          } else cameraNow = { ...cameraNow, ...clone(action.properties ?? {}) };
        } else for (const id of action.ids) {
          const e = live(id, cursor + duration)!;
          if (action.type === "morph") {
            if (!action.geometry) throw new Error("Morph needs destination geometry");
            if (e.geometry.kind === "group" || action.geometry.kind === "group") throw new Error("Morph group children individually");
            if ((e.geometry.kind === "latex" || action.geometry.kind === "latex") && !action.map) throw new Error("LaTeX morphs require an explicit map (an empty map fades all parts)");
            e.geometry = clone(action.geometry);
          } else if (action.type === "numbers") {
            if (e.geometry.kind !== "latex" || !e.geometry.numbers) throw new Error("countTo requires LaTeX numeric slots");
            for (const key of Object.keys(action.values ?? {})) if (!Object.hasOwn(e.geometry.numbers,key)) throw new Error(`Unknown numeric slot: ${key}`);
            e.geometry.numbers = { ...e.geometry.numbers, ...clone(action.values ?? {}) };
          } else {
            const { progress, ...rest } = clone(action.properties ?? {}) as Partial<ElementState> & { progress?: Record<string, number> };
            if (progress !== undefined) {
              if (e.geometry.kind !== 'atoms' || !progress || typeof progress !== 'object') throw new Error('progress animations require an s.atoms element');
              e.geometry = { ...e.geometry, progress: { ...e.geometry.progress, ...progress } };
            }
            Object.assign(e, rest);
          }
        }
      }
      advance(cursor + duration);
    },
    wait: seconds => { finite(seconds, "wait"); if (seconds < 0) throw new Error("Wait must be nonnegative"); advance(cursor + seconds); },
    now: () => cursor,
    parallel: (...lanes) => {
      if (!building) throw new Error('s.parallel is only available while building');
      if (!lanes.length || lanes.some(lane => typeof lane !== 'function')) throw new Error('s.parallel takes one or more lane functions: s.parallel(() => { ... }, () => { ... })');
      scheduled = true;
      const start = cursor; let end = start;
      for (const lane of lanes) { cursor = start; lane(); end = Math.max(end, cursor); }
      advance(end);
    },
    at: (when, fn) => {
      if (!building) throw new Error('s.at is only available while building');
      if (typeof fn !== 'function') throw new Error('s.at(when, fn) needs a function');
      let time: number;
      if (typeof when === 'number') time = finite(when, 's.at time');
      else {
        const name = typeof when === 'string' ? when : when?.mark, offset = typeof when === 'object' && when ? finite(when.offset ?? 0, 's.at offset') : 0;
        if (typeof name !== 'string' || !marks.has(name)) throw new Error(`Unknown mark ${JSON.stringify(name)}: define it with s.mark(name) before s.at uses it${marks.size ? ` (marks: ${[...marks.keys()].join(', ')})` : ''}`);
        time = marks.get(name)! + offset;
      }
      if (time < 0) throw new Error('s.at time must be >= 0');
      scheduled = true;
      const saved = cursor;
      cursor = time;
      try { fn(); if (cursor > horizon) horizon = cursor; } finally { cursor = saved; }
    },
    mark: name => {
      if (typeof name !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)) throw new Error('Mark names start with a letter (letters, digits, _ or -)');
      if (marks.has(name)) throw new Error(`Mark ${name} is already defined`);
      marks.set(name, cursor);
      return cursor;
    },
    stagger: (actionList, options) => {
      if (!Array.isArray(actionList) || !actionList.length) throw new Error('s.stagger needs a nonempty array of actions');
      const each = finite(options?.each, 'stagger each'), duration = finite(options?.duration, 'stagger duration');
      if (each < 0 || duration < 0) throw new Error('stagger each and duration must be >= 0');
      context.parallel(...actionList.map((action, i) => () => { if (i) context.wait(i * each); context.play(action, { duration, ease: options.ease }); }));
    },
    keep: element => {
      if (Array.isArray(element)) { for (const item of handleList(element, "s.keep requires handles from this scene")) context.keep(item); return; }
      element = asHandle(element);
      const ids = descendants(element.id);
      for (const id of ids) { const e = live(id); if (e) { e.persistent = true; delete e.transient; } }
      lifecycle.push({ time: cursor, type: "keep", ids });
    },
    remove: element => {
      if (Array.isArray(element)) { for (const item of handleList(element, "s.remove requires handles from this scene")) context.remove(item); return; }
      element = asHandle(element);
      const ids = descendants(element.id);
      for (const id of ids) { const e = states.get(id); if (e) ghosts.set(id, { state: e, at: cursor }); states.delete(id); }
      for (const e of states.values()) if (e.geometry.children) e.geometry.children = e.geometry.children.filter(id => !ids.includes(id));
      for (const id of ids) groups.delete(id);
      lifecycle.push({ time: cursor, type: "remove", ids });
    },
    slider: ((id: string, spec: SliderOptions & { reactive?: boolean }) => {
      const value = control(id, { ...spec, kind: "slider" });
      if (!spec.reactive) return value as number;
      const handle: SliderHandle = Object.freeze({ id, reactive: true as const,
        [Symbol.toPrimitive]() { throw new Error('Reactive sliders are handles; use s.bind to read their values'); },
      });
      reactiveHandles.add(handle);
      return handle;
    }) as SceneContext['slider'],
    time: timeHandle,
    bind: (target, dependencies, callback) => {
      descendants(target.id);
      if (!Array.isArray(dependencies) || !dependencies.length || dependencies.length > 100) throw new Error('s.bind requires an array of 1–100 dependencies: s.time and/or reactive slider handles');
      const bad = dependencies.findIndex(c => c !== timeHandle && !reactiveHandles.has(c as SliderHandle));
      if (bad >= 0) throw new Error(typeof dependencies[bad] === 'number'
        ? `s.bind dependency ${bad} is a plain number: a slider used in s.bind must be created with s.slider(id, { reactive: true, ... }); for animation over time use s.time`
        : `s.bind dependency ${bad} is not s.time or a reactive slider handle from this scene`);
      if (typeof callback !== 'function' || callbacks.length >= 2000) throw new Error('Invalid or oversized reactive bindings');
      const siblings = callbacks.filter(c => c.target === target.id);
      for (const sibling of siblings) sibling.slot ??= callbacks.indexOf(sibling);
      callbacks.push({ target: target.id, ...(siblings.length ? { slot: callbacks.length } : {}), controls: dependencies.filter((c): c is SliderHandle => c !== timeHandle).map(c => c.id), dependencies: [...dependencies], ...(dependencies.includes(timeHandle) ? { time: true as const } : {}), callback });
    },
    deform: (target, dependencies, callback) => {
      descendants(target.id);
      const geometry = states.get(target.id)!.geometry;
      if(geometry.asset) throw new Error('Referenced model assets cannot deform');
      if (geometry.kind !== 'mesh' || typeof callback !== 'function') throw new Error('s.deform requires a mesh and a callback');
      const rest = geometry.vertices!.map(point => vector(point));
      context.bind(target, dependencies, (...values) => ({ vertices: rest.map((point, index) => {
        const result = callback([...point], index, ...values);
        if (!Array.isArray(result) || result.length !== 3) throw new Error('s.deform callback must return a Vec3');
        return [...result] as Vec3;
      }) }));
    },
    toggle: (id, spec) => control(id, { ...spec, kind: "toggle" }) as boolean,
    select: (id, spec) => control(id, { ...spec, kind: "select" }) as string,
    previous: {
      get: id => { if (!inherited.has(id) || !states.has(id)) throw new Error(`Missing persistent element: ${id}`); return handle(id); },
      exiting: () => {
        if (!building) throw new Error('Scene building APIs cannot be called from reactive bindings');
        if (exiting) return exiting;
        const old = clone(input.previous?.elements.filter(e => !e.persistent && !e.transient) ?? []);
        const ids = new Set(old.map(e => e.id));
        const names = new Map<string, string>();
        for (const e of old) {
          let name = `@exit:${e.id}`, suffix = 1;
          while (used.has(name)) name = `@exit:${e.id}:${suffix++}`;
          names.set(e.id, name); used.add(name);
        }
        for (const e of old) {
          e.id = names.get(e.id)!;
          e.persistent = false; e.transient = true;
          if (e.geometry.children) e.geometry.children = e.geometry.children.filter(id => ids.has(id)).map(id => names.get(id)!);
          states.set(e.id, e); used.add(e.id);
        }
        const allChildren = new Set(old.flatMap(e => e.geometry.children ?? []));
        lifecycle.push({ time: cursor, type: "add", ids: old.map(e => e.id), elements: clone(old) });
        let groupId = "@exiting", suffix = 1;
        while (used.has(groupId)) groupId = `@exiting:${suffix++}`;
        exiting = add("group", groupId, { children: old.filter(e => !allChildren.has(e.id)).map(e => e.id) }, true);
        states.get(groupId)!.transient = true;
        lifecycle[lifecycle.length - 1].elements![0].transient = true;
        return exiting;
      },
    },
    camera: {
      animate: properties => ({ type: "camera", ids: [], properties }),
      to3D: properties => ({ type: "camera", ids: [], properties: { perspective: 1, yaw: 0.55, pitch: 0.35, ...properties } }),
      to2D: properties => ({ type: "camera", ids: [], properties: { perspective: 0, yaw: 0, pitch: 0, ...properties } }),
      path: (keys, pathOptions = {}) => ({ type: "camera", ids: [], path: clone(keys), ...(pathOptions.fromCurrent === false ? { fromCurrent: false } : {}) } as AnimationAction),
      follow: (targets, followOptions = {}) => {
        const list = (Array.isArray(targets) ? targets : [targets]).map(t => asHandle(t));
        if (!list.length || list.some(t => !t || typeof t.id !== 'string' || !live(t.id))) throw new Error('s.camera.follow needs element handles from this scene');
        const margin = followOptions.margin ?? 0.15, aspect = followOptions.aspect ?? 16 / 9;
        if (!(margin >= 0 && margin <= 3) || !(aspect > 0.2 && aspect < 5)) throw new Error('s.camera.follow margin must be 0–3 and aspect 0.2–5');
        return { type: "camera", ids: [], properties: {}, follow: { ids: list.map(t => t.id), margin, aspect } } as AnimationAction;
      },
    },
  };
  // Retained callbacks may calculate property values, but cannot mutate the builder.
  for (const key of Object.keys(context)) {
    const fn = (context as unknown as Record<string, unknown>)[key];
    if (typeof fn === 'function' && !['now','nucleicTranslationCycle','nucleicTranscriptionCycle','nucleicSplice','nucleicThread','peptidePose','molecularBackboneGeometry','articulatedChainPose','dijkstra','nucleicDuplex','nucleicTranscript'].includes(key)) (context as unknown as Record<string, unknown>)[key] = (...args: unknown[]) => {
      if (!building) throw new Error('Scene building APIs cannot be called from reactive bindings');
      return fn(...args);
    };
  }
  const returned: unknown = builder(context);
  if (returned && typeof (returned as { then?: unknown }).then === "function") throw new Error("Scene builders must be synchronous");
  // Host-declared scene contract (set by the source's host prelude, so every compiler applies it): entities the next
  // scene inherits are kept, and entities the plan retires leave at the end, whether or not the author did it.
  const contract = (globalThis as { __sceneContract?: { keep?: unknown; remove?: unknown } }).__sceneContract;
  const contractIds = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  if (contract) {
    for (const id of contractIds(contract.keep)) if (states.has(id) && !states.get(id)!.persistent) context.keep(handle(id));
    // The plan retires these entities: remove them even if inherited or kept earlier in this scene.
    for (const id of contractIds(contract.remove)) if (states.has(id)) context.remove(handle(id));
  }
  building = false;
  // Every scene gets the same chronological pass (identical from-states for single-lane authoring), so the same
  // ownership and lifetime rules apply whether or not lanes were used.
  normalizeSchedule();
  void scheduled;
  // A new object's first opacity animation declares its entrance. Hide it at
  // creation, not just when fadeIn starts, including during earlier waits or
  // movement tracks. Later reappearances must preserve the preceding visibility.
  const births = new Map(lifecycle.flatMap(event => event.type === "add"
    ? (event.elements ?? []).filter(e => !e.transient).map(e => [e.id, e] as const) : []));
  const opacityAnimated = new Set<string>();
  // Chronological, not authoring, order (identical for single-lane scenes).
  for (const track of tracks.map((track, index) => ({ track, index })).sort((a, b) => a.track.start - b.track.start || a.index - b.index).map(x => x.track)) {
    if (track.action.type !== "animate" || !Object.hasOwn(track.action.properties ?? {}, "opacity")) continue;
    for (const id of track.action.ids) {
      if (opacityAnimated.has(id)) continue;
      opacityAnimated.add(id);
      const birth = births.get(id);
      // Leave invalid authored opacity intact for boundary validation.
      if (birth && track.action.fromOpacity === 0 && birth.opacity >= 0 && birth.opacity <= 1) birth.opacity = 0;
    }
  }
  const update = (values: Record<string, ControlValue>, changed: string[], time?: number): ReactiveUpdate[] => callbacks.filter(binding => time !== undefined && binding.time || binding.controls.some(id => changed.includes(id))).map(binding => {
    const output = binding.callback(...binding.dependencies.map(dep => dep === timeHandle ? time ?? 0 : values[(dep as SliderHandle).id] as number));
    if (!output || typeof output !== 'object' || Array.isArray(output)) throw new Error('Reactive bindings must return property objects');
    const keys = Object.keys(output).sort();
    if (!keys.length || keys.some(key => !['radius','position','rotation','scale','opacity','fill','vertices','normals','material','texture','scalarColors','points','strokeStart','strokeEnd','dashOffset','instances','centerline','seat','vacate','handoffs'].includes(key))) throw new Error('Unsupported reactive property');
    if (binding.keys && JSON.stringify(keys) !== JSON.stringify(binding.keys)) throw new Error('Reactive bindings must return the same property keys on every update');
    binding.keys ??= keys;
    const properties = { ...output };
    for (const key of ['normals', 'material', 'texture', 'scalarColors'] as const) {
      const value = properties[key];
      if (Object.hasOwn(properties, key) && value !== null && (!value || typeof value !== 'object' || (key === 'normals' ? !Array.isArray(value) : Array.isArray(value)))) throw new Error(`Invalid reactive ${key}`);
    }
    if (properties.position !== undefined) properties.position = vector(properties.position);
    if (properties.rotation !== undefined) properties.rotation = rotation(properties.rotation);
    return { target: binding.target, ...(binding.slot !== undefined ? { slot: binding.slot } : {}), properties: clone(properties) };
  });
  const initialUpdates = update(Object.fromEntries(controls.map(c => [c.id, c.value])), controls.map(c => c.id), 0);
  const reactiveBindings = callbacks.map((binding, i) => ({ target: binding.target, ...(binding.slot !== undefined ? { slot: binding.slot } : {}), controls: binding.controls, ...(binding.time ? { time: true as const } : {}), properties: initialUpdates[i].properties }));
  if (callbacks.length) installReactive?.(update);
  const lighting = options.lighting === undefined ? input.previous?.lighting : options.lighting;
  return { options: { ...(lighting !== undefined ? { lighting: clone(lighting) } : {}), ...(sceneLook !== undefined ? { look: clone(sceneLook) } : {}), mode, end: options.end ?? "hold", orbit: options.orbit ?? mode === "3d", background: options.background === undefined ? input.palette?.background ?? "BLACK" : options.background, ...(options.audio ? { audio: options.audio } : {}) }, duration: Math.max(cursor, horizon), controls, initial, camera, views: [...views.values()].filter(v => declaredViews.has(v.id) || [...initial, ...lifecycle.flatMap(event => event.elements ?? [])].some(e => e.view === v.id)), lifecycle, tracks, behaviors, bindings, ...(reactiveBindings.length ? { reactiveBindings } : {}), ...(callbacks.some(b => b.time) ? { reactiveTime: 0 } : {}), ...(marks.size ? { marks: Object.fromEntries(marks) } : {}) };
}
