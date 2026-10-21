/// <reference types="@webgpu/types" />
/** WebGPU cinematic post: single-sample scene targets, half-res SSAO, composite, gather DOF and FXAA into the MSAA canvas pass. */
import type { CameraState } from './types.js';
import type { ResolvedLook } from './look.js';
import { POST_FLOATS, postWGSL } from './post-shader.js';

interface Targets { color: GPUTexture; normal: GPUTexture; depth: GPUTexture; ao: GPUTexture; aoBlur: GPUTexture; display: GPUTexture; dof: GPUTexture }
type Stage = keyof typeof postWGSL;
/** Uniform data shared by both backends' post stages. rect is in device pixels, top-left origin. */
export function postUniform(look: ResolvedLook, camera: CameraState, rect: number[], width: number, height: number, light: number[] = [-0.4, 0.65, 1]): Float32Array<ArrayBuffer> {
  const [, , w, h] = rect, maxBlur = (look.dof?.maxBlur ?? 0) * h;
  return new Float32Array([...rect, width, height, 1 / width, 1 / height, camera.distance, camera.perspective, camera.height / 2, w / h,
    look.ao?.radius ?? 0, look.ao?.strength ?? 0, look.ao ? 1 : 0, 0, ...(look.fog?.color ?? [0, 0, 0]), look.fog ? 1 : 0,
    look.fog?.near ?? 0, look.fog?.far ?? 1, look.fog?.desaturate ?? 0, 0, look.dof?.focus ?? 1, look.dof?.range ?? 0, maxBlur, look.dof && maxBlur >= 0.5 ? 1 : 0,
    look.exposure, look.aces ? 1 : 0, 0, 0, ...look.background, 0, ...light.slice(0, 3), 0.85]);
}

export class GPUPost {
  private targets?: Targets;
  private uniforms = new Map<string, GPUBuffer>();
  private sampler: GPUSampler;
  private constructor(private device: GPUDevice, private pipelines: Record<Stage, GPURenderPipeline>) {
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  }
  static async create(device: GPUDevice, format: GPUTextureFormat): Promise<GPUPost> {
    const formats: Record<Stage, GPUTextureFormat> = { ao: 'rgba8unorm', blur: 'rgba8unorm', composite: 'rgba8unorm', dof: 'rgba8unorm', final: format };
    const entries = await Promise.all((Object.keys(postWGSL) as Stage[]).map(async stage => {
      const module = device.createShaderModule({ code: postWGSL[stage] });
      const info = await module.getCompilationInfo();
      const errors = info.messages.filter(m => m.type === 'error');
      if (errors.length) throw new Error(`Post ${stage} shader: ${errors.map(m => m.message).join('\n')}`);
      const pipeline = await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module, entryPoint: 'vertex' }, fragment: { module, entryPoint: 'fragment', targets: [{ format: formats[stage] }] },
        primitive: { topology: 'triangle-list' }, ...(stage === 'final' ? { multisample: { count: 4 }, depthStencil: { format: 'depth24plus' as const, depthWriteEnabled: true, depthCompare: 'always' as const } } : {}) });
      return [stage, pipeline] as const;
    }));
    return new GPUPost(device, Object.fromEntries(entries) as Record<Stage, GPURenderPipeline>);
  }
  private ensure(width: number, height: number): Targets {
    if (this.targets?.color.width === width && this.targets.color.height === height) return this.targets;
    this.releaseTargets();
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, hw = Math.ceil(width / 2), hh = Math.ceil(height / 2);
    const texture = (format: GPUTextureFormat, w = width, h = height) => this.device.createTexture({ size: [w, h], format, usage });
    return this.targets = { color: texture('rgba16float'), normal: texture('rgba8unorm'), depth: texture('depth32float'), ao: texture('rgba8unorm', hw, hh), aoBlur: texture('rgba8unorm', hw, hh), display: texture('rgba8unorm'), dof: texture('rgba8unorm') };
  }
  /** Scene targets for one view: atoms render here before the post chain. */
  scenePass(encoder: GPUCommandEncoder, rect: number[], width: number, height: number): GPURenderPassEncoder {
    const t = this.ensure(width, height);
    const pass = encoder.beginRenderPass({ colorAttachments: [
      { view: t.color.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
      { view: t.normal.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0.5, 0.5, 1, 0] },
    ], depthStencilAttachment: { view: t.depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    const [x, y, w, h] = rect; pass.setViewport(x, y, w, h, 0, 1); pass.setScissorRect(x, y, w, h);
    return pass;
  }
  /** Post chain into `final` (the canvas MSAA color + depth pass for this view, with its own load ops). */
  composite(encoder: GPUCommandEncoder, key: string, look: ResolvedLook, camera: CameraState, rect: number[], width: number, height: number, final: GPURenderPassDescriptor, light?: number[]): void {
    const t = this.ensure(width, height), data = postUniform(look, camera, rect, width, height, light);
    let uniform = this.uniforms.get(key);
    if (!uniform) { uniform = this.device.createBuffer({ size: POST_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); this.uniforms.set(key, uniform); }
    this.device.queue.writeBuffer(uniform, 0, data);
    const [x, y, w, h] = rect, half = [Math.floor(x / 2), Math.floor(y / 2), Math.ceil((x + w) / 2) - Math.floor(x / 2), Math.ceil((y + h) / 2) - Math.floor(y / 2)];
    const run = (stage: Stage, target: GPUTexture, resources: GPUBindingResource[], area: number[]) => {
      const group = this.device.createBindGroup({ layout: this.pipelines[stage].getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform! } }, ...resources.map((resource, i) => ({ binding: i + 1, resource }))] });
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target.createView(), loadOp: 'load', storeOp: 'store' }] });
      pass.setPipeline(this.pipelines[stage]); pass.setBindGroup(0, group);
      pass.setViewport(area[0], area[1], area[2], area[3], 0, 1); pass.setScissorRect(area[0], area[1], area[2], area[3]); pass.draw(3); pass.end();
    };
    const depth = t.depth.createView();
    if (look.ao) {
      run('ao', t.ao, [depth, t.normal.createView()], half);
      run('blur', t.aoBlur, [depth, t.ao.createView()], half);
    }
    run('composite', t.display, [depth, t.color.createView(), t.aoBlur.createView()], rect);
    const dof = data[27] > 0;
    if (dof) run('dof', t.dof, [t.display.createView()], rect);
    const group = this.device.createBindGroup({ layout: this.pipelines.final.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }, { binding: 1, resource: depth },
      { binding: 2, resource: (dof ? t.dof : t.display).createView() }, { binding: 3, resource: this.sampler }] });
    const pass = encoder.beginRenderPass(final);
    pass.setPipeline(this.pipelines.final); pass.setBindGroup(0, group);
    pass.setViewport(0, 0, width, height, 0, 1); pass.setScissorRect(x, y, w, h); pass.draw(3); pass.end();
  }
  retainViews(keys: Set<string>): void { for (const [key, buffer] of this.uniforms) if (!keys.has(key)) { buffer.destroy(); this.uniforms.delete(key); } }
  private releaseTargets(): void { if (this.targets) for (const t of Object.values(this.targets)) t.destroy(); this.targets = undefined; }
  dispose(): void { this.releaseTargets(); for (const b of this.uniforms.values()) b.destroy(); this.uniforms.clear(); }
}
