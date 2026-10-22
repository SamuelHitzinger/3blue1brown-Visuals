/**
 * VM-safe molecular math kit.
 *
 * `createMolecularKit` is SELF-CONTAINED on purpose: like the other builder
 * factories it can be installed verbatim (via Function#toString) inside the
 * QuickJS scene sandbox, so it must not reference module-level bindings.
 * The host-side generators use the very same functions, which keeps anchors
 * computed in the scene VM consistent with generated geometry.
 */
export type KVec3 = [number, number, number];
export type KQuat = [number, number, number, number];
export interface CurveOptions { mode?: 'catmull-rom' | 'polyline'; up?: KVec3 }
export interface CurveFrames {
  count: number;
  /** 3n each: position, tangent, normal, binormal (right-handed n × b = t). */
  position: Float64Array; tangent: Float64Array; normal: Float64Array; binormal: Float64Array;
}
export interface PolylineCurve { points: Float64Array; arc: Float64Array; length: number }
export interface CrowdPlacementOptions {
  /** Box half extents around center (same units as center), or a sphere radius. */
  center?: KVec3; halfExtents?: KVec3; radius?: number;
  /** Bounding radius of one instance. */
  instanceRadius: number;
  count?: number;
  /** Fraction of the volume filled by instance bounding spheres, 0–0.45. */
  density?: number;
  /** Spheres to keep clear (focal region). */
  /** Spheres to keep clear; with `shell`, only a band of that half-width around the sphere's surface (a membrane). */
  clear?: { center: KVec3; radius: number; shell?: number }[];
  /** Extra gap between instances, as a fraction of instanceRadius. */
  separation?: number;
  scaleJitter?: number;
  seed?: number;
  maxCount?: number;
  /** Box only: fill the inscribed ellipsoid, thinning out over this outer fraction of its radius (0–1), so the
   * crowd has no visible edges. */
  falloff?: number;
}
export interface CrowdPlacement { transforms: number[]; seeds: number[]; count: number }
export interface HelicalSpec {
  /** Axis control points (same units as rise/radius). Default: straight along +x from the origin. */
  axis?: KVec3[]; curve?: 'catmull-rom' | 'polyline';
  count: number; rise: number; twist: number /* degrees per subunit */; radius: number;
  /** Extra subunit orientation, Euler degrees applied in the subunit frame. */
  subunitRotation?: KVec3;
  phase?: number; /* degrees */
}
export interface Pose { position: KVec3; rotation: KQuat }

