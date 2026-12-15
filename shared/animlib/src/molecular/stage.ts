/**
 * Molecular stage: the small, LLM-friendly authoring facade.
 *
 * `createMolecularStage({ kit, choreography })` is SELF-CONTAINED so the
 * compiler can install it by source inside the QuickJS scene VM next to the
 * other builder factories. It emits the contract's `atoms` descriptors through
 * the engine's `s.atoms(id, props)` (or an injected `atoms` function), and turns
 * choreography (approach / dock / attach / release / wander) into seekable
 * per-element `s.bind(handle, [s.time], …)` pose functions. Time advances only
 * through `st.play` / `st.wait`, which forward to `s.play` / `s.wait` and keep
 * the stage clock in step with the scene cursor.
 */
import type { Choreography, Site } from './choreography.js';
import type { KQuat, KVec3, MolecularKit, Pose } from './kit.js';
import type { RopeKit, RopeSpec } from './rope.js';

type AnyRecord = Record<string, any>;
export interface StageThermal { amplitude?: number /* Å */; rotation?: number /* rad */; frequency?: number /* Hz */ }
export interface StageCrowdSpecies { shape?: 'globular' | 'elongated' | 'dimer' | 'ring' | 'fibrous'; size?: number /* Å */; color?: string; asset?: string; chains?: string[]; radius?: number /* Å, for assets */; weight?: number }
export interface StageCrowdOptions { density?: number; palette?: string[]; seed?: number; species?: StageCrowdSpecies[]; /** 0–1 haze (default 0.5): the crowd reads as background. */ recede?: number; /** Outer fraction of the ellipsoidal volume over which the crowd thins out (default 0.45). */ falloff?: number;
  /** Keep the crowd behind the action: no instance nearer the camera than this many Å behind the plane through the camera target (default off). */ behind?: number; /** Half extents of the crowd box in world units (default: fitted around the protagonists). */ volume?: KVec3; center?: KVec3; maxPerSpecies?: number; clearance?: number /* Å margin */ }
export interface StageOptions {
  /** World units per Å (default 0.1: 1 world unit = 1 nm). */
  scale?: number;
  look?: string | AnyRecord;
  crowd?: false | StageCrowdOptions;
  camera?: { target?: KVec3 | MolecularHandle; distance?: number; height?: number; yaw?: number; pitch?: number };
  thermal?: false | StageThermal;
  seed?: number;
  /** Override for s.atoms (testing, or engines that expose it elsewhere). */
  atoms?: (id: string, props: AnyRecord) => any;
  /** Scene time at which the stage is created (default 0). */
  startTime?: number;
}
export interface MolecularHandle {
  readonly id: string;
  readonly kind: string;
  readonly element: any;
  [key: string]: any;
}

