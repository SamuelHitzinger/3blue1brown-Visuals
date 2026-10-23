/**
 * Dynamic rope: a seekable centreline for DNA (and anything riding it) as a pure function of time.
 *
 * `createRopeKit(kit)` is SELF-CONTAINED (installed by source in the scene VM next to kit/choreography).
 *
 * A rope has nodes at fixed material coordinates (node i ↔ arc length i·spacing along the molecule). Each
 * sample builds a target shape — the authored rest path moved by the element's rigid pose, plus thermal
 * writhe (standing bending modes with persistence-length-like amplitude scaling, no travelling waves) — and
 * then projects it onto the constraints for a fixed number of iterations: pins and routes (material ranges
 * held by moving proteins or laid along surfaces), segment lengths (contour conserved), bending smoothness
 * and sphere exclusion. The result depends only on time, so seeks are exact and playback order is irrelevant.
 *
 * Material frames: `frames(rest, bent)` returns per-node rotations that take the rest configuration to the
 * bent one (rotation-minimizing transport from the first node). The host's curve warp
 * (`curve-warp.ts`) uses the same construction, so sites, fronts and docked proteins computed here sit on
 * the atoms the engine draws.
 */
import type { KQuat, KVec3, MolecularKit } from './kit.js';

export interface RopePin {
  /** Material parameter (fractional node index). */
  param: number;
  /** Target point (Å, world). */
  target: KVec3;
  /** 0 = free … 1 = held. */
  weight: number;
  /** Optional unit tangent the rope should leave the pin along (blended over a few nodes). */
  tangent?: KVec3;
}
export interface RopeRoute {
  /** Material parameter range laid along `points` (Å, world polyline). */
  from: number; to: number;
  points: KVec3[];
  weight: number;
}
export interface RopeObstacle { center: KVec3; radius: number }
export interface RopeWrithe {
  /** Transverse amplitude of the longest mode (Å). */
  amplitude: number;
  /** Longest wavelength (Å). */
  wavelength: number;
  /** Period of the longest mode (s); shorter modes oscillate faster (compressed q-scaling). */
  period: number;
  modes: number;
  seed: number;
}
export interface RopeSpec {
  /** Node count and rest spacing (Å). */
  count: number; spacing: number;
  /** Rest shape nodes (Å, element frame) sampled at the material coordinates. */
  rest: Float64Array;
  /** Bending stiffness 0–1: the largest bend per joint goes from 150° (0) to 15° (1); dsDNA ≈ 0.7, ssDNA ≈ 0.2. */
  stiffness: number;
  iterations: number;
  writhe?: RopeWrithe;
}

