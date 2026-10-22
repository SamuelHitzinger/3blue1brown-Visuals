/**
 * Molecular choreography: pure, deterministic, seekable motion samplers.
 *
 * `createChoreography(kit)` is SELF-CONTAINED (installable by source inside the
 * QuickJS scene VM). Every helper returns a sampler `u ∈ [0, 1] → Pose`
 * expressed in a reference frame (world, or the local frame of a partner
 * element so motion tracks a moving partner). Motion reads molecular: slow,
 * curved drift with low-frequency wander, orientation settled before contact,
 * a staged final approach with a slight overshoot, zero velocity at both ends.
 * `keyframes()` converts any sampler into timed keyframes for engines that
 * prefer tracks over per-frame bindings.
 */
import type { KQuat, KVec3, MolecularKit, Pose } from './kit.js';

export interface Site {
  /** Attachment point in the element's local frame (world units, i.e. Å × scale). */
  position: KVec3;
  /** Outward unit normal of the binding face (local frame). */
  normal: KVec3;
  /** Optional in-plane reference direction (local frame) fixing the spin about the normal. */
  up?: KVec3;
}
export interface ApproachOptions {
  /** Destination point in the reference frame. */
  to: KVec3;
  /** Stop this far short of `to` (default 0). */
  gap?: number;
  /** Final orientation in the reference frame (default: keep the starting orientation). */
  rotation?: KQuat;
  /** Wander amplitude (default 6% of the travel distance). */
  drift?: number;
  /** Sideways bend of the path as a fraction of its length (default 0.2). */
  bend?: number;
  /** Keep-out sphere (reference frame) the path bends around. */
  avoid?: { center: KVec3; radius: number };
  seed?: number;
}
export interface DockOptions {
  /** Site on the partner (partner-local frame). */
  site: Site;
  /** Site on the moving element (its own local frame). Default: the point facing the partner. */
  ownSite?: Site;
  /** Distance of the pre-contact pause point above the site (default 2 × moverRadius). */
  standoff?: number;
  /** Bounding radii used for clearance (partner, mover). */
  partnerRadius?: number; moverRadius?: number;
  /** Final gap between the sites (default 0). */
  gap?: number;
  /** Overshoot depth past the contact (default 3% of standoff). */
  overshoot?: number;
  drift?: number;
  seed?: number;
}
export interface ReleaseOptions { direction?: KVec3; distance: number; spin?: number; drift?: number; seed?: number }
export interface HingeOptions {
  /** Pivot point in the element's local frame (world units). */
  pivot: KVec3;
  /** Rotation axis in the element's local frame. */
  axis: KVec3;
  /** Radians (right-handed about axis). */
  angle: number;
  /** 'settle' (default) swings past by `overshoot` and eases back; 'smooth' has no overshoot. */
  ease?: 'settle' | 'smooth' | 'linear';
  /** Peak overshoot as a fraction of the angle (default 0.08). */
  overshoot?: number;
}
export type Sampler = (u: number) => Pose;