export function createMolecularStage(deps: { kit: MolecularKit; choreography: Choreography; rope?: RopeKit;
  /** Native rope kernel (host side of the scene sandbox): same solver, numbers only across the boundary. */
  ropeHost?: { register(json: string): number; solveFrame(id: number, json: string): string } }) {
  const kit = deps.kit, ch = deps.choreography, ropeKit = deps.rope, ropeHost = deps.ropeHost;
  const RISE = 3.38, TWIST = 34.3, DEG = Math.PI / 180;
  /** Binding mode: nucleotides either side of a deposited strand routed straight along its end directions. */
  const LEAD_OUT = 4;
  /** Binding mode: deposited steps between an end residue and the first visible flank nucleotide. */
  const JUNCTION = 1.4;
  /** Binding mode: weight of the away-from-the-protein direction in the lead-outs (0 = deposited end direction). */
  const LEAD_AWAY = 1.5;
  /** Binding mode: free nucleotides required between neighbouring footprints (lead-outs included). */
  const FREE_BETWEEN = 6;
  /** Visible height per unit camera distance (~20° vertical field of view). */
  const LENS = 0.36;
  /** Anonymous blob shape variants chosen by id when no seed is given. */
  const BLOB_VARIANTS = 6;
  // 'navy' is the default WEHI-style look (deep blue fog + AO, world-unit distances for scale 0.1);
  // 'cinematic', 'schematic' (or any other string) is passed through to the engine's look presets.
  const LOOKS: Record<string, AnyRecord> = {
    // Fog and focus follow the live camera distance (engine defaults), so zooms across scales stay legible.
    navy: { background: '#071226', ambientOcclusion: { radius: 1.5, strength: 0.95 }, fog: { color: '#071226', desaturate: 0.55 }, depthOfField: { maxBlur: 0.014 }, exposure: 1.05, toneMap: 'aces' },
  };
  const CROWD_EXTENT: Record<string, number> = { globular: 1.25, elongated: 1.6, dimer: 1.6, ring: 1.15, fibrous: 1.9 };
  const DEFAULT_SPECIES: StageCrowdSpecies[] = [{ shape: 'globular', size: 30 }, { shape: 'elongated', size: 24 }, { shape: 'ring', size: 26 }, { shape: 'dimer', size: 22 }];
  const DEFAULT_CROWD_PALETTE = ['#5d6f8f', '#7a6f93', '#5f8a86', '#8f7d66'];
  const hashId = (text: string): number => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0; return h % 1000000007; };
  const vec = (v: any, label: string): KVec3 => {
    if (!Array.isArray(v) || v.length !== 3 || v.some((x: any) => typeof x !== 'number' || !Number.isFinite(x))) throw new Error(`${label} must be a finite [x, y, z]`);
    return [v[0], v[1], v[2]];
  };
  const euler = (r: any): KVec3 => r === undefined ? [0, 0, 0] : typeof r === 'number' ? [0, 0, r] : vec(r, 'rotation');
  // Options each constructor consumes itself (placement, motion, engine appearance, facade-only
  // sizing). Every other option is a generator parameter and reaches the generator's validator
  // unchanged, so params that share a name with a style key (blob/filament `radius`, blob `color`,
  // blob/dna `valueJitter`) are preserved and misspelled options fail loudly.
  const PLACEMENT = ['position', 'rotation', 'opacity', 'recede', 'thermal', 'sites', 'wiggle', 'colorBy', 'chainColors'];
  const FACADE_KEYS = {
    blob: [...PLACEMENT, 'progress'],
    dna: [...PLACEMENT, 'color', 'radius', 'progress', 'dynamic'],
    filament: [...PLACEMENT, 'color', 'valueJitter', 'progress', 'assembled', 'subunitRadius', 'instanced'],
    membrane: [...PLACEMENT, 'progress'],
  };

  function stage(s: any, options: StageOptions = {}) {
    if (!s || typeof s.play !== 'function' || typeof s.wait !== 'function') throw new Error('stage(s, options) needs the scene context `s`');
    const scale = options.scale ?? 0.1;
    if (!(scale > 0 && scale <= 100)) throw new Error('stage scale must be in (0, 100] world units per Å');
    const atomsFn = options.atoms ?? (typeof s.atoms === 'function' ? (id: string, props: AnyRecord) => s.atoms(id, props) : undefined);
    if (!atomsFn) throw new Error('This engine build has no s.atoms primitive yet; pass { atoms } to stage()');
    const seed = options.seed ?? 1;
    const look = options.look === undefined ? LOOKS.navy : typeof options.look === 'string' ? (LOOKS[options.look] ?? options.look) : options.look;
    if (typeof s.look === 'function') s.look(look);
    const thermalDefaults = options.thermal === false ? null : { amplitude: 1.2, rotation: 0.03, frequency: 0.3, ...(options.thermal ?? {}) };
    // One clock: the engine cursor when the engine exposes it (so s.parallel / s.at lanes and stage motions share
    // time), else the stage's own clock advanced by st.play / st.wait.
    let ownClock = options.startTime ?? 0;
    const engineClock = typeof s.now === 'function';
    const nowT = (): number => engineClock ? s.now() : ownClock;
    let crowdDone = options.crowd === false;
    const elements: Element[] = [];
    const byId = new Map<string, Element>();

    /** A moving reference frame that is not an element pose: the material frame of a rope at one site. */
    interface FrameRef { id: string; at: (t: number) => Pose; owner: Element }
    const INHERIT = Object.freeze({ inherit: true }) as unknown as { readonly inherit: true };
    type Frame = Element | FrameRef;
    const isRef = (f: Frame): f is FrameRef => typeof (f as FrameRef).at === 'function';
    /** `frame: INHERIT` = whatever the element is attached to when the segment starts (resolved from the schedule,
     *  not from authoring order); `attach` = the parent after this segment (null = detached, undefined = unchanged). */
    interface Segment { start: number; duration: number; frame: Frame | null | typeof INHERIT; attach?: Frame | null; make: (from: Pose) => (u: number) => Pose; sampler?: (u: number) => Pose }
    interface RopePinState { param: number; target: (t: number) => KVec3; weight: (t: number) => number; tangent?: (t: number) => KVec3 | undefined; ramps: { start: number; duration: number; to: number }[];
      /** What the hold grips (as authored): lets `free(bp, target)` release one hold among several at a position. */
      source?: any;
      /** Sliding: the held material position changes over time (branch migration, reeling). */
      slides?: { start: number; duration: number; to: number }[] }
    interface RopeRouteState { from: number; to: number; points: (t: number) => KVec3[]; weight: (t: number) => number; ramps?: { start: number; duration: number; to: number }[]; seat?: boolean;
      /** Handed to a deposited copy: 0–1 over time, the range's single-stranded material shrinks away. */
      vacate?: (t: number) => number; vacateRange?: [number, number];
      /** Measurement metadata published while the hand-off is under way (see atoms `handoffs`). */
      handoff?: { element: string; strand: 1 | 2; from: number; to: number; first: number; last: number; stretches: { from: number; to: number; factor: (t: number) => number }[] } }
    interface RopeState {
      spec: RopeSpec; axis: number[]; restQ: Float64Array; nodes: number; spacing: number;
      /** Rest x (Å) of a position: base pair · 3.38 Å for a duplex, fraction · fibre length for chromatin. */
      xOf: (position: number) => number;
      pins: RopePinState[]; routes: RopeRouteState[]; avoid: Element[];
      /** Stretched material ranges (params) with factor ramps. */
      stretches: { from: number; to: number; ramps: { start: number; duration: number; to: number }[] }[];
      /** Dynamic DNA segments as authored (strand occupancy for binding checks). */
      segments?: AnyRecord[];
      /** Binding-mode footprints (base pairs, lead-outs included) already routed on this strand. */
      bindings?: { from: number; to: number; by: string }[];
      cache: Map<number, { nodes: Float64Array; deltas: Float64Array }>;
      /** Per-node single-strandedness at time t (dynamic DNA with single / open segments). */
      flexAt?: (t: number) => Float64Array | undefined;
      /** Per node: how single-stranded (one strand absent) the DNA is at t; undefined when fully duplex. */
      singleAt?: (t: number) => Float64Array | undefined;
    }
    interface Element {
      id: string; kind: string; handle: any; base: Pose; radius: number /* Å */; segments: Segment[]; bound: boolean;
      progress: Record<string, number>; sites: Record<string, Site>; clearance: () => { center: KVec3; radius: number; shell?: number }[];
      api: MolecularHandle; dna?: { points: KVec3[]; mode: 'catmull-rom' | 'polyline'; count: number; phase: number; up?: KVec3; frames?: any;
        /** Fill / trim ranges (rank j at bp start + step·j) and the played progress tracks, for `front`. */
        fills: { key: string; start: number; step: number; M: number; trim?: boolean }[]; log: { start: number; duration: number; ease: string; to: Record<string, number> }[] };
      filament?: { poses?: Pose[]; spec: AnyRecord; subunitRadius: number };
      thermal?: { amplitude: number; rotation: number; frequency: number; seed: number };
      /** Shares this element's rendered thermal jitter as one rigid body (domain parts of one structure). */
      jitterOf?: Element;
      /** Euler angles as authored: what the engine jitters until a binding takes over the rotation. */
      euler?: KVec3;
      /** Dynamic DNA: centreline solved per frame; sites and fronts follow its material frame. */
      rope?: RopeState;
      /** Rides another element's rope (shares its centreline): a filament on single-stranded DNA. */
      rideOn?: Element;
    }

    // ---------------- pose evaluation (seekable; evaluated lazily inside bindings) ----------------
    /** Parent in effect at the start of segment i: replay the attach effects of the segments before it. */
    const parentBefore = (el: Element, i: number): Frame | null => {
      let parent: Frame | null = null;
      for (let k = 0; k < i; k++) if (el.segments[k].attach !== undefined) parent = el.segments[k].attach!;
      return parent;
    };
    const frameOf = (el: Element, i: number): Frame | null => { const f = el.segments[i].frame; return f === INHERIT ? parentBefore(el, i) : f as Frame | null; };
    const evaluate = (el: Element, t: number, depth = 0, limit = el.segments.length): Pose => {
      if (depth > 24) throw new Error(`Attachment cycle involving ${el.id}`);
      let i = -1;
      for (let k = Math.min(limit, el.segments.length) - 1; k >= 0; k--) if (el.segments[k].start <= t) { i = k; break; }
      if (i < 0) return el.base;
      const seg = el.segments[i], frame = frameOf(el, i);
      if (!seg.sampler) {
        const fromWorld = evaluate(el, seg.start, depth, i);
        const from = frame ? ch.relative(frameAt(frame, seg.start, depth + 1), fromWorld) : fromWorld;
        seg.sampler = seg.make(from);
      }
      const u = seg.duration > 0 ? Math.max(0, Math.min(1, (t - seg.start) / seg.duration)) : 1;
      const local = seg.sampler(u);
      return frame ? ch.compose(frameAt(frame, t, depth + 1), local) : local;
    };
    const frameAt = (f: Frame, t: number, depth: number): Pose => {
      // (`f` is never INHERIT here: callers resolve it with frameOf first.)
      if (depth > 24) throw new Error(`Attachment cycle involving ${f.id}`);
      return isRef(f) ? f.at(t) : evaluate(f, t, depth);
    };
    /** The pose the engine renders: choreography plus thermal jitter (the engine adds an Euler offset, then a
     * translation), or the jitter of the rigid body this element belongs to. */
    const rendered = (el: Element, t: number): Pose => {
      const p = evaluate(el, t);
      if (el.thermal) {
        // The engine adds the offset to the Euler angles it holds: the binding's output, or the authored angles.
        const j = kit.thermalOffset(el.thermal, t), e = el.bound ? kit.qToEuler(p.rotation) : el.euler ?? kit.qToEuler(p.rotation);
        return { position: kit.add(p.position, j.translation), rotation: kit.qFromEuler([e[0] + j.rotation[0], e[1] + j.rotation[1], e[2] + j.rotation[2]]) };
      }
      if (!el.jitterOf) return p;
      const c = evaluate(el.jitterOf, t), r = rendered(el.jitterOf, t), d = kit.qMul(r.rotation, kit.qConj(c.rotation));
      return { position: kit.add(r.position, kit.qRotate(d, kit.sub(p.position, c.position))), rotation: kit.qMul(d, p.rotation) };
    };
    const ensureBound = (el: Element) => {
      if (el.bound) return;
      el.bound = true;
      if (el.rope || el.rideOn) {
        // Rigid choreography of a rope moves its target shape; the engine sees only the solved centreline.
        const host = el.rideOn ?? el;
        s.bind(el.handle, [s.time], (t: number) => {
          const out: AnyRecord = { centerline: Array.from(ropeAt(host, t).nodes) };
          // A seated route draws the single-stranded nucleotides in its range onto the path (a strand in a binding channel).
          if (!el.rideOn && el.rope!.routes.some(route => route.seat)) out.seat = seatAt(el, t);
          if (!el.rideOn && el.rope!.routes.some(route => route.vacate)) {
            out.vacate = seatAt(el, t, true);
            // Which element now carries which nucleotides (and how the range is stretched), for measurements.
            // Published while the route acts (its stretch is intended from the start of the dock).
            out.handoffs = el.rope!.routes.filter(route => route.handoff && route.weight(t) > 1e-4).map(route => {
              const h = route.handoff!;
              return { element: h.element, strand: h.strand, from: h.from, to: h.to, first: h.first, last: h.last, ...(h.stretches.length ? { stretches: h.stretches.map(x => ({ from: x.from, to: x.to, factor: x.factor(t) })) } : {}) };
            });
          }
          return out;
        });
        return;
      }
      if (typeof s.bind !== 'function' || !s.time) throw new Error('Molecular choreography needs s.bind and s.time');
      // Jitter-sharing parts have no engine thermal: their binding carries the shared rigid-body jitter itself.
      s.bind(el.handle, [s.time], (t: number) => { const p = el.jitterOf ? rendered(el, t) : evaluate(el, t); return { position: p.position, rotation: kit.qToEuler(p.rotation) }; });
    };
    /** Drops every lazily built sampler and rope cache: an earlier-in-time motion was authored after later ones. */
    const invalidate = () => { for (const e of elements) { for (const g of e.segments) delete g.sampler; e.rope?.cache.clear(); } };
    /** Inserts by start time (authoring order may differ from time order inside concurrent lanes). */
    const insertTimed = <T extends { start: number }>(list: T[], item: T): void => {
      let i = list.length; while (i > 0 && list[i - 1].start > item.start) i--;
      list.splice(i, 0, item);
      invalidate();
    };
    const addSegment = (el: Element, seg: Segment) => {
      let i = el.segments.length; while (i > 0 && el.segments[i - 1].start > seg.start) i--;
      const prev = el.segments[i - 1], next = el.segments[i];
      if (prev && seg.start < prev.start + prev.duration - 1e-9) throw new Error(`${el.id} already has a motion running at t=${seg.start.toFixed(2)}s; give it one motion at a time`);
      if (next && next.start < seg.start + seg.duration - 1e-9) throw new Error(`${el.id} has a motion starting at t=${next.start.toFixed(2)}s, inside this one (t=${seg.start.toFixed(2)}–${(seg.start + seg.duration).toFixed(2)}s)`);
      el.segments.splice(i, 0, seg);
      // Any schedule change can affect other elements' cached samplers (attachments, docking frames, ropes).
      invalidate();
      ensureBound(el);
    };
    /** Holds the world pose and detaches. */
    const holdWorld = (el: Element, at: number) => addSegment(el, { start: at, duration: 0, frame: null, attach: null, make: from => () => from });

    // ---------------- descriptors ----------------
    const thermalFor = (id: string, factor: { amplitude?: number; rotation?: number } = {}, override?: false | StageThermal) => {
      if (override === false || !thermalDefaults) return undefined;
      const t = { ...thermalDefaults, ...(override ?? {}) };
      return { amplitude: t.amplitude * (factor.amplitude ?? 1) * scale, rotation: t.rotation * (factor.rotation ?? 1), frequency: t.frequency, seed: (hashId(id) + seed * 7919) % 1000000007 };
    };
    const createElement = (id: string, kind: string, props: AnyRecord, o: AnyRecord, radius: number, extra: Partial<Element> = {}): Element => {
      if (byId.has(id)) throw new Error(`Duplicate molecular element id: ${id}`);
      const position = o.position === undefined ? [0, 0, 0] as KVec3 : vec(o.position, `${id}.position`), rotation = euler(o.rotation);
      const descriptor: AnyRecord = { ...props, scale, position, rotation };
      if (o.opacity !== undefined) descriptor.opacity = o.opacity;
      if (o.recede !== undefined) descriptor.recede = o.recede;
      const handle = atomsFn(id, descriptor);
      const el: Element = { id, kind, handle, euler: rotation, base: { position, rotation: kit.qFromEuler(rotation) }, radius, segments: [], bound: false, progress: { ...(props.progress ?? {}) }, sites: {}, clearance: () => [], api: null as any, ...(props.thermal && !props.instances ? { thermal: props.thermal } : {}), ...extra };
      for (const [name, site] of Object.entries((o.sites ?? {}) as Record<string, any>)) el.sites[name] = { position: kit.scale(vec(site.position, `${id}.sites.${name}.position`), scale), normal: kit.normalize(vec(site.normal ?? [0, 1, 0], `${id}.sites.${name}.normal`)), ...(site.up ? { up: vec(site.up, `${id}.sites.${name}.up`) } : {}) };
      if (!extra.clearance) el.clearance = () => { const p = evaluate(el, nowT()).position; return [{ center: p, radius: radius * scale }]; };
      el.api = makeApi(el);
      elements.push(el); byId.set(id, el);
      return el;
    };
    const generator = (name: string, params: AnyRecord) => ({ generator: name, version: 1, params });
    const strip = (o: AnyRecord, keys: readonly string[]) => { const out: AnyRecord = {}; for (const k of Object.keys(o)) if (!keys.includes(k) && o[k] !== undefined) out[k] = o[k]; return out; };
    /** Generator params of one constructor: every option except the keys that constructor consumes itself. */
    const generatorParams = (ctor: keyof typeof FACADE_KEYS, o: AnyRecord) => strip(o, FACADE_KEYS[ctor]);

    // ---------------- handle API ----------------
    const resolve = (target: any): Element => {
      const el = target && typeof target === 'object' && typeof target.id === 'string' ? byId.get(target.id) : typeof target === 'string' ? byId.get(target) : undefined;
      if (!el) throw new Error('Expected a molecular handle from this stage');
      return el;
    };
    const motion = (el: Element, register: (start: number, duration: number) => void) => ({ __molecularMotion: true, element: el.id, register });
    /**
     * Own site from a deposited nucleic-acid complex: the asset's DNA/RNA chain `chain` (not necessarily shown) gives
     * the binding mode. Its centre goes onto the target DNA axis, its 5′→3′ direction along the bound strand
     * (`strand` 1 runs with increasing base pairs, 2 against), and the protein body faces out along the site normal.
     */
    const bindingSite = (el: Element, b: AnyRecord): Site => {
      const info = (el as Element & { structureInfo?: { asset: string; chains?: string[] } }).structureInfo;
      if (!info || typeof s.atomsInfo !== 'function') throw new Error(`${el.id}.dock binding needs a structure (st.structure) with an atoms asset`);
      const all: AnyRecord[] = s.atomsInfo(info.asset).chains, nucleic = all.find(c => c.id === b.chain);
      if (!nucleic?.axis) throw new Error(`${el.id}.dock binding: chain "${b.chain}" of ${info.asset} is not a nucleic-acid chain (DNA/RNA chains: ${all.filter(c => c.axis).map(c => c.id).join(', ') || 'none'})`);
      const shown = all.filter(c => (info.chains ? info.chains.includes(c.id) : true) && !c.axis && c.center && c.atomCount > 0);
      if (!shown.length) throw new Error(`${el.id}.dock binding: no protein chains shown to place`);
      const total = shown.reduce((n, c) => n + c.atomCount, 0), body = [0, 1, 2].map(i => shown.reduce((n, c) => n + c.center[i] * c.atomCount, 0) / total) as KVec3;
      const u = kit.normalize(vec(nucleic.axis.direction, 'binding axis')), c0 = vec(nucleic.axis.center, 'binding centre');
      const d = kit.sub(body, c0), out = kit.sub(d, kit.scale(u, kit.dot(d, u)));
      (el as Element & { bindingBody?: KVec3 }).bindingBody = body;
      return { position: kit.scale(c0, scale), normal: kit.normalize(kit.scale(out, -1), [0, -1, 0]), up: b.strand === 2 ? kit.scale(u, -1) : u };
    };
    const siteOf = (el: Element, spec: any): Site => {
      if (spec === undefined) return undefined as any;
      if (typeof spec === 'string') { const site = el.sites[spec]; if (!site) throw new Error(`${el.id} has no site "${spec}" (define it with sites: { ${spec}: { position, normal } })`); return site; }
      if (spec && typeof spec === 'object' && spec.position) return { position: kit.scale(vec(spec.position, 'site.position'), scale), normal: kit.normalize(vec(spec.normal ?? [0, 1, 0], 'site.normal')), ...(spec.up ? { up: vec(spec.up, 'site.up') } : {}) };
      if (spec && typeof spec === 'object' && spec.at !== undefined && (el.rope || el.rideOn)) {
        // A point on a rope's surface: `at` (base pair, or fraction along a chromatin fibre), `radius` Å out, `angle` rad about the axis.
        const host = el.rideOn ?? el, x = host.rope!.xOf(spec.at), radius = spec.radius ?? (host === el ? el.radius : el.radius), ang = spec.angle ?? Math.PI / 2;
        const normal: KVec3 = [0, Math.cos(ang), Math.sin(ang)];
        return { position: kit.scale([x, normal[1] * radius, normal[2] * radius], scale), normal, up: [1, 0, 0] };
      }
      if (spec && typeof spec === 'object' && spec.basePair !== undefined) return dnaSite(el, spec.basePair, spec.groove ?? 'major', spec.offset);
      if (spec && typeof spec === 'object' && spec.subunit !== undefined) return filamentSite(el, spec.subunit, spec.offset);
      throw new Error('A site is a name, { position, normal }, { basePair, groove } or { subunit }');
    };
    const dnaFrames = (el: Element) => {
      const d = el.dna; if (!d) throw new Error(`${el.id} is not a duplex DNA element`);
      if (!d.frames) d.frames = kit.frames(kit.polyline(d.points, d.mode), d.count, RISE, 0, d.up);
      return d.frames;
    };
    const dnaSite = (el: Element, bp: number, groove: 'major' | 'minor', offset?: number): Site => {
      const f = dnaFrames(el), d = el.dna!;
      if (!Number.isInteger(bp) || bp < 0 || bp >= d.count) throw new Error(`${el.id}: basePair must be an integer in [0, ${d.count - 1}]`);
      const a = 3 * bp, th = (d.phase + bp * TWIST) * DEG, c = Math.cos(th), sn = Math.sin(th);
      const n: KVec3 = [f.normal[a], f.normal[a + 1], f.normal[a + 2]], b: KVec3 = [f.binormal[a], f.binormal[a + 1], f.binormal[a + 2]], t: KVec3 = [f.tangent[a], f.tangent[a + 1], f.tangent[a + 2]];
      // +X of the base-pair frame faces the major groove.
      const X = kit.normalize(kit.add(kit.scale(n, c), kit.scale(b, sn))), dir = groove === 'minor' ? kit.scale(X, -1) : X;
      const p = kit.add([f.position[a], f.position[a + 1], f.position[a + 2]], kit.scale(dir, offset ?? 10));
      return { position: kit.scale(p, scale), normal: dir, up: t };
    };
    const filamentSite = (el: Element, index: number, offset?: number): Site => {
      const fl = el.filament; if (!fl) throw new Error(`${el.id} is not a filament`);
      if (!fl.poses) fl.poses = kit.helicalPoses(fl.spec as any);
      const pose = fl.poses[index]; if (!pose) throw new Error(`${el.id}: subunit must be in [0, ${fl.poses.length - 1}]`);
      const radial = kit.qRotate(pose.rotation, [1, 0, 0]), axis = kit.qRotate(pose.rotation, [0, 0, 1]);
      return { position: kit.scale(kit.add(pose.position, kit.scale(radial, offset ?? fl.subunitRadius)), scale), normal: radial, up: axis };
    };
    // ---------------- dynamic ropes ----------------
    /** Per node 0–1: seated (or vacating) routes' weight times single-strandedness (a duplex is never collapsed). */
    const seatAt = (el: Element, t: number, vacate = false): number[] => {
      const r = el.rope!, out = new Array<number>(r.nodes).fill(0), single = r.singleAt?.(t);
      if (!single) return out;
      for (const route of r.routes) {
        if (vacate ? !route.vacate : !route.seat) continue;
        const w = vacate ? route.vacate!(t) : route.weight(t); if (w <= 1e-4) continue;
        const [a, b] = vacate && route.vacateRange ? route.vacateRange : [route.from, route.to];
        for (let i = Math.max(0, Math.ceil(a - 1e-9)); i <= Math.min(r.nodes - 1, Math.floor(b + 1e-9)); i++) out[i] = Math.max(out[i], Math.min(1, w) * single[i]);
      }
      return out;
    };
    /** Solved centreline (Å, world) and material rotations of a rope at time t (cached by exact time). */
    const ropeAt = (el: Element, t: number): { nodes: Float64Array; deltas: Float64Array } => {
      const r = el.rope!, hit = r.cache.get(t); if (hit) return hit;
      if ((r as any).solving) throw new Error(`${el.id}: a rope cannot be held by something that rides on it (cycle)`);
      (r as any).solving = true;
      try {
        const pose = evaluate(el, t), P = kit.scale(pose.position, 1 / scale);
        const base = (p: KVec3) => kit.add(P, kit.qRotate(pose.rotation, p));
        const pins = r.pins.map(pin => ({ param: pin.slides?.length ? rampWeight(pin.param, pin.slides, t) : pin.param, target: pin.target(t), weight: pin.weight(t), tangent: pin.tangent?.(t) })).filter(pin => pin.weight > 1e-4);
        const routes = r.routes.map(route => ({ from: route.from, to: route.to, points: route.points(t), weight: route.weight(t) })).filter(route => route.weight > 1e-4);
        const obstacles: { center: KVec3; to?: KVec3; radius: number }[] = [];
        for (const o of r.avoid) {
          if (!isRope(o)) { obstacles.push({ center: kit.scale(rendered(o, t).position, 1 / scale), radius: o.radius + 8 }); continue; }
          // A rope (or a filament riding one) excludes a tube around its solved centreline.
          // Capsules between consecutive centreline nodes: a continuous tube (no seams to flip across).
          const host = o.rideOn ?? o, hn = ropeAt(host, t).nodes;
          for (let i = 0; i + 1 < host.rope!.nodes; i++) obstacles.push({ center: [hn[3 * i], hn[3 * i + 1], hn[3 * i + 2]], to: [hn[3 * i + 3], hn[3 * i + 4], hn[3 * i + 5]], radius: o.radius + 6 });
        }
        // Per-segment stretch: each range scales the segments it covers (fractional coverage at its ends).
        let stretch: Float64Array | undefined;
        for (const st of r.stretches) {
          const f = rampWeight(1, st.ramps, t); if (Math.abs(f - 1) < 1e-6) continue;
          stretch ??= new Float64Array(r.nodes - 1).fill(1);
          for (let i = Math.max(0, Math.floor(st.from)); i < Math.min(r.nodes - 1, Math.ceil(st.to)); i++) {
            const cover = Math.max(0, Math.min(st.to, i + 1) - Math.max(st.from, i));
            stretch[i] *= 1 + (f - 1) * cover;
          }
        }
        const flex = r.flexAt?.(t);
        let nodes: Float64Array, deltas: Float64Array;
        if (ropeHost) {
          // Static data once per rope; per frame only the time-varying numbers cross the boundary.
          const hosted = r as RopeState & { hostId?: number };
          hosted.hostId ??= ropeHost.register(JSON.stringify({ count: r.spec.count, spacing: r.spec.spacing, rest: Array.from(r.spec.rest), stiffness: r.spec.stiffness,
            iterations: r.spec.iterations, writhe: r.spec.writhe ?? null, axis: Array.from(r.axis), restQ: Array.from(r.restQ) }));
          const out = JSON.parse(ropeHost.solveFrame(hosted.hostId, JSON.stringify({ position: P, rotation: Array.from(pose.rotation), t, pins, routes, obstacles, stretch: stretch ? Array.from(stretch) : null, flex: flex ? Array.from(flex) : null })));
          nodes = Float64Array.from(out.nodes); deltas = Float64Array.from(out.deltas);
        } else {
          nodes = ropeKit!.solve({ ...r.spec, ...(stretch ? { stretch } : {}), ...(flex ? { flex } : {}) }, base, t, pins, routes, obstacles); deltas = ropeKit!.deltas(r.axis, r.restQ, nodes, r.nodes);
        }
        const out = { nodes, deltas };
        if (r.cache.size >= 24) r.cache.delete(r.cache.keys().next().value!);
        r.cache.set(t, out);
        return out;
      } finally { (r as any).solving = false; }
    };
    /** World pose (world units) of the rope material near rest-local x (world units along the rope axis). */
    const ropeFrame = (el: Element, x: number, t: number): Pose => {
      const host = el.rideOn ?? el, r = host.rope!, st = ropeAt(host, t);
      const m = ropeKit!.materialPose(r.axis, st.nodes, st.deltas, r.nodes, x / scale / r.spacing);
      return { position: kit.scale(m.position, scale), rotation: m.rotation };
    };
    const isRope = (el: Element) => !!(el.rope || el.rideOn);
    const ropeRef = (el: Element, x: number): FrameRef => ({ id: `${el.id}@${x.toFixed(3)}`, owner: el, at: t => ropeFrame(el, x, t) });
    const worldSite = (el: Element, site: Site, t: number) => {
      const p = isRope(el) ? ropeFrame(el, site.position[0], t) : evaluate(el, t);
      return { position: kit.add(p.position, kit.qRotate(p.rotation, site.position)), normal: kit.qRotate(p.rotation, site.normal) };
    };
    /** Smooth weight from ramps: each ramp eases from the previous value to `to` over its window. */
    const rampWeight = (initial: number, ramps: { start: number; duration: number; to: number }[], t: number) => {
      let w = initial;
      for (const r of ramps) { if (t < r.start) break; w += (r.to - w) * kit.smooth(r.duration > 0 ? (t - r.start) / r.duration : 1); }
      return w;
    };
    /** Rope hold target (Å, world): a world point (world units), a handle (+ site), or another rope's base pair. */
    const ropeTarget = (spec: any, label: string): { target: (t: number) => KVec3; tangent?: (t: number) => KVec3 } => {
      if (Array.isArray(spec)) { const p = kit.scale(vec(spec, label), 1 / scale); return { target: () => p }; }
      if (spec && typeof spec === 'object' && spec.dna !== undefined) {
        const other = resolve(spec.dna);
        if (!other.rope) throw new Error(`${label}: { dna } must be a dynamic DNA handle`);
        const x = other.rope.xOf(spec.basePair ?? spec.at ?? 0) * scale;
        return { target: t => { const f = ropeFrame(other, x, t); return kit.scale(kit.add(f.position, kit.qRotate(f.rotation, [x, 0, 0])), 1 / scale); },
          tangent: t => kit.qRotate(ropeFrame(other, x, t).rotation, [1, 0, 0]) };
      }
      const el = resolve(spec && typeof spec === 'object' && spec.of ? spec.of : spec), site = spec && typeof spec === 'object' && spec.of && spec.site !== undefined ? siteOf(el, spec.site) : undefined;
      const point = (t: number) => { const r = rendered(el, t); return kit.scale(kit.add(r.position, kit.qRotate(r.rotation, site ? site.position : [0, 0, 0])), 1 / scale); };
      return site && spec.tangent ? { target: point, tangent: t => kit.qRotate(rendered(el, t).rotation, site.normal) } : { target: point };
    };
    const animateAction = (el: Element, props: AnyRecord) => {
      if (typeof el.handle?.animate === 'function') return el.handle.animate(props);
      return { ids: [el.id], type: 'animate', properties: props };
    };

    function makeApi(el: Element): MolecularHandle {
      const api: MolecularHandle = {
        id: el.id, kind: el.kind, element: el.handle,
        /** World pose at time t (default: now) — position and engine Euler rotation. */
        pose: (t?: number) => { const p = evaluate(el, t ?? nowT()); return { position: p.position, rotation: kit.qToEuler(p.rotation) }; },
        /** World position of a local point given in Å. */
        point: (local: KVec3, t?: number) => { const p = evaluate(el, t ?? nowT()); return kit.add(p.position, kit.qRotate(p.rotation, kit.scale(vec(local, 'point'), scale))); },
        /** World position and normal of a site (name or spec). */
        site: (spec: any, t?: number) => worldSite(el, siteOf(el, spec), t ?? nowT()),
        approach: (target: any, o: AnyRecord = {}) => motion(el, (start, duration) => {
          if (Array.isArray(target)) {
            const to = vec(target, 'approach target');
            addSegment(el, { start, duration, frame: null, make: from => ch.approach(from, { to, gap: (o.gap ?? 0) * scale, drift: o.drift !== undefined ? o.drift * scale : undefined, bend: o.bend, seed: seed + hashId(el.id) + start * 1000 }) });
          } else {
            const partner = resolve(target);
            const gap = ((o.gap ?? 8) + partner.radius + el.radius) * scale;
            addSegment(el, { start, duration, frame: partner, make: from => ch.approach(from, { to: [0, 0, 0], gap, drift: o.drift !== undefined ? o.drift * scale : undefined, bend: o.bend, avoid: { center: [0, 0, 0], radius: (partner.radius + el.radius) * scale }, seed: seed + hashId(el.id) + start * 1000 }) });
            holdWorld(el, start + duration);
          }
        }),
        moveTo: (position: KVec3, o: AnyRecord = {}) => motion(el, (start, duration) => {
          const to = vec(position, 'moveTo position');
          addSegment(el, { start, duration, frame: null, make: from => ch.approach(from, { to, bend: o.bend ?? 0.08, drift: (o.drift ?? 1.5) * scale, rotation: o.rotation !== undefined ? kit.qFromEuler(euler(o.rotation)) : undefined, seed: seed + hashId(el.id) + start * 1000 }) });
        }),
        dock: (target: any, o: AnyRecord = {}) => motion(el, (start, duration) => {
          const partner = resolve(target);
          if (o.binding !== undefined && (o.ownSite !== undefined || !o.site || o.site.basePair === undefined)) throw new Error(`${el.id}.dock binding needs site: { basePair } on DNA and no ownSite`);
          if (o.binding !== undefined) {
            const b = o.binding, bad = b && typeof b === 'object' ? Object.keys(b).find(k => !['chain', 'strand', 'route', 'seat', 'show', 'color'].includes(k)) : 'binding';
            if (bad) throw new Error(`${el.id}.dock binding: unknown option "${bad}" (chain, strand, route, seat, show, color)`);
            if (typeof b.chain !== 'string') throw new Error(`${el.id}.dock binding needs chain: the deposited DNA/RNA chain id`);
            if (b.strand !== undefined && b.strand !== 1 && b.strand !== 2) throw new Error(`${el.id}.dock binding strand must be 1 or 2`);
            for (const k of ['route', 'seat']) if (b[k] !== undefined && typeof b[k] !== 'boolean') throw new Error(`${el.id}.dock binding ${k} must be a boolean`);
            if (b.show !== undefined && b.show !== 'deposited' && b.show !== 'strand') throw new Error(`${el.id}.dock binding show must be 'deposited' or 'strand'`);
          }
          // In a binding mode the deposited strand sits on the target axis (offset 0) unless an offset is given.
          const site = o.site !== undefined ? siteOf(partner, o.binding !== undefined ? { ...o.site, offset: o.site.offset ?? 0 } : o.site) : undefined;
          const ownSite = o.binding !== undefined ? bindingSite(el, o.binding) : o.ownSite !== undefined ? siteOf(el, o.ownSite) : undefined;
          if (isRope(partner) && !site) throw new Error(`${el.id}.dock(${partner.id}) needs a site ({ basePair } or { subunit }) on a dynamic rope`);
          // On a rope the partner frame is the material frame at the site: the docked body rides the bending DNA.
          // In a routed binding mode the protein holds the strand instead (the strand is laid through it), so it docks
          // to the site's world pose when docking starts — riding the strand it moves would be a cycle.
          const routed = o.binding !== undefined && o.binding.route !== false && isRope(partner);
          let frame: Frame | null = isRope(partner) ? ropeRef(partner, site!.position[0]) : partner, dockSite = site;
          if (routed && site) {
            const f = frameAt(frame as Frame, start, 0);
            dockSite = { position: kit.add(f.position, kit.qRotate(f.rotation, site.position)), normal: kit.qRotate(f.rotation, site.normal), ...(site.up ? { up: kit.qRotate(f.rotation, site.up) } : {}) };
            frame = null;
          }
          addSegment(el, { start, duration, frame, ...(o.attach === false || routed ? {} : { attach: frame }), make: from => {
            const resolvedSite: Site = dockSite ?? (() => {
              // Default partner site: the partner surface point facing the mover.
              const dir = kit.normalize(from.position, [0, 1, 0]);
              return { position: kit.scale(dir, partner.radius * scale), normal: dir };
            })();
            // A binding-mode dock settles without overshoot: swinging past the site would carry the protein through the strand.
            return ch.dock(from, { site: resolvedSite, ownSite, standoff: o.standoff !== undefined ? o.standoff * scale : undefined, partnerRadius: partner.radius * scale * 0.9, moverRadius: el.radius * scale, gap: (o.gap ?? 0) * scale, overshoot: o.overshoot !== undefined ? o.overshoot * scale : o.binding !== undefined ? 0 : undefined, drift: o.drift !== undefined ? o.drift * scale : undefined, seed: seed + hashId(el.id) + start * 1000 }).sample;
          } });
          if (o.attach === false) holdWorld(el, start + duration);
          // Binding mode on a flexible strand: the strand's own material is laid along the deposited path through
          // the binding site while the protein docks — the DNA visibly takes up the bound conformation.
          if (o.binding !== undefined && o.binding.route !== false && isRope(partner) && partner.api.route) {
            const info = (el as Element & { structureInfo?: { asset: string } }).structureInfo!;
            const chain = (s.atomsInfo(info.asset).chains as AnyRecord[]).find(c => c.id === o.binding.chain)!, axis = chain.axis;
            const path: KVec3[] = (o.binding.strand === 2 ? [...axis.path].reverse() : axis.path).map((p: number[]) => [p[0], p[1], p[2]] as KVec3);
            // As many nucleotides as the deposited strand has, stretched to its contour (bound ssDNA is extended).
            const residues = chain.residueRange ? chain.residueRange[1] - chain.residueRange[0] + 1 : Math.round(axis.length / RISE) + 1;
            // One generated nucleotide per deposited residue: numbering must be consecutive (the path lists every residue up to 48).
            if (axis.path.length <= 48 && axis.path.length !== residues) throw new Error(`${el.id}.dock binding: chain ${o.binding.chain} of ${info.asset} has ${axis.path.length} residues numbered over ${residues}; binding needs consecutively numbered residues`);
            const n = partner.dna?.count ?? 0, span = Math.max(2, Math.min(n, residues));
            const from = Math.max(0, Math.min(n - span, Math.round(o.site.basePair - (span - 1) / 2))), to = Math.min(n - 1, from + span - 1);
            const factor = axis.length / Math.max(RISE, (to - from) * RISE);
            // The strand bound must be the strand present there: a single-stranded stretch keeping the other strand is an error.
            const strand = o.binding.strand === 2 ? 2 : 1;
            // Segments resolve in order (later ones override), as the generator resolves them.
            const kept = new Array<number>(to - from + 1).fill(0);
            for (const sg of partner.rope!.segments ?? []) for (let k = Math.max(from, sg.from ?? 0); k <= Math.min(to, sg.to ?? n - 1); k++) kept[k - from] = sg.state === 'single' ? (sg.keep ?? 1) : 0;
            const wrong = kept.findIndex(k => k !== 0 && k !== strand);
            if (wrong >= 0) throw new Error(`${el.id}.dock binding: strand ${strand} is absent at base pair ${from + wrong} of ${partner.id} (that stretch keeps strand ${kept[wrong]}); bind strand ${kept[wrong]}`);
            // Lead-outs: a few nucleotides either side continue straight along the deposited end directions, so the
            // flanks leave the protein the way the bound strand does instead of cutting back through it.
            const step = axis.length / Math.max(1, path.length - 1), lo = Math.max(0, from - LEAD_OUT), hi = Math.min(n - 1, to + LEAD_OUT);
            const endDir = (a: KVec3, b: KVec3) => kit.normalize(kit.sub(a, b), [1, 0, 0]);
            // Lead-outs leave along the deposited end direction turned away from the protein body, so the flanks clear
            // the exit grooves instead of running along them.
            const body = (el as Element & { bindingBody?: KVec3 }).bindingBody!, OUT = LEAD_AWAY;
            const away = (end: KVec3, dir: KVec3) => kit.normalize(kit.add(dir, kit.scale(kit.normalize(kit.sub(end, body), dir), OUT)), dir);
            const d0 = away(path[0], endDir(path[0], path[Math.min(2, path.length - 1)])), d1 = away(path[path.length - 1], endDir(path[path.length - 1], path[Math.max(0, path.length - 3)]));
            // Footprints may not share material: two proteins routing the same nucleotides pull them apart.
            // ...and neighbours keep FREE_BETWEEN free nucleotides between their footprints: two fully held routes
            // with nothing between them would have to stretch one segment across whatever gap their placement leaves.
            const taken = (partner.rope!.bindings ??= []).find(b => lo - FREE_BETWEEN <= b.to && b.from <= hi + FREE_BETWEEN);
            if (taken) throw new Error(`${el.id}.dock binding: its footprint on ${partner.id} (base pairs ${lo}–${hi}: ${span} deposited nucleotides centred on basePair ${o.site.basePair}, plus ${LEAD_OUT} lead-out each side) is within ${FREE_BETWEEN} nucleotides of ${taken.by}'s (${taken.from}–${taken.to}). site.basePair is the footprint centre; space neighbouring proteins at least ${span + 2 * LEAD_OUT + FREE_BETWEEN + 1} base pairs apart.`);
            partner.rope!.bindings.push({ from: lo, to: hi, by: el.id });
            // The nucleotide next to each end is handed off with it (see vacateRange); the two links around it are
            // compressed to half, so the first visible flank nucleotide sits one natural step from the deposited end
            // residue: no hole, no overlap. Material is laid by arc length, so the lead-outs are that long.
            const tuck0 = from - 2 >= lo, tuck1 = to + 2 <= hi;
            // JUNCTION: distance (in deposited steps) from each end residue to the first visible flank nucleotide.
            const J = JUNCTION, tucked = (m: number) => m === 1 ? J / 2 : m - 2 + J;
            const along0 = (m: number) => step * (tuck0 ? tucked(m) : m), along1 = (m: number) => step * (tuck1 ? tucked(m) : m);
            const lead = [...Array.from({ length: from - lo }, (_, k) => kit.add(path[0], kit.scale(d0, along0(from - lo - k)))), ...path,
              ...Array.from({ length: hi - to }, (_, k) => kit.add(path[path.length - 1], kit.scale(d1, along1(k + 1))))];
            // The strand is gripped as the protein arrives (75–95% of the dock), not dragged toward it from afar.
            const grip0 = start + 0.75 * duration, grip1 = start + 0.95 * duration;
            const stretches: { from: number; to: number; factor: (t: number) => number }[] = [];
            const addStretch = (a: number, b: number, f: number) => {
              partner.api.stretch!(a, b, f).register(grip0, grip1 - grip0);
              const entry = partner.rope!.stretches[partner.rope!.stretches.length - 1];
              stretches.push({ from: a, to: b, factor: t => rampWeight(1, entry.ramps, t) });
            };
            if (partner.api.stretch) {
              if (factor > 1.05 && factor < 5) addStretch(lo, hi, factor);
              if (tuck0) addStretch(from - 2, from, J / 2);
              if (tuck1) addStretch(to, to + 2, J / 2);
            }
            partner.api.route(lo, hi, { of: el.api, path: lead, seat: o.binding.seat !== false }).register(grip0, grip1 - grip0);
            if ((o.binding.show ?? 'deposited') === 'deposited') {
              // Hand-off: over the last 20% of the dock the deposited strand (experimental coordinates, riding the
              // protein) fades in while the generated nucleotides of the bound range shrink away; the flanks stay.
              const route = partner.rope!.routes[partner.rope!.routes.length - 1];
              let cid = `${el.id}-bound`; for (let k = 2; byId.has(cid); k++) cid = `${el.id}-bound${k}`;
              const comp = structureElement(cid, { asset: info.asset, chains: [o.binding.chain], colorBy: 'molecule', ...(o.binding.color ? { color: o.binding.color } : {}), opacity: 0 }, null);
              comp.jitterOf = el;
              addSegment(comp, { start, duration: 0, frame: el, attach: el, make: () => () => ({ position: [0, 0, 0], rotation: [0, 0, 0, 1] }) });
              const h0 = start + 0.8 * duration, h1 = start + duration;
              const handoff = (t: number) => t <= h0 ? 0 : t >= h1 ? 1 : kit.smooth((t - h0) / (h1 - h0));
              route.vacate = handoff;
              // One more nucleotide either side: the deposited end residues take their place (the generated bases would overlap them).
              const v0 = Math.max(0, from - 1), v1 = Math.min(n - 1, to + 1);
              route.vacateRange = [partner.rope!.xOf(v0) / partner.rope!.spacing, partner.rope!.xOf(v1) / partner.rope!.spacing];
              route.handoff = { element: cid, strand: o.binding.strand === 2 ? 2 : 1, from: v0, to: v1, first: from, last: to,
                stretches };
              s.bind(comp.handle, [s.time], (t: number) => ({ opacity: handoff(t) }));
              (el as Element & { boundStrand?: MolecularHandle }).boundStrand = comp.api;
            }
          }
        }),
        attachTo: (target: any) => motion(el, start => {
          const partner = resolve(target);
          addSegment(el, { start, duration: 0, frame: partner, attach: partner, make: from => () => from });
        }),
        detach: () => motion(el, start => { holdWorld(el, start); }),
        release: (o: AnyRecord = {}) => motion(el, (start, duration) => {
          const distance = (o.distance ?? 2.5 * el.radius) * scale;
          addSegment(el, { start, duration, frame: INHERIT, make: from => ch.release(from, { direction: o.direction ? vec(o.direction, 'release direction') : undefined, distance, spin: o.spin, drift: o.drift !== undefined ? o.drift * scale : undefined, seed: seed + hashId(el.id) + start * 1000 }) });
          holdWorld(el, start + duration);
        }),
        /** Rotate about a local pivot (Å point or site) and axis by `angle` degrees, settling with a slight overshoot;
         *  relative to the parent when attached (domain motion). */
        hinge: (o: AnyRecord = {}) => {
          if (o.pivot === undefined || o.axis === undefined || typeof o.angle !== 'number' || !Number.isFinite(o.angle)) throw new Error(`${el.id}.hinge needs { pivot, axis, angle (degrees) }`);
          if (o.ease !== undefined && !['settle', 'smooth', 'linear'].includes(o.ease)) throw new Error(`${el.id}.hinge ease must be 'settle', 'smooth' or 'linear'`);
          if (o.overshoot !== undefined && !(o.overshoot >= 0 && o.overshoot <= 0.5)) throw new Error(`${el.id}.hinge overshoot must be 0–0.5 (fraction of the angle)`);
          const pivot = Array.isArray(o.pivot) ? kit.scale(vec(o.pivot, `${el.id}.hinge pivot`), scale) : siteOf(el, o.pivot).position;
          const axis = vec(o.axis, `${el.id}.hinge axis`);
          if (kit.length(axis) < 1e-9) throw new Error(`${el.id}.hinge axis must be nonzero`);
          return motion(el, (start, duration) => addSegment(el, { start, duration, frame: INHERIT, make: from => ch.hinge(from, { pivot, axis, angle: o.angle * DEG, ease: o.ease, overshoot: o.overshoot }) }));
        },
        wander: (o: AnyRecord = {}) => motion(el, (start, duration) => {
          addSegment(el, { start, duration, frame: INHERIT, make: from => ch.wanderAround(from, { amplitude: (o.amplitude ?? 4) * scale, turn: o.turn, seed: seed + hashId(el.id) + start * 1000 }) });
        }),
        /** Engine action animating named progress scalars (merged with current values). */
        // Only the supplied keys: concurrent progress actions on other keys (opening vs resection) do not conflict.
        progress: (values: Record<string, number>) => { el.progress = { ...el.progress, ...values }; return animateAction(el, { progress: { ...values } }); },
        fadeIn: () => (typeof el.handle?.fadeIn === 'function' ? el.handle.fadeIn() : { ids: [el.id], type: 'animate', properties: { opacity: 1 }, fromOpacity: 0 }),
        fadeOut: () => (typeof el.handle?.fadeOut === 'function' ? el.handle.fadeOut() : { ids: [el.id], type: 'animate', properties: { opacity: 0 } }),
        animate: (props: AnyRecord) => animateAction(el, props),
      };
      if (el.kind === 'dna') {
        api.open = (value = 1, key = 'opening') => api.progress({ [key]: value });
        api.close = (key = 'opening') => api.progress({ [key]: 0 });
        api.invade = (value = 1) => api.progress({ invasion: value });
        api.anchor = (bp: number, groove: 'major' | 'minor' = 'major', t?: number) => worldSite(el, dnaSite(el, bp, groove, 0), t ?? nowT()).position;
        // Progress actions played through st.play are logged (start, duration, ease), so the front is known at any time.
        const initial = { ...el.progress }, progressAction = api.progress;
        const drive = (kind: string, value: number, key: string) => {
          if (!(key in initial)) throw new Error(`${el.id}.${kind}(): no segment fill / trim or invasion.fill is driven by progress "${key}" (e.g. segments: [{ from, to, state: 'single', ${kind}: {} }])`);
          return api.progress({ [key]: value });
        };
        api.fill = (value = 1, key = 'synthesis') => drive('fill', value, key);
        api.trim = (value = 1, key = 'resection') => drive('trim', value, key);
        api.progress = (values: Record<string, number>) => {
          // Only the keys this action drives: other keys keep whatever their own (possibly concurrent) tracks say.
          const action = progressAction(values), to = { ...values };
          if (action && typeof action === 'object') progressLog.set(action, (start, timing) => { if (el.dna) insertTimed(el.dna.log, { start, duration: timing.duration, ease: timing.ease ?? 'smooth', to }); });
          return action;
        };
        const progressAt = (key: string, t: number) => {
          let v = initial[key] ?? 0;
          for (const e of el.dna!.log) {
            if (e.start > t) break;
            if (key in e.to) v += (e.to[key] - v) * Math.min(1, (EASES[e.ease] ?? EASES.smooth)(e.duration > 0 ? Math.max(0, Math.min(1, (t - e.start) / e.duration)) : 1));
          }
          return v;
        };
        /** Synthesis / resection front of the fill / trim range driven by `key`: at the latest requested progress, or at scene time t. */
        api.front = (key = 'synthesis', t?: number) => {
          dnaFrames(el);
          const d = el.dna!, r = d.fills.find(f => f.key === key);
          if (!r) throw new Error(`${el.id} has no segment fill / trim or invasion.fill driven by progress "${key}"`);
          const p = Math.max(0, Math.min(1, t === undefined ? el.progress[key] ?? 0 : progressAt(key, t))), sp = Math.min(FILL_SPAN, r.M);
          const rank = r.M <= sp ? p * (r.M - 1) : Math.max(0, Math.min(r.M - 1, (p * r.M - sp / 2) * (r.M - 1) / (r.M - sp)));
          const bp = r.start + r.step * rank, f = d.frames, k0 = Math.floor(bp), k1 = Math.min(d.count - 1, k0 + 1), u = bp - k0;
          const local = kit.lerp([f.position[3 * k0], f.position[3 * k0 + 1], f.position[3 * k0 + 2]], [f.position[3 * k1], f.position[3 * k1 + 1], f.position[3 * k1 + 2]], u);
          // Groove normal and tangent interpolated at the fractional base pair, so riders never jump between pairs.
          const a = dnaSite(el, k0, 'major', 0), b = dnaSite(el, k1, 'major', 0), pose = isRope(el) ? ropeFrame(el, local[0] * scale, t ?? nowT()) : evaluate(el, t ?? nowT());
          const normal = kit.normalize(kit.lerp(a.normal, b.normal, u), a.normal), up = kit.normalize(kit.lerp(a.up!, b.up!, u), a.up!);
          return { position: kit.add(pose.position, kit.qRotate(pose.rotation, kit.scale(local, scale))), normal: kit.qRotate(pose.rotation, normal), tangent: kit.qRotate(pose.rotation, kit.scale(up, r.step)), basePair: bp };
        };
        /**
         * Released nucleotides as particles: one instance per removed nucleotide of the trim range driven by `key`,
         * born at the front when it is removed, flung off (ballistic, damped) with a diffusive wobble, then shrinking
         * away after `life` s. `incoming: true` reverses it for synthesis: free nucleotides drift in and vanish at the
         * front as each is incorporated. Returns the particle handle (an instanced atoms element).
         */
        api.debris = (o: AnyRecord = {}) => {
          const key = o.key ?? 'resection', range = el.dna!.fills.find(f => f.key === key);
          if (!range) throw new Error(`${el.id}.debris: no trim / fill range driven by "${key}"`);
          const count = Math.max(1, Math.min(400, o.count ?? range.M)), life = o.life ?? 1.6, speed = o.speed ?? 60, incoming = !!o.incoming, h = hashId(`${el.id}#debris${incoming ? '-in' : ''}`);
          const pid = o.id ?? `${el.id}-debris`;
          // Birth time of particle k: first time its share of the range is gone (scanned once, lazily).
          let births: number[] | undefined;
          const birthTimes = () => {
            if (births) return births;
            const end = Math.max(...el.dna!.log.map(e => e.start + e.duration), nowT()), out: number[] = new Array(count).fill(Infinity);
            let k = 0;
            for (let t = 0; t <= end + 1e-9 && k < count; t += 1 / 60) {
              const p = progressAt(key, t);
              while (k < count && p >= (k + 0.5) / count) out[k++] = t;
            }
            return births = out;
          };
          const atoms = [[0, 0, 0, 4, 0], [1.5, 1, 0, 2, 0], [-1.5, 1, 0, 2, 0], [0, -1.4, 1, 2, 0], [2.4, -0.6, 1.2, 0, 0], [3.6, 0.2, 2.2, 0, 0], [3.2, 1.6, 0.6, 2, 0], [4.8, -0.4, 3, 1, 0], [6.2, 0.4, 3.4, 0, 0], [7.2, -0.6, 4.4, 1, 0], [6.6, 1.8, 2.8, 0, 0], [8.4, 0, 5.2, 0, 0], [7.8, 2.4, 3.6, 1, 0], [9.2, 1.4, 5, 0, 0]];
          const quats = Array.from({ length: count }, (_, k) => kit.qFromEuler([(h % 89 + k * 1.9) % 6.28, (k * 2.7) % 6.28, (h % 7 + k * 0.9) % 6.28]));
          const seeds = Array.from({ length: count }, (_, k) => (h + k * 7919) % 100000);
          // Birth pose per particle (front position / normal when it left), computed once.
          const bornAt: ({ position: KVec3; normal: KVec3 } | undefined)[] = new Array(count);
          const pose = (t: number): number[] => {
            const b = birthTimes(), out: number[] = [];
            for (let k = 0; k < count; k++) {
              // Incoming particles run the same path backwards: far away early, arriving at the front as their
              // nucleotide is incorporated (and vanishing into it).
              const age = incoming ? b[k] - t : t - b[k];
              if (!(age > 0) || age > life) { out.push(0, -1e5, 0, ...quats[k], 1e-3); continue; }
              const f = (bornAt[k] ??= api.front(key, b[k])), dir = kit.normalize(kit.add(kit.scale(f.normal, 1.2), [Math.sin(h + k * 1.7), Math.cos(h * 0.7 + k * 2.3), Math.sin(h * 1.3 + k * 0.9)]), f.normal);
              const tau = 0.45, travel = speed * scale * tau * (1 - Math.exp(-age / tau));
              const wob = kit.scale([Math.sin(3.1 * age + k), Math.sin(2.7 * age + 2 * k), Math.sin(3.7 * age + 3 * k)], 3 * scale * Math.min(1, age * 2));
              const p = kit.add(kit.add(f.position, kit.scale(dir, travel)), wob);
              const grow = incoming ? Math.min(1, age / 0.06) * Math.min(1, (life - age) / 0.35) : Math.min(1, age / 0.12) * Math.min(1, (life - age) / 0.35);
              const spin = kit.qMul(kit.qAxisAngle(kit.normalize([Math.sin(k), 1, Math.cos(k)], [0, 1, 0]), age * 4), quats[k]);
              out.push(p[0], p[1], p[2], ...spin, Math.max(1e-3, grow));
            }
            return out;
          };
          if (typeof s.atoms !== 'function') throw new Error('debris needs s.atoms');
          // Created hidden: birth times are only known once the scene's resection plays are authored (first frame).
          const hidden: number[] = []; for (let k = 0; k < count; k++) hidden.push(0, -1e5, 0, ...quats[k], 1e-3);
          const handle = s.atoms(pid, { source: { atoms }, colorBy: 'molecule', color: o.color ?? 'YELLOW', valueJitter: 0.15, scale, instances: { transforms: hidden, seeds } });
          s.bind(handle, [s.time], (t: number) => ({ instances: { transforms: pose(t), seeds } }));
          return handle;
        };
        /** Motion: `mover` rides the front of `key` through this play (an initial offset eases away), `offset` Å along its major-groove normal. */
        /**
         * Carry in register: the enzyme rides the front as in its deposited complex. Its deposited duplex (the
         * asset's DNA chains, e.g. EXO1 3QEB chains A/B) lies on this DNA's duplex side of the front, with the duplex
         * end nearest the protein body (where the enzyme works) at the front, and the body on `side` (world
         * direction; default: where the enzyme is when the carry starts). Follows the strand's bending, not the
         * helical twist; latches on over `settle` seconds.
         */
        const carryRegistered = (mover: Element, key: string, o: AnyRecord) => {
          const info = (mover as Element & { structureInfo?: { asset: string; chains?: string[] } }).structureInfo;
          if (!info || typeof s.atomsInfo !== 'function') throw new Error(`${el.id}.carry register needs a structure (st.structure) with an atoms asset`);
          const wanted: string[] = Array.isArray(o.register?.chains) ? o.register.chains : [];
          const all: AnyRecord[] = s.atomsInfo(info.asset).chains, nucleic = all.filter(c => c.axis);
          const chains = wanted.map(id => nucleic.find(c => c.id === id));
          if (!wanted.length || chains.some(c => !c)) throw new Error(`${el.id}.carry register needs { chains }: the deposited DNA chain ids of ${info.asset} (DNA/RNA chains: ${nucleic.map(c => c.id).join(', ') || 'none'})`);
          const shown = all.filter(c => (info.chains ? info.chains.includes(c.id) : true) && !c.axis && c.center && c.atomCount > 0);
          if (!shown.length) throw new Error(`${el.id}.carry register: no protein chains shown`);
          const fill = el.dna!.fills.find(f => f.key === key)!;
          const total = shown.reduce((n, c) => n + c.atomCount, 0), body = [0, 1, 2].map(i => shown.reduce((n, c) => n + c.center[i] * c.atomCount, 0) / total) as KVec3;
          // Deposited duplex axis: the chains' centres and directions (antiparallel strands flipped to agree).
          const d0 = kit.normalize(vec(chains[0]!.axis.direction, 'register axis'));
          const dir = kit.normalize(chains.reduce<KVec3>((acc, c) => { const d = kit.normalize(vec(c!.axis.direction, 'register axis')); return kit.add(acc, kit.dot(d, d0) >= 0 ? d : kit.scale(d, -1)); }, [0, 0, 0] as KVec3), d0);
          const centre = kit.scale(chains.reduce<KVec3>((acc, c) => kit.add(acc, vec(c!.axis.center, 'register centre')), [0, 0, 0] as KVec3), 1 / chains.length);
          const half = Math.max(...chains.map(c => c!.axis.length)) / 2, towardBody = kit.dot(kit.sub(body, centre), dir) >= 0 ? 1 : -1;
          const end = kit.add(centre, kit.scale(dir, half * towardBody)), inward = kit.scale(dir, -towardBody);
          const perp = (v: KVec3, axis: KVec3) => kit.normalize(kit.sub(v, kit.scale(axis, kit.dot(v, axis))), kit.perpendicular(axis));
          const frame = (x: KVec3, y: KVec3): KQuat => kit.qFromBasis(x, y, kit.cross(x, y));
          const assetQ = frame(inward, perp(kit.sub(body, centre), inward));
          // Duplex side of the front: ahead of a resection front (it moves into the duplex), behind a synthesis front.
          const sign = fill.trim ? 1 : -1;
          return motion(mover, (start, duration) => addSegment(mover, { start, duration, frame: null, make: from => {
            const f0 = api.front(key, start), sideW = o.side !== undefined ? vec(o.side, `${el.id}.carry side`) : kit.sub(from.position, f0.position);
            const target = (t: number): Pose => {
              const f = api.front(key, t), win = kit.scale(kit.normalize(f.tangent, [1, 0, 0]), sign);
              const q = kit.qMul(frame(win, perp(sideW, win)), kit.qConj(assetQ));
              return { position: kit.sub(f.position, kit.qRotate(q, kit.scale(end, scale))), rotation: q };
            };
            const p0 = target(start), lag = kit.sub(from.position, p0.position), settleFor = Math.min(duration, o.settle ?? 1);
            const settle = (u: number) => settleFor > 0 ? kit.smooth(Math.min(1, (u * duration) / settleFor)) : 1;
            return u => { const p = target(start + u * duration), w = settle(u); return { position: kit.add(p.position, kit.scale(lag, 1 - w)), rotation: kit.qSlerp(from.rotation, p.rotation, w) }; };
          } }));
        };
        api.carry = (target: any, o: AnyRecord = {}) => {
          const mover = resolve(target), key = o.key ?? 'synthesis';
          api.front(key);
          // Offset along the major-groove normal (it turns with the helix), or along a fixed `side` direction kept
          // perpendicular to the strand (a large enzyme that should not orbit the DNA as the front advances).
          const side = o.side !== undefined ? vec(o.side, `${el.id}.carry side`) : undefined;
          const at = (t: number) => {
            const f = api.front(key, t); if (!o.offset) return f.position;
            const tn = kit.normalize(f.tangent, [1, 0, 0]), dir = side ? kit.normalize(kit.sub(side, kit.scale(tn, kit.dot(side, tn))), f.normal) : f.normal;
            return kit.add(f.position, kit.scale(dir, o.offset * scale));
          };
          if (o.register !== undefined) return carryRegistered(mover, key, o);
          return motion(mover, (start, duration) => addSegment(mover, { start, duration, frame: null, make: from => {
            // The rider latches on over `settle` seconds (default min(1, duration)), not over the whole carry.
            const lag = kit.sub(from.position, at(start)), settleFor = Math.min(duration, o.settle ?? 1);
            const settle = (u: number) => settleFor > 0 ? kit.smooth(Math.min(1, (u * duration) / settleFor)) : 1;
            if (!isRope(el)) return u => ({ position: kit.add(at(start + u * duration), kit.scale(lag, 1 - settle(u))), rotation: from.rotation });
            // On a dynamic rope the rider keeps its orientation relative to the bending material at the front. With a
            // fixed `side` it follows only the strand's bending (not the helical twist), so it does not spin in place.
            if (side) {
              const tangentAt = (t: number) => kit.normalize(api.front(key, t).tangent, [1, 0, 0]), t0 = tangentAt(start);
              return u => { const t = start + u * duration; return { position: kit.add(at(t), kit.scale(lag, 1 - settle(u))), rotation: kit.qMul(ropeKit!.qBetween(t0, tangentAt(t)) as KQuat, from.rotation) }; };
            }
            const frameRot = (t: number) => ropeFrame(el, api.front(key, t).basePair * RISE * scale, t).rotation;
            const rel = kit.qMul(kit.qConj(frameRot(start)), from.rotation);
            return u => { const t = start + u * duration; return { position: kit.add(at(t), kit.scale(lag, 1 - settle(u))), rotation: kit.qMul(frameRot(t), rel) }; };
          } }));
        };
      }
      if (el.rope) {
        const r = el.rope, paramOf = (bp: number) => {
          if (typeof bp !== 'number' || !Number.isFinite(bp)) throw new Error(`${el.id}: position must be a number (base pair, or fraction 0–1 along a chromatin fibre)`);
          return r.xOf(bp) / r.spacing;
        };
        let holds = 0;
        /** Motion: base pair `bp` is drawn to `target` (handle, { of, site, tangent }, { dna, basePair } or world point) and held there. */
        api.hold = (bp: number, target: any, o: AnyRecord = {}) => {
          const tgt = ropeTarget(target, `${el.id}.hold`), pin: RopePinState = { param: paramOf(bp), target: tgt.target, tangent: o.tangent === false ? undefined : tgt.tangent, ramps: [], weight: () => 0, source: target };
          pin.weight = t => rampWeight(0, pin.ramps, t) * (o.strength ?? 1);
          r.pins.push(pin);
          return { __molecularMotion: true, element: `${el.id}#hold${holds++}`, register: (start: number, duration: number) => { insertTimed(pin.ramps, { start, duration, to: 1 }); r.cache.clear(); } };
        };
        /** Motion: material from..to stretches to `factor` × its rest length (ssDNA in a RAD51 filament: 1.5). */
        api.stretch = (from: number, to: number, factor: number) => {
          if (!(factor > 0.2 && factor < 5)) throw new Error(`${el.id}.stretch factor must be in (0.2, 5)`);
          const entry = { from: paramOf(Math.min(from, to)), to: paramOf(Math.max(from, to)), ramps: [] as { start: number; duration: number; to: number }[] };
          r.stretches.push(entry);
          return { __molecularMotion: true, element: `${el.id}#stretch${holds++}`, register: (start: number, duration: number) => { insertTimed(entry.ramps, { start, duration, to: factor }); r.cache.clear(); } };
        };
        /** Motion: the hold that grips base pair `from` slides to grip `to` instead (material runs through the hold). */
        api.slide = (from: number, to: number) => {
          const param = paramOf(from), pins = r.pins.filter(pin => Math.abs(pin.param - param) < 1e-6);
          if (!pins.length) throw new Error(`${el.id}.slide(${from}): nothing holds that base pair`);
          const toParam = paramOf(to);
          return { __molecularMotion: true, element: `${el.id}#slide${holds++}`, register: (start: number, duration: number) => { for (const pin of pins) insertTimed(pin.slides ??= [], { start, duration, to: toParam }); r.cache.clear(); } };
        };
        /** Motion: let go of the route that starts at base pair `from`. */
        api.unroute = (from: number) => {
          const param = paramOf(from), routes = r.routes.filter(route => Math.abs(route.from - param) < 1e-6);
          if (!routes.length) throw new Error(`${el.id}.unroute(${from}): no route starts at that base pair`);
          return { __molecularMotion: true, element: `${el.id}#unroute${holds++}`, register: (start: number, duration: number) => { for (const route of routes) insertTimed((route as any).ramps, { start, duration, to: 0 }); r.cache.clear(); } };
        };
        /** Motion: let go of every hold at `bp` (the material relaxes back to the free rope). */
        api.free = (bp: number, target?: any) => {
          // A hold is named by the base pair it first gripped, or by where its latest slide took it; `target` picks one
          // hold among several at that position (the handle / point / spec it was given).
          const same = (a: any, b: any) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && ((a.id !== undefined && a.id === b.id) || (a.of !== undefined && a.of === b.of) || (a.dna !== undefined && a.dna === b.dna) || JSON.stringify(a) === JSON.stringify(b)));
          const param = paramOf(bp), pins = r.pins.filter(pin => (Math.abs(pin.param - param) < 1e-6 || Math.abs((pin.slides?.at(-1)?.to ?? NaN) - param) < 1e-6) && (target === undefined || same(pin.source, target)));
          if (!pins.length) throw new Error(`${el.id}.free(${bp}): nothing holds that base pair`);
          return { __molecularMotion: true, element: `${el.id}#free${holds++}`, register: (start: number, duration: number) => { for (const pin of pins) insertTimed(pin.ramps, { start, duration, to: 0 }); r.cache.clear(); } };
        };
        /** Motion: base pairs from..to are laid along a path: world points, or { of: handle, path: [[x,y,z] Å local] } that moves with it. */
        api.route = (from: number, to: number, path: any) => {
          let points: (t: number) => KVec3[];
          if (path && typeof path === 'object' && !Array.isArray(path) && path.along !== undefined) {
            // { along: rope, from, to (its base pairs), radius (Å), turns, phase (rad, 0 = +Y, π/2 = +Z of its rest frame) }
            const other = resolve(path.along);
            if (!isRope(other)) throw new Error(`${el.id}.route along must be a dynamic DNA or a filament riding one`);
            const a = other.rope ? other.rope.xOf(path.from ?? 0) : (path.from ?? 0) * RISE, b = other.rope ? other.rope.xOf(path.to ?? 0) : (path.to ?? 0) * RISE, radius = path.radius ?? 60, turns = path.turns ?? 0, phase = path.phase ?? Math.PI / 2, m = Math.max(4, Math.min(96, Math.round(Math.abs(b - a) / 20) + 2 + Math.round(Math.abs(turns) * 12)));
            points = t => {
              const out: KVec3[] = [];
              for (let k = 0; k < m; k++) {
                const u = k / (m - 1), x = a + (b - a) * u, phi = phase + 2 * Math.PI * turns * u, local: KVec3 = [x, radius * Math.cos(phi), radius * Math.sin(phi)];
                const f = ropeFrame(other, x * scale, t);
                out.push(kit.scale(kit.add(f.position, kit.qRotate(f.rotation, kit.scale(local, scale))), 1 / scale));
              }
              return out;
            };
          }
          else if (path && typeof path === 'object' && !Array.isArray(path) && path.wrap !== undefined) {
            // { wrap: handle, radius (Å), arc (rad, default π) }: the stretch hugs the protein on the side facing the strand.
            const owner = resolve(path.wrap), radius = path.radius ?? owner.radius * 0.8, arc = path.arc ?? Math.PI;
            const st0 = ropeAt(el, nowT()), mid = (paramOf(from) + paramOf(to)) / 2, n0 = r.nodes;
            const P = ropeKit!.spline(st0.nodes, n0, mid), Tn = kit.normalize(kit.sub(ropeKit!.spline(st0.nodes, n0, mid + 0.5), ropeKit!.spline(st0.nodes, n0, mid - 0.5)), [1, 0, 0]);
            const q = rendered(owner, nowT()), c = kit.scale(q.position, 1 / scale);
            let D = kit.sub(P, c); D = kit.normalize(kit.sub(D, kit.scale(Tn, kit.dot(D, Tn))), kit.perpendicular(Tn));
            const m = 12, inv = kit.qConj(q.rotation), local: KVec3[] = [];
            for (let k = 0; k < m; k++) {
              const th = Math.PI / 2 - arc / 2 + arc * k / (m - 1);
              const w = kit.add(c, kit.add(kit.scale(Tn, -radius * Math.cos(th)), kit.scale(D, radius * Math.sin(th))));
              local.push(kit.qRotate(inv, kit.scale(kit.sub(w, c), scale)));
            }
            points = t => { const qq = rendered(owner, t); return local.map(p => kit.scale(kit.add(qq.position, kit.qRotate(qq.rotation, p)), 1 / scale)); };
          }
          else if (Array.isArray(path)) { const pts = path.map((p: any, i: number) => kit.scale(vec(p, `${el.id}.route[${i}]`), 1 / scale)); points = () => pts; }
          else {
            if (path?.seat !== undefined && typeof path.seat !== 'boolean') throw new Error(`${el.id}.route seat must be a boolean`);
            const owner = resolve(path?.of), local = (path?.path ?? []).map((p: any, i: number) => kit.scale(vec(p, `${el.id}.route.path[${i}]`), scale));
            if (local.length < 2) throw new Error(`${el.id}.route needs at least 2 path points`);
            points = t => { const q = rendered(owner, t); return local.map((p: KVec3) => kit.scale(kit.add(q.position, kit.qRotate(q.rotation, p)), 1 / scale)); };
          }
          const ramps: { start: number; duration: number; to: number }[] = [];
          const route = { from: paramOf(from), to: paramOf(to), points, weight: (t: number) => rampWeight(0, ramps, t), ramps, ...(path?.seat === true ? { seat: true } : {}) } as RopeRouteState;
          r.routes.push(route);
          return { __molecularMotion: true, element: `${el.id}#route${holds++}`, register: (start: number, duration: number) => { insertTimed(ramps, { start, duration, to: 1 }); r.cache.clear(); } };
        };
        /** World point of the rope material at `position` (base pair, or fraction along a chromatin fibre) at time t. */
        api.pointAt = (position: number, t?: number) => { const x = r.xOf(position) * scale, f = ropeFrame(el, x, t ?? nowT()); return kit.add(f.position, kit.qRotate(f.rotation, [x, 0, 0])); };
        /** Solved centreline (world units) at time t, for diagnostics. */
        api.centerline = (t?: number) => Array.from(ropeAt(el, t ?? nowT()).nodes, v => v * scale);
      }
      if (el.kind === 'filament') {
        api.assemble = (to?: number) => api.progress({ assembled: to ?? el.filament!.spec.count });
        api.subunit = (index: number, t?: number) => worldSite(el, filamentSite(el, index, 0), t ?? nowT()).position;
      }
      return api;
    }

    // ---------------- element constructors ----------------
    const structureElement = (id: string, o: AnyRecord, thermal: AnyRecord | null | undefined = thermalFor(id, {}, o.thermal)) => {
      if (!o.asset) throw new Error(`structure(${id}) needs { asset }: the id publish_model returned for representation "atoms"`);
      const props: AnyRecord = { source: { asset: o.asset, ...(o.chains ? { chains: o.chains } : {}), ...(o.residues ? { residues: o.residues } : {}) },
        colorBy: o.colorBy ?? (o.color ? 'molecule' : 'chain'), valueJitter: o.valueJitter ?? 0.1, wiggle: o.wiggle ?? { amplitude: 0.35, frequency: 0.1, speed: 0.5 } };
      if (o.color) props.color = o.color; if (o.chainColors) props.chainColors = o.chainColors;
      if (thermal) props.thermal = thermal;
      const el = createElement(id, 'structure', props, o, o.radius ?? 35);
      (el as Element & { structureInfo?: { asset: string; chains?: string[] } }).structureInfo = { asset: o.asset, ...(o.chains ? { chains: o.chains } : {}) };
      return el;
    };
    const structure = (id: string, o: AnyRecord = {}) => structureElement(id, o).api;
    /**
     * One structure split into rigid domains by author residue ranges, all at the same pose and sharing one thermal
     * motion. `rest: true` adds `whole` (every atom outside the parts) as the core; otherwise the first part is the core.
     * Every other part is attached to the core, so it follows the core and can `hinge` relative to it.
     */
    const domains = (id: string, o: AnyRecord = {}) => {
      const { parts, rest, residues: topResidues, ...base } = o;
      const names = parts && typeof parts === 'object' && !Array.isArray(parts) ? Object.keys(parts) : [];
      if (!names.length || names.length > 16) throw new Error(`domains(${id}) needs parts: { name: { residues: [{ chain, from, to }], color? } } (1–16 parts)`);
      if (topResidues !== undefined) throw new Error(`domains(${id}) takes residues per part, not at the top level`);
      const ranges = (name: string): AnyRecord[] => {
        const part = parts[name], list = Array.isArray(part?.residues) ? part.residues : part?.residues ? [part.residues] : [];
        if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(name) || !list.length) throw new Error(`domains(${id}).parts.${name} needs residues: [{ chain, from, to }] (author numbering) and an identifier name`);
        return list;
      };
      const thermal = thermalFor(id, {}, base.thermal);
      const out: { whole?: MolecularHandle; parts: Record<string, MolecularHandle> } = { parts: {} };
      const created: Element[] = [];
      if (rest) {
        if (typeof s.atomsInfo !== 'function') throw new Error('domains rest needs s.atomsInfo');
        const info = s.atomsInfo(base.asset), scope: string[] = base.chains ?? info.chains.map((c: AnyRecord) => c.id);
        // Complement of the parts per chain, clipped to the chain's author numbering; chains without parts stay whole.
        const taken = new Map<string, [number, number][]>();
        for (const name of names) for (const r of ranges(name)) taken.set(r.chain, [...(taken.get(r.chain) ?? []), [r.from, r.to]]);
        const restResidues: AnyRecord[] = [], restChains: string[] = [];
        for (const chain of scope) {
          const cut = taken.get(chain);
          if (!cut) { restChains.push(chain); continue; }
          const range = info.chains.find((c: AnyRecord) => c.id === chain)?.residueRange;
          if (!range) throw new Error(`domains(${id}): chain ${chain} has no author residue numbers; republish the structure`);
          let next = range[0];
          for (const [from, to] of [...cut].sort((a, b) => a[0] - b[0])) { if (from > next && next <= range[1]) restResidues.push({ chain, from: next, to: Math.min(from - 1, range[1]) }); next = Math.max(next, to + 1); }
          if (next <= range[1]) restResidues.push({ chain, from: next, to: range[1] });
          if (restResidues.some(r => r.chain === chain)) restChains.push(chain);
        }
        if (!restChains.length) throw new Error(`domains(${id}): the parts cover every residue; drop rest`);
        const el = structureElement(`${id}-rest`, { ...base, chains: restChains, ...(restResidues.length ? { residues: restResidues } : {}) }, thermal);
        created.push(el); out.whole = el.api;
      }
      for (const name of names) {
        const color = parts[name].color;
        const list = ranges(name), outside = base.chains ? list.find(r => !base.chains.includes(r.chain)) : undefined;
        if (outside) throw new Error(`domains(${id}).parts.${name}: chain ${outside.chain} is not in chains`);
        // A part is exactly its residue ranges (no chains list, so unnamed chains never come along whole).
        const { chains: _chains, ...partBase } = base;
        const el = structureElement(`${id}-${name}`, { ...partBase, residues: list, ...(color ? { color, colorBy: 'molecule' } : {}) }, created.length ? null : thermal);
        created.push(el); out.parts[name] = el.api;
      }
      const core = created[0];
      // Parts ride the core and share its rendered jitter as one rigid body, so hinge pivots stay together.
      for (const el of created.slice(1)) { el.jitterOf = core; addSegment(el, { start: nowT(), duration: 0, frame: core, attach: core, make: from => () => from }); }
      return out;
    };
    const blob = (id: string, o: AnyRecord = {}) => {
      const params = generatorParams('blob', o);
      // Default seeds come from a small bank of shape variants, so loops of anonymous blobs share geometry.
      const props: AnyRecord = { source: generator('blob', { seed: 1 + hashId(id) % BLOB_VARIANTS, ...params }), colorBy: 'molecule', valueJitter: 0, wiggle: o.wiggle ?? { amplitude: 0.3, frequency: 0.1, speed: 0.5 } };
      const thermal = thermalFor(id, {}, o.thermal); if (thermal) props.thermal = thermal;
      // Collision radius mirrors the generator's precedence: radii, then atoms, then radius.
      const radius = (Array.isArray(o.radii) ? Math.max(...o.radii) : o.atoms ? Math.cbrt(3 * o.atoms * 17.2 / (4 * Math.PI)) : o.radius ?? 25) * 1.15;
      return createElement(id, 'blob', props, o, radius).api;
    };
    // DNA synthesis / resection fronts: nucleotides in flight (the generator's FILL_SPAN) and the engine's easings.
    const FILL_SPAN = 3;
    const EASES: Record<string, (u: number) => number> = { linear: u => u, smooth: kit.smooth, in: u => u * u, out: u => 1 - (1 - u) ** 2, smoother: kit.smoother,
      rushInto: u => 2 * kit.smoother(u / 2), rushFrom: u => 2 * kit.smoother(u / 2 + 0.5) - 1, overshoot: u => u <= 0 ? 0 : 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2 };
    /** Progress actions awaiting st.play, which reports their start and timing. */
    const progressLog = new Map<any, (start: number, timing: { duration: number; ease?: string }) => void>();
    const dna = (id: string, o: AnyRecord = {}) => {
      const params = generatorParams('dna', o);
      const topology = params.topology ?? 'duplex';
      const rope = params.representation === 'rope';
      // Mirror the generator's default path so anchors match the geometry.
      let count = params.basePairs ?? (params.length !== undefined ? Math.floor(params.length / RISE) + 1 : undefined);
      let points: KVec3[] | undefined = params.path?.map((p: any, i: number) => vec(p, `${id}.path[${i}]`));
      const mode = params.curve ?? 'catmull-rom';
      if (topology === 'duplex') {
        if (count === undefined) count = points ? Math.max(1, Math.floor(kit.polyline(points, mode).length / RISE) + 1) : 24;
        if (!points) points = [[-(count - 1) * RISE / 2, 0, 0], [(count - 1) * RISE / 2, 0, 0]];
      }
      const keys: string[] = [], fills: { key: string; start: number; step: number; M: number; trim?: boolean }[] = [];
      for (const seg of params.segments ?? []) {
        if (seg.state === 'open') keys.push(seg.progress ?? 'opening');
        const dyn = seg.state === 'single' ? seg.fill ?? seg.trim : undefined;
        if (!dyn) continue;
        // Mirrors the generator: the removed strand changes from its 5' end unless `from` says otherwise.
        const key = dyn.progress ?? (seg.fill ? 'synthesis' : 'resection'), a = Math.max(0, seg.from), b = Math.min((count ?? 1) - 1, seg.to);
        const fromStart = (dyn.from ?? ((seg.keep ?? 1) === 1 ? 'end' : 'start')) === 'start';
        keys.push(key); if (a <= b) fills.push({ key, start: fromStart ? a : b, step: fromStart ? 1 : -1, M: b - a + 1, ...(seg.fill ? {} : { trim: true }) });
      }
      if (params.invasion) keys.push('invasion');
      const invFill = params.invasion?.fill;
      if (invFill) {
        const N = count ?? 1, from = Math.max(0, Math.min(N - 1, params.invasion.from)), to = Math.max(from, Math.min(N - 1, params.invasion.to)), L = Math.min(to - from + 1, invFill.basePairs ?? 1), key = invFill.progress ?? 'synthesis';
        keys.push(key); fills.push({ key, start: to - L + 1, step: 1, M: L });
      }
      const progress: Record<string, number> = {};
      for (const k of keys) progress[k] = o.progress?.[k] ?? 0;
      if (o.dynamic) return dynamicDna(id, o, params, keys, fills, progress, count ?? 0, points ?? [[-500, 0, 0], [500, 0, 0]], mode);
      const props: AnyRecord = { source: generator('dna', { seed: hashId(id) % 100000, ...params }), colorBy: 'molecule', valueJitter: 0, wiggle: o.wiggle ?? { amplitude: rope ? 0.8 : 0.4, frequency: 0.12, speed: 0.6 } };
      if (keys.length) props.progress = progress;
      const thermal = thermalFor(id, { rotation: 0.15 }, o.thermal); if (thermal) props.thermal = thermal;
      const el = createElement(id, 'dna', props, o, 10, topology === 'duplex' ? { dna: { points: points!, mode, count: count!, phase: params.phase ?? 0, up: params.up, fills, log: [] } } : {});
      if (topology === 'duplex') el.clearance = () => {
        const f = dnaFrames(el), out: { center: KVec3; radius: number }[] = [], step = Math.max(1, Math.round(30 / RISE)), p = evaluate(el, nowT());
        for (let k = 0; k < count!; k += step) out.push({ center: kit.add(p.position, kit.qRotate(p.rotation, kit.scale([f.position[3 * k], f.position[3 * k + 1], f.position[3 * k + 2]], scale))), radius: 16 * scale });
        return out;
      };
      else {
        // Junction arms / chromatin fibre: spheres along the arms or the fibre axis (Å, element-local).
        const local: { center: KVec3; radius: number }[] = [];
        if (topology === 'junction') {
          const j = params.junction ?? { arms: [] }, c: KVec3 = j.center ?? [0, 0, 0], gap = j.gap ?? 12;
          local.push({ center: c, radius: gap + 12 });
          for (const arm of j.arms ?? []) { const d = kit.normalize(vec(arm.direction, 'junction arm direction')); for (let k = 0; k < arm.basePairs; k += 9) local.push({ center: kit.add(c, kit.scale(d, gap + k * RISE)), radius: 16 }); }
        } else {
          const ch2 = params.chromatin ?? {}, n = ch2.nucleosomes ?? 6, linker = (ch2.linker ?? 40) * RISE, arrangement = ch2.arrangement ?? 'zigzag';
          const spacing = ch2.spacing ?? (arrangement === 'string' ? 70 + linker * 0.55 : arrangement === 'zigzag' ? 40 + linker * 0.35 : 110 / 6);
          const axis = points ?? [[-spacing * n / 2, 0, 0], [spacing * n / 2, 0, 0]] as KVec3[];
          const curve = kit.polyline(axis, 'catmull-rom'), radius = arrangement === 'solenoid' ? 125 : 105;
          for (let sArc = 0; sArc <= curve.length + 1e-6; sArc += 50) { const P = [0, 0, 0], T = [0, 0, 0]; kit.pointAt(curve, sArc, P, T); local.push({ center: P as KVec3, radius }); }
        }
        el.clearance = () => { const p = evaluate(el, nowT()); return local.map(c => ({ center: kit.add(p.position, kit.qRotate(p.rotation, kit.scale(c.center, scale))), radius: c.radius * scale })); };
      }
      return el.api;
    };
    /**
     * Flexible four-way junction: four dynamic duplex arms whose inner ends are held at the junction centre (which
     * follows `holder` if given) along their arm directions. Each arm writhes and can be held, routed or slid like
     * any dynamic DNA. Returns { arms: [handle ×4], center(t) }. Strands are drawn per arm (the exchange at the
     * crossing is implied by the meeting ends).
     */
    const junctionArms = (id: string, o: AnyRecord = {}) => {
      const dirs: KVec3[] = (o.directions ?? [[1, 0.55, 0], [-0.55, 1, 0], [-1, -0.55, 0], [0.55, -1, 0]]).map((d: any, i: number) => kit.normalize(vec(d, `${id}.directions[${i}]`), [1, 0, 0]));
      if (dirs.length !== 4) throw new Error(`junctionArms(${id}) needs 4 directions`);
      const center: KVec3 = o.center ? vec(o.center, `${id}.center`) : [0, 0, 0], bp = o.basePairs ?? 80, gap = o.gap ?? 11;
      const holder = o.holder !== undefined ? resolve(o.holder) : undefined;
      const arms = dirs.map((d, k) => {
        const start = kit.add(kit.scale(center, 1 / scale), kit.scale(d, gap)), end = kit.add(start, kit.scale(d, (bp - 1) * RISE));
        const inner = holder ? { of: holder, site: { position: kit.scale(d, gap) } } : kit.scale(start, scale);
        return dna(`${id}-${k}`, { basePairs: bp, path: [start, end], colors: o.colors, phase: (o.phase ?? 0) + 90 * k,
          dynamic: { ...(o.dynamic ?? {}), holds: [{ basePair: 0, target: inner, tangent: false }, ...((o.dynamic?.holds ?? []).filter((h: AnyRecord) => h.arm === k).map(({ arm: _a, ...h }: AnyRecord) => h))] } });
      });
      return { arms, center: (t?: number) => holder ? evaluate(holder, t ?? nowT()).position : center };
    };
    /**
     * Dynamic duplex: atoms built once along a straight rest axis (local +X from bp 0); the engine bends them
     * onto the rope solved per frame. `path` is the target shape (Å, element frame) the rope relaxes toward;
     * `dynamic: { flexibility: 'duplex' | 'single', step, stiffness, iterations, writhe, holds, avoid }`.
     */
    const dynamicDna = (id: string, o: AnyRecord, params: AnyRecord, keys: string[], fills: { key: string; start: number; step: number; M: number; trim?: boolean }[], progress: Record<string, number>, N: number, points: KVec3[], mode: 'catmull-rom' | 'polyline') => {
      if (!ropeKit) throw new Error('dynamic DNA needs the rope kit');
      const fibre = params.topology === 'chromatin';
      if (!fibre && (params.topology ?? 'duplex') !== 'duplex') throw new Error(`dna(${id}) dynamic supports duplex and chromatin topology`);
      if (params.invasion) throw new Error(`dna(${id}) dynamic does not support invasion yet`);
      const dyn: AnyRecord = o.dynamic === true ? {} : o.dynamic;
      const single = dyn.flexibility === 'single';
      // Chromatin: the rope is the fibre axis (nucleosome spacing as in the generator's layout).
      const ch2 = params.chromatin ?? {}, nNuc = ch2.nucleosomes ?? 6, linkerA = (ch2.linker ?? 40) * RISE, arr = ch2.arrangement ?? 'zigzag';
      const fibreSpacing = ch2.spacing ?? (arr === 'string' ? 70 + linkerA * 0.55 : arr === 'zigzag' ? 40 + linkerA * 0.35 : 110 / 6);
      const L = fibre ? fibreSpacing * nNuc : Math.max(RISE, (N - 1) * RISE);
      // Node spacing divides the molecule exactly, so both ends sit on nodes (end holds are never split).
      const target = fibre ? (dyn.spacing ?? Math.min(45, fibreSpacing / 2)) : (dyn.step ?? (single ? 3 : 8)) * RISE, nodes = Math.max(2, Math.round(L / target) + 1), spacing = L / (nodes - 1);
      const xOf = (v: number) => fibre ? v * L : v * RISE;
      if (!(nodes >= 2 && nodes <= 512)) throw new Error(`dna(${id}) dynamic: ${nodes} rope nodes (2–512); raise dynamic.step`);
      const axis: number[] = []; for (let i = 0; i < nodes; i++) axis.push(i * spacing, 0, 0);
      // Target shape: the authored path sampled at the material coordinates (extended straight past its end).
      const curve = kit.polyline(points, mode), rest = new Float64Array(3 * nodes), P = [0, 0, 0], T = [0, 0, 0];
      for (let i = 0; i < nodes; i++) {
        const sArc = i * spacing; kit.pointAt(curve, Math.min(sArc, curve.length), P, T);
        const over = Math.max(0, sArc - curve.length);
        for (let c = 0; c < 3; c++) rest[3 * i + c] = P[c] + T[c] * over;
      }
      const wavelength = dyn.writhe?.wavelength ?? Math.min(L, fibre ? 4 * fibreSpacing : single ? 260 : 800);
      const writhe = dyn.writhe === false ? undefined : { amplitude: dyn.writhe?.amplitude ?? (fibre ? 0.12 : single ? 0.1 : 0.05) * wavelength, wavelength, period: dyn.writhe?.period ?? (single ? 3 : 5), modes: dyn.writhe?.modes ?? 4, seed: hashId(id) % 100000 };
      const spec: RopeSpec = { count: nodes, spacing, rest, stiffness: dyn.stiffness ?? (fibre ? 0.35 : single ? 0.2 : 0.7), iterations: dyn.iterations ?? 48, ...(writhe ? { writhe } : {}) };
      const genParams: AnyRecord = { ...params, path: [[0, 0, 0], [L, 0, 0]] }; delete genParams.curve;
      const position = o.position === undefined ? [0, 0, 0] as KVec3 : vec(o.position, `${id}.position`), rotation = euler(o.rotation);
      const baseQ = kit.qFromEuler(rotation), initial: number[] = [];
      for (let i = 0; i < nodes; i++) { const p = kit.add(kit.scale(position, 1 / scale), kit.qRotate(baseQ, [rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]])); initial.push(p[0], p[1], p[2]); }
      const props: AnyRecord = { source: generator('dna', { seed: hashId(id) % 100000, ...genParams }), colorBy: 'molecule', valueJitter: 0, wiggle: o.wiggle ?? { amplitude: 0.4, frequency: 0.12, speed: 0.6 }, axis, centerline: initial, warpRigid: 'group' };
      if (keys.length) props.progress = progress;
      const ropeState: RopeState = { spec, axis, restQ: ropeKit.restFrames(axis, nodes), nodes, spacing, xOf, pins: [], routes: [], avoid: [], stretches: [], cache: new Map() };
      const el = createElement(id, 'dna', props, { ...o, position: undefined, rotation: undefined }, fibre ? 60 : 10,
        fibre ? { rope: ropeState } : { dna: { points: [[0, 0, 0], [L, 0, 0]], mode: 'polyline', count: N, phase: params.phase ?? 0, up: params.up, fills, log: [] }, rope: ropeState });
      el.base = { position, rotation: baseQ }; el.euler = rotation;
      for (const h of dyn.holds ?? []) {
        const tgt = ropeTarget(h.target, `${id}.dynamic.holds`);
        // A point target farther from that material's rest position than twice the whole molecule can only tear it
        // apart: almost always Å given where world units (nm) are meant.
        if (Array.isArray(h.target)) {
          const k = Math.max(0, Math.min(nodes - 1, Math.round(xOf(h.basePair ?? h.at ?? 0) / spacing))), here: KVec3 = [initial[3 * k], initial[3 * k + 1], initial[3 * k + 2]], to = tgt.target(0);
          const far = kit.distance(here, to);
          if (far > 2 * L + 500) throw new Error(`${id}.dynamic.holds: target [${h.target.join(', ')}] is ${(far * scale).toFixed(0)} nm from where ${h.basePair !== undefined ? `base pair ${h.basePair}` : 'that point'} rests, more than twice the molecule's length (${(L * scale).toFixed(0)} nm) — hold targets are positions in world units (nm), while paths are in Å. Did you mean [${h.target.map((v: number) => +(v / 10).toFixed(2)).join(', ')}]?`);
        }
        // Held from the start; `free` ramps it to zero later.
        const pin: RopePinState = { param: xOf(h.basePair ?? h.at ?? 0) / spacing, target: tgt.target, tangent: h.tangent === false ? undefined : tgt.tangent, ramps: [], weight: () => 0, source: h.target };
        pin.weight = t => rampWeight(h.strength ?? 1, pin.ramps, t);
        ropeState.pins.push(pin);
      }
      for (const a of dyn.avoid ?? []) ropeState.avoid.push(resolve(a));
      // Single-strandedness per node over time, from the segments: static single stretches, resection (trimmed
      // ranks are single), synthesis (unfilled ranks are single) and opening bubbles. Fronts soften over one rank.
      if (!fibre) {
        const progressAt = (key: string, t: number) => {
          let v = progress[key] ?? 0;
          for (const e of el.dna!.log) { if (e.start > t) break; if (key in e.to) v += (e.to[key] - v) * Math.min(1, (EASES[e.ease] ?? EASES.smooth)(e.duration > 0 ? Math.max(0, Math.min(1, (t - e.start) / e.duration)) : 1)); }
          return v;
        };
        const segs = (params.segments ?? []) as AnyRecord[];
        ropeState.segments = segs;
        const strandState = (t: number) => {
          // Resolved exactly as the generator resolves segments (dna.ts addDuplex): in order, later segments
          // override earlier ones per base pair; each fill / trim segment ranks its own range.
          const single = new Float64Array(N), open = new Float64Array(N);
          for (const sg of segs) {
            const a = Math.max(0, sg.from ?? 0), b = Math.min(N - 1, sg.to ?? N - 1);
            if (a > b) continue;
            if (sg.state === 'paired') { for (let k = a; k <= b; k++) { single[k] = 0; open[k] = 0; } continue; }
            if (sg.state === 'open') { const p = Math.max(0, Math.min(1, progressAt(sg.progress ?? 'opening', t))); for (let k = a; k <= b; k++) open[k] = p; continue; }
            if (sg.state !== 'single') continue;
            const dyn2 = sg.fill ?? sg.trim, trim = !sg.fill;
            if (!dyn2) { for (let k = a; k <= b; k++) single[k] = 1; continue; }
            const g = (sg.keep ?? 1) === 1 ? 1 : 0, fromStart = (dyn2.from ?? (g ? 'end' : 'start')) === 'start', M = b - a + 1;
            const done = Math.max(0, Math.min(1, progressAt(dyn2.progress ?? (trim ? 'resection' : 'synthesis'), t))) * M;
            for (let k = a; k <= b; k++) {
              const reached = Math.max(0, Math.min(1, done - (fromStart ? k - a : b - k)));
              single[k] = trim ? reached : 1 - reached;
            }
          }
          return { single, open };
        };
        const perNode = (perBp: Float64Array) => {
          let any = false; const out = new Float64Array(nodes);
          for (let i = 0; i < nodes; i++) { const k = Math.max(0, Math.min(N - 1, Math.round(i * spacing / RISE))); out[i] = perBp[k]; if (out[i] > 0) any = true; }
          return any ? out : undefined;
        };
        // A dynamic DNA declared single-stranded throughout already has ssDNA flexibility everywhere.
        if (!single && segs.some(sg => sg.state === 'single' || sg.state === 'open')) ropeState.flexAt = (t: number) => { const { single, open } = strandState(t); return perNode(Float64Array.from(single, (v, k) => Math.max(v, open[k]))); };
        if (segs.some(sg => sg.state === 'single')) ropeState.singleAt = (t: number) => perNode(strandState(t).single);
      }
      el.clearance = () => {
        const st = ropeAt(el, nowT()), out: { center: KVec3; radius: number }[] = [], every = Math.max(1, Math.round(30 / spacing));
        for (let i = 0; i < nodes; i += every) out.push({ center: [st.nodes[3 * i] * scale, st.nodes[3 * i + 1] * scale, st.nodes[3 * i + 2] * scale], radius: (fibre ? 90 : single ? 10 : 16) * scale });
        return out;
      };
      ensureBound(el);
      return el.api;
    };
    const chromatin = (id: string, o: AnyRecord = {}) => {
      const { nucleosomes, linker, wrap, arrangement, spacing, superhelixRadius, pitch, coreRadii, ...rest } = o;
      return dna(id, { ...rest, topology: 'chromatin', chromatin: strip({ nucleosomes, linker, wrap, arrangement, spacing, superhelixRadius, pitch, coreRadii }, []) });
    };
    const filament = (id: string, o: AnyRecord = {}) => {
      const host = o.on !== undefined ? resolve(o.on) : undefined;
      if (host) {
        if (!host.rope) throw new Error(`filament(${id}) on: must be a dynamic DNA handle`);
        if (o.from === undefined || o.to === undefined) throw new Error(`filament(${id}) on a rope needs { from, to } base pairs`);
        // The helix axis lies on the host's rest axis (local +X, bp k at k·3.38 Å); the rope bends both together.
        o = { ...o, axis: [[o.from * RISE, 0, 0], [o.to * RISE + 1e-3, 0, 0]] };
      }
      const { on: _on, from: _from, to: _to, ...rest } = o; o = rest;
      const params = generatorParams('filament', o);
      const count = params.count ?? 24, rise = params.rise ?? 25;
      const subunitRadius = o.subunitRadius ?? params.subunit?.blob?.radius ?? 22;
      const axis = params.axis?.map((p: any, i: number) => vec(p, `${id}.axis[${i}]`)) ?? [[-rise * (count - 1) / 2, 0, 0], [rise * (count - 1) / 2 + 1e-3, 0, 0]];
      const spec = { axis, curve: params.curve, count, rise, twist: params.twist ?? 60, radius: params.radius ?? 30, subunitRotation: params.subunitRotation, phase: params.phase };
      let props: AnyRecord;
      if (o.instanced) {
        // Long static track: one centred subunit drawn at every helical pose (same placement as the assembly).
        if (!(Number.isInteger(count) && count >= 1 && count <= 20000)) throw new Error(`filament(${id}) instanced count must be 1–20000`);
        if (o.assembled !== undefined || params.palette !== undefined) throw new Error(`filament(${id}) instanced is static and single-source: drop assembled/palette (tint an asset subunit with chainColors)`);
        // The subunit is validated by its generator; the helix options are checked here (no generator sees them).
        const unknown = Object.keys(params).find(k => !['subunit', 'count', 'rise', 'twist', 'radius', 'axis', 'curve', 'subunitRotation', 'phase', 'seed'].includes(k));
        if (unknown) throw new Error(`filament(${id}) instanced does not take "${unknown}"`);
        const range = (v: any, lo: number, hi: number, name: string) => { if (v !== undefined && !(typeof v === 'number' && v >= lo && v <= hi)) throw new Error(`filament(${id}).${name} must be a number in [${lo}, ${hi}]`); };
        range(params.rise, 0.5, 200, 'rise'); range(params.twist, -360, 360, 'twist'); range(params.radius, 0, 500, 'radius'); range(params.phase, -36000, 36000, 'phase');
        const finite = (v: any, lim: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
        if (params.curve !== undefined && params.curve !== 'catmull-rom' && params.curve !== 'polyline') throw new Error(`filament(${id}).curve must be 'catmull-rom' or 'polyline'`);
        if (params.axis !== undefined && !(Array.isArray(params.axis) && params.axis.length >= 2 && params.axis.length <= 512 && params.axis.every((q: any) => Array.isArray(q) && q.length === 3 && q.every((v: any) => finite(v, 1e6))))) throw new Error(`filament(${id}).axis must be 2–512 [x, y, z] points in Å`);
        if (params.subunitRotation !== undefined && !(Array.isArray(params.subunitRotation) && params.subunitRotation.length === 3 && params.subunitRotation.every((v: any) => finite(v, 3600)))) throw new Error(`filament(${id}).subunitRotation must be [x, y, z] degrees`);
        const transforms: number[] = [];
        for (const pose of kit.helicalPoses(spec as any)) transforms.push(pose.position[0] * scale, pose.position[1] * scale, pose.position[2] * scale, ...pose.rotation, 1);
        const sub: AnyRecord = { seed: params.seed ?? hashId(id) % 100000, ...(params.subunit ? { subunit: params.subunit } : {}) };
        if (o.chainColors) sub.chainColors = o.chainColors;
        if (o.color) sub.color = o.color;
        props = { source: generator('subunit', sub), colorBy: 'molecule', valueJitter: 0, instances: { transforms }, wiggle: o.wiggle ?? { amplitude: 0.25, frequency: 0.1, speed: 0.5 } };
      } else {
        props = { source: generator('helical-assembly', { seed: hashId(id) % 100000, ...params, radius: spec.radius }), colorBy: 'molecule', valueJitter: 0, progress: { assembled: o.assembled ?? count }, wiggle: o.wiggle ?? { amplitude: 0.3, frequency: 0.1, speed: 0.5 } };
      }
      // A bonded lattice moves as one body: instanced subunits get no independent rigid-body jitter.
      const thermal = host ? undefined : thermalFor(id, { rotation: 0.2 }, o.instanced ? o.thermal ?? false : o.thermal); if (thermal) props.thermal = thermal;
      if (host) {
        if (o.instanced) throw new Error(`filament(${id}) on a rope cannot be instanced`);
        props.axis = host.rope!.axis; props.centerline = Array.from(ropeAt(host, nowT()).nodes); props.warpRigid = 'subunit';
      }
      // An assembled filament is tinted by its palette: a single `color` becomes a one-entry palette.
      if (!o.instanced && o.color !== undefined && params.palette === undefined) props.source.params.palette = [o.color];
      const el = createElement(id, 'filament', props, host ? { ...o, position: undefined, rotation: undefined } : o, (spec.radius + subunitRadius) * 1.1, { filament: { spec, subunitRadius }, ...(host ? { rideOn: host } : {}) });
      if (host) ensureBound(el);
      el.clearance = () => {
        const p = evaluate(el, nowT()), curve = kit.polyline(axis, spec.curve ?? 'catmull-rom'), out: { center: KVec3; radius: number }[] = [];
        const r = spec.radius + subunitRadius, step = Math.max(r, 20);
        for (let sArc = 0; sArc <= curve.length + 1e-6; sArc += step) { const P = [0, 0, 0], T = [0, 0, 0]; kit.pointAt(curve, sArc, P, T); out.push({ center: kit.add(p.position, kit.qRotate(p.rotation, kit.scale(P as KVec3, scale))), radius: r * 1.1 * scale }); }
        return out;
      };
      return el.api;
    };
    const membrane = (id: string, o: AnyRecord = {}) => {
      const params = generatorParams('membrane', o);
      const shape = params.shape ?? 'sphere', R = params.radius ?? 400, size: number[] = params.size ?? [1200, 1200];
      const props: AnyRecord = { source: generator('membrane', { seed: hashId(id) % 100000, ...params }), colorBy: 'molecule', valueJitter: 0, wiggle: o.wiggle ?? { amplitude: 0.5, frequency: 0.05, speed: 0.4 } };
      // Large bodies do not drift; opt in with thermal.
      const thermal = thermalFor(id, { amplitude: 0.3, rotation: 0 }, o.thermal ?? false); if (thermal) props.thermal = thermal;
      const el = createElement(id, 'membrane', props, o, shape === 'sphere' ? R + 25 : Math.hypot(size[0], size[1]) / 2);
      // Crowd clearance: the shell (sphere) or a slab of spheres over the sheet, at most ~440 of them.
      el.clearance = () => {
        const p = evaluate(el, nowT()), out: { center: KVec3; radius: number }[] = [];
        // A membrane bounds a compartment: the crowd may fill either side, never the bilayer itself.
        if (shape === 'sphere') return [{ center: p.position, radius: R * scale, shell: ((params.thickness ?? 38) / 2 + 10) * scale }];
        const step = Math.max(60, Math.max(size[0], size[1]) / 20);
        for (let x = -size[0] / 2; x <= size[0] / 2 + 1e-6; x += step) for (let z = -size[1] / 2; z <= size[1] / 2 + 1e-6; z += step)
          out.push({ center: kit.add(p.position, kit.qRotate(p.rotation, kit.scale([x, 0, z], scale))), radius: step * 0.75 * scale });
        return out;
      };
      return el.api;
    };
    /**
     * Flexible connector (linker, stalk, tether) as a bead chain whose ends follow two endpoints every frame:
     * a handle, `{ of: handle, site }`, or a world point. It sags with its slack and undulates gently.
     */
    const tether = (id: string, o: AnyRecord = {}) => {
      const endpoint = (spec: any, label: string) => {
        if (Array.isArray(spec)) { const p = vec(spec, `${id}.${label}`); return () => p; }
        const el = resolve(spec && typeof spec === 'object' && spec.of ? spec.of : spec), site = spec && typeof spec === 'object' && spec.of && spec.site !== undefined ? siteOf(el, spec.site) : undefined;
        // The rendered transform: choreography pose plus the engine's thermal jitter (Euler offset, then translation).
        return (t: number) => { const r = rendered(el, t); return kit.add(r.position, kit.qRotate(r.rotation, site ? site.position : [0, 0, 0])); };
      };
      if (o.from === undefined || o.to === undefined) throw new Error(`tether(${id}) needs { from, to }: handles, { of: handle, site } or world points`);
      const from = endpoint(o.from, 'from'), to = endpoint(o.to, 'to');
      const beadRadius = o.radius ?? 4;
      const rest = kit.distance(from(nowT()), to(nowT())) / scale, lengthA = o.length ?? rest * 1.25, length = lengthA * scale;
      // Default bead count keeps neighbouring beads touching along the slack length: a continuous chain.
      const beads = o.beads ?? Math.max(8, Math.min(400, Math.round(lengthA / (1.1 * beadRadius))));
      if (!(Number.isInteger(beads) && beads >= 2 && beads <= 400)) throw new Error(`tether(${id}) beads must be an integer in [2, 400]`);
      const h = hashId(id), sway = [Math.sin(h), Math.cos(h * 1.7), Math.sin(h * 2.3)] as KVec3;
      const quats = Array.from({ length: beads }, (_, i) => kit.qFromEuler([(h % 97 + i * 1.3) % 6.28, (i * 2.1) % 6.28, (h % 13 + i * 0.7) % 6.28]));
      const seeds = Array.from({ length: beads }, (_, i) => (h + i * 7919) % 100000);
      const pose = (t: number): number[] => {
        const a = from(t), b = to(t), ab = kit.sub(b, a), d = Math.max(1e-6, kit.distance(a, b));
        // Sag of a parabola with the remaining slack (arc ≈ d + 8h²/3d), on a slowly turning side.
        const sag = d < length ? Math.sqrt(3 * d * (length - d) / 8) : 0;
        const axis = kit.scale(ab, 1 / d), turn = 0.35 * Math.sin(0.4 * t + h);
        let side = kit.normalize(kit.sub(sway, kit.scale(axis, kit.dot(sway, axis))), [0, 1, 0]);
        side = kit.qRotate(kit.qAxisAngle(axis, turn), side);
        const c = kit.add(kit.scale(kit.add(a, b), 0.5), kit.scale(side, 2 * sag)), out: number[] = [];
        for (let i = 0; i < beads; i++) {
          // Undulation varies smoothly along the chain (a few standing bends), so the chain stays continuous.
          const u = i / (beads - 1), w = Math.sin(Math.PI * u) * (0.18 * sag + 0.6 * beadRadius * scale);
          const p = [0, 1, 2].map(k => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * c[k] + u * u * b[k]
            + w * (0.65 * Math.sin((0.9 + 0.2 * k) * t + h + k) * Math.sin(Math.PI * u * (1 + k)) + 0.35 * Math.sin((1.7 + 0.3 * k) * t + 2 * h + k) * Math.sin(Math.PI * u * (2 + k))));
          out.push(p[0], p[1], p[2], ...quats[i], 1);
        }
        return out;
      };
      // Residue-sized beads (< 6 Å) are a small inline atom cluster; larger ones are blobs.
      const r = beadRadius * 0.45, source = beadRadius < 6 ? { atoms: [[r, r, r, 0], [-r, -r, r, 1], [-r, r, -r, 0], [r, -r, -r, 2], [0, 0, 0, 0]] }
        : generator('blob', { radius: beadRadius, seed: 1 + h % BLOB_VARIANTS, domains: 1, lumpiness: 0.25, elongation: 1, lods: false });
      const props: AnyRecord = { source, colorBy: 'molecule', valueJitter: 0.1, ...(o.color ? { color: o.color } : {}), instances: { transforms: pose(nowT()), seeds } };
      const el = createElement(id, 'tether', props, { ...o, position: [0, 0, 0], rotation: [0, 0, 0] }, beadRadius);
      if (typeof s.bind !== 'function' || !s.time) throw new Error('st.tether needs s.bind and s.time');
      s.bind(el.handle, [s.time], (t: number) => ({ instances: { transforms: pose(t), seeds } }));
      return el.api;
    };
    // Instance translations are element-local world units (the engine scales only atom geometry); placement is in Å.
    const toWorldInstances = (t: number[]) => t.map((v, i) => i % 8 < 3 ? v * scale : v);
    let crowdCalls = 0;
    const crowd = (o: StageCrowdOptions = {}) => {
      crowdDone = true;
      const call = crowdCalls++;
      const cfg = { ...(typeof options.crowd === 'object' ? options.crowd : {}), ...o };
      const species = cfg.species ?? DEFAULT_SPECIES, palette = cfg.palette ?? DEFAULT_CROWD_PALETTE, crowdSeed = cfg.seed ?? seed;
      const density = Math.max(0, Math.min(0.45, cfg.density ?? 0.12));
      // Fit the crowd box around everything on stage (world units), unless given.
      const clear: { center: KVec3; radius: number; shell?: number }[] = [];
      for (const el of elements) for (const c of el.clearance()) clear.push(c);
      const solid = clear.filter(c => c.shell === undefined);
      let center: KVec3 = cfg.center ?? [0, 0, 0], half: KVec3 = cfg.volume ?? [24, 14, 14];
      // Compartment membranes do not size the crowd: it fits around the molecules on stage.
      if (!cfg.volume && solid.length) {
        const lo: KVec3 = [Infinity, Infinity, Infinity], hi: KVec3 = [-Infinity, -Infinity, -Infinity];
        for (const c of solid) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c.center[k] - c.radius); hi[k] = Math.max(hi[k], c.center[k] + c.radius); }
        if (!cfg.center) center = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
        // A deep, generous box: the background should read as a crowded cell, not a few floating props.
        half = [Math.max(40, (hi[0] - lo[0]) / 2 + 30), Math.max(26, (hi[1] - lo[1]) / 2 + 22), Math.max(40, (hi[2] - lo[2]) / 2 + 40)];
      }
      const margin = (cfg.clearance ?? 25) * scale;
      // A membrane enclosing the crowd's centre keeps only its bilayer clear; a vesicle outside it stays solid.
      const clearLocal = clear.map(c => c.shell !== undefined && kit.distance(c.center, center) < c.radius
        ? { center: kit.scale(kit.sub(c.center, center), 1 / scale), radius: c.radius / scale, shell: (c.shell + margin) / scale }
        : { center: kit.scale(kit.sub(c.center, center), 1 / scale), radius: (c.radius + (c.shell ?? 0) + margin) / scale });
      const totalWeight = species.reduce((sum, sp) => sum + (sp.weight ?? 1), 0) || 1;
      const handles: MolecularHandle[] = [];
      species.forEach((sp, i) => {
        const id = call ? `crowd-${call}-${i}` : `crowd-${i}`;
        const size = sp.size ?? 28, radius = sp.asset ? (sp.radius ?? 35) : size * (CROWD_EXTENT[sp.shape ?? 'globular'] ?? 1.3);
        const behind = cfg.behind;
        const placed = kit.placeCrowd({ halfExtents: kit.scale(half, 1 / scale), instanceRadius: radius, density: Math.min(0.45, density * (sp.weight ?? 1) / totalWeight * (behind !== undefined ? 2 : 1)), clear: clearLocal, seed: crowdSeed * 31 + i, maxCount: cfg.maxPerSpecies ?? 1500, falloff: cfg.falloff ?? 0.45 });
        if (behind !== undefined && options.camera) {
          // Depth toward the eye of the stage camera (engine convention: yaw about +Y, then pitch).
          const yaw = options.camera.yaw ?? 0.5, pitch = options.camera.pitch ?? 0.2, eye: KVec3 = [Math.cos(pitch) * Math.sin(yaw), -Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
          const target = options.camera.target ? cameraTarget(options.camera.target) : [0, 0, 0] as KVec3, keepT: number[] = [], keepS: number[] = [];
          for (let k = 0; k < placed.count; k++) {
            const w = kit.add(center, kit.scale(placed.transforms.slice(8 * k, 8 * k + 3) as KVec3, scale));
            if (kit.dot(kit.sub(w, target), eye) > -(behind + radius) * scale) continue;
            keepT.push(...placed.transforms.slice(8 * k, 8 * k + 8)); keepS.push(placed.seeds[k]);
          }
          placed.transforms = keepT; placed.seeds = keepS; placed.count = keepS.length;
        }
        if (!placed.count) return;
        const color = sp.color ?? palette[i % palette.length];
        const source = sp.asset ? { asset: sp.asset, ...(sp.chains ? { chains: sp.chains } : {}) } : generator('crowd-species', { shape: sp.shape ?? 'globular', size, seed: crowdSeed * 131 + i, color });
        // clearView: instances in the live camera's sightline to its target fade away, for any camera path.
        const props: AnyRecord = { source, colorBy: 'molecule', valueJitter: sp.asset ? 0.1 : 0, clearView: true, recede: Math.max(0, Math.min(1, cfg.recede ?? 0.5)), instances: { transforms: toWorldInstances(placed.transforms), seeds: placed.seeds } };
        if (sp.asset) props.color = color;
        const thermal = thermalFor(id, { amplitude: 3, rotation: 2.5 }); if (thermal) props.thermal = thermal;
        handles.push(createElement(id, 'crowd', props, { position: center }, radius, { clearance: () => [] }).api);
      });
      return handles;
    };

    // ---------------- labels ----------------
    // One stage label at a time: each is a constant-size screen caption attached beside its referent. A new label
    // starts only after the previous one has faded out, so stage labels never overlap. Opacity is a pure function
    // of time (a binding), so fades never stretch or split the choreography.
    const LABEL_FADE = 0.4, LABEL_SIDES: Record<string, [number, number]> = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
    const labels: { requested: number; hold: number; start: number; end: number }[] = [];
    const layoutLabels = () => {
      let previous: { start: number; end: number; hold: number } | undefined;
      for (const l of labels) {
        // While the previous label is still up, this one waits one fade (and at least a fade after the previous began).
        const previousEnd = previous ? previous.start + LABEL_FADE + previous.hold : -Infinity;
        l.start = previous && previousEnd > l.requested - LABEL_FADE ? Math.max(l.requested, previous.start + LABEL_FADE) + LABEL_FADE : l.requested;
        l.end = l.start + LABEL_FADE + l.hold;
        if (previous && previous.end > l.start - LABEL_FADE) previous.end = Math.max(previous.start + LABEL_FADE, l.start - LABEL_FADE);
        previous = l;
      }
    };
    let labelCount = 0;
    const label = (text: string, o: AnyRecord = {}) => {
      if (typeof text !== 'string' || !text.trim() || text.length > 48) throw new Error('st.label(text, { for }) needs a few words (1–48 characters)');
      const side = o.side ?? 'up';
      if (!LABEL_SIDES[side]) throw new Error(`st.label side must be one of ${Object.keys(LABEL_SIDES).join(', ')}`);
      // A stage element, or any engine handle (e.g. a molecule carried in with s.previous.get).
      const stageTarget = o.for !== undefined && o.for && typeof o.for === 'object' && typeof o.for.id === 'string' ? byId.get(o.for.id) : typeof o.for === 'string' ? byId.get(o.for) : undefined;
      const engineTarget = stageTarget ? stageTarget.handle : o.for && typeof o.for === 'object' ? (o.for.element ?? o.for) : undefined;
      if (o.for !== undefined && !engineTarget) throw new Error('st.label { for } must be a molecular handle or a scene element handle');
      const target = stageTarget ?? (engineTarget ? { handle: engineTarget, radius: o.radius ?? 30 } : undefined);
      if (typeof s.text !== 'function' || typeof s.bind !== 'function' || !s.time) throw new Error('st.label needs s.text, s.bind and s.time');
      // Labels are one at a time, in time order wherever they are authored: insert by requested time, then lay all
      // of them out again (each shortened to end a fade before the next, or pushed later if it cannot be).
      const t0 = nowT();
      const entry = { requested: t0, hold: o.hold ?? 3, start: t0, end: t0 + LABEL_FADE + (o.hold ?? 3) };
      let at = labels.length; while (at > 0 && labels[at - 1].requested > t0) at--;
      labels.splice(at, 0, entry);
      layoutLabels();
      const id = o.id ?? `label-${++labelCount}`;
      // World billboard drawn over the molecules, sized for the framing the stage knows (≈ 3% of the visible height),
      // else for its referent; it rides beside the referent through an engine attachment.
      const r = (target?.radius ?? 30) * scale, size = o.fontSize ?? Math.max(0.05, cameraHeight !== undefined ? cameraHeight * 0.032 : r * 0.45);
      const handle = s.text(id, { text: text.trim(), fontSize: size, billboard: true, labelOcclusion: 'overlay', glow: true, opacity: 0, ...(o.color ? { fill: o.color } : {}) });
      const [dx, dy] = LABEL_SIDES[side], gap = r * 1.15 + size;
      if (target) s.attach(handle, target.handle, { offset: [dx * gap * 1.6, dy * gap, 0] });
      const ramp = (x: number) => Math.max(0, Math.min(1, x / LABEL_FADE));
      s.bind(handle, [s.time], (t: number) => ({ opacity: Math.min(ramp(t - entry.start), ramp(entry.end + LABEL_FADE - t)) }));
      return { id, element: handle, __stageLabel: true, hide: () => { entry.hold = Math.max(0, Math.min(entry.hold, nowT() - entry.start - LABEL_FADE)); layoutLabels(); } };
    };

    // ---------------- time ----------------
    const advanceGuard = () => { if (!crowdDone) crowd(); };
    const play = (items: any, timing: { duration: number; ease?: string }) => {
      if (!timing || typeof timing.duration !== 'number' || !(timing.duration >= 0)) throw new Error('st.play(items, { duration }) needs a nonnegative duration');
      advanceGuard();
      const list = Array.isArray(items) ? items : [items];
      const engine: any[] = [], motions: any[] = [];
      for (const item of list) if (!(item && item.__stageLabel)) (item && item.__molecularMotion ? motions : engine).push(item);
      for (const item of engine) { progressLog.get(item)?.(nowT(), timing); progressLog.delete(item); }
      const seen = new Set<string>();
      for (const m of motions) { if (seen.has(m.element)) throw new Error(`${m.element} has two motions in one play()`); seen.add(m.element); m.register(nowT(), timing.duration); }
      if (engine.length) s.play(engine, timing); else s.wait(timing.duration);
      if (!engineClock) ownClock += timing.duration;
    };
    const wait = (seconds: number) => { advanceGuard(); s.wait(seconds); if (!engineClock) ownClock += seconds; };

    // ---------------- camera ----------------
    const cameraTarget = (target: any): KVec3 => Array.isArray(target) ? vec(target, 'camera target') : evaluate(resolve(target), nowT()).position;
    // The engine frames by visible height at the target; distance only sets perspective. The stage couples them
    // through one ~20° lens so a distance alone zooms, and a height alone keeps natural perspective.
    // Framing the stage knows (initial camera, st.camera.focus); labels size themselves from it.
    let cameraHeight: number | undefined;
    const trackHeight = (o: AnyRecord): AnyRecord => { if (typeof o.height === 'number') cameraHeight = o.height; return o; };
    const lens = (o: AnyRecord): AnyRecord => o.distance !== undefined && o.height === undefined ? { distance: o.distance, height: o.distance * LENS }
      : o.height !== undefined && o.distance === undefined ? { distance: o.height / LENS, height: o.height }
      : { ...(o.distance !== undefined ? { distance: o.distance } : {}), ...(o.height !== undefined ? { height: o.height } : {}) };
    const camera = {
      /** Engine camera action framing a handle or point. */
      focus: (target: any, o: AnyRecord = {}) => s.camera.animate({ target: cameraTarget(target), ...trackHeight(lens(o)), ...(o.yaw !== undefined ? { yaw: o.yaw } : {}), ...(o.pitch !== undefined ? { pitch: o.pitch } : {}), perspective: 1 }),
    };
    if (options.camera) {
      const c = options.camera;
      s.play(s.camera.animate({ target: c.target ? cameraTarget(c.target) : [0, 0, 0], ...trackHeight(lens(c.distance === undefined && c.height === undefined ? { distance: 40 } : c)), yaw: c.yaw ?? 0.5, pitch: c.pitch ?? 0.2, perspective: 1 }), { duration: 0 });
    }

    return {
      scale, look, seed,
      structure, domains, blob, dna, chromatin, filament, membrane, tether, crowd, label, play, wait, camera, junctionArms,
      /** Stage nowT() in scene seconds (advanced by st.play / st.wait). */
      now: () => nowT(),
      /** Re-align the stage nowT() if the scene cursor was advanced outside the stage. */
      sync: (seconds: number) => { if (engineClock) return; if (!(seconds >= ownClock)) throw new Error('st.sync can only move the nowT() forward'); ownClock = seconds; },
      get: (id: string) => byId.get(id)?.api,
      /** Sampled world poses of an element (diagnostics / keyframe export). */
      sample: (handle: any, t: number) => { const p = evaluate(resolve(handle), t); return { position: p.position, rotation: kit.qToEuler(p.rotation) }; },
    };
  }
  (stage as any).looks = LOOKS;
  return { stage, looks: LOOKS, facadeKeys: FACADE_KEYS };
}
export type MolecularStageFactory = ReturnType<typeof createMolecularStage>;
export type MolecularStage = ReturnType<MolecularStageFactory['stage']>;
