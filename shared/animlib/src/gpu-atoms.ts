/// <reference types="@webgpu/types" />
/** WebGPU sphere impostors: per-atom storage buffers, one instanced draw per (species buffer, LOD level). */
import { atomWGSL } from './atom-shader.js';
import type { AtomDraw, AtomFrame } from './atom-render.js';
import type { AtomLevel } from './molecular-resources.js';

interface Resident { atoms: GPUBuffer; colors: GPUBuffer; count: number; identity: string; staticIdentity?: string; group: GPUBindGroup; bytes: number; used: number }
/** Interleave positions/radii (the per-frame part of a progress-driven buffer). */
export function packAtomPositions(level: AtomLevel, out = new Float32Array(4 * level.count)): Float32Array<ArrayBuffer> {
  const n = level.count, p = level.positions, r = level.radii;
  for (let i = 0; i < n; i++) { out[4 * i] = p[3 * i]; out[4 * i + 1] = p[3 * i + 1]; out[4 * i + 2] = p[3 * i + 2]; out[4 * i + 3] = r[i]; }
  return out as Float32Array<ArrayBuffer>;
}
/** Pack sRGB color with an 8-bit group phase (wiggle seed): static across progress. */
export function packAtomColors(level: AtomLevel & { groups?: Uint32Array }): Uint32Array<ArrayBuffer> {
  const n = level.count, colors = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const group = level.groups ? level.groups[i] : i >> 3, phase = Math.imul(group + 1, 2654435761) >>> 24;
    colors[i] = (level.colors[4 * i] | level.colors[4 * i + 1] << 8 | level.colors[4 * i + 2] << 16 | phase << 24) >>> 0;
  }
  return colors;
}
export function packAtomLevel(level: AtomLevel & { groups?: Uint32Array }): { atoms: Float32Array<ArrayBuffer>; colors: Uint32Array<ArrayBuffer> } {
  return { atoms: packAtomPositions(level), colors: packAtomColors(level) };
}

