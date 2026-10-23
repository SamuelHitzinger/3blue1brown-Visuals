/**
 * Chromatin layout for `dna` with `topology: 'chromatin'`: nucleosomes
 * (histone-core-like blobs with DNA wrapped in a left-handed superhelix,
 * default 1.65 turns at 42 Å radius and 25.9 Å pitch, plus short entry/exit
 * arms ≈ 147 bp in total) joined by linker DNA along a fibre axis curve.
 * Arrangements: 'string' (extended beads-on-a-string), 'zigzag' (two-start),
 * 'solenoid' (one-start, 6 nucleosomes per turn). Geometry is idealized.
 */
import { checkEnum, checkKeys, checkNumber, checkVec3, isRecord } from './buffer.js';
import { createMolecularKit, type KQuat, type KVec3 } from './kit.js';

const kit = createMolecularKit();

export interface ChromatinParams {
  /** Number of nucleosomes (1–64, default 6). */
  nucleosomes?: number;
  /** Approximate linker length in bp (8–120, default 40). */
  linker?: number;
  /** Superhelical turns of wrapped DNA (1–2, default 1.65). */
  wrap?: number;
  superhelixRadius?: number;
  pitch?: number;
  /** Histone-core semi-axes in Å (default [31, 31, 28]). */
  coreRadii?: [number, number, number];
  arrangement?: 'string' | 'zigzag' | 'solenoid';
  /** Centre-to-centre spacing along the fibre axis, Å (default by arrangement). */
  spacing?: number;
}
export interface ChromatinCore { center: KVec3; rotation: KQuat; radii: [number, number, number] }
export interface ChromatinLayout { centerline: KVec3[]; length: number; cores: ChromatinCore[]; wrappedRanges: [number, number][] }

export function validateChromatinParams(params: unknown): void {
  if (params === undefined) return;
  if (!isRecord(params)) throw new Error('dna.chromatin must be an object');
  checkKeys(params, ['nucleosomes', 'linker', 'wrap', 'superhelixRadius', 'pitch', 'coreRadii', 'arrangement', 'spacing'], 'dna.chromatin');
  checkNumber(params.nucleosomes, 'dna.chromatin.nucleosomes', 1, 64, true);
  checkNumber(params.linker, 'dna.chromatin.linker', 8, 120);
  checkNumber(params.wrap, 'dna.chromatin.wrap', 1, 2);
  checkNumber(params.superhelixRadius, 'dna.chromatin.superhelixRadius', 30, 60);
  checkNumber(params.pitch, 'dna.chromatin.pitch', 20, 40);
  checkVec3(params.coreRadii, 'dna.chromatin.coreRadii', 60);
  checkEnum(params.arrangement, 'dna.chromatin.arrangement', ['string', 'zigzag', 'solenoid']);
  checkNumber(params.spacing, 'dna.chromatin.spacing', 15, 1000);
}

