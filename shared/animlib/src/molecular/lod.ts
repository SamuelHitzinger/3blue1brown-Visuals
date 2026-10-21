/**
 * Silhouette-preserving level-of-detail builder for atom buffers.
 *
 * Each level clusters atoms into fewer, larger spheres: a grid seeding sized so
 * the occupied-cell count matches the target, two Lloyd (k-means) refinements
 * on a spatial hash, gyration-based cluster radii, and a global radius scale
 * that matches the voxelised union volume of the original atoms.
 */
import type { AtomLod } from './contract.js';

export interface LodSource { count: number; positions: Float32Array; radii: Float32Array; colors: Uint8Array }
export const DEFAULT_LOD_LEVELS: readonly number[] = [0.15, 0.05, 0.005];

export function buildAtomLods(buffer: LodSource, levels: readonly number[] = DEFAULT_LOD_LEVELS): AtomLod[] {
  if (!Array.isArray(levels) || levels.length > 6) throw new Error('LOD levels must be an array of at most 6 fractions');
  for (const f of levels) if (typeof f !== 'number' || !(f > 0 && f < 1)) throw new Error('LOD fractions must be in (0, 1)');
  const n = buffer.count;
  if (!n) return [];
  const voxel = autoVoxel(buffer.positions, buffer.radii, n);
  const volume = unionVolume(buffer.positions, buffer.radii, n, voxel);
  const result: AtomLod[] = [];
  for (const fraction of levels) {
    const k = Math.max(1, Math.round(n * fraction));
    if (k >= n) { result.push({ count: n, positions: buffer.positions.slice(0, 3 * n), radii: buffer.radii.slice(0, n), colors: buffer.colors.slice(0, 4 * n) }); continue; }
    const lod = clusterLevel(buffer, k);
    // Match union volume (two fixed-point iterations of a global radius scale).
    for (let iteration = 0; iteration < 3; iteration++) {
      const v = unionVolume(lod.positions, lod.radii, lod.count, voxel);
      if (!(v > 0)) break;
      const s = Math.cbrt(volume / v);
      if (Math.abs(s - 1) < 0.01) break;
      for (let i = 0; i < lod.count; i++) lod.radii[i] *= s;
    }
    result.push(lod);
  }
  return result;
}

function clusterLevel(src: LodSource, k: number): AtomLod {
  const { positions: P, radii: R, colors: C } = src, n = src.count;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z; }
  const span = Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-3);
  const cellIndex = new Int32Array(n);
  const countCells = (cell: number): number => {
    const map = new Map<number, number>(); let next = 0;
    const nx = Math.floor((x1 - x0) / cell) + 1, ny = Math.floor((y1 - y0) / cell) + 1;
    for (let i = 0; i < n; i++) {
      const key = Math.floor((P[3 * i] - x0) / cell) + nx * (Math.floor((P[3 * i + 1] - y0) / cell) + ny * Math.floor((P[3 * i + 2] - z0) / cell));
      let id = map.get(key); if (id === undefined) { id = next++; map.set(key, id); }
      cellIndex[i] = id;
    }
    return next;
  };
  // Binary search on log(cell size) for ≈ k occupied cells.
  let lo = Math.log(span / 4096), hi = Math.log(span * 1.01), cell = span, occupied = 1;
  for (let iteration = 0; iteration < 22; iteration++) {
    const mid = (lo + hi) / 2; cell = Math.exp(mid); occupied = countCells(cell);
    if (occupied === k) break;
    if (occupied > k) lo = mid; else hi = mid;
  }
  occupied = countCells(cell);
  let m = occupied;
  let cx = new Float64Array(m), cy = new Float64Array(m), cz = new Float64Array(m), cw = new Float64Array(m);
  const assign = new Int32Array(cellIndex);
  const centroids = () => {
    cx = new Float64Array(m); cy = new Float64Array(m); cz = new Float64Array(m); cw = new Float64Array(m);
    for (let i = 0; i < n; i++) { const j = assign[i], w = R[i] ** 3; cx[j] += P[3 * i] * w; cy[j] += P[3 * i + 1] * w; cz[j] += P[3 * i + 2] * w; cw[j] += w; }
    for (let j = 0; j < m; j++) if (cw[j] > 0) { cx[j] /= cw[j]; cy[j] /= cw[j]; cz[j] /= cw[j]; }
  };
  centroids();
  // Lloyd refinement on a hash of centroids.
  for (let iteration = 0; iteration < 2; iteration++) {
    const h = cell, grid = new Map<string, number[]>();
    for (let j = 0; j < m; j++) if (cw[j] > 0) { const key = `${Math.floor(cx[j] / h)},${Math.floor(cy[j] / h)},${Math.floor(cz[j] / h)}`; const list = grid.get(key); if (list) list.push(j); else grid.set(key, [j]); }
    for (let i = 0; i < n; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], gx = Math.floor(x / h), gy = Math.floor(y / h), gz = Math.floor(z / h);
      let best = assign[i], bestD = (x - cx[best]) ** 2 + (y - cy[best]) ** 2 + (z - cz[best]) ** 2;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const list = grid.get(`${gx + dx},${gy + dy},${gz + dz}`); if (!list) continue;
        for (const j of list) { const d = (x - cx[j]) ** 2 + (y - cy[j]) ** 2 + (z - cz[j]) ** 2; if (d < bestD) { bestD = d; best = j; } }
      }
      assign[i] = best;
    }
    centroids();
  }
  // Compact non-empty clusters and compute radii/colors.
  const remap = new Int32Array(m).fill(-1); let count = 0;
  for (let j = 0; j < m; j++) if (cw[j] > 0) remap[j] = count++;
  const positions = new Float32Array(3 * count), radii = new Float32Array(count), colors = new Uint8Array(4 * count);
  const g2 = new Float64Array(count), rSum = new Float64Array(count), rMax = new Float64Array(count), num = new Float64Array(count), col = new Float64Array(3 * count);
  for (let j = 0; j < m; j++) if (remap[j] >= 0) { const t = remap[j]; positions[3 * t] = cx[j]; positions[3 * t + 1] = cy[j]; positions[3 * t + 2] = cz[j]; }
  for (let i = 0; i < n; i++) {
    const t = remap[assign[i]];
    const d2 = (P[3 * i] - positions[3 * t]) ** 2 + (P[3 * i + 1] - positions[3 * t + 1]) ** 2 + (P[3 * i + 2] - positions[3 * t + 2]) ** 2;
    g2[t] += d2; rSum[t] += R[i]; num[t]++; rMax[t] = Math.max(rMax[t], Math.sqrt(d2) + R[i]);
    col[3 * t] += C[4 * i]; col[3 * t + 1] += C[4 * i + 1]; col[3 * t + 2] += C[4 * i + 2];
  }
  for (let t = 0; t < count; t++) {
    const meanR = rSum[t] / num[t];
    radii[t] = Math.min(rMax[t], Math.sqrt(5 / 3 * g2[t] / num[t]) + 0.75 * meanR) || meanR;
    colors[4 * t] = Math.round(col[3 * t] / num[t]); colors[4 * t + 1] = Math.round(col[3 * t + 1] / num[t]); colors[4 * t + 2] = Math.round(col[3 * t + 2] / num[t]); colors[4 * t + 3] = 255;
  }
  return { count, positions, radii, colors };
}

