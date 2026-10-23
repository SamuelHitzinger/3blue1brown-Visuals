/**
 * Centreline warp: bends a molecule built along a rest axis onto a per-frame curve.
 *
 * A generator builds atoms once along `axis` (packed xyz nodes, Å). Every atom is bound to a fractional node
 * parameter by projection onto the axis polyline. Each frame the engine receives `curve` (the same number of
 * nodes, bent) and moves every atom rigidly with its local frame: rest frames and bent frames are parallel
 * transported along their polylines (the first bent frame is the rest frame turned by the minimal rotation
 * between the first tangents, plus an optional roll), centres follow a Catmull–Rom spline through the nodes
 * and per-node rotations are blended between nodes. Twist, open/single segments, fills and attached bodies
 * (nucleosome cores) therefore survive any bend; the cost is a few dozen flops per atom.
 */
export interface CurveWarpBinding {
  /** Rest nodes (3n) and the rest frame quaternion per node (4n). */
  readonly nodes: Float64Array;
  readonly frames: Float64Array;
  /** Fractional node parameter per atom. */
  readonly params: Float32Array;
  /** Largest distance of an atom from its rest centre (Å): pads bent bounds. */
  readonly reach: number;
  /** Rigid units only: per atom, its unit centroid's offset from the rest axis, perpendicular to it (3n, Å). */
  readonly radial?: Float32Array;
}

type Q = [number, number, number, number];
const qMul = (a: ArrayLike<number>, b: ArrayLike<number>): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qConj = (q: ArrayLike<number>): Q => [-q[0], -q[1], -q[2], q[3]];
/** Shortest rotation taking unit a to unit b. */
function qBetween(a: ArrayLike<number>, b: ArrayLike<number>): Q {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.999999) {
    // Opposite: any axis perpendicular to a.
    let x = 0, y = -a[2], z = a[1]; if (Math.hypot(x, y, z) < 1e-6) { x = a[2]; y = 0; z = -a[0]; }
    const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, 0];
  }
  const cx = a[1] * b[2] - a[2] * b[1], cy = a[2] * b[0] - a[0] * b[2], cz = a[0] * b[1] - a[1] * b[0], w = 1 + d, l = Math.hypot(cx, cy, cz, w);
  return [cx / l, cy / l, cz / l, w / l];
}
const qAxis = (axis: ArrayLike<number>, angle: number): Q => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
/** Unit tangent at node i of a polyline (central difference). */
function tangent(nodes: ArrayLike<number>, n: number, i: number, out: number[]): void {
  const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
  let x = nodes[3 * b] - nodes[3 * a], y = nodes[3 * b + 1] - nodes[3 * a + 1], z = nodes[3 * b + 2] - nodes[3 * a + 2];
  const l = Math.hypot(x, y, z); if (l < 1e-9) { x = 1; y = 0; z = 0; } else { x /= l; y /= l; z /= l; }
  out[0] = x; out[1] = y; out[2] = z;
}
/** Rotation-minimizing frames as quaternions mapping local +Z to the tangent, starting from `first`. */
function transportFrames(nodes: ArrayLike<number>, n: number, first: Q, out: Float64Array): void {
  const t0: number[] = [0, 0, 0], t1: number[] = [0, 0, 0];
  tangent(nodes, n, 0, t0);
  let q = first;
  out.set(q, 0);
  for (let i = 1; i < n; i++) {
    tangent(nodes, n, i, t1);
    q = qMul(qBetween(t0, t1), q);
    const l = Math.hypot(q[0], q[1], q[2], q[3]); q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    out.set(q, 4 * i);
    t0[0] = t1[0]; t0[1] = t1[1]; t0[2] = t1[2];
  }
}
/** Rest frame at the first node: local +Z along the tangent, local +X toward the world-up-free perpendicular. */
function restFirstFrame(nodes: ArrayLike<number>, n: number): Q {
  const t: number[] = [0, 0, 0]; tangent(nodes, n, 0, t);
  return qBetween([0, 0, 1], t);
}
/** Fractional node parameter of the closest point on the rest polyline (ends extrapolate). */
function projectParam(nodes: ArrayLike<number>, len: ArrayLike<number>, n: number, px: number, py: number, pz: number): number {
  let best = Infinity, param = 0;
  for (let i = 0; i < n - 1; i++) {
    const ax = nodes[3 * i], ay = nodes[3 * i + 1], az = nodes[3 * i + 2], L = len[i];
    if (L < 1e-9) continue;
    const dx = (nodes[3 * i + 3] - ax) / L, dy = (nodes[3 * i + 4] - ay) / L, dz = (nodes[3 * i + 5] - az) / L;
    let s = (px - ax) * dx + (py - ay) * dy + (pz - az) * dz;
    const lo = i === 0 ? -Infinity : 0, hi = i === n - 2 ? Infinity : L;
    s = Math.max(lo, Math.min(hi, s));
    const qx = ax + dx * s - px, qy = ay + dy * s - py, qz = az + dz * s - pz, d = qx * qx + qy * qy + qz * qz;
    if (d < best) { best = d; param = i + s / L; }
  }
  return param;
}
/** Uniform Catmull–Rom point between nodes i and i+1 at fraction f. */
function spline(nodes: ArrayLike<number>, n: number, i: number, f: number, out: number[]): void {
  const i0 = Math.max(0, i - 1), i1 = i, i2 = Math.min(n - 1, i + 1), i3 = Math.min(n - 1, i + 2);
  const f2 = f * f, f3 = f2 * f;
  const w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2;
  for (let c = 0; c < 3; c++) out[c] = w0 * nodes[3 * i0 + c] + w1 * nodes[3 * i1 + c] + w2 * nodes[3 * i2 + c] + w3 * nodes[3 * i3 + c];
}