export function createRopeKit(kit: MolecularKit) {
  const qMul = (a: ArrayLike<number>, b: ArrayLike<number>): KQuat => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qConj = (q: ArrayLike<number>): KQuat => [-q[0], -q[1], -q[2], q[3]];
  const qBetween = (a: ArrayLike<number>, b: ArrayLike<number>): KQuat => {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (d < -0.999999) {
      let x = 0, y = -a[2], z = a[1]; if (Math.hypot(x, y, z) < 1e-6) { x = a[2]; y = 0; z = -a[0]; }
      const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, 0];
    }
    const cx = a[1] * b[2] - a[2] * b[1], cy = a[2] * b[0] - a[0] * b[2], cz = a[0] * b[1] - a[1] * b[0], w = 1 + d, l = Math.hypot(cx, cy, cz, w);
    return [cx / l, cy / l, cz / l, w / l];
  };
  const tangent = (nodes: ArrayLike<number>, n: number, i: number): KVec3 => {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let x = nodes[3 * b] - nodes[3 * a], y = nodes[3 * b + 1] - nodes[3 * a + 1], z = nodes[3 * b + 2] - nodes[3 * a + 2];
    const l = Math.hypot(x, y, z); if (l < 1e-9) return [1, 0, 0];
    x /= l; y /= l; z /= l; return [x, y, z];
  };
  /** Rotation-minimizing frames (local +Z along the tangent) — identical to curve-warp.ts. */
  const transport = (nodes: ArrayLike<number>, n: number, first: KQuat): Float64Array => {
    const out = new Float64Array(4 * n);
    let t0 = tangent(nodes, n, 0), q = first;
    out.set(q, 0);
    for (let i = 1; i < n; i++) {
      const t1 = tangent(nodes, n, i);
      q = qMul(qBetween(t0, t1), q);
      const l = Math.hypot(q[0], q[1], q[2], q[3]); q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
      out.set(q, 4 * i); t0 = t1;
    }
    return out;
  };
  const restFrames = (rest: ArrayLike<number>, n: number) => transport(rest, n, qBetween([0, 0, 1], tangent(rest, n, 0)));
  /** Per-node rotations taking rest offsets to bent offsets (hemisphere-aligned for blending). */
  const deltas = (rest: ArrayLike<number>, restQ: Float64Array, bent: ArrayLike<number>, n: number): Float64Array => {
    const first = qMul(qBetween(tangent(rest, n, 0), tangent(bent, n, 0)), restQ.subarray(0, 4));
    const bentQ = transport(bent, n, first), out = new Float64Array(4 * n);
    for (let i = 0; i < n; i++) {
      const d = qMul(bentQ.subarray(4 * i, 4 * i + 4), qConj(restQ.subarray(4 * i, 4 * i + 4)));
      if (i > 0 && d[0] * out[4 * i - 4] + d[1] * out[4 * i - 3] + d[2] * out[4 * i - 2] + d[3] * out[4 * i - 1] < 0) { d[0] = -d[0]; d[1] = -d[1]; d[2] = -d[2]; d[3] = -d[3]; }
      out.set(d, 4 * i);
    }
    return out;
  };
  /** Uniform Catmull–Rom between nodes i, i+1 — identical to curve-warp.ts; extrapolates beyond the ends. */
  const spline = (nodes: ArrayLike<number>, n: number, param: number): KVec3 => {
    const i = Math.max(0, Math.min(n - 2, Math.floor(param))), f = param - i, fc = Math.max(0, Math.min(1, f));
    const i0 = Math.max(0, i - 1), i2 = Math.min(n - 1, i + 1), i3 = Math.min(n - 1, i + 2), f2 = fc * fc, f3 = f2 * fc;
    const w0 = -0.5 * f3 + f2 - 0.5 * fc, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * fc, w3 = 0.5 * f3 - 0.5 * f2;
    const out: KVec3 = [0, 0, 0];
    for (let c = 0; c < 3; c++) out[c] = w0 * nodes[3 * i0 + c] + w1 * nodes[3 * i + c] + w2 * nodes[3 * i2 + c] + w3 * nodes[3 * i3 + c];
    if (f !== fc) { const s = f < 0 ? f : f - 1, a0 = f < 0 ? 0 : n - 2; for (let c = 0; c < 3; c++) out[c] += s * (nodes[3 * (a0 + 1) + c] - nodes[3 * a0 + c]); }
    return out;
  };
  const blendDelta = (d: Float64Array, n: number, param: number): KQuat => {
    const i = Math.max(0, Math.min(n - 2, Math.floor(param))), f = Math.max(0, Math.min(1, param - i)), j = 4 * i;
    const q: KQuat = [d[j] + (d[j + 4] - d[j]) * f, d[j + 1] + (d[j + 5] - d[j + 1]) * f, d[j + 2] + (d[j + 6] - d[j + 2]) * f, d[j + 3] + (d[j + 7] - d[j + 3]) * f];
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  };
  /**
   * Rigid transform of the material near `param`: x_bent = R·x_rest + T for rest points close to that
   * cross-section. Returned as a pose { position: T, rotation: R } in the rope's units (Å).
   */
  const materialPose = (rest: ArrayLike<number>, bent: ArrayLike<number>, d: Float64Array, n: number, param: number) => {
    const R = blendDelta(d, n, param), cr = spline(rest, n, param), cb = spline(bent, n, param), Rc = kit.qRotate(R, cr);
    return { position: [cb[0] - Rc[0], cb[1] - Rc[1], cb[2] - Rc[2]] as KVec3, rotation: R };
  };

  // ---------------------------------------------------------------- writhe
  /** Smooth stationary noise in [-1, 1] (sum of detuned sinusoids). */
  const wave = (t: number, seed: number, k: number) => {
    const a = kit.hash01(seed, k, 1) * 6.283, b = kit.hash01(seed, k, 2) * 6.283, r = 0.8 + 0.4 * kit.hash01(seed, k, 3);
    return 0.62 * Math.sin(t * r + a) + 0.38 * Math.sin(t * r * 1.83 + b);
  };
  /**
   * Standing-mode writhe at material coordinate s (Å) and time t, in two transverse components.
   * Mode k has wavelength λ/k^0.8, amplitude ∝ λ_k^1.5 (worm-like-chain scaling) and period ∝ λ_k
   * (compressed from the physical q⁴ law so long modes are not frozen). Spatial phases are fixed per mode:
   * shapes breathe in place instead of travelling along the molecule.
   */
  const writheAt = (w: RopeWrithe, s: number, t: number): [number, number] => {
    let u = 0, v = 0;
    for (let k = 1; k <= w.modes; k++) {
      const lambda = w.wavelength / Math.pow(k, 0.8), amp = w.amplitude * Math.pow(lambda / w.wavelength, 1.5), omega = 2 * Math.PI / (w.period * lambda / w.wavelength);
      const phase = kit.hash01(w.seed, k, 7) * 6.283, phase2 = kit.hash01(w.seed, k, 8) * 6.283;
      u += amp * Math.sin(2 * Math.PI * s / lambda + phase) * wave(omega * t, w.seed, 2 * k);
      v += amp * Math.sin(2 * Math.PI * s / lambda + phase2) * wave(omega * t, w.seed, 2 * k + 1);
    }
    return [u, v];
  };

  // ---------------------------------------------------------------- solver
  /**
   * Bent nodes at one time. `base` maps rest nodes to the target frame (the element's rigid pose);
   * pins/routes/obstacles are in that same frame (Å).
   */
  const solve = (spec: RopeSpec, base: (p: KVec3) => KVec3, t: number, pins: RopePin[], routes: RopeRoute[], obstacles: RopeObstacle[]): Float64Array => {
    const n = spec.count, X = new Float64Array(3 * n);
    for (let i = 0; i < n; i++) { const p = base([spec.rest[3 * i], spec.rest[3 * i + 1], spec.rest[3 * i + 2]]); X[3 * i] = p[0]; X[3 * i + 1] = p[1]; X[3 * i + 2] = p[2]; }
    // Thermal writhe across the local tangent (transported frame of the target shape); applied after the hold
    // fit, scaled by each span's slack (tension suppresses transverse fluctuation).
    const Wr = new Float64Array(3 * n);
    if (spec.writhe && spec.writhe.amplitude > 0) {
      const frames = restFrames(X, n);
      for (let i = 0; i < n; i++) {
        const [u, v] = writheAt(spec.writhe, i * spec.spacing, t), q = frames.subarray(4 * i, 4 * i + 4);
        const ex = kit.qRotate(q as unknown as KQuat, [1, 0, 0]), ey = kit.qRotate(q as unknown as KQuat, [0, 1, 0]);
        for (let c = 0; c < 3; c++) Wr[3 * i + c] = ex[c] * u + ey[c] * v;
      }
    }
    // Per-node targets and weights from pins (split between the two neighbouring nodes) and routes.
    const T = new Float64Array(3 * n), W = new Float64Array(n);
    const hold = (i: number, p: KVec3, w: number) => {
      if (i < 0 || i >= n || w <= 0) return;
      // Strongest hold wins; equal holds average.
      if (w > W[i] + 1e-9) { W[i] = w; T[3 * i] = p[0]; T[3 * i + 1] = p[1]; T[3 * i + 2] = p[2]; }
      else if (Math.abs(w - W[i]) <= 1e-9) { T[3 * i] = (T[3 * i] + p[0]) / 2; T[3 * i + 1] = (T[3 * i + 1] + p[1]) / 2; T[3 * i + 2] = (T[3 * i + 2] + p[2]) / 2; }
    };
    for (const r of routes) {
      const curve = kit.polyline(r.points, 'catmull-rom'), a = Math.max(0, Math.ceil(r.from)), b = Math.min(n - 1, Math.floor(r.to));
      for (let i = a; i <= b; i++) {
        const u = r.to > r.from ? (i - r.from) / (r.to - r.from) : 0, P = [0, 0, 0], Tn = [0, 0, 0];
        kit.pointAt(curve, u * curve.length, P, Tn); hold(i, P as KVec3, r.weight);
      }
    }
    for (const pin of pins) {
      // A pin between nodes holds the nearest node, shifted along the local tangent so the material point lands
      // on the target (holding both neighbours would freeze that segment's length).
      const i = Math.max(0, Math.min(n - 1, Math.round(pin.param))), f = pin.param - i;
      if (Math.abs(f) < 1e-6) hold(i, pin.target, pin.weight);
      else { const tg = pin.tangent ?? tangent(X, n, i); hold(i, kit.sub(pin.target, kit.scale(tg, f * spec.spacing)), pin.weight); }
      if (pin.tangent && pin.weight > 0) {
        // Leave the pin along its tangent: nodes on either side are held along the line, fading with distance.
        for (let k = 1; k <= 2; k++) for (const sgn of [-1, 1]) {
          const j = Math.round(pin.param) + sgn * k;
          hold(j, kit.add(pin.target, kit.scale(pin.tangent, sgn * k * spec.spacing)), pin.weight * (k === 1 ? 0.8 : 0.45));
        }
      }
    }
    // Fit the target shape to the holds span by span, conserving contour: each span between consecutive holds
    // is turned onto its new chord and scaled along it, and slack goes into one smooth bulge on a slowly turning
    // seeded side (never flipping). Free ends follow their last hold rigidly. Projection then only polishes.
    const held: number[] = []; for (let i = 0; i < n; i++) if (W[i] > 0) held.push(i);
    if (held.length) {
      const E = (i: number): KVec3 => [X[3 * i] + (T[3 * i] - X[3 * i]) * W[i], X[3 * i + 1] + (T[3 * i + 1] - X[3 * i + 1]) * W[i], X[3 * i + 2] + (T[3 * i + 2] - X[3 * i + 2]) * W[i]];
      const Y = new Float64Array(X), seed = spec.writhe?.seed ?? 1;
      const first = held[0], last = held[held.length - 1], e0 = E(first), e1 = E(last);
      // Free ends: rigid follow of their hold, full writhe fading in from the hold over a few nodes.
      for (let i = 0; i < first; i++) { const k = Math.min(1, (first - i) / 3); for (let c = 0; c < 3; c++) Y[3 * i + c] = X[3 * i + c] + e0[c] - X[3 * first + c] + Wr[3 * i + c] * k; }
      for (let i = last + 1; i < n; i++) { const k = Math.min(1, (i - last) / 3); for (let c = 0; c < 3; c++) Y[3 * i + c] = X[3 * i + c] + e1[c] - X[3 * last + c] + Wr[3 * i + c] * k; }
      for (const h of held) { const e = E(h); Y[3 * h] = e[0]; Y[3 * h + 1] = e[1]; Y[3 * h + 2] = e[2]; }
      for (let k = 0; k + 1 < held.length; k++) {
        const a = held[k], b = held[k + 1]; if (b - a < 2) continue;
        const Xa: KVec3 = [X[3 * a], X[3 * a + 1], X[3 * a + 2]], Ea = E(a), Eb = E(b);
        const c0v = kit.sub([X[3 * b], X[3 * b + 1], X[3 * b + 2]], Xa), c1v = kit.sub(Eb, Ea), c0 = kit.length(c0v), c1 = kit.length(c1v);
        const d1 = c1 > 1e-6 ? kit.scale(c1v, 1 / c1) : kit.normalize(c0v, [1, 0, 0]);
        const R = c0 > 1e-6 ? qBetween(kit.scale(c0v, 1 / c0), d1) : [0, 0, 0, 1] as KQuat, stretch = c0 > 1e-6 ? c1 / c0 : 1;
        let arc = 0, prev = Ea;
        const fit: KVec3[] = [];
        for (let i = a + 1; i < b; i++) {
          const v = kit.qRotate(R, kit.sub([X[3 * i], X[3 * i + 1], X[3 * i + 2]], Xa)), along = kit.dot(v, d1);
          const p = kit.add(Ea, kit.add(kit.scale(d1, along * stretch), kit.sub(v, kit.scale(d1, along))));
          fit.push(p); arc += kit.distance(prev, p); prev = p;
        }
        arc += kit.distance(prev, Eb);
        const Lr = (b - a) * spec.spacing, H = arc < Lr ? (2 * arc / Math.PI) * Math.sqrt(Lr / Math.max(arc, 1e-6) - 1) : 0;
        let side: KVec3 = [Math.sin(seed + 1.3 * k), Math.cos(1.7 * seed + k), Math.sin(2.3 * seed + 0.7 * k)];
        side = kit.normalize(kit.sub(side, kit.scale(d1, kit.dot(side, d1))), kit.perpendicular(d1));
        side = kit.qRotate(kit.qAxisAngle(d1, 0.5 * Math.sin(0.23 * t + seed + k)), side);
        // Writhe in proportion to slack: a taut span (chord ≈ contour) barely undulates; ends of a span are held.
        const slack = Math.max(0, Math.min(1, 4 * (1 - c1 / Lr)));
        for (let i = a + 1; i < b; i++) {
          const u = (i - a) / (b - a), env = Math.sin(Math.PI * u), p = kit.add(fit[i - a - 1], kit.scale(side, H * env));
          const k = slack * Math.min(1, 3 * env);
          Y[3 * i] = p[0] + Wr[3 * i] * k; Y[3 * i + 1] = p[1] + Wr[3 * i + 1] * k; Y[3 * i + 2] = p[2] + Wr[3 * i + 2] * k;
        }
      }
      X.set(Y);
    } else for (let i = 0; i < 3 * n; i++) X[i] += Wr[i];
    // Constraint projection (fixed iteration count: deterministic and continuous in its inputs).
    const L = spec.spacing, inv = new Float64Array(n);
    for (let i = 0; i < n; i++) inv[i] = 1 - W[i];
    // `stiffness` 0–1 maps to the largest bend per joint: 0 → 150°, 1 → 15°.
    const maxBend = (150 - 135 * Math.max(0, Math.min(1, spec.stiffness))) * Math.PI / 180, minSkip = 2 * L * Math.cos(maxBend / 2);
    for (let it = 0; it < spec.iterations; it++) {
      // Bending: no joint sharper than the maximum bend angle (a minimum i–i+2 distance). Unlike Laplacian
      // smoothing this never shortens the contour, so slack stays in smooth bends instead of kinks.
      if (minSkip > 0) for (let i = 0; i + 2 < n; i++) {
        const j = i + 2, wi = inv[i], wj = inv[j], w = wi + wj;
        if (w <= 0) continue;
        const dx = X[3 * j] - X[3 * i], dy = X[3 * j + 1] - X[3 * i + 1], dz = X[3 * j + 2] - X[3 * i + 2], d = Math.hypot(dx, dy, dz) || 1e-9;
        if (d >= minSkip) continue;
        const e = (d - minSkip) / (d * w) * 0.5;
        X[3 * i] += dx * e * wi; X[3 * i + 1] += dy * e * wi; X[3 * i + 2] += dz * e * wi;
        X[3 * j] -= dx * e * wj; X[3 * j + 1] -= dy * e * wj; X[3 * j + 2] -= dz * e * wj;
      }
      // Holds: pinned material moves onto its target (partial weights blend); lengths below respect them.
      for (const i of held) for (let c = 0; c < 3; c++) X[3 * i + c] += (T[3 * i + c] - X[3 * i + c]) * W[i];
      // Exclusion spheres (free material only).
      for (const o of obstacles) for (let i = 0; i < n; i++) {
        if (inv[i] <= 0) continue;
        const dx = X[3 * i] - o.center[0], dy = X[3 * i + 1] - o.center[1], dz = X[3 * i + 2] - o.center[2], d = Math.hypot(dx, dy, dz);
        if (d >= o.radius || d < 1e-9) continue;
        const push = (o.radius - d) / d * inv[i];
        X[3 * i] += dx * push; X[3 * i + 1] += dy * push; X[3 * i + 2] += dz * push;
      }
      // Segment lengths last (two sweeps, opposite directions, so no end is privileged).
      for (const forward of [it % 2 === 0, it % 2 !== 0]) for (let s = 0; s < n - 1; s++) {
        const i = forward ? s : n - 2 - s, j = i + 1, wi = inv[i], wj = inv[j], w = wi + wj;
        if (w <= 0) continue;
        const dx = X[3 * j] - X[3 * i], dy = X[3 * j + 1] - X[3 * i + 1], dz = X[3 * j + 2] - X[3 * i + 2], d = Math.hypot(dx, dy, dz) || 1e-9, e = (d - L) / (d * w);
        X[3 * i] += dx * e * wi; X[3 * i + 1] += dy * e * wi; X[3 * i + 2] += dz * e * wi;
        X[3 * j] -= dx * e * wj; X[3 * j + 1] -= dy * e * wj; X[3 * j + 2] -= dz * e * wj;
      }
    }
    return X;
  };

  return { qMul, qConj, qBetween, tangent, transport, restFrames, deltas, spline, blendDelta, materialPose, writheAt, solve };
}
export type RopeKit = ReturnType<typeof createRopeKit>;
