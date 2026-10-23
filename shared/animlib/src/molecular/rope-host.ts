/**
 * Native rope kernel behind a narrow data boundary. The scene sandbox keeps all stage orchestration; per frame it
 * hands this host only numbers (pose, pins, routes, obstacles, stretch) for a rope whose static data (rest shape,
 * axis, rest frames) was registered once, and gets back the solved nodes and material deltas. The host runs the
 * very same solver code natively. Every input is validated and bounded before use: the sandbox side is
 * untrusted (scene code can reach the stage), and native work cannot be interrupted, so sizes cap the work.
 */
import { createMolecularKit } from './kit.js';
import type { KQuat, KVec3 } from './kit.js';
import { createRopeKit } from './rope.js';
import type { RopeObstacle, RopePin, RopeRoute, RopeSpec, RopeWrithe } from './rope.js';

export const ROPE_HOST_LIMITS = { ropes: 64, nodes: 512, iterations: 256, pins: 128, routes: 64, routePoints: 1024, obstacles: 8192, modes: 32,
  /** Estimated work per solve: nodes × iterations × (1 + obstacles + pins + route points). ~50 ms natively. */
  work: 40_000_000 } as const;

export interface RopeHost {
  /** Registers a rope's static data (JSON); returns its id. */
  register(json: string): number;
  /** Solves one frame (JSON in, JSON out: `{ nodes: number[], deltas: number[] }`). */
  solveFrame(id: number, json: string): string;
}

class RopeInputError extends Error {}
const fail = (message: string): never => { throw new RopeInputError(`rope host: ${message}`); };
const finite = (v: unknown, what: string, min = -1e7, max = 1e7): number => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fail(`${what} must be a finite number in [${min}, ${max}]`));
const numbers = (v: unknown, what: string, length: number): Float64Array => {
  if (!Array.isArray(v) || v.length !== length) fail(`${what} must be an array of ${length} numbers`);
  const out = new Float64Array(length);
  for (let i = 0; i < length; i++) out[i] = finite((v as unknown[])[i], what);
  return out;
};
const vec3 = (v: unknown, what: string): KVec3 => Array.from(numbers(v, what, 3)) as KVec3;
const object = (v: unknown, what: string): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail(`${what} must be an object`));
const parse = (json: unknown, what: string): Record<string, unknown> => {
  if (typeof json !== 'string' || json.length > 16 << 20) fail(`${what} must be a JSON string under 16 MB`);
  try { return object(JSON.parse(json as string), what); } catch (error) { if (error instanceof RopeInputError) throw error; return fail(`${what} is not valid JSON`); }
};