export function buildChromatinLayout(params: ChromatinParams, path: KVec3[] | undefined, seed: number): ChromatinLayout {
  const count = params.nucleosomes ?? 6, linkerBp = params.linker ?? 40, W = (params.wrap ?? 1.65) * 2 * Math.PI;
  const R = params.superhelixRadius ?? 42, P = params.pitch ?? 25.9, h = P / (2 * Math.PI);
  const arrangement = params.arrangement ?? 'zigzag', coreRadii = params.coreRadii ?? [31, 31, 28];
  const linkerLength = linkerBp * 3.38;
  const spacing = params.spacing ?? (arrangement === 'string' ? 70 + linkerLength * 0.55 : arrangement === 'zigzag' ? 40 + linkerLength * 0.35 : 110 / 6);
  const axisPoints = path ?? [[-spacing * count / 2, 0, 0], [spacing * count / 2, 0, 0]] as KVec3[];
  const axis = kit.polyline(axisPoints, 'catmull-rom');
  const f = kit.frames(axis, count, spacing, Math.max(0, (axis.length - spacing * (count - 1)) / 2));
  const random = kit.rng(seed * 101 + 3);
  const cores: ChromatinCore[] = [];
  const wraps: { points: KVec3[]; entryT: KVec3; exitT: KVec3 }[] = [];
  const ext = 7 * 3.38; // straight entry/exit arms beyond the superhelix
  for (let i = 0; i < count; i++) {
    const a = 3 * i;
    const t: KVec3 = [f.tangent[a], f.tangent[a + 1], f.tangent[a + 2]], n: KVec3 = [f.normal[a], f.normal[a + 1], f.normal[a + 2]], b: KVec3 = [f.binormal[a], f.binormal[a + 1], f.binormal[a + 2]];
    const p: KVec3 = [f.position[a], f.position[a + 1], f.position[a + 2]];
    let center: KVec3, u: KVec3, w: KVec3;
    if (arrangement === 'solenoid') {
      const phi = i * Math.PI / 3, radial = kit.add(kit.scale(n, Math.cos(phi)), kit.scale(b, Math.sin(phi)));
      center = kit.add(p, kit.scale(radial, 62)); u = radial; w = kit.scale(t, -1);
    } else if (arrangement === 'zigzag') {
      const side = i % 2 ? 1 : -1, radial = kit.normalize(kit.add(kit.scale(n, side), kit.scale(b, 0.25 * (random() - 0.5))));
      center = kit.add(p, kit.scale(radial, 48)); u = radial;
      w = kit.normalize(kit.add(kit.scale(t, -1), kit.scale(b, side * 0.35)));
    } else {
      const ang = random() * Math.PI * 2, radial = kit.add(kit.scale(n, Math.cos(ang)), kit.scale(b, Math.sin(ang)));
      center = kit.add(p, kit.scale(radial, 10)); u = radial;
      w = kit.normalize(kit.add(kit.scale(t, -1), kit.scale(radial, 0.2 * (random() - 0.5))));
    }
    u = kit.normalize(kit.sub(u, kit.scale(w, kit.dot(u, w))));
    const v = kit.cross(w, u);
    cores.push({ center, rotation: kit.qFromBasis(u, v, w), radii: [coreRadii[0], coreRadii[1], coreRadii[2]] });
    // Left-handed superhelix around w with the dyad (φ = 0) along u: p(φ) = c + R(cos φ u + sin φ v) − hφ w.
    const at = (phi: number): KVec3 => kit.add(center, kit.add(kit.add(kit.scale(u, R * Math.cos(phi)), kit.scale(v, R * Math.sin(phi))), kit.scale(w, -h * phi)));
    const tangentAt = (phi: number): KVec3 => kit.normalize(kit.add(kit.add(kit.scale(u, -R * Math.sin(phi)), kit.scale(v, R * Math.cos(phi))), kit.scale(w, -h)));
    const steps = Math.ceil(W * R / 3);
    const pts: KVec3[] = [];
    const entryT = tangentAt(-W / 2), exitT = tangentAt(W / 2);
    pts.push(kit.sub(at(-W / 2), kit.scale(entryT, ext)));
    for (let s = 0; s <= steps; s++) pts.push(at(-W / 2 + W * s / steps));
    pts.push(kit.add(at(W / 2), kit.scale(exitT, ext)));
    wraps.push({ points: pts, entryT, exitT });
  }
  // Join wraps with cubic Hermite linkers; add half-linkers at both fibre ends.
  const centerline: KVec3[] = [];
  const pushPts = (pts: KVec3[]) => { for (const p of pts) { const last = centerline[centerline.length - 1]; if (!last || kit.distance(last, p) > 0.5) centerline.push(p); } };
  const hermite = (p0: KVec3, t0: KVec3, p1: KVec3, t1: KVec3): KVec3[] => {
    const d = kit.distance(p0, p1), m = Math.max(d, linkerLength * 0.5) * 0.9, steps = Math.max(2, Math.ceil(d / 3));
    const out: KVec3[] = [];
    for (let s = 1; s < steps; s++) {
      const x = s / steps, h00 = 2 * x ** 3 - 3 * x * x + 1, h10 = x ** 3 - 2 * x * x + x, h01 = -2 * x ** 3 + 3 * x * x, h11 = x ** 3 - x * x;
      out.push(kit.add(kit.add(kit.scale(p0, h00), kit.scale(t0, h10 * m)), kit.add(kit.scale(p1, h01), kit.scale(t1, h11 * m))));
    }
    return out;
  };
  const wrappedRanges: [number, number][] = [];
  // End linkers run exactly to the fibre-axis endpoints, so fibres joined end to end are continuous.
  const first = wraps[0], A0 = axisPoints[0], A1 = axisPoints[axisPoints.length - 1];
  const tA0 = kit.normalize(kit.sub(axisPoints[1], A0), [1, 0, 0]), tA1 = kit.normalize(kit.sub(A1, axisPoints[axisPoints.length - 2]), [1, 0, 0]);
  pushPts([A0, ...hermite(A0, tA0, first.points[0], first.entryT)]);
  for (let i = 0; i < wraps.length; i++) {
    const wrap = wraps[i];
    const startIndex = centerline.length;
    pushPts(wrap.points);
    wrappedRanges.push([startIndex, centerline.length - 1]);
    if (i + 1 < wraps.length) {
      const next = wraps[i + 1];
      pushPts(hermite(wrap.points[wrap.points.length - 1], wrap.exitT, next.points[0], next.entryT));
    }
  }
  const lastWrap = wraps[wraps.length - 1], tail = lastWrap.points[lastWrap.points.length - 1];
  pushPts([...hermite(tail, lastWrap.exitT, A1, tA1), A1]);
  const curve = kit.polyline(centerline, 'polyline');
  return { centerline, length: curve.length, cores, wrappedRanges };
}
