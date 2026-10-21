import { SpatialFrame, add, sub, mul, cross, unit } from './spatial.js';
import { connectorLabel } from './connector-bounds.js';
import { getLocalBounds } from './bounds.js';
import { GeometryCache } from './cache.js';
import type { BindingDeclaration, Bounds3D, Frame, ScreenAnchor, Vec3 } from './types.js';

export const bindingSources = (b: BindingDeclaration): string[] => b.type === 'attach' ? [b.source] : b.type === 'connect' ? [b.from, b.to] : [];

const layoutCache = new GeometryCache<Bounds3D | null>();
/** Painted XY box after transforms, from cached local bounds (invisible elements still have a layout). */
function layoutBox(space: SpatialFrame, id: string): Bounds3D | undefined {
  const ids = new Set<string>(), visit = (id: string) => { if (ids.has(id)) return; ids.add(id); for (const c of space.elements.get(id)?.geometry.children ?? []) visit(c); };
  visit(id);
  const subtree = [...ids].map(i => space.elements.get(i)!).filter(Boolean);
  const key = JSON.stringify(subtree.map(e => e.id === id ? { ...e, position: 0, rotation: 0, scale: 1, opacity: 1, viewportOffset: 0 } : e));
  let local = layoutCache.get(key);
  if (local === undefined) {
    let measured: Bounds3D | null;
    // Asset-backed geometry (models, image textures) needs a held lease that frame evaluation does not
    // have; lay out around the element's origin instead of failing the frame.
    try { measured = getLocalBounds({ ...space.frame, elements: subtree }, id, { includeInvisible: true }) ?? null; }
    catch { measured = { min: [0, 0, 0], max: [0, 0, 0] }; }
    local = layoutCache.set(key, measured, 128);
  }
  if (!local) return;
  let box: Bounds3D | undefined;
  for (let corner = 0; corner < 8; corner++) {
    const p = space.world(id, [0, 1, 2].map(axis => corner >> axis & 1 ? local!.max[axis] : local!.min[axis]) as Vec3);
    if (!box) box = { min: [...p], max: [...p] };
    else for (let axis = 0; axis < 3; axis++) { box.min[axis] = Math.min(box.min[axis], p[axis]); box.max[axis] = Math.max(box.max[axis], p[axis]); }
  }
  return box;
}
/** Total viewport offset an element inherits from itself and its ancestors. */
const viewportOffset = (space: SpatialFrame, id: string, includeSelf = true): [number, number] =>
  space.chain(id).filter(e => includeSelf || e.id !== id).reduce<[number, number]>((sum, e) => [sum[0] + (e.viewportOffset?.[0] ?? 0), sum[1] + (e.viewportOffset?.[1] ?? 0)], [0, 0]);
/** Direction signs in X and Y for a side/anchor name. */
const signs = (side: ScreenAnchor): [number, number] => [/left/i.test(side) ? -1 : /right/i.test(side) ? 1 : 0, /up/.test(side) ? 1 : /down/.test(side) ? -1 : 0];
/** Translation along X/Y moving `box` so that, per axis, it sits beyond `edge` (sign != 0) or centers on it. */
function placement(box: Bounds3D, [sx, sy]: [number, number], low: Vec3, high: Vec3, gap: number): Vec3 {
  return [[sx, 0], [sy, 1]].map(([sign, axis]) => sign > 0 ? high[axis] + gap - box.min[axis] : sign < 0 ? low[axis] - gap - box.max[axis]
    : (low[axis] + high[axis] - box.min[axis] - box.max[axis]) / 2).concat(0) as Vec3;
}

