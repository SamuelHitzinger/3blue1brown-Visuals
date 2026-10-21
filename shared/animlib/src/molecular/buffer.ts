/** Host-side helpers shared by the content generators: buffers, colors, hashing, seeded noise. */
import { parseColor, THREE_BLUE_ONE_BROWN_PALETTE } from '../palette.js';
import { MAX_GENERATED_ATOMS, UNITED_ATOM_RADII, type AtomBuffer, type AtomLod, type Vec3Tuple } from './contract.js';

export type RGB = [number, number, number];
/** A palette token (e.g. 'BLUE_C'), CSS color string, or 0–255 RGB triple. */
export type ColorInput = string | readonly [number, number, number];

const paletteColors = THREE_BLUE_ONE_BROWN_PALETTE.colors as Record<string, string>;
export function toRgb(color: ColorInput, label = 'color'): RGB {
  if (Array.isArray(color)) {
    if (color.length !== 3 || color.some(v => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 255)) throw new Error(`${label} must be three 0–255 channels`);
    return [color[0], color[1], color[2]];
  }
  if (typeof color !== 'string' || !color) throw new Error(`${label} must be a palette token, CSS color, or RGB triple`);
  const source = paletteColors[color] ?? color;
  let parsed: number[];
  try { parsed = parseColor(source); } catch { throw new Error(`${label} is not a recognised color: ${color}`); }
  return [Math.round(parsed[0] * 255), Math.round(parsed[1] * 255), Math.round(parsed[2] * 255)];
}
export function validateColor(value: unknown, label: string): void { if (value !== undefined) toRgb(value as ColorInput, label); }

/** FNV-1a over a canonical (sorted-key) JSON encoding. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.keys(value as Record<string, unknown>).filter(k => (value as Record<string, unknown>)[k] !== undefined).sort();
  return `{${entries.map(k => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`).join(',')}}`;
}
export function hashString(text: string): string {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; b ^= b >>> 15;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
export function generatorIdentity(name: string, version: number, params: unknown): string {
  return `${name}@${version}:${hashString(canonicalJson(params))}`;
}

/** Mulberry32: tiny, fast, deterministic. */
export function rng(seed: number): () => number {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Integer hash → [0, 1). */
export function hash01(a: number, b = 0, c = 0, d = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
/** Smooth 3D value noise in [-1, 1]. */
export function valueNoise(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  let total = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const w = (dx ? sx : 1 - sx) * (dy ? sy : 1 - sy) * (dz ? sz : 1 - sz);
    total += w * hash01(xi + dx, yi + dy, zi + dz, seed);
  }
  return total * 2 - 1;
}

/** Growable atom accumulator that finalises into an immutable AtomBuffer. */
export class AtomBuilder {
  count = 0;
  positions: Float32Array; radii: Float32Array; colors: Uint8Array; groups: Uint32Array;
  constructor(capacity = 1024, private readonly limit = MAX_GENERATED_ATOMS) {
    capacity = Math.max(16, Math.min(capacity, limit));
    this.positions = new Float32Array(capacity * 3); this.radii = new Float32Array(capacity);
    this.colors = new Uint8Array(capacity * 4); this.groups = new Uint32Array(capacity);
  }
  reserve(extra: number): void {
    const need = this.count + extra;
    if (need > this.limit) throw new Error(`Generated structure exceeds ${this.limit} atoms`);
    if (need <= this.radii.length) return;
    const capacity = Math.min(this.limit, Math.max(need, this.radii.length * 2));
    const grow = <T extends Float32Array | Uint8Array | Uint32Array>(src: T, size: number): T => { const out = new (src.constructor as new (n: number) => T)(size); out.set(src); return out; };
    this.positions = grow(this.positions, capacity * 3); this.radii = grow(this.radii, capacity);
    this.colors = grow(this.colors, capacity * 4); this.groups = grow(this.groups, capacity);
  }
  push(x: number, y: number, z: number, radius: number, r: number, g: number, b: number, group: number): number {
    if (this.count >= this.radii.length) this.reserve(1);
    const i = this.count++;
    this.positions[3 * i] = x; this.positions[3 * i + 1] = y; this.positions[3 * i + 2] = z;
    this.radii[i] = radius;
    this.colors[4 * i] = r; this.colors[4 * i + 1] = g; this.colors[4 * i + 2] = b; this.colors[4 * i + 3] = 255;
    this.groups[i] = group >>> 0;
    return i;
  }
  finish(identity: string, lods?: AtomLod[]): AtomBuffer {
    const n = this.count;
    const positions = this.positions.slice(0, 3 * n), radii = this.radii.slice(0, n);
    return { count: n, positions, radii, colors: this.colors.slice(0, 4 * n), groups: this.groups.slice(0, n), bounds: computeBounds(positions, radii, n), identity, ...(lods && lods.length ? { lods } : {}) };
  }
}

export function computeBounds(positions: Float32Array, radii: Float32Array, n: number): { min: Vec3Tuple; max: Vec3Tuple } {
  if (!n) return { min: [0, 0, 0], max: [0, 0, 0] };
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const r = radii[i], x = positions[3 * i], y = positions[3 * i + 1], z = positions[3 * i + 2];
    if (x - r < x0) x0 = x - r; if (y - r < y0) y0 = y - r; if (z - r < z0) z0 = z - r;
    if (x + r > x1) x1 = x + r; if (y + r > y1) y1 = y + r; if (z + r > z1) z1 = z + r;
  }
  return { min: [x0, y0, z0], max: [x1, y1, z1] };
}

/** Deterministic per-atom brightness jitter, applied in place to an RGB triple. */
export function jitterColor(rgb: RGB, amount: number, key: number, seed: number, out: RGB): RGB {
  const f = 1 + amount * (hash01(key, seed, 77) * 2 - 1);
  out[0] = Math.max(0, Math.min(255, Math.round(rgb[0] * f)));
  out[1] = Math.max(0, Math.min(255, Math.round(rgb[1] * f)));
  out[2] = Math.max(0, Math.min(255, Math.round(rgb[2] * f)));
  return out;
}
export const radiusOf = (element: number): number => UNITED_ATOM_RADII[element] ?? UNITED_ATOM_RADII[5];

// ---------- small param validation helpers ----------
export function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
export function checkKeys(value: Record<string, unknown>, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error(`${label}: unknown parameter "${key}" (allowed: ${allowed.join(', ')})`);
}
export function checkNumber(value: unknown, label: string, min: number, max: number, integer = false): void {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw new Error(`${label} must be ${integer ? 'an integer' : 'a number'} in [${min}, ${max}]`);
}
export function checkVec3(value: unknown, label: string, limit = 1e6): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length !== 3 || value.some(v => typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > limit)) throw new Error(`${label} must be a finite [x, y, z] (|v| ≤ ${limit})`);
}
export function checkPoints(value: unknown, label: string, min = 2, max = 512): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(`${label} must be an array of ${min}–${max} [x, y, z] points in Å`);
  value.forEach((p, i) => checkVec3(p, `${label}[${i}]`));
}
export function checkEnum(value: unknown, label: string, options: readonly string[]): void {
  if (value !== undefined && !options.includes(value as string)) throw new Error(`${label} must be one of ${options.join(', ')}`);
}
