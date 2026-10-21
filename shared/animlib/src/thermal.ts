/** Deterministic thermal jitter: a smooth function of absolute scene time, never integrated per frame. */
import type { ElementState, Vec3 } from './types.js';

export interface Thermal { amplitude: number; rotation: number; frequency: number; seed: number }
const fract = (x: number) => x - Math.floor(x);
function phase(seed: number, channel: number, octave: number): number {
  let h = Math.imul((seed | 0) ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul(channel + 1, 0x9e3779b1) ^ Math.imul(octave + 7, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Band-limited fbm (three detuned sinusoid octaves); |value| <= 1. Mirrored by the atom shaders. */
export function thermalNoise(time: number, frequency: number, seed: number, channel: number): number {
  const detune = 0.8 + 0.4 * phase(seed, channel, 9), x = time * frequency * detune;
  return 0.5 * Math.sin(2 * Math.PI * fract(x + phase(seed, channel, 0)))
    + 0.3 * Math.sin(2 * Math.PI * fract(2.13 * x + phase(seed, channel, 1)))
    + 0.2 * Math.sin(2 * Math.PI * fract(4.37 * x + phase(seed, channel, 2)));
}
/** Translation (world units) and rotation (radians) offsets at absolute scene time. */
export function thermalOffset(thermal: Thermal, time: number): { translation: Vec3; rotation: Vec3 } {
  const n = (channel: number) => thermalNoise(time, thermal.frequency, thermal.seed, channel);
  return { translation: [0, 1, 2].map(c => thermal.amplitude * n(c)) as Vec3, rotation: [3, 4, 5].map(c => thermal.rotation * n(c)) as Vec3 };
}
/** Copy-on-write application to an evaluated element; instanced atoms jitter per instance in the shader instead. */
export function applyThermal(element: ElementState, time: number): void {
  const thermal = element.thermal;
  if (!thermal || element.geometry.kind === 'atoms' && element.geometry.instances) return;
  const { translation, rotation } = thermalOffset(thermal, time);
  element.position = element.position.map((v, i) => v + translation[i]) as Vec3;
  element.rotation = element.rotation.map((v, i) => v + rotation[i]) as Vec3;
}
export function validateThermal(value: unknown): asserts value is Thermal {
  const t = value as Thermal;
  if (!t || typeof t !== 'object' || Array.isArray(t) || Object.keys(t).some(k => !['amplitude', 'rotation', 'frequency', 'seed'].includes(k))) throw new Error('thermal requires { amplitude, rotation, frequency, seed }');
  const ok = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
  if (!ok(t.amplitude, 1e3) || !ok(t.rotation, Math.PI / 4) || !ok(t.frequency, 60)) throw new Error('thermal amplitude must be 0–1000 world units, rotation 0–PI/4 radians and frequency 0–60 Hz');
  if (!Number.isInteger(t.seed) || Math.abs(t.seed) > 2 ** 31) throw new Error('thermal seed must be an integer');
}