/** Resolve parent/source dependencies, optionally updating unbound elements as visited. */
export function applyBindings(frame: Frame, bindings: BindingDeclaration[] = [], update?: (id: string) => void): Frame {
  if (!bindings.length && !update) return frame;
  const space = new SpatialFrame(frame), byTarget = new Map(bindings.map(b => [b.target, b]));
  const done = new Set<string>();
  const visit = (id: string): void => {
    if (done.has(id)) return; done.add(id);
    const parent = space.parents.get(id); if (parent) visit(parent);
    const b = byTarget.get(id), e = space.elements.get(id); if (!e) return;
    if (!b) { update?.(id); return; }
    for (const source of bindingSources(b)) { visit(source); if (!space.elements.has(source)) { e.opacity = 0; return; } }
    if (b.type === 'pin') {
      // Viewport fractions place the anchor on any canvas; pixel bounds align the element inside the safe area.
      const [sx, sy] = signs(b.to), margin = b.margin ?? 24, box = layoutBox(space, id), [px, py] = viewportOffset(space, id, false);
      e.viewportOffset = [sx / 2 - px, sy * 0.38 - py];
      if (box) e.position = space.local(id, add(space.world(id), placement(box, [-sx, -sy], [0, 0, 0], [0, 0, 0], margin)), true);
    } else if (b.type === 'attach' && b.side) {
      // A group's painted bounds depend on its descendants' own bindings; resolve them before measuring.
      const settle = (node: string) => { for (const child of space.elements.get(node)?.geometry.children ?? []) { visit(child); settle(child); } };
      settle(b.source); settle(id);
      const source = layoutBox(space, b.source), box = layoutBox(space, id);
      // Bound descendants were placed against the target's old position; re-resolve them after it moves.
      const reconcile = (node: string) => { for (const child of space.elements.get(node)?.geometry.children ?? []) { if (byTarget.has(child)) { done.delete(child); visit(child); } reconcile(child); } };
      if (source && box) {
        // Share the source's viewport offset (e.g. a pinned heading) so world-space gaps stay true on screen.
        const [sx, sy] = viewportOffset(space, b.source), [px, py] = viewportOffset(space, id, false);
        e.viewportOffset = [sx - px, sy - py];
        const gap = b.buffer ?? (e.space === 'screen' ? 12 : 0.25);
        e.position = space.local(id, add(add(space.world(id), placement(box, signs(b.side), source.min, source.max, gap)), b.offset ?? [0, 0, 0]), true);
      }
      reconcile(id);
    } else if (b.type === 'attach') {
      const points = space.elements.get(b.source)!.geometry.points;
      const midpoint: Vec3 = b.anchor === 'midpoint' && points?.length
        ? [0,1,2].map(axis => ((points[0][axis] ?? 0) + (points.at(-1)![axis] ?? 0))/2) as Vec3 : [0,0,0];
      e.position = space.local(id, add(space.world(b.source, midpoint), b.offset ?? [0, 0, 0]), true);
    } else {
      const trimLabels = b.endpoints === undefined || b.endpoints === 'bounds';
      const labelA = trimLabels ? connectorLabel(space, b.from) : undefined;
      const labelB = trimLabels ? connectorLabel(space, b.to) : undefined;
      const from = labelA?.center ?? space.world(b.from), to = labelB?.center ?? space.world(b.to);
      const delta = sub(to, from), length = Math.hypot(...delta);
      const direction = unit(delta), reference: Vec3 = Math.abs(direction[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const offset = b.offset ?? 0, side = mul(unit(cross(direction, reference)), offset);
      const radiusA = b.endpoints === 'surface' ? space.radius(b.from) : 0;
      const radiusB = b.endpoints === 'surface' ? space.radius(b.to) : 0;
      let a = Math.sqrt(Math.max(0, radiusA*radiusA-offset*offset));
      let z = Math.sqrt(Math.max(0, radiusB*radiusB-offset*offset));
      if (labelA || labelB) {
        const scale = Math.abs(space.chain(id).reduce((n, state) => n * state.scale, 1));
        const width = e.strokeWidth * scale, screen = e.space === 'screen';
        const minimum = e.geometry.kind === 'arrow'
          ? 2 * Math.max((screen ? 6 : 0.16) * scale, width * 4)
          : Math.max((screen ? 3 : 0.08) * scale, width * 4);
        const trims = (padding: number): [number, number] => [
          labelA?.trim(add(from, side), direction, width / 2 + labelA.padding * padding) ?? 0,
          labelB?.trim(add(to, side), mul(direction, -1), width / 2 + labelB.padding * padding) ?? 0,
        ];
        [a, z] = trims(0);
        if (length - a - z < minimum) { e.opacity = 0; return; }
        // Spend only the available room on whitespace, keeping a readable shaft.
        let low = 0, high = 1;
        const padded = trims(1);
        if (length - padded[0] - padded[1] >= minimum) [a, z] = padded;
        else {
          for (let i = 0; i < 24; i++) {
            const mid = (low + high) / 2, candidate = trims(mid);
            if (length - candidate[0] - candidate[1] >= minimum) { low = mid; [a, z] = candidate; }
            else high = mid;
          }
        }
      }
      if (length <= a+z || b.endpoints === 'surface' && (Math.abs(offset) > radiusA || Math.abs(offset) > radiusB)) { e.opacity = 0; return; }
      e.geometry = { ...e.geometry, points: [space.local(id, add(add(from, side), mul(direction, a))), space.local(id, sub(add(to, side), mul(direction, z)))] };
      // A connector's live endpoints own its shape, including during source morphs.
      delete e.morph;
    }
  };
  for (const id of update ? space.elements.keys() : byTarget.keys()) visit(id);
  return frame;
}