/** `deadline()` (ms since epoch) is the caller's execution limit: a solve never starts after it. */
export function createRopeHost(options: { deadline?: () => number } = {}): RopeHost {
  const kit = createMolecularKit(), rope = createRopeKit(kit), L = ROPE_HOST_LIMITS;
  const ropes: { spec: RopeSpec; axis: number[]; restQ: Float64Array }[] = [];
  return {
    register(json) {
      if (ropes.length >= L.ropes) fail(`at most ${L.ropes} dynamic ropes per scene`);
      const x = parse(json, 'rope');
      const count = finite(x.count, 'count', 2, L.nodes);
      if (!Number.isInteger(count)) fail('count must be an integer');
      let writhe: RopeWrithe | undefined;
      if (x.writhe !== undefined && x.writhe !== null) {
        const w = object(x.writhe, 'writhe');
        writhe = { amplitude: finite(w.amplitude, 'writhe.amplitude', 0, 1e5), wavelength: finite(w.wavelength, 'writhe.wavelength', 1e-6, 1e7), period: finite(w.period, 'writhe.period', 1e-6, 1e6),
          modes: finite(w.modes, 'writhe.modes', 0, L.modes), seed: finite(w.seed, 'writhe.seed', -1e15, 1e15) };
      }
      const spec: RopeSpec = { count, spacing: finite(x.spacing, 'spacing', 1e-6, 1e6), rest: numbers(x.rest, 'rest', 3 * count),
        stiffness: finite(x.stiffness, 'stiffness', 0, 1), iterations: Math.round(finite(x.iterations, 'iterations', 1, L.iterations)), ...(writhe ? { writhe } : {}) };
      ropes.push({ spec, axis: Array.from(numbers(x.axis, 'axis', 3 * count)), restQ: numbers(x.restQ, 'restQ', 4 * count) });
      return ropes.length - 1;
    },
    solveFrame(id, json) {
      const r = Number.isInteger(id) ? ropes[id] : undefined;
      if (!r) fail('unknown rope id');
      const { spec, axis, restQ } = r!, n = spec.count, x = parse(json, 'frame');
      const position = vec3(x.position, 'position'), rotation = Array.from(numbers(x.rotation, 'rotation', 4)) as unknown as KQuat;
      const t = finite(x.t, 't', -1e6, 1e6);
      const list = (v: unknown, what: string, max: number): unknown[] => (Array.isArray(v) && v.length <= max ? v : fail(`${what} must be an array of at most ${max} entries`));
      const pins: RopePin[] = list(x.pins, 'pins', L.pins).map((p, i) => { const o = object(p, `pins[${i}]`);
        return { param: finite(o.param, 'pin param', -1, n), target: vec3(o.target, 'pin target'), weight: finite(o.weight, 'pin weight', 0, 1), ...(o.tangent !== undefined && o.tangent !== null ? { tangent: vec3(o.tangent, 'pin tangent') } : {}) }; });
      const routes: RopeRoute[] = list(x.routes, 'routes', L.routes).map((p, i) => { const o = object(p, `routes[${i}]`);
        return { from: finite(o.from, 'route from', -1, n), to: finite(o.to, 'route to', -1, n), weight: finite(o.weight, 'route weight', 0, 1), points: list(o.points, 'route points', L.routePoints).map(q => vec3(q, 'route point')) }; });
      const obstacles: RopeObstacle[] = list(x.obstacles, 'obstacles', L.obstacles).map((p, i) => { const o = object(p, `obstacles[${i}]`);
        return { center: vec3(o.center, 'obstacle center'), radius: finite(o.radius, 'obstacle radius', 0, 1e6), ...(o.to !== undefined && o.to !== null ? { to: vec3(o.to, 'obstacle to') } : {}) }; });
      // Identical capsules (an element listed twice in `avoid`) add work but no constraint.
      const unique = new Map(obstacles.map(o => [`${o.center.join(',')}|${o.to?.join(',') ?? ''}|${o.radius}`, o]));
      if (unique.size < obstacles.length) obstacles.splice(0, obstacles.length, ...unique.values());
      const work = n * spec.iterations * (1 + obstacles.length + pins.length + routes.reduce((k, r) => k + r.points.length, 0));
      if (work > L.work) fail(`this rope solve needs ~${(work / 1e6).toFixed(0)}M operations (limit ${L.work / 1e6}M): use fewer nodes, iterations or obstacles`);
      if (options.deadline && options.deadline() > 0 && Date.now() > options.deadline()) fail('execution limit reached before the rope solve');
      const flex = x.flex === undefined || x.flex === null ? undefined : numbers(x.flex, 'flex', n).map(v => finite(v, 'flex', 0, 1));
      const stretch = x.stretch === undefined || x.stretch === null ? undefined : numbers(x.stretch, 'stretch', n - 1).map(v => finite(v, 'stretch factor', 1e-3, 100));
      const base = (p: KVec3) => kit.add(position, kit.qRotate(rotation, p));
      const nodes = rope.solve({ ...spec, ...(stretch ? { stretch } : {}), ...(flex ? { flex } : {}) }, base, t, pins, routes, obstacles);
      // The solve itself cannot be interrupted; an overrun is reported rather than silently accepted.
      if (options.deadline && options.deadline() > 0 && Date.now() > options.deadline()) fail('execution limit exceeded during the rope solve');
      const deltas = rope.deltas(axis, restQ, nodes, n);
      return JSON.stringify({ nodes: Array.from(nodes), deltas: Array.from(deltas) });
    },
  };
}
