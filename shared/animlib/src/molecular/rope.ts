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
/** Exclusion capsule (Å): segment a–b inflated by radius; a sphere when `b` is omitted. */
export interface RopeObstacle { center: KVec3; to?: KVec3; radius: number }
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
  /** Optional per-segment rest-length multipliers (count − 1): stretched material (ssDNA inside RAD51 is ~1.5×). */
  stretch?: Float64Array;
  /** Rest shape nodes (Å, element frame) sampled at the material coordinates. */
  rest: Float64Array;
  /** Bending stiffness 0–1: the largest bend per joint goes from 150° (0) to 15° (1); dsDNA ≈ 0.7, ssDNA ≈ 0.2. */
  stiffness: number;
  iterations: number;
  writhe?: RopeWrithe;
  /** Per-node single-strandedness 0–1 (time-varying): 1 bends like ssDNA (sharp joints, short irregular writhe),
   *  0 keeps the rope's own stiffness and writhe; resected or unpaired stretches go floppy as they appear. */
  flex?: Float64Array;
}

export function createRopeKit(kit: MolecularKit) {
  // Inside the factory: it is serialized with toString() into the scene sandbox, so it may not close over module scope.
  /** ssDNA behaviour blended in by `flex`: persistence ~2–3 nm → short, strong, fast, irregular fluctuations. */
  const SINGLE_STRAND = { stiffness: 0.12, wavelength: 70, amplitude: 13, period: 1.7, modes: 5 } as const;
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
   * (compressed from the physical q⁴ law so long modes are not frozen). Wavelengths are detuned per mode, the
   * amplitude varies along the strand, and spatial phases wander slowly (no visible regular waveform); still
   * shapes breathe in place instead of travelling along the molecule.
   */
  const writheAt = (w: RopeWrithe, s: number, t: number): [number, number] => {
    let u = 0, v = 0;
    for (let k = 1; k <= w.modes; k++) {
      // Detuned wavelengths, an amplitude envelope that varies along the strand, and a slowly wandering spatial
      // phase: a pure standing sinusoid reads as a designed wave, not a thermally fluctuating polymer.
      const lambda = w.wavelength / Math.pow(k, 0.8) * (0.8 + 0.4 * kit.hash01(w.seed, k, 9)), amp = w.amplitude * Math.pow(lambda / w.wavelength, 1.5), omega = 2 * Math.PI / (w.period * lambda / w.wavelength);
      const phase = kit.hash01(w.seed, k, 7) * 6.283, phase2 = kit.hash01(w.seed, k, 8) * 6.283;
      const envelope = 0.55 + 0.45 * wave(s / (1.7 * lambda), w.seed, 40 + k), drift = 0.9 * wave(omega * t / 3.1, w.seed, 60 + k);
      u += amp * envelope * Math.sin(2 * Math.PI * s / lambda + phase + drift) * wave(omega * t, w.seed, 2 * k);
      v += amp * envelope * Math.sin(2 * Math.PI * s / lambda + phase2 - drift) * wave(omega * t, w.seed, 2 * k + 1);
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
    /** Rest length of segment i (between nodes i and i + 1). */
    const seg = (i: number) => spec.spacing * (spec.stretch ? spec.stretch[Math.max(0, Math.min(n - 2, i))] : 1);
    for (let i = 0; i < n; i++) { const p = base([spec.rest[3 * i], spec.rest[3 * i + 1], spec.rest[3 * i + 2]]); X[3 * i] = p[0]; X[3 * i + 1] = p[1]; X[3 * i + 2] = p[2]; }
    // Thermal writhe across the local tangent (transported frame of the target shape); applied after the hold
    // fit, scaled by each span's slack (tension suppresses transverse fluctuation).
    const Wr = new Float64Array(3 * n), flex = spec.flex && spec.flex.length === n ? spec.flex : undefined;
    const anyFlex = flex ? flex.some(f => f > 1e-6) : false;
    if ((spec.writhe && spec.writhe.amplitude > 0) || anyFlex) {
      const frames = restFrames(X, n);
      const ss = anyFlex ? { ...SINGLE_STRAND, seed: (spec.writhe?.seed ?? 1) + 17 } : undefined;
      for (let i = 0; i < n; i++) {
        const f = flex ? flex[i] : 0;
        let [u, v] = spec.writhe && spec.writhe.amplitude > 0 ? writheAt(spec.writhe, i * spec.spacing, t) : [0, 0];
        if (ss && f > 0) { const [su, sv] = writheAt(ss, i * spec.spacing, t); u = u * (1 - f) + su * f; v = v * (1 - f) + sv * f; }
        const q = frames.subarray(4 * i, 4 * i + 4);
        const ex = kit.qRotate(q as unknown as KQuat, [1, 0, 0]), ey = kit.qRotate(q as unknown as KQuat, [0, 1, 0]);
        for (let c = 0; c < 3; c++) Wr[3 * i + c] = ex[c] * u + ey[c] * v;
      }
    }
    // Per-node targets and weights from pins (split between the two neighbouring nodes) and routes.
    // Holds on one node combine symmetrically: the target is the weight-averaged target and the weight is
    // 1 − Π(1 − wₖ). Continuous in every weight and independent of the order holds are listed in.
    const T = new Float64Array(3 * n), W = new Float64Array(n), SW = new Float64Array(n), FREE = new Float64Array(n).fill(1);
    const hold = (i: number, p: KVec3, w: number) => {
      if (i < 0 || i >= n || w <= 0) return;
      T[3 * i] += p[0] * w; T[3 * i + 1] += p[1] * w; T[3 * i + 2] += p[2] * w; SW[i] += w; FREE[i] *= 1 - Math.min(1, w);
    };
    const finishHolds = () => { for (let i = 0; i < n; i++) if (SW[i] > 0) { T[3 * i] /= SW[i]; T[3 * i + 1] /= SW[i]; T[3 * i + 2] /= SW[i]; W[i] = 1 - FREE[i]; } };
    for (const r of routes) {
      // Material is laid along the path by arc length (node spacing), never stretched to fill it: a lane longer than
      // the material is covered only as far as the material reaches.
      const curve = kit.polyline(r.points, 'catmull-rom'), a = Math.max(0, Math.ceil(r.from)), b = Math.min(n - 1, Math.floor(r.to));
      let acc = (a - r.from) * seg(Math.max(0, a - 1));
      for (let i = a; i <= b; i++) {
        if (i > a) acc += seg(i - 1);
        const arcAt = acc, P = [0, 0, 0], Tn = [0, 0, 0];
        // Nodes near the lane's end fade out over one spacing, so a moving lane never drops a node abruptly.
        const fade = Math.max(0, Math.min(1, (curve.length - arcAt) / spec.spacing));
        if (fade <= 0) break;
        kit.pointAt(curve, Math.min(arcAt, curve.length), P, Tn); hold(i, P as KVec3, r.weight * fade);
      }
    }
    for (const pin of pins) {
      // A pin between nodes holds both neighbours (weights min(1, 2·share): both fully held midway, so the pin stays
      // firm) with targets shifted along the tangent so the material point lands on the target; continuous as it slides.
      const p = Math.max(0, Math.min(n - 1, pin.param)), i = Math.min(n - 2, Math.floor(p)), f = p - i, tg = pin.tangent ?? tangent(X, n, Math.round(p));
      if (f < 1e-6) hold(i, pin.target, pin.weight);
      else if (f > 1 - 1e-6) hold(i + 1, pin.target, pin.weight);
      else { hold(i, kit.sub(pin.target, kit.scale(tg, f * spec.spacing)), pin.weight * Math.min(1, 2 * (1 - f))); hold(i + 1, kit.add(pin.target, kit.scale(tg, (1 - f) * spec.spacing)), pin.weight * Math.min(1, 2 * f)); }
      if (pin.tangent && pin.weight > 0) {
        // Leave the pin along its tangent: material on either side is held along the line, fading with distance
        // (split between nodes like the pin itself, so sliding stays continuous).
        for (let k = 1; k <= 2; k++) for (const sgn of [-1, 1]) {
          const q = p + sgn * k, j = Math.floor(q), g = q - j, w = pin.weight * (k === 1 ? 0.8 : 0.45);
          const at = (node: number) => kit.add(pin.target, kit.scale(pin.tangent!, (node - p) * spec.spacing));
          hold(j, at(j), w * (1 - g)); if (g > 1e-6) hold(j + 1, at(j + 1), w * g);
        }
      }
    }
    finishHolds();
    // Writhe envelope: suppressed near holds in proportion to their weight (continuous in the weights).
    const held: number[] = []; for (let i = 0; i < n; i++) if (W[i] > 0) held.push(i);
    const env = new Float64Array(n).fill(1);
    for (const h of held) for (let j = Math.max(0, h - 3); j <= Math.min(n - 1, h + 3); j++) env[j] *= 1 - W[h] * Math.max(0, 1 - Math.abs(j - h) / 3.5);
    // Fit the shape to the holds with one order-free, weight-continuous solve: the displacement field d minimizes
    //   Σᵢ κᵢ |dᵢ − tᵢ|² + Σᵢ |dᵢ₊₁ − dᵢ|² + μ Σᵢ |dᵢ|²,   κᵢ = Wᵢ / (1 − Wᵢ + 10⁻³),  tᵢ = Tᵢ − Xᵢ,
    // i.e. holds pull their material to the target (exactly at weight 1, not at all at weight 0), material between
    // holds interpolates their displacements, and free ends follow rigidly. Tridiagonal (Thomas) per axis. No
    // partition of the rope enters, so engaging, releasing or reordering holds never makes the shape jump; slack
    // is taken up by the projection below (buckling along the writhe, continuous in time).
    const X0 = Float64Array.from(X);
    if (held.length) {
      // Hold stiffness scaled by the local compliance of the chain (the nearest other holds, weight-continuous), so a
      // partial hold moves its material about in proportion to its weight instead of snapping free at the very end.
      const kappa = new Float64Array(n);
      for (const i of held) {
        let c = 1e-3;
        for (const j of held) if (j !== i) c = Math.max(c, W[j] / Math.abs(i - j));
        kappa[i] = W[i] >= 1 ? 1e6 : c * W[i] / (1 - W[i]);
      }
      const mu = 1e-4, a = new Float64Array(n), bdiag = new Float64Array(n), cc = new Float64Array(n), rhs = new Float64Array(n), cp = new Float64Array(n), dp = new Float64Array(n);
      for (let axis = 0; axis < 3; axis++) {
        for (let i = 0; i < n; i++) {
          const k = kappa[i], left = i > 0 ? 1 : 0, right = i < n - 1 ? 1 : 0;
          a[i] = -left; cc[i] = -right; bdiag[i] = left + right + mu + k; rhs[i] = k * (T[3 * i + axis] - X[3 * i + axis]);
        }
        cp[0] = cc[0] / bdiag[0]; dp[0] = rhs[0] / bdiag[0];
        for (let i = 1; i < n; i++) { const m = bdiag[i] - a[i] * cp[i - 1]; cp[i] = cc[i] / m; dp[i] = (rhs[i] - a[i] * dp[i - 1]) / m; }
        let d = dp[n - 1]; X[3 * (n - 1) + axis] += d;
        for (let i = n - 2; i >= 0; i--) { d = dp[i] - cp[i] * d; X[3 * i + axis] += d; }
      }
    }
    // Slack bulges, continuous in the hold weights and positions. Anchors are pins (at their continuous material
    // position, however they are split across nodes) and route ends; every pair of anchors (a, b) contributes the
    // bulge taking up the contour slack between them, weighted by P = w_a · w_b · Π (1 − w) over anchors and routes
    // strictly between — the weight that a and b are consecutive. As anchors engage, release or slide, bulges hand
    // over smoothly. Each bulge bows toward the target shape's own side of the chord (seeded side as fallback).
    const anchors: { p: number; w: number; until?: number }[] = [];
    for (const pin of pins) if (pin.weight > 0) anchors.push({ p: Math.max(0, Math.min(n - 1, pin.param)), w: pin.weight });
    for (const r of routes) if (r.weight > 0) anchors.push({ p: Math.max(0, Math.min(n - 1, r.from)), w: r.weight, until: Math.max(0, Math.min(n - 1, r.to)) });
    anchors.sort((x, y) => x.p - y.p);
    if (anchors.length > 1) {
      const seed = spec.writhe?.seed ?? 1, B = new Float64Array(3 * n);
      const at = (A: Float64Array, q: number): KVec3 => { const i = Math.max(0, Math.min(n - 2, Math.floor(q))), f = q - i; return [A[3 * i] + (A[3 * i + 3] - A[3 * i]) * f, A[3 * i + 1] + (A[3 * i + 4] - A[3 * i + 1]) * f, A[3 * i + 2] + (A[3 * i + 5] - A[3 * i + 2]) * f]; };
      for (let x = 0; x < anchors.length; x++) {
        const A0 = anchors[x], pa = A0.until ?? A0.p;
        let pass = 1;
        for (let y = x + 1; y < anchors.length && pass > 1e-4; y++) {
          const A1 = anchors[y], pb = A1.p, P = A0.w * A1.w * pass;
          pass *= 1 - A1.w;
          if (P < 1e-4 || pb - pa < 1.5) continue;
          // Contour of the fitted shape between the anchors (fractional ends).
          let arc = 0, prev = at(X, pa);
          for (let i = Math.floor(pa) + 1; i < pb; i++) { const q: KVec3 = [X[3 * i], X[3 * i + 1], X[3 * i + 2]]; arc += kit.distance(prev, q); prev = q; }
          const Xb = at(X, pb); arc += kit.distance(prev, Xb);
          let Lr = 0; for (let i = Math.floor(pa); i < Math.ceil(pb); i++) Lr += seg(i) * (Math.min(pb, i + 1) - Math.max(pa, i));
          const eps = arc < Lr ? Lr / Math.max(arc, 1e-6) - 1 : 0;
          if (eps <= 0) continue;
          const H = (2 * arc / Math.PI) * eps / Math.sqrt(eps + 0.03), Xa = at(X, pa), d1 = kit.normalize(kit.sub(Xb, Xa), [1, 0, 0]);
          const pm = (pa + pb) / 2, off = kit.sub(at(X0, pm), kit.lerp(Xa, Xb, 0.5)), offPerp = kit.sub(off, kit.scale(d1, kit.dot(off, d1))), k = Math.min(1, kit.length(offPerp) / (0.15 * Lr));
          const q = 0.37 * (pa + pb);
          let seeded: KVec3 = [Math.sin(seed + 1.3 * q), Math.cos(1.7 * seed + q), Math.sin(2.3 * seed + 0.7 * q)];
          seeded = kit.normalize(kit.sub(seeded, kit.scale(d1, kit.dot(seeded, d1))), kit.perpendicular(d1));
          seeded = kit.qRotate(kit.qAxisAngle(d1, 0.5 * Math.sin(0.23 * t + seed + q)), seeded);
          const side = kit.normalize(kit.add(kit.scale(kit.normalize(offPerp, seeded), k), kit.scale(seeded, 1 - k)), seeded);
          for (let i = Math.ceil(pa); i <= Math.floor(pb); i++) {
            const e = P * H * Math.sin(Math.PI * Math.max(0, Math.min(1, (i - pa) / (pb - pa))));
            B[3 * i] += side[0] * e; B[3 * i + 1] += side[1] * e; B[3 * i + 2] += side[2] * e;
          }
        }
      }
      for (let i = 0; i < 3 * n; i++) X[i] += B[i];
    }
    // Writhe after the fit: the fit's slack comes only from the (slowly changing) hold geometry, so fast writhe
    // never toggles a span between taut and slack.
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) X[3 * i + c] += Wr[3 * i + c] * env[i];
    // Constraint projection (fixed iteration count: deterministic and continuous in its inputs).
    const L = spec.spacing, inv = new Float64Array(n), Wpass = new Float64Array(n), passes = Math.max(1, spec.iterations);
    for (let i = 0; i < n; i++) { inv[i] = 1 - W[i]; Wpass[i] = W[i] >= 1 ? 1 : 1 - Math.pow(1 - W[i], 1 / passes); }
    // `stiffness` 0–1 maps to the largest bend per joint: 0 → 150°, 1 → 15°.
    const skipFor = (stiffness: number) => 2 * L * Math.cos((150 - 135 * Math.max(0, Math.min(1, stiffness))) * Math.PI / 180 / 2);
    const minSkip = skipFor(spec.stiffness), minSkipAll = minSkip;
    // Per joint: blend toward ssDNA flexibility by the joint's single-strandedness.
    const skips = flex && anyFlex ? Float64Array.from({ length: Math.max(0, n - 2) }, (_, i) => skipFor(spec.stiffness + (SINGLE_STRAND.stiffness - spec.stiffness) * (flex[i] + flex[i + 1] + flex[i + 2]) / 3)) : undefined;
    const F = Float64Array.from(X);
    for (let it = 0; it < spec.iterations; it++) {
      // Bending: no joint sharper than the maximum bend angle (a minimum i–i+2 distance). Unlike Laplacian
      // smoothing this never shortens the contour, so slack stays in smooth bends instead of kinks.
      if (minSkip > 0 || skips) for (let i = 0; i + 2 < n; i++) {
        const minSkip = skips ? skips[i] : minSkipAll;
        const j = i + 2, wi = inv[i], wj = inv[j], w = wi + wj;
        if (w <= 0) continue;
        let dx = X[3 * j] - X[3 * i], dy = X[3 * j + 1] - X[3 * i + 1], dz = X[3 * j + 2] - X[3 * i + 2];
        const d = Math.hypot(dx, dy, dz);
        if (d >= minSkip) continue;
        // In a tight fold the pair's own direction is ill-defined: blend toward the same pair's direction in the
        // fitted shape (continuous in time), so the push never flips sides between frames.
        const k = Math.max(0, Math.min(1, d / (0.5 * minSkip))), fx = F[3 * j] - F[3 * i], fy = F[3 * j + 1] - F[3 * i + 1], fz = F[3 * j + 2] - F[3 * i + 2], fl = Math.hypot(fx, fy, fz) || 1;
        dx = dx / (d || 1) * k + fx / fl * (1 - k); dy = dy / (d || 1) * k + fy / fl * (1 - k); dz = dz / (d || 1) * k + fz / fl * (1 - k);
        const ul = Math.hypot(dx, dy, dz) || 1, e = (d - minSkip) / w * 0.5 / ul;
        X[3 * i] += dx * e * wi; X[3 * i + 1] += dy * e * wi; X[3 * i + 2] += dz * e * wi;
        X[3 * j] -= dx * e * wj; X[3 * j + 1] -= dy * e * wj; X[3 * j + 2] -= dz * e * wj;
      }
      // Holds: pinned material moves onto its target. Per-pass weights compound to the hold weight over all
      // passes, so a partial hold is partial (not effectively full) and releases continuously.
      for (const i of held) { const w = Wpass[i]; for (let c = 0; c < 3; c++) X[3 * i + c] += (T[3 * i + c] - X[3 * i + c]) * w; }
      // Exclusion capsules (free material only): push away from the closest point on each segment. Pushes are
      // softened (half the penetration per pass) so the projection settles instead of flipping between sides.
      for (const o of obstacles) {
        const b = o.to ?? o.center, ux = b[0] - o.center[0], uy = b[1] - o.center[1], uz = b[2] - o.center[2], uu = ux * ux + uy * uy + uz * uz;
        for (let i = 0; i < n; i++) {
          if (inv[i] <= 0) continue;
          const px = X[3 * i] - o.center[0], py = X[3 * i + 1] - o.center[1], pz = X[3 * i + 2] - o.center[2];
          const f = uu > 1e-9 ? Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / uu)) : 0;
          let dx = px - ux * f, dy = py - uy * f, dz = pz - uz * f;
          const d = Math.hypot(dx, dy, dz);
          if (d >= o.radius) continue;
          // Deep inside, the node's own side is ill-defined (it flips between frames): blend toward the side the
          // authored target shape (X0: rest pose under the rigid motion, continuous in time) is on.
          const qx = X0[3 * i] - o.center[0], qy = X0[3 * i + 1] - o.center[1], qz = X0[3 * i + 2] - o.center[2];
          const g = uu > 1e-9 ? Math.max(0, Math.min(1, (qx * ux + qy * uy + qz * uz) / uu)) : 0;
          let fx = qx - ux * g, fy = qy - uy * g, fz = qz - uz * g; const fl = Math.hypot(fx, fy, fz);
          if (fl < 1e-9) { fx = dx; fy = dy; fz = dz; }
          const k = Math.max(0, Math.min(1, d / (0.6 * o.radius))), nl = Math.max(d, 1e-9), ml = Math.max(Math.hypot(fx, fy, fz), 1e-9);
          dx = dx / nl * k + fx / ml * (1 - k); dy = dy / nl * k + fy / ml * (1 - k); dz = dz / nl * k + fz / ml * (1 - k);
          const ul = Math.hypot(dx, dy, dz); if (ul < 1e-9) continue;
          const push = 0.5 * (o.radius - d) / ul * inv[i];
          X[3 * i] += dx * push; X[3 * i + 1] += dy * push; X[3 * i + 2] += dz * push;
        }
      }
      // Segment lengths last (two sweeps, opposite directions, so no end is privileged).
      for (const forward of [it % 2 === 0, it % 2 !== 0]) for (let s = 0; s < n - 1; s++) {
        const i = forward ? s : n - 2 - s, j = i + 1, wi = inv[i], wj = inv[j], w = wi + wj;
        if (w <= 0) continue;
        const dx = X[3 * j] - X[3 * i], dy = X[3 * j + 1] - X[3 * i + 1], dz = X[3 * j + 2] - X[3 * i + 2], d = Math.hypot(dx, dy, dz) || 1e-9, e = (d - seg(i)) / (d * w);
        X[3 * i] += dx * e * wi; X[3 * i + 1] += dy * e * wi; X[3 * i + 2] += dz * e * wi;
        X[3 * j] -= dx * e * wj; X[3 * j + 1] -= dy * e * wj; X[3 * j + 2] -= dz * e * wj;
      }
    }
    return X;
  };

  return { qMul, qConj, qBetween, tangent, transport, restFrames, deltas, spline, blendDelta, materialPose, writheAt, solve };
}
export type RopeKit = ReturnType<typeof createRopeKit>;
