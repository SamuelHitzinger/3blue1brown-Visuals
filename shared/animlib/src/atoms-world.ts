/**
 * World-space atoms of an evaluated frame (host-side measurement, not rendering): the same atom store the
 * renderer uses (generators, progress deformers, blends and centreline warps), then the element's instance
 * transforms and its group chain. Thermal translation is already in the evaluated position; per-atom wiggle
 * and screen-space effects are ignored. Used for atom-level contact and integrity checks.
 */
import { AtomStore } from './atom-render.js';
import { rotate } from './geometry.js';
import { atomsGeometry, quatRotate } from './molecular-resources.js';
import type { AtomAssetResolver } from './molecular-resources.js';
import type { ElementState, Frame, Vec3 } from './types.js';

export interface WorldAtoms { count: number; positions: Float32Array; radii: Float32Array; /** Group id (residue / nucleotide) of each returned atom. */ groups: Uint32Array }

/**
 * World positions and radii of up to `maxAtoms` atoms of element `id` (evenly strided when larger), or undefined
 * when the element is missing, not atoms, or invisible. One store per caller keeps decoded assets cached.
 */
/** Atom subset of an element: by per-atom group id (residue / nucleotide / subunit) and chain id. */
export type AtomSelect = (group: number, chain: string | undefined) => boolean;
/**
 * `ledger: true` measures the element's own material before any `vacate` (hand-off) shrinking: vacated atoms keep
 * their warped positions and full radii, so material handed to another element for display is still counted as
 * itself — never as the carrier's atoms. Material removed by the generator (trimmed, unfilled) stays absent.
 */
export function worldAtoms(frame: Frame, id: string, store: AtomStore, maxAtoms = 4000, select?: AtomSelect, options: { ledger?: boolean } = {}): WorldAtoms | undefined {
  const element = frame.elements.find(e => e.id === id);
  if (!element || element.geometry.kind !== 'atoms' || element.space !== 'world') return undefined;
  const parents = new Map<string, ElementState>();
  for (const e of frame.elements) if (e.geometry.kind === 'group') for (const child of e.geometry.children ?? []) parents.set(child, e);
  const chain: ElementState[] = [element], seen = new Set([element.id]);
  for (let p = parents.get(element.id); p && !seen.has(p.id); p = parents.get(p.id)) { chain.push(p); seen.add(p.id); }
  if (chain.some(e => e.opacity <= 0.002 || e.scale === 0)) return undefined;
  const g = atomsGeometry(element.geometry);
  const geometry = options.ledger && (element.geometry as { vacate?: unknown }).vacate ? { ...element.geometry, vacate: undefined } as typeof element.geometry : element.geometry;
  const buffer = store.lookup(geometry, undefined, JSON.stringify(['measure', element.id, !!options.ledger])).resolve().buffer;
  const transforms = g.instances?.transforms, instances = transforms ? transforms.length / 8 : 1;
  // Present material only (trimmed / not-yet-filled nucleotides have radius 0), restricted to the selection.
  const chosen: number[] = [];
  for (let a = 0; a < buffer.count; a++) if (buffer.radii[a] > 1e-6 && (!select || select(buffer.groups[a], buffer.chains && buffer.chainIds ? buffer.chainIds[buffer.chains[a]] : undefined))) chosen.push(a);
  const total = chosen.length * instances, stride = Math.max(1, Math.ceil(total / maxAtoms)), n = Math.ceil(total / stride);
  const positions = new Float32Array(3 * n), radii = new Float32Array(n), groups = new Uint32Array(n);
  const toWorld = (p: Vec3): Vec3 => { for (const s of chain) p = rotate(p.map(v => v * s.scale) as Vec3, s.rotation).map((v, i) => v + s.position[i]) as Vec3; return p; };
  let k = 0;
  for (let j = 0; j < total && k < n; j += stride) {
    const inst = Math.floor(j / chosen.length), a = chosen[j % chosen.length];
    const t = transforms ? Array.from(transforms.slice(inst * 8, inst * 8 + 8)) : [0, 0, 0, 0, 0, 0, 1, 1];
    const qn = Math.hypot(t[3], t[4], t[5], t[6]) || 1, q = [t[3] / qn, t[4] / qn, t[5] / qn, t[6] / qn], s = t[7] * g.scale;
    const local = quatRotate(q, [buffer.positions[3 * a] * s, buffer.positions[3 * a + 1] * s, buffer.positions[3 * a + 2] * s]);
    const w = toWorld([local[0] + t[0], local[1] + t[1], local[2] + t[2]]);
    positions[3 * k] = w[0]; positions[3 * k + 1] = w[1]; positions[3 * k + 2] = w[2];
    radii[k] = buffer.radii[a] * s * chain.reduce((m, e) => m * e.scale, 1); groups[k] = buffer.groups[a];
    k++;
  }
  return { count: k, positions: positions.subarray(0, 3 * k), radii: radii.subarray(0, k), groups: groups.subarray(0, k) };
}

/**
 * Exact smallest surface gap (centre distance − both radii) between two atom sets, over every pair whose gap is
 * at most `within` (overlaps are always included). Grid cells are sized so any such pair lies in neighbouring
 * cells, so the result is exact whenever the true minimum is ≤ `within`; otherwise Infinity ("farther than within").
 */
export function atomGap(a: WorldAtoms, b: WorldAtoms, within = 1): number {
  if (!a.count || !b.count) return Infinity;
  let ra = 0, rb = 0; for (let i = 0; i < a.count; i++) ra = Math.max(ra, a.radii[i]); for (let i = 0; i < b.count; i++) rb = Math.max(rb, b.radii[i]);
  const cell = Math.max(1e-6, Math.max(0, within) + ra + rb), grid = new Map<string, number[]>(), key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (let i = 0; i < b.count; i++) { const k = key(Math.floor(b.positions[3 * i] / cell), Math.floor(b.positions[3 * i + 1] / cell), Math.floor(b.positions[3 * i + 2] / cell)); const l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
  let best = Infinity;
  for (let i = 0; i < a.count; i++) {
    const x = a.positions[3 * i], y = a.positions[3 * i + 1], z = a.positions[3 * i + 2], cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const l = grid.get(key(cx + dx, cy + dy, cz + dz)); if (!l) continue;
      for (const j of l) {
        const d = Math.hypot(x - b.positions[3 * j], y - b.positions[3 * j + 1], z - b.positions[3 * j + 2]) - a.radii[i] - b.radii[j];
        if (d < best) best = d;
      }
    }
  }
  return best <= within ? best : Infinity;
}

export { AtomStore };
export type { AtomAssetResolver };