/**
 * Bind atoms to a rest axis (packed nodes, Å). Positions are packed xyz. With `units` (one key per atom), every atom
 * of a unit shares the parameter of the unit's centroid, so the unit bends as a rigid body (a protein subunit, a
 * nucleotide) instead of being sheared by the curvature.
 */
export function bindCurveWarp(axis: readonly number[], positions: ArrayLike<number>, count: number, units?: ArrayLike<number>): CurveWarpBinding {
  const n = axis.length / 3;
  if (!(n >= 2 && Number.isInteger(n))) throw new Error('curve warp axis needs at least 2 nodes');
  const nodes = Float64Array.from(axis), frames = new Float64Array(4 * n);
  transportFrames(nodes, n, restFirstFrame(nodes, n), frames);
  // Segment lengths and directions for projection.
  const len = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) len[i] = Math.hypot(nodes[3 * i + 3] - nodes[3 * i], nodes[3 * i + 4] - nodes[3 * i + 1], nodes[3 * i + 5] - nodes[3 * i + 2]);
  const params = new Float32Array(count);
  let reach = 0, bindingRadial: Float32Array | undefined;
  const c: number[] = [0, 0, 0];
  for (let a = 0; a < count; a++) {
    params[a] = projectParam(nodes, len, n, positions[3 * a], positions[3 * a + 1], positions[3 * a + 2]);
  }
  if (units) {
    // Rigid units: one parameter per unit, from its centroid.
    const sum = new Map<number, [number, number, number, number]>();
    for (let a = 0; a < count; a++) { const k = units[a], e = sum.get(k); if (e) { e[0] += positions[3 * a]; e[1] += positions[3 * a + 1]; e[2] += positions[3 * a + 2]; e[3]++; } else sum.set(k, [positions[3 * a], positions[3 * a + 1], positions[3 * a + 2], 1]); }
    const unitParam = new Map<number, number>(), unitRadial = new Map<number, [number, number, number]>();
    for (const [k, e] of sum) {
      const x = e[0] / e[3], y = e[1] / e[3], z = e[2] / e[3], p = projectParam(nodes, len, n, x, y, z);
      unitParam.set(k, p);
      // Offset of the centroid from the rest axis at its parameter, without its component along the axis.
      const i = Math.max(0, Math.min(n - 2, Math.floor(p))), f = p - i, L = len[i] || 1;
      const ax = nodes[3 * i] + (nodes[3 * i + 3] - nodes[3 * i]) * f, ay = nodes[3 * i + 1] + (nodes[3 * i + 4] - nodes[3 * i + 1]) * f, az = nodes[3 * i + 2] + (nodes[3 * i + 5] - nodes[3 * i + 2]) * f;
      let rx = x - ax, ry = y - ay, rz = z - az;
      const dx = (nodes[3 * i + 3] - nodes[3 * i]) / L, dy = (nodes[3 * i + 4] - nodes[3 * i + 1]) / L, dz = (nodes[3 * i + 5] - nodes[3 * i + 2]) / L, along = rx * dx + ry * dy + rz * dz;
      rx -= dx * along; ry -= dy * along; rz -= dz * along;
      unitRadial.set(k, [rx, ry, rz]);
    }
    const radial = new Float32Array(3 * count);
    for (let a = 0; a < count; a++) { params[a] = unitParam.get(units[a])!; radial.set(unitRadial.get(units[a])!, 3 * a); }
    bindingRadial = radial;
  }
  for (let a = 0; a < count; a++) {
    const px = positions[3 * a], py = positions[3 * a + 1], pz = positions[3 * a + 2], param = params[a];
    const i = Math.max(0, Math.min(n - 2, Math.floor(param)));
    spline(nodes, n, i, Math.max(0, Math.min(1, param - i)), c);
    reach = Math.max(reach, Math.hypot(px - c[0], py - c[1], pz - c[2]));
  }
  return { nodes, frames, params, reach, ...(bindingRadial ? { radial: bindingRadial } : {}) };
}

/**
 * Write bent positions of `count` atoms (rest positions `rest`, packed) for the bent `curve` into `out`.
 * `roll` (radians) turns the whole molecule about its first tangent. `seat` (one weight 0–1 per node, rigid units
 * only) moves each unit toward the centreline by that fraction of its radial offset: a single strand seated in a
 * binding channel follows the path itself instead of its helical radius. Returns bounds of the result.
 */
