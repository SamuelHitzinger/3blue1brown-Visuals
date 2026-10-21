/** Smooth camera spline: nonuniform cubic Hermite through complete keys; distance/height in log space. */
import type { CameraPathKey, CameraState, Vec3 } from './types.js';

type Channel = (key: CameraPathKey) => number;
const channels: Channel[] = [
  k => k.target![0], k => k.target![1], k => k.target![2], k => k.yaw!, k => k.pitch!,
  k => Math.log(k.distance!), k => Math.log(k.height!), k => k.perspective!,
];
/** Camera at path parameter t in [0, 1] (already eased). Keys are resolved by the scene builder. */
export function evaluateCameraPath(keys: CameraPathKey[], t: number): Pick<CameraState, 'target' | 'yaw' | 'pitch' | 'distance' | 'height' | 'perspective'> {
  const times = keys.map(k => k.at!), n = keys.length;
  const u = Math.max(0, Math.min(1, t));
  if (u <= 0 || u >= 1) { const key = u <= 0 ? keys[0] : keys[n - 1]; return { target: [...key.target!] as Vec3, yaw: key.yaw!, pitch: key.pitch!, distance: key.distance!, height: key.height!, perspective: key.perspective! }; }
  let k = 0; while (k < n - 2 && u > times[k + 1]) k++;
  const h = times[k + 1] - times[k], s = h > 0 ? (u - times[k]) / h : 0;
  const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const values = channels.map(channel => {
    const v = keys.map(channel);
    // Weighted finite-difference (Catmull–Rom style) tangents for nonuniform spacing.
    const slope = (i: number) => (v[i + 1] - v[i]) / Math.max(1e-9, times[i + 1] - times[i]);
    const tangent = (i: number) => i === 0 ? slope(0) : i === n - 1 ? slope(n - 2)
      : (slope(i - 1) * (times[i + 1] - times[i]) + slope(i) * (times[i] - times[i - 1])) / Math.max(1e-9, times[i + 1] - times[i - 1]);
    return h00 * v[k] + h10 * h * tangent(k) + h01 * v[k + 1] + h11 * h * tangent(k + 1);
  });
  return { target: values.slice(0, 3) as Vec3, yaw: values[3], pitch: values[4], distance: Math.exp(values[5]), height: Math.exp(values[6]), perspective: Math.max(0, Math.min(1, values[7])) };
}