export class GPUAtoms {
  private resident = new Map<string, Resident>();
  private instances?: GPUBuffer;
  private instanceCapacity = 0;
  private cameraGroups = new Map<GPUBuffer, GPUBindGroup>();
  private frame?: AtomFrame;
  private frameIndex = 0;
  private constructor(private device: GPUDevice, private layout0: GPUBindGroupLayout, private layout1: GPUBindGroupLayout,
    private direct: GPURenderPipeline, private cinematic: GPURenderPipeline) {}
  /** Compile and validate both pipelines before any canvas or frame depends on them. */
  static async create(device: GPUDevice, format: GPUTextureFormat): Promise<GPUAtoms> {
    const module = device.createShaderModule({ code: atomWGSL });
    const info = await module.getCompilationInfo();
    const errors = info.messages.filter(m => m.type === 'error');
    if (errors.length) throw new Error(`Atom shader: ${errors.map(m => m.message).join('\n')}`);
    const storage = (binding: number): GPUBindGroupLayoutEntry => ({ binding, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } });
    const layout0 = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }, storage(1)] });
    const layout1 = device.createBindGroupLayout({ entries: [storage(0), storage(1)] });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [layout0, layout1] });
    const base = { layout, vertex: { module, entryPoint: 'vertex' }, primitive: { topology: 'triangle-list' as const, cullMode: 'none' as const } };
    const [direct, cinematic] = await Promise.all([
      device.createRenderPipelineAsync({ ...base, fragment: { module, entryPoint: 'fragmentDirect', targets: [{ format }] },
        depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less-equal' }, multisample: { count: 4 } }),
      device.createRenderPipelineAsync({ ...base, fragment: { module, entryPoint: 'fragmentCinematic', targets: [{ format: 'rgba16float' }, { format: 'rgba8unorm' }] },
        depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less-equal' } }),
    ]);
    return new GPUAtoms(device, layout0, layout1, direct, cinematic);
  }
  /** Upload this frame's instances and any missing/changed atom buffers. Call before encoding passes. */
  beginFrame(frame: AtomFrame | undefined): void {
    this.frame = frame; this.frameIndex++;
    if (!frame) return;
    const bytes = Math.max(256, frame.instances.byteLength);
    if (bytes > this.instanceCapacity) {
      this.instances?.destroy(); this.cameraGroups.clear();
      this.instanceCapacity = Math.min(this.device.limits.maxStorageBufferBindingSize, Math.max(bytes, this.instanceCapacity * 2));
      if (bytes > this.instanceCapacity) throw new Error('Atom instance data exceeds the device storage buffer limit');
      this.instances = this.device.createBuffer({ size: this.instanceCapacity, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    }
    if (frame.instances.length) this.device.queue.writeBuffer(this.instances!, 0, frame.instances);
    for (const draws of frame.draws) for (const draw of draws) this.upload(draw);
  }
  private upload(draw: AtomDraw): void {
    const existing = this.resident.get(draw.key);
    if (existing?.identity === draw.identity) { existing.used = this.frameIndex; return; }
    if (existing && existing.count === draw.level.count) {
      // Progress-driven slot: same layout, new positions/radii; colors only when the static attributes changed.
      this.device.queue.writeBuffer(existing.atoms, 0, packAtomPositions(draw.level));
      if (existing.staticIdentity !== draw.staticIdentity) this.device.queue.writeBuffer(existing.colors, 0, packAtomColors(draw.level));
      existing.identity = draw.identity; existing.staticIdentity = draw.staticIdentity; existing.used = this.frameIndex; return;
    }
    const packed = packAtomLevel(draw.level);
    if (existing) this.release(draw.key);
    const limit = this.device.limits.maxStorageBufferBindingSize;
    if (packed.atoms.byteLength > limit) throw new Error(`Atom buffer (${draw.level.count} atoms) exceeds the device storage buffer limit`);
    const buffer = (data: ArrayBufferView & { byteLength: number }) => {
      const b = this.device.createBuffer({ size: Math.max(16, data.byteLength), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      this.device.queue.writeBuffer(b, 0, data as unknown as BufferSource); return b;
    };
    const atoms = buffer(packed.atoms), colors = buffer(packed.colors);
    const group = this.device.createBindGroup({ layout: this.layout1, entries: [{ binding: 0, resource: { buffer: atoms } }, { binding: 1, resource: { buffer: colors } }] });
    this.resident.set(draw.key, { atoms, colors, count: draw.level.count, identity: draw.identity, staticIdentity: draw.staticIdentity, group, bytes: packed.atoms.byteLength + packed.colors.byteLength, used: this.frameIndex });
  }
  hasDraws(batch: number): boolean { return Boolean(this.frame?.draws[batch]?.length); }
  /** Encode one view's atoms into an open pass. `camera` is the view's 96-byte camera uniform. */
  draw(pass: GPURenderPassEncoder, batch: number, camera: GPUBuffer, mode: 'direct' | 'cinematic'): void {
    const draws = this.frame?.draws[batch]; if (!draws?.length) return;
    let group = this.cameraGroups.get(camera);
    if (!group) { group = this.device.createBindGroup({ layout: this.layout0, entries: [{ binding: 0, resource: { buffer: camera } }, { binding: 1, resource: { buffer: this.instances! } }] }); this.cameraGroups.set(camera, group); }
    pass.setPipeline(mode === 'direct' ? this.direct : this.cinematic); pass.setBindGroup(0, group);
    for (const draw of draws) {
      const resident = this.resident.get(draw.key)!;
      pass.setBindGroup(1, resident.group); pass.draw(6 * resident.count, draw.count, 0, draw.first);
    }
  }
  /** Evict buffers unused for a while, or sooner when resident memory is large. */
  endFrame(): void {
    let total = 0; for (const r of this.resident.values()) total += r.bytes;
    const stale = [...this.resident].filter(([, r]) => r.used < this.frameIndex).sort((a, b) => a[1].used - b[1].used);
    for (const [key, r] of stale) if (this.frameIndex - r.used > 600 || total > 768 * 1024 * 1024) { total -= r.bytes; this.release(key); }
  }
  forgetCamera(camera: GPUBuffer): void { this.cameraGroups.delete(camera); }
  private release(key: string): void { const r = this.resident.get(key); if (!r) return; r.atoms.destroy(); r.colors.destroy(); this.resident.delete(key); }
  dispose(): void { for (const key of [...this.resident.keys()]) this.release(key); this.instances?.destroy(); this.instances = undefined; this.cameraGroups.clear(); }
}