export function createMolecularKit() {
  const DEG = Math.PI / 180;
  // ---------------- vectors & quaternions ----------------
  const add = (a: KVec3, b: KVec3): KVec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a: KVec3, b: KVec3): KVec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a: KVec3, s: number): KVec3 => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a: KVec3, b: KVec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: KVec3, b: KVec3): KVec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = (a: KVec3): number => Math.hypot(a[0], a[1], a[2]);
  const normalize = (a: KVec3, fallback: KVec3 = [1, 0, 0]): KVec3 => { const l = length(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [fallback[0], fallback[1], fallback[2]]; };
  const lerp = (a: KVec3, b: KVec3, t: number): KVec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const distance = (a: KVec3, b: KVec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const perpendicular = (t: KVec3, hint?: KVec3): KVec3 => {
    let ref: KVec3 = hint ?? (Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]);
    let p = sub(ref, scale(t, dot(ref, t)));
    if (length(p) < 1e-6) { ref = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; p = sub(ref, scale(t, dot(ref, t))); }
    return normalize(p);
  };
  const qIdentity = (): KQuat => [0, 0, 0, 1];
  const qAxisAngle = (axis: KVec3, angle: number): KQuat => { const a = normalize(axis), s = Math.sin(angle / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)]; };
  const qMul = (a: KQuat, b: KQuat): KQuat => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qConj = (q: KQuat): KQuat => [-q[0], -q[1], -q[2], q[3]];
  const qNormalize = (q: KQuat): KQuat => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
  const qRotate = (q: KQuat, v: KVec3): KVec3 => {
    const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
    return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
  };
  const qSlerp = (a: KQuat, b: KQuat, t: number): KQuat => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let bb: KQuat = b;
    if (d < 0) { d = -d; bb = [-b[0], -b[1], -b[2], -b[3]]; }
    if (d > 0.9995) return qNormalize([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]);
    const th = Math.acos(Math.min(1, d)), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb, a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb];
  };
  /** Quaternion from orthonormal basis columns (x, y, z axes expressed in world). */
  const qFromBasis = (x: KVec3, y: KVec3, z: KVec3): KQuat => {
    const m00 = x[0], m11 = y[1], m22 = z[2], tr = m00 + m11 + m22;
    let q: KQuat;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, 0.25 * s]; }
    else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [0.25 * s, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
    else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(y[0] + x[1]) / s, 0.25 * s, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
    else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, 0.25 * s, (x[1] - y[0]) / s]; }
    return qNormalize(q);
  };
  /** Engine Euler convention: rotate about X, then Y, then Z (R = Rz·Ry·Rx), radians. */
  const qFromEuler = (e: KVec3): KQuat => {
    const cx = Math.cos(e[0] / 2), cy = Math.cos(e[1] / 2), cz = Math.cos(e[2] / 2), sx = Math.sin(e[0] / 2), sy = Math.sin(e[1] / 2), sz = Math.sin(e[2] / 2);
    return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
  };
  const qToEuler = (q: KQuat): KVec3 => {
    const [x, y, z, w] = q;
    return [Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)), Math.asin(Math.max(-1, Math.min(1, 2 * (w * y - z * x)))), Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))];
  };
  /** Euler angles equivalent to `e` but nearest to `previous` per component (avoids ±π flips when keyframing). */
  const eulerNear = (e: KVec3, previous: KVec3): KVec3 => {
    const turn = (to: number, from: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return [turn(e[0], previous[0]), turn(e[1], previous[1]), turn(e[2], previous[2])];
  };
  // ---------------- random & easing ----------------
  const rng = (seed: number) => {
    let s = (seed >>> 0) || 0x9e3779b9;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const hash01 = (a: number, b = 0, c = 0): number => {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  const clamp01 = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t;
  const smooth = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
  const smoother = (t: number) => { t = clamp01(t); return t * t * t * (t * (6 * t - 15) + 10); };
  /** Smooth drift noise in [-1, 1] (sum of incommensurate sines), C∞ and seekable. */
  const drift = (t: number, seed: number): number => {
    const a = hash01(seed, 1) * 6.283, b = hash01(seed, 2) * 6.283, c = hash01(seed, 3) * 6.283;
    return (Math.sin(t * 0.73 + a) * 0.5 + Math.sin(t * 1.37 + b) * 0.3 + Math.sin(t * 2.11 + c) * 0.2);
  };
  // ---------------- curves ----------------
  /** Dense polyline through control points (centripetal Catmull–Rom or straight segments). */
  const polyline = (points: KVec3[], mode: 'catmull-rom' | 'polyline' = 'catmull-rom'): PolylineCurve => {
    if (!points.length) throw new Error('A curve needs at least one control point');
    const pts = points.length === 1 ? [points[0], add(points[0], [1e-3, 0, 0])] : points;
    const out: number[] = [];
    const pushPoint = (p: KVec3) => { const n = out.length; if (n >= 3 && Math.abs(out[n - 3] - p[0]) + Math.abs(out[n - 2] - p[1]) + Math.abs(out[n - 1] - p[2]) < 1e-9) return; out.push(p[0], p[1], p[2]); };
    if (mode === 'polyline' || pts.length === 2) {
      for (const p of pts) pushPoint(p);
    } else {
      const n = pts.length;
      const P = (i: number): KVec3 => i < 0 ? sub(scale(pts[0], 2), pts[1]) as KVec3 : i >= n ? sub(scale(pts[n - 1], 2), pts[n - 2]) as KVec3 : pts[i];
      for (let i = 0; i < n - 1; i++) {
        const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
        const kt = (a: KVec3, b: KVec3) => Math.max(1e-6, Math.sqrt(distance(a, b)));
        const t0 = 0, t1 = t0 + kt(p0, p1), t2 = t1 + kt(p1, p2), t3 = t2 + kt(p2, p3);
        const steps = Math.max(4, Math.min(256, Math.ceil(distance(p1, p2) / 1.5)));
        for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
          const t = t1 + (t2 - t1) * (k / steps);
          const A1 = lerp(p0, p1, (t - t0) / (t1 - t0)), A2 = lerp(p1, p2, (t - t1) / (t2 - t1)), A3 = lerp(p2, p3, (t - t2) / (t3 - t2));
          const B1 = lerp(A1, A2, (t - t0) / (t2 - t0)), B2 = lerp(A2, A3, (t - t1) / (t3 - t1));
          pushPoint(lerp(B1, B2, (t - t1) / (t2 - t1)));
        }
      }
    }
    if (out.length < 6) out.push(out[0] + 1e-3, out[1], out[2]);
    const m = out.length / 3, arc = new Float64Array(m);
    for (let i = 1; i < m; i++) arc[i] = arc[i - 1] + Math.hypot(out[3 * i] - out[3 * i - 3], out[3 * i + 1] - out[3 * i - 2], out[3 * i + 2] - out[3 * i - 1]);
    return { points: Float64Array.from(out), arc, length: arc[m - 1] };
  };
  /** Point and unit tangent at arc length s; beyond either end the curve continues straight. */
  const pointAt = (curve: PolylineCurve, s: number, outP: number[] | Float64Array, outT: number[] | Float64Array, offset = 0): void => {
    const { points, arc } = curve, m = arc.length;
    let i: number;
    if (s <= 0) i = 0; else if (s >= curve.length) i = m - 2; else {
      let lo = 0, hi = m - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (arc[mid] <= s) lo = mid; else hi = mid; }
      i = lo;
    }
    const seg = arc[i + 1] - arc[i] || 1e-9, f = (s - arc[i]) / seg;
    const dx = points[3 * i + 3] - points[3 * i], dy = points[3 * i + 4] - points[3 * i + 1], dz = points[3 * i + 5] - points[3 * i + 2];
    outP[offset] = points[3 * i] + dx * f; outP[offset + 1] = points[3 * i + 1] + dy * f; outP[offset + 2] = points[3 * i + 2] + dz * f;
    // Tangent blended between neighbouring segments for smooth frames.
    const l = Math.hypot(dx, dy, dz) || 1;
    let tx = dx / l, ty = dy / l, tz = dz / l;
    if (s > 0 && s < curve.length) {
      const j = f < 0.5 ? i - 1 : i + 1;
      if (j >= 0 && j < m - 1) {
        const ex = points[3 * j + 3] - points[3 * j], ey = points[3 * j + 4] - points[3 * j + 1], ez = points[3 * j + 5] - points[3 * j + 2], el = Math.hypot(ex, ey, ez) || 1;
        const w = f < 0.5 ? 0.5 - f : f - 0.5;
        tx = tx * (1 - w) + ex / el * w; ty = ty * (1 - w) + ey / el * w; tz = tz * (1 - w) + ez / el * w;
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      }
    }
    outT[offset] = tx; outT[offset + 1] = ty; outT[offset + 2] = tz;
  };
  /**
   * Rotation-minimizing frames at arc lengths start + k·spacing (k < count),
   * by the double-reflection method (Wang, Jüttler, Zheng & Liu 2008).
   */
  const frames = (curve: PolylineCurve, count: number, spacing: number, start = 0, up?: KVec3): CurveFrames => {
    const position = new Float64Array(3 * count), tangent = new Float64Array(3 * count), normal = new Float64Array(3 * count), binormal = new Float64Array(3 * count);
    for (let k = 0; k < count; k++) pointAt(curve, start + k * spacing, position, tangent, 3 * k);
    if (!count) return { count, position, tangent, normal, binormal };
    const t0: KVec3 = [tangent[0], tangent[1], tangent[2]];
    const r0 = perpendicular(t0, up ? sub(up, scale(t0, dot(up, t0))) : undefined);
    normal[0] = r0[0]; normal[1] = r0[1]; normal[2] = r0[2];
    for (let k = 0; k < count - 1; k++) {
      const a = 3 * k, b = a + 3;
      const v1x = position[b] - position[a], v1y = position[b + 1] - position[a + 1], v1z = position[b + 2] - position[a + 2];
      const c1 = v1x * v1x + v1y * v1y + v1z * v1z;
      let rLx = normal[a], rLy = normal[a + 1], rLz = normal[a + 2], tLx = tangent[a], tLy = tangent[a + 1], tLz = tangent[a + 2];
      if (c1 > 1e-12) {
        let f = 2 / c1 * (v1x * rLx + v1y * rLy + v1z * rLz); rLx -= f * v1x; rLy -= f * v1y; rLz -= f * v1z;
        f = 2 / c1 * (v1x * tLx + v1y * tLy + v1z * tLz); tLx -= f * v1x; tLy -= f * v1y; tLz -= f * v1z;
      }
      const v2x = tangent[b] - tLx, v2y = tangent[b + 1] - tLy, v2z = tangent[b + 2] - tLz, c2 = v2x * v2x + v2y * v2y + v2z * v2z;
      if (c2 > 1e-12) { const f = 2 / c2 * (v2x * rLx + v2y * rLy + v2z * rLz); rLx -= f * v2x; rLy -= f * v2y; rLz -= f * v2z; }
      // Re-orthonormalise against the tangent to stop drift.
      const d = rLx * tangent[b] + rLy * tangent[b + 1] + rLz * tangent[b + 2];
      rLx -= d * tangent[b]; rLy -= d * tangent[b + 1]; rLz -= d * tangent[b + 2];
      const l = Math.hypot(rLx, rLy, rLz);
      if (l < 1e-9) { const p = perpendicular([tangent[b], tangent[b + 1], tangent[b + 2]]); rLx = p[0]; rLy = p[1]; rLz = p[2]; }
      else { rLx /= l; rLy /= l; rLz /= l; }
      normal[b] = rLx; normal[b + 1] = rLy; normal[b + 2] = rLz;
    }
    for (let k = 0; k < count; k++) {
      const a = 3 * k; // b = t × n
      binormal[a] = tangent[a + 1] * normal[a + 2] - tangent[a + 2] * normal[a + 1];
      binormal[a + 1] = tangent[a + 2] * normal[a] - tangent[a] * normal[a + 2];
      binormal[a + 2] = tangent[a] * normal[a + 1] - tangent[a + 1] * normal[a];
    }
    return { count, position, tangent, normal, binormal };
  };
  // ---------------- crowd placement ----------------
  /** Seeded dart-throwing placement with a spatial hash; respects clearance spheres. */
  const placeCrowd = (o: CrowdPlacementOptions): CrowdPlacement => {
    const center = o.center ?? [0, 0, 0], r = o.instanceRadius;
    if (!(r > 0)) throw new Error('placeCrowd needs a positive instanceRadius');
    const half: KVec3 = o.halfExtents ?? (o.radius !== undefined ? [o.radius, o.radius, o.radius] : [10 * r, 10 * r, 10 * r]);
    const sphere = o.radius !== undefined && !o.halfExtents;
    const falloff = sphere ? 0 : Math.min(1, Math.max(0, o.falloff ?? 0));
    let volume = sphere ? 4 / 3 * Math.PI * (o.radius as number) ** 3 : 8 * half[0] * half[1] * half[2] * (o.falloff !== undefined ? Math.PI / 6 * (1 - 0.5 * falloff) : 1);
    // Solid exclusions remove their volume; membrane shells remove only the thin band they occupy.
    for (const c of o.clear ?? []) volume -= c.shell !== undefined ? 0 : 4 / 3 * Math.PI * c.radius ** 3 * 0.8;
    volume = Math.max(volume, 0);
    const maxCount = Math.min(o.maxCount ?? 2000, 20000);
    const target = Math.min(maxCount, Math.max(0, Math.round(o.count ?? (Math.min(0.45, Math.max(0, o.density ?? 0.12)) * volume / (4 / 3 * Math.PI * r ** 3)))));
    const random = rng((o.seed ?? 1) * 2654435761);
    const gap = r * 2 * (1 + (o.separation ?? 0.05)), cell = gap, grid = new Map<number, number[]>();
    const placed: number[] = [], transforms: number[] = [], seeds: number[] = [];
    // Numeric cell keys (string keys are slow in the scene VM); cells wrap every 2^20, far beyond any crowd.
    const cellKey = (cx: number, cy: number, cz: number) => ((cx & 1023) * 1024 + (cy & 1023)) * 1024 + (cz & 1023);
    // Only clearance spheres that can touch the box matter for this crowd.
    const reach = r * (1 + Math.min(0.5, Math.max(0, o.scaleJitter ?? 0.15)));
    const clear = (o.clear ?? []).filter(c => [0, 1, 2].every(k => Math.abs(c.center[k] - center[k]) <= half[k] + c.radius + reach));
    const jitter = Math.min(0.5, Math.max(0, o.scaleJitter ?? 0.15));
    let attempts = 0;
    while (placed.length / 3 < target && attempts < target * 40 + 200) {
      attempts++;
      let x: number, y: number, z: number;
      if (sphere) { do { x = random() * 2 - 1; y = random() * 2 - 1; z = random() * 2 - 1; } while (x * x + y * y + z * z > 1); x *= half[0]; y *= half[1]; z *= half[2]; }
      else {
        x = (random() * 2 - 1) * half[0]; y = (random() * 2 - 1) * half[1]; z = (random() * 2 - 1) * half[2];
        if (o.falloff !== undefined) {
          const rho = Math.sqrt((x / half[0]) ** 2 + (y / half[1]) ** 2 + (z / half[2]) ** 2);
          if (rho > 1 || (falloff > 0 && rho > 1 - falloff && random() > (1 - rho) / falloff)) continue;
        }
      }
      x += center[0]; y += center[1]; z += center[2];
      const s = 1 + jitter * (random() * 2 - 1);
      let ok = true;
      for (const c of clear) {
        const dx = x - c.center[0], dy = y - c.center[1], dz = z - c.center[2], d2 = dx * dx + dy * dy + dz * dz;
        if (c.shell !== undefined ? Math.abs(Math.sqrt(d2) - c.radius) < c.shell + r * s : d2 < (c.radius + r * s) ** 2) { ok = false; break; }
      }
      if (!ok) continue;
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      for (let dx = -1; dx <= 1 && ok; dx++) for (let dy = -1; dy <= 1 && ok; dy++) for (let dz = -1; dz <= 1 && ok; dz++) {
        const near = grid.get(cellKey(cx + dx, cy + dy, cz + dz));
        if (near) for (const j of near) { const ex = x - placed[3 * j], ey = y - placed[3 * j + 1], ez = z - placed[3 * j + 2], m = gap * 0.5 * (s + transforms[8 * j + 7]); if (ex * ex + ey * ey + ez * ez < m * m) { ok = false; break; } }
      }
      if (!ok) continue;
      const index = placed.length / 3, k = cellKey(cx, cy, cz);
      placed.push(x, y, z);
      // Uniform random rotation (Shoemake).
      const u1 = random(), u2 = random() * 2 * Math.PI, u3 = random() * 2 * Math.PI, a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
      transforms.push(x, y, z, a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3), s);
      seeds.push(Math.floor(random() * 1e9));
      const list = grid.get(k); if (list) list.push(index); else grid.set(k, [index]);
    }
    return { transforms, seeds, count: seeds.length };
  };
  // ---------------- helical layouts ----------------
  /** Rest pose (position, quaternion) of every subunit of a helical assembly; subunit local x → radial, z → axis. */
  const helicalPoses = (spec: HelicalSpec): Pose[] => {
    const n = Math.max(0, Math.floor(spec.count));
    const axis = spec.axis && spec.axis.length >= 2 ? spec.axis : [[0, 0, 0], [Math.max(spec.rise * n, 1e-3), 0, 0]] as KVec3[];
    const curve = polyline(axis, spec.curve ?? 'catmull-rom');
    const f = frames(curve, n, spec.rise, 0);
    const extra = spec.subunitRotation ? qFromEuler([spec.subunitRotation[0] * DEG, spec.subunitRotation[1] * DEG, spec.subunitRotation[2] * DEG]) : qIdentity();
    const poses: Pose[] = [];
    for (let i = 0; i < n; i++) {
      const a = 3 * i, angle = ((spec.phase ?? 0) + i * spec.twist) * DEG, c = Math.cos(angle), s = Math.sin(angle);
      const t: KVec3 = [f.tangent[a], f.tangent[a + 1], f.tangent[a + 2]], nn: KVec3 = [f.normal[a], f.normal[a + 1], f.normal[a + 2]], b: KVec3 = [f.binormal[a], f.binormal[a + 1], f.binormal[a + 2]];
      const radial: KVec3 = [nn[0] * c + b[0] * s, nn[1] * c + b[1] * s, nn[2] * c + b[2] * s];
      const side = cross(t, radial);
      poses.push({ position: [f.position[a] + radial[0] * spec.radius, f.position[a + 1] + radial[1] * spec.radius, f.position[a + 2] + radial[2] * spec.radius], rotation: qMul(qFromBasis(radial, side, t), extra) });
    }
    return poses;
  };
  /**
   * Pose of an arriving subunit at arrival fraction f ∈ [0, 1]: it travels a
   * curved path from outside the assembly, turns into place, overshoots
   * slightly toward the axis and settles exactly on the rest pose at f = 1.
   */
  const arrivalPose = (rest: Pose, f: number, o: { distance: number; overshoot?: number; seed?: number; axisTangent?: KVec3 }): Pose => {
    const seed = o.seed ?? 0;
    const radial = qRotate(rest.rotation, [1, 0, 0]), axisT = o.axisTangent ?? qRotate(rest.rotation, [0, 0, 1]);
    const side = normalize(cross(axisT, radial));
    const wob = hash01(seed, 11) * 2 - 1;
    const start = add(rest.position, add(scale(radial, o.distance), add(scale(axisT, o.distance * 0.6), scale(side, o.distance * 0.35 * wob))));
    const c1 = add(start, scale(sub(rest.position, start), 0.25));
    const c2 = add(rest.position, scale(radial, o.distance * 0.45));
    const u = smoother(f), v = 1 - u;
    let p = add(add(scale(start, v * v * v), scale(c1, 3 * v * v * u)), add(scale(c2, 3 * v * u * u), scale(rest.position, u * u * u)));
    const g = clamp01((f - 0.72) / 0.28), bump = Math.sin(Math.PI * g) * (1 - g * 0.35);
    p = add(p, scale(radial, -(o.overshoot ?? 1.2) * bump));
    const spin = qAxisAngle(normalize([hash01(seed, 21) - 0.5, hash01(seed, 22) - 0.5, hash01(seed, 23) - 0.5], [0, 1, 0]), (0.9 + hash01(seed, 24)) * (1 - smoother(clamp01(f / 0.85))));
    return { position: p, rotation: qMul(spin, rest.rotation) };
  };
  // Mirror of the engine's thermal.ts (same hashes and octaves), so the facade can follow rendered poses exactly.
  const thermalPhase = (seed: number, channel: number, octave: number) => {
    let h = Math.imul((seed | 0) ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul(channel + 1, 0x9e3779b1) ^ Math.imul(octave + 7, 0x85ebca77);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  };
  const thermalNoise = (time: number, frequency: number, seed: number, channel: number) => {
    const fr = (x: number) => x - Math.floor(x), x = time * frequency * (0.8 + 0.4 * thermalPhase(seed, channel, 9));
    return 0.5 * Math.sin(2 * Math.PI * fr(x + thermalPhase(seed, channel, 0))) + 0.3 * Math.sin(2 * Math.PI * fr(2.13 * x + thermalPhase(seed, channel, 1))) + 0.2 * Math.sin(2 * Math.PI * fr(4.37 * x + thermalPhase(seed, channel, 2)));
  };
  const thermalOffset = (t: { amplitude: number; rotation: number; frequency: number; seed: number }, time: number) => ({
    translation: [0, 1, 2].map(c => t.amplitude * thermalNoise(time, t.frequency, t.seed, c)) as KVec3,
    rotation: [3, 4, 5].map(c => t.rotation * thermalNoise(time, t.frequency, t.seed, c)) as KVec3 });
  return {
    DEG, add, sub, scale, dot, cross, length, normalize, lerp, distance, perpendicular, thermalOffset,
    qIdentity, qAxisAngle, qMul, qConj, qNormalize, qRotate, qSlerp, qFromBasis, qFromEuler, qToEuler, eulerNear,
    rng, hash01, clamp01, smooth, smoother, drift,
    polyline, pointAt, frames, placeCrowd, helicalPoses, arrivalPose,
  };
}
export type MolecularKit = ReturnType<typeof createMolecularKit>;