/** Voxel edge (Å) used for volume comparisons of a buffer and its LODs. */
export function autoVoxel(P: Float32Array, R: Float32Array, n: number): number {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, rMin = Infinity;
  for (let i = 0; i < n; i++) { const r = R[i]; if (r <= 0) continue; x0 = Math.min(x0, P[3 * i] - r); y0 = Math.min(y0, P[3 * i + 1] - r); z0 = Math.min(z0, P[3 * i + 2] - r); x1 = Math.max(x1, P[3 * i] + r); y1 = Math.max(y1, P[3 * i + 1] + r); z1 = Math.max(z1, P[3 * i + 2] + r); rMin = Math.min(rMin, r); }
  if (!Number.isFinite(x0)) return 1;
  // Large boxes: grow the voxel so the LOD box (radii up to ~1.5× larger) still fits in ~4M cells.
  return Math.max(0.6, Math.cbrt((x1 - x0 + 20) * (y1 - y0 + 20) * (z1 - z0 + 20) / 4e6), Math.min(rMin * 0.6, 1.0));
}

/** Voxelised volume (Å³) of a union of spheres; the voxel size adapts to stay within ~4M cells. */
export function unionVolume(P: Float32Array, R: Float32Array, n: number, voxel?: number): number {
  if (!n) return 0;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, rMin = Infinity;
  for (let i = 0; i < n; i++) {
    const r = R[i]; if (r <= 0) continue;
    x0 = Math.min(x0, P[3 * i] - r); y0 = Math.min(y0, P[3 * i + 1] - r); z0 = Math.min(z0, P[3 * i + 2] - r);
    x1 = Math.max(x1, P[3 * i] + r); y1 = Math.max(y1, P[3 * i + 1] + r); z1 = Math.max(z1, P[3 * i + 2] + r); rMin = Math.min(rMin, r);
  }
  if (!Number.isFinite(x0)) return 0;
  const box = (x1 - x0) * (y1 - y0) * (z1 - z0);
  const v = voxel ?? Math.max(0.6, Math.cbrt(box / 4e6), Math.min(rMin * 0.6, 1.0));
  const nx = Math.ceil((x1 - x0) / v) + 1, ny = Math.ceil((y1 - y0) / v) + 1, nz = Math.ceil((z1 - z0) / v) + 1;
  const grid = new Uint8Array(nx * ny * nz);
  let filled = 0;
  for (let i = 0; i < n; i++) {
    const r = R[i]; if (r <= 0) continue;
    const px = P[3 * i], py = P[3 * i + 1], pz = P[3 * i + 2], r2 = r * r;
    const ax = Math.max(0, Math.floor((px - r - x0) / v)), bx = Math.min(nx - 1, Math.ceil((px + r - x0) / v));
    const ay = Math.max(0, Math.floor((py - r - y0) / v)), by = Math.min(ny - 1, Math.ceil((py + r - y0) / v));
    const az = Math.max(0, Math.floor((pz - r - z0) / v)), bz = Math.min(nz - 1, Math.ceil((pz + r - z0) / v));
    for (let z = az; z <= bz; z++) {
      const dz = z0 + (z + 0.5) * v - pz, dz2 = dz * dz; if (dz2 > r2) continue;
      for (let y = ay; y <= by; y++) {
        const dy = y0 + (y + 0.5) * v - py, dyz = dy * dy + dz2; if (dyz > r2) continue;
        const row = (z * ny + y) * nx;
        for (let x = ax; x <= bx; x++) {
          const dx = x0 + (x + 0.5) * v - px;
          if (dx * dx + dyz <= r2 && !grid[row + x]) { grid[row + x] = 1; filled++; }
        }
      }
    }
  }
  return filled * v * v * v;
}
