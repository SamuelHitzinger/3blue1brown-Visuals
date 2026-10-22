import { validateImageGeometry } from './image-validation.js';
import type { Bounds3D, Geometry, Vec3 } from './types.js';
import type { PreparedModelInput, ModelAssetDescriptor } from './asset-types.js';

export const ASSET_LIMITS = Object.freeze({ models: 128, parts: 128, vertices: 20000, triangles: 20000,
  modelBytes: 32 * 1024 * 1024, registryBytes: 256 * 1024 * 1024, catalogBytes: 256000 });
export function assetCheck(value: unknown, message: string): asserts value { if (!value) throw new Error(`Asset: ${message}`); }
export function assetId(value: unknown): asserts value is string {
  assetCheck(typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(value), 'invalid ID');
}
export function assetHash(value: unknown): asserts value is string {
  assetCheck(typeof value === 'string' && /^[a-f0-9]{64}$/.test(value), 'invalid SHA-256');
}
export function assetKeys(value: object, keys: string[]): void {
  assetCheck(Object.keys(value).every(key=>keys.includes(key)), 'unsupported property or unresolved dependency');
}
export function freezeAsset<T>(value: T): T {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freezeAsset(child); Object.freeze(value); }
  return value;
}
/** Canonical JSON is shared by package tools and browser registry identity. */
function canonicalAssetJSON(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') { assetCheck(Number.isFinite(value), 'nonfinite content'); return JSON.stringify(value); }
  if (Array.isArray(value)) return '[' + value.map(canonicalAssetJSON).join(',') + ']';
  assetCheck(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype, 'non-JSON content');
  return '{' + Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined).sort()
    .map(key => JSON.stringify(key) + ':' + canonicalAssetJSON((value as Record<string, unknown>)[key])).join(',') + '}';
}
export async function hashAssetBytes(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  // Isolated pages (e.g. about:blank previews) have no SubtleCrypto; the fallback yields the same digest.
  const digest = globalThis.crypto?.subtle ? new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes)) : sha256(bytes);
  return Array.from(digest, byte => byte.toString(16).padStart(2,'0')).join('');
}
const K256 = Uint32Array.from([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
/** Plain SHA-256 (FIPS 180-4) for environments without SubtleCrypto. */
function sha256(bytes: Uint8Array): Uint8Array {
  const length = bytes.length, padded = new Uint8Array(((length + 9 + 63) >> 6) << 6);
  padded.set(bytes); padded[length] = 0x80;
  const view = new DataView(padded.buffer), bits = length * 8;
  view.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32)); view.setUint32(padded.length - 4, bits >>> 0);
  const h = Uint32Array.from([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + 4 * i);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      k = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  const out = new Uint8Array(32), outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(4 * i, h[i]);
  return out;
}
export async function hashAssetContent(value: unknown): Promise<string> { return hashAssetBytes(new TextEncoder().encode(canonicalAssetJSON(value))); }
export function validateAssetProvenance(model: Pick<PreparedModelInput, 'units' | 'provenance'>): void {
  assetCheck(typeof model.units === 'string' && model.units.trim().length > 0 && model.units.length <= 256, 'missing units');
  const p = model.provenance;
  assetCheck(p && typeof p === 'object', 'missing provenance');
  for (const key of ['source','creator','license','preparedAt','selection','fidelity'] as const)
    assetCheck(typeof p[key] === 'string' && p[key].trim().length > 0 && p[key].length <= 8192, `missing or invalid provenance ${key}`);
  assetCheck(p.license.toLowerCase() !== 'unknown', 'unknown license is not permission to reuse');
  assetHash(p.sourceHash);
  assetCheck(/^\d{4}-\d{2}-\d{2}/.test(p.preparedAt) && Number.isFinite(Date.parse(p.preparedAt)), 'invalid preparation date');
  assetCheck(p.converter && typeof p.converter.name === 'string' && p.converter.name.length > 0 && typeof p.converter.version === 'string' && p.converter.version.length > 0, 'missing converter');
  assetCheck(p.converter.options && typeof p.converter.options === 'object' && !Array.isArray(p.converter.options), 'invalid converter options');
  assetCheck(Array.isArray(p.modifications) && p.modifications.length <= 128 && p.modifications.every(m => typeof m === 'string' && m.length <= 8192), 'invalid modifications');
  assetCheck(canonicalAssetJSON(p).length <= 65536, 'provenance size limit exceeded');
}
function bounds(vertices: Vec3[]): Bounds3D {
  const min: Vec3 = [...vertices[0]], max: Vec3 = [...vertices[0]];
  for (const point of vertices) for (let axis=0;axis<3;axis++) { min[axis]=Math.min(min[axis],point[axis]); max[axis]=Math.max(max[axis],point[axis]); }
  return { min, max };
}
export function validatePreparedModel(input: PreparedModelInput): { model: PreparedModelInput; descriptor: Omit<ModelAssetDescriptor,'hash'>; meshes: Map<string,Geometry>; bytes: number } {
  assetCheck(input && input.kind === 'model' && input.version === 1, 'unsupported model version or kind');
  assetKeys(input, ['id','kind','version','units','provenance','parts']);
  assetId(input.id); validateAssetProvenance(input);
  assetCheck(Array.isArray(input.parts) && input.parts.length > 0 && input.parts.length <= ASSET_LIMITS.parts, 'model part limit exceeded');
  const ids = new Set<string>(); let bytes = 0;
  for (const part of input.parts) {
    assetKeys(part, ['id','vertices','triangles','normals','uv0','imageTexture']);
    assetId(part.id); assetCheck(!ids.has(part.id), 'duplicate part ID'); ids.add(part.id);
    assetCheck(Array.isArray(part.vertices) && part.vertices.length > 0 && part.vertices.length <= ASSET_LIMITS.vertices, 'vertex count limit exceeded');
    assetCheck(Array.isArray(part.triangles) && part.triangles.length > 0 && part.triangles.length <= ASSET_LIMITS.triangles, 'triangle count limit exceeded');
    for (const point of part.vertices) assetCheck(Array.isArray(point) && point.length === 3 && Array.from(point).every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e6), 'invalid coordinates');
    for (const face of part.triangles) assetCheck(Array.isArray(face) && face.length === 3 && Array.from(face).every(v => Number.isInteger(v) && v >= 0 && v < part.vertices.length), 'invalid indices');
    if (part.normals !== undefined) {
      assetCheck(Array.isArray(part.normals) && part.normals.length === part.vertices.length, 'normals count mismatch');
      for (const n of part.normals) assetCheck(Array.isArray(n) && n.length === 3 && Array.from(n).every(v=>typeof v === 'number' && Number.isFinite(v) && Math.abs(v)<=1e6) && Math.hypot(...n)>0, 'invalid normals');
    }
    validateImageGeometry({kind:'mesh',...part});
    // Conservative accounting for boxed JS triples, not just their packed wire size.
    bytes += (part.vertices.length + part.triangles.length + (part.normals?.length ?? 0) + (part.uv0?.length ?? 0)) * 128;
    assetCheck(bytes <= ASSET_LIMITS.modelBytes, 'decoded model memory limit exceeded');
  }
  const model = structuredClone(input), meshes = new Map<string,Geometry>();
  const parts = model.parts.map(part => {
    meshes.set(part.id, freezeAsset({kind:'mesh',vertices:part.vertices,triangles:part.triangles,...(part.normals?{normals:part.normals}:{}),...(part.uv0?{uv0:part.uv0}:{}),...(part.imageTexture?{imageTexture:part.imageTexture}:{})} as Geometry));
    return { id: part.id, vertexCount: part.vertices.length, triangleCount: part.triangles.length, bounds: bounds(part.vertices), ...(part.uv0?{hasUV0:true}:{}),...(part.imageTexture?{imageTexture:part.imageTexture}:{}) };
  });
  const overall = bounds(parts.flatMap(part=>[part.bounds.min,part.bounds.max]));
  return { model:freezeAsset(model), descriptor:{id:model.id,kind:'model',parts,bounds:overall}, meshes, bytes };
}