export function applyCurveWarp(binding: CurveWarpBinding, rest: ArrayLike<number>, count: number, curve: ArrayLike<number>, out: Float32Array, roll = 0, seat?: ArrayLike<number>): { min: [number, number, number]; max: [number, number, number] } {
  const n = binding.nodes.length / 3;
  if (curve.length !== 3 * n) throw new Error('curve must have as many nodes as the rest axis');
  const tRest: number[] = [0, 0, 0], tBent: number[] = [0, 0, 0];
  tangent(binding.nodes, n, 0, tRest); tangent(curve, n, 0, tBent);
  let first = qMul(qBetween(tRest, tBent), binding.frames.subarray(0, 4));
  if (roll) first = qMul(qAxis(tBent, roll), first);
  const bent = new Float64Array(4 * n);
  transportFrames(curve, n, first, bent);
  // Per node: rotation taking rest-local offsets to bent offsets.
  const delta = new Float64Array(4 * n);
  for (let i = 0; i < n; i++) {
    const d = qMul(bent.subarray(4 * i, 4 * i + 4), qConj(binding.frames.subarray(4 * i, 4 * i + 4)));
    // Keep neighbouring quaternions in one hemisphere so blends take the short way.
    if (i > 0 && d[0] * delta[4 * i - 4] + d[1] * delta[4 * i - 3] + d[2] * delta[4 * i - 2] + d[3] * delta[4 * i - 1] < 0) { d[0] = -d[0]; d[1] = -d[1]; d[2] = -d[2]; d[3] = -d[3]; }
    delta.set(d, 4 * i);
  }
  const cr: number[] = [0, 0, 0], cb: number[] = [0, 0, 0];
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let a = 0; a < count; a++) {
    const p = binding.params[a], i = Math.max(0, Math.min(n - 2, Math.floor(p))), f = p - i;
    const fc = Math.max(0, Math.min(1, f));
    spline(binding.nodes, n, i, fc, cr); spline(curve, n, i, fc, cb);
    // Beyond the ends, continue straight along the end tangents (rest and bent).
    if (f !== fc) {
      // f < 0 extends the first span backward, f > 1 the last span forward (both by the end span vector).
      const s = f < 0 ? f : f - 1, a0 = f < 0 ? 0 : n - 2;
      for (let c = 0; c < 3; c++) {
        cr[c] += s * (binding.nodes[3 * (a0 + 1) + c] - binding.nodes[3 * a0 + c]);
        cb[c] += s * (curve[3 * (a0 + 1) + c] - curve[3 * a0 + c]);
      }
    }
    const j = 4 * i;
    let qx = delta[j] + (delta[j + 4] - delta[j]) * fc, qy = delta[j + 1] + (delta[j + 5] - delta[j + 1]) * fc, qz = delta[j + 2] + (delta[j + 6] - delta[j + 2]) * fc, qw = delta[j + 3] + (delta[j + 7] - delta[j + 3]) * fc;
    const l = Math.hypot(qx, qy, qz, qw) || 1; qx /= l; qy /= l; qz /= l; qw /= l;
    let vx = rest[3 * a] - cr[0], vy = rest[3 * a + 1] - cr[1], vz = rest[3 * a + 2] - cr[2];
    if (seat && binding.radial) {
      const w = seat[i] + (seat[i + 1] - seat[i]) * fc;
      if (w > 0) { vx -= w * binding.radial[3 * a]; vy -= w * binding.radial[3 * a + 1]; vz -= w * binding.radial[3 * a + 2]; }
    }
    // v' = q v q*
    const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
    const x = cb[0] + vx + qw * tx + (qy * tz - qz * ty), y = cb[1] + vy + qw * ty + (qz * tx - qx * tz), z = cb[2] + vz + qw * tz + (qx * ty - qy * tx);
    out[3 * a] = x; out[3 * a + 1] = y; out[3 * a + 2] = z;
    if (x < min[0]) min[0] = x; if (y < min[1]) min[1] = y; if (z < min[2]) min[2] = z;
    if (x > max[0]) max[0] = x; if (y > max[1]) max[1] = y; if (z > max[2]) max[2] = z;
  }
  return { min, max };
}

/** Conservative bounds of a bent molecule from its curve nodes (no atom pass). */
export function curveWarpBounds(binding: CurveWarpBinding, curve: ArrayLike<number>): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const n = curve.length / 3;
  // Catmull–Rom overshoot between nodes is bounded by a fraction of the neighbouring spans.
  let span = 0;
  for (let i = 0; i < n - 1; i++) span = Math.max(span, Math.hypot(curve[3 * i + 3] - curve[3 * i], curve[3 * i + 4] - curve[3 * i + 1], curve[3 * i + 5] - curve[3 * i + 2]));
  const pad = binding.reach + 0.25 * span + 2;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], curve[3 * i + c] - pad); max[c] = Math.max(max[c], curve[3 * i + c] + pad); }
  return { min, max };
}