export function createChoreography(kit: MolecularKit) {
  const { add, sub, scale, normalize, cross, dot, length, lerp, qSlerp, qMul, qConj, qRotate, qFromBasis, qAxisAngle, smoother, smooth, clamp01, drift, hash01, perpendicular } = kit;
  const bezier = (p0: KVec3, p1: KVec3, p2: KVec3, p3: KVec3, v: number): KVec3 => {
    const w = 1 - v;
    return add(add(scale(p0, w * w * w), scale(p1, 3 * w * w * v)), add(scale(p2, 3 * w * v * v), scale(p3, v * v * v)));
  };
  const wander = (u: number, seed: number, amplitude: number): KVec3 => {
    const t = u * 3.1;
    return [drift(t, seed) * amplitude, drift(t, seed + 17) * amplitude, drift(t, seed + 31) * amplitude];
  };
  /** Pose composition: frame ∘ local. */
  const compose = (frame: Pose, local: Pose): Pose => ({ position: add(frame.position, qRotate(frame.rotation, local.position)), rotation: qMul(frame.rotation, local.rotation) });
  /** Express a world pose in a frame's local coordinates. */
  const relative = (frame: Pose, world: Pose): Pose => { const inv = qConj(frame.rotation); return { position: qRotate(inv, sub(world.position, frame.position)), rotation: qMul(inv, world.rotation) }; };
  const pushOut = (p: KVec3, avoid: { center: KVec3; radius: number } | undefined, weight: number): KVec3 => {
    if (!avoid || weight <= 0) return p;
    const d = sub(p, avoid.center), l = length(d);
    if (l >= avoid.radius) return p;
    const dir = l > 1e-9 ? scale(d, 1 / l) : [0, 1, 0] as KVec3;
    return add(p, scale(dir, (avoid.radius - l) * weight));
  };

  /** Curved, wandering travel to a point; ends at rest. */
  const approach = (from: Pose, o: ApproachOptions): Sampler => {
    const seed = o.seed ?? 1;
    const dir = sub(o.to, from.position), dist = length(dir);
    const end = dist > 1e-9 ? sub(o.to, scale(dir, Math.min(o.gap ?? 0, dist) / dist)) : o.to;
    const travel = sub(end, from.position), L = length(travel);
    const side = L > 1e-9 ? perpendicular(scale(travel, 1 / L), normalize([hash01(seed, 1) - 0.5, hash01(seed, 2) - 0.5, hash01(seed, 3) - 0.5], [0, 0, 1])) : [0, 0, 0] as KVec3;
    const bend = scale(side, (o.bend ?? 0.2) * L);
    const p1 = add(add(from.position, scale(travel, 1 / 3)), bend), p2 = add(add(from.position, scale(travel, 2 / 3)), scale(bend, 0.6));
    const amp = o.drift ?? 0.06 * L, target = o.rotation ?? from.rotation;
    return u => {
      const v = smoother(u);
      let p = bezier(from.position, p1, p2, end, v);
      p = pushOut(p, o.avoid, 1 - smooth((u - 0.85) / 0.15));
      const env = Math.sin(Math.PI * clamp01(u)); // wander vanishes at both ends
      p = add(p, scale(wander(u, seed, amp), env));
      return { position: p, rotation: qSlerp(from.rotation, target, smoother(u / 0.9)) };
    };
  };

  /** Final local pose of a mover docked onto `site` with `ownSite` (partner-local frame). */
  const dockedPose = (site: Site, ownSite: Site, gap = 0): Pose => {
    const sN = normalize(site.normal), oN = normalize(ownSite.normal);
    const sU = normalize(sub(site.up ?? perpendicular(sN), scale(sN, dot(site.up ?? perpendicular(sN), sN))), perpendicular(sN));
    const oU = normalize(sub(ownSite.up ?? perpendicular(oN), scale(oN, dot(ownSite.up ?? perpendicular(oN), oN))), perpendicular(oN));
    const target = qFromBasis(scale(sN, -1), sU, cross(scale(sN, -1), sU));
    const own = qFromBasis(oN, oU, cross(oN, oU));
    const rotation = qMul(target, qConj(own));
    const position = add(sub(site.position, qRotate(rotation, ownSite.position)), scale(sN, gap));
    return { position, rotation };
  };

  /**
   * Dock: clearance-aware curved path (partner-local frame) to a pause point
   * above the site, orientation settled by 80% of the motion, then a straight
   * staged final approach along the site normal with a slight overshoot.
   */
  const dock = (from: Pose, o: DockOptions): { sample: Sampler; final: Pose } => {
    const seed = o.seed ?? 1, sN = normalize(o.site.normal);
    const moverR = o.moverRadius ?? 1, partnerR = o.partnerRadius ?? 0;
    const ownSite: Site = o.ownSite ?? (() => {
      // Default own site: the mover's surface point facing the partner, normal pointing at it.
      const toward = normalize(qRotate(qConj(from.rotation), sub(o.site.position, from.position)), [0, -1, 0]);
      return { position: scale(toward, moverR), normal: toward };
    })();
    const final = dockedPose(o.site, ownSite, o.gap ?? 0);
    const standoff = o.standoff ?? 2 * moverR;
    const S = add(final.position, scale(sN, standoff));
    const L = length(sub(S, from.position));
    const side = perpendicular(sN, normalize([hash01(seed, 4) - 0.5, hash01(seed, 5) - 0.5, hash01(seed, 6) - 0.5], [1, 0, 0]));
    const P1 = add(add(from.position, scale(sub(S, from.position), 1 / 3)), scale(side, 0.18 * L));
    const P2 = add(S, scale(sN, standoff)); // tangent continuity with the final straight approach (see derivation in report)
    const avoid = partnerR > 0 ? { center: [0, 0, 0] as KVec3, radius: partnerR + moverR } : undefined;
    const overshoot = o.overshoot ?? 0.03 * standoff, amp = o.drift ?? 0.04 * L;
    const sample: Sampler = u => {
      const v = smoother(u);
      let p: KVec3;
      if (v < 0.75) {
        p = bezier(from.position, P1, P2, S, v / 0.75);
        p = pushOut(p, avoid, 1 - smooth((v - 0.6) / 0.15));
        p = add(p, scale(wander(u, seed, amp), Math.sin(Math.PI * clamp01(v / 0.75))));
      } else p = lerp(S, final.position, (v - 0.75) / 0.25);
      const g = clamp01((u - 0.8) / 0.2);
      p = add(p, scale(sN, -overshoot * Math.sin(Math.PI * g) * (1 - 0.3 * g)));
      return { position: p, rotation: qSlerp(from.rotation, final.rotation, smoother(u / 0.8)) };
    };
    return { sample, final };
  };

  /** Release: lift off along a direction (default: away from the frame origin), slight tumble, wander. */
  const release = (from: Pose, o: ReleaseOptions): Sampler => {
    const seed = o.seed ?? 1;
    const dir = normalize(o.direction ?? (length(from.position) > 1e-9 ? from.position : [0, 1, 0]), [0, 1, 0]);
    const axis = normalize([hash01(seed, 7) - 0.5, hash01(seed, 8) - 0.5, hash01(seed, 9) - 0.5], [0, 0, 1]);
    const amp = o.drift ?? 0.08 * o.distance;
    return u => {
      const v = smoother(u);
      const p = add(add(from.position, scale(dir, o.distance * v)), scale(wander(u, seed, amp), Math.sin(Math.PI * clamp01(u))));
      return { position: p, rotation: qMul(qAxisAngle(axis, (o.spin ?? 0.6) * v), from.rotation) };
    };
  };

  /** Slow molecular wander around the start pose (returns to it at u = 1). */
  const wanderAround = (from: Pose, o: { amplitude: number; turn?: number; seed?: number }): Sampler => {
    const seed = o.seed ?? 1, axis = normalize([hash01(seed, 10) - 0.5, hash01(seed, 11) - 0.5, hash01(seed, 12) - 0.5], [0, 1, 0]);
    return u => {
      const env = Math.sin(Math.PI * clamp01(u));
      return { position: add(from.position, scale(wander(u * 2.3, seed, o.amplitude), env)), rotation: qMul(qAxisAngle(axis, (o.turn ?? 0.15) * env * drift(u * 2, seed + 5)), from.rotation) };
    };
  };

  /** Hinge progress 0 → 1. 'settle': rises to 1 + overshoot at u = 0.75, then eases back; C², at rest at both ends. */
  const hingeProgress = (u: number, ease: HingeOptions['ease'] = 'settle', overshoot = 0.08): number => {
    if (ease === 'linear') return clamp01(u);
    if (ease === 'smooth' || overshoot <= 0) return smoother(u);
    return u < 0.75 ? (1 + overshoot) * smoother(u / 0.75) : 1 + overshoot * (1 - smoother((u - 0.75) / 0.25));
  };
  /** Domain hinge: rotate the start pose about a local pivot and axis (pivot stays fixed); deterministic in u. */
  const hinge = (from: Pose, o: HingeOptions): Sampler => {
    const axis = normalize(o.axis, [0, 1, 0]);
    return u => {
      const r = qAxisAngle(axis, o.angle * hingeProgress(u, o.ease, o.overshoot));
      return compose(from, { position: sub(o.pivot, qRotate(r, o.pivot)), rotation: r });
    };
  };

  /** Assembly progress value at u for `from → to` subunits (linear in u: each subunit eases itself). */
  const assemble = (from: number, to: number) => (u: number) => from + (to - from) * clamp01(u);

  /** Sample a sampler into keyframes (time in seconds, Euler rotation in the engine convention). */
  const keyframes = (sampler: Sampler, duration: number, fps = 15) => {
    const n = Math.max(2, Math.ceil(duration * fps) + 1), frames: { time: number; position: KVec3; rotation: KVec3 }[] = [];
    let previous: KVec3 = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), pose = sampler(u), e = kit.eulerNear(kit.qToEuler(pose.rotation), previous);
      previous = e; frames.push({ time: u * duration, position: pose.position, rotation: e });
    }
    return frames;
  };

  return { approach, dock, dockedPose, release, wanderAround, hinge, hingeProgress, assemble, keyframes, compose, relative };
}
export type Choreography = ReturnType<typeof createChoreography>;
