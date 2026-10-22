/** WebGL2 molecular rendering: impostor atoms from data textures and the cinematic post chain.
 * Degrades gracefully: without float render targets the HDR scene buffer is RGBA8 (clamped);
 * an incomplete framebuffer disables the post chain (atoms still render directly). */
import { GL_ATOM_WIDTH, GL_INSTANCES_PER_ROW, atomGLSLFragment, atomGLSLVertex } from './atom-shader.js';
import type { AtomDraw, AtomFrame } from './atom-render.js';
import { INSTANCE_FLOATS } from './atom-render.js';
import { packAtomColors, packAtomPositions } from './gpu-atoms.js';
import { postGLSL, postGLSLVertex } from './post-shader.js';
import { postUniform } from './gpu-post.js';
import type { ResolvedLook } from './look.js';
import type { CameraState } from './types.js';

const UNIT = { atoms: 8, colors: 9, instances: 10, post: 11 };
function program(gl: WebGL2RenderingContext, vertex: string, fragment: string, label: string): WebGLProgram {
  const shaders: WebGLShader[] = [], p = gl.createProgram();
  if (!p) throw new Error(`WebGL2 could not allocate the ${label} program.`);
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type); if (!s) throw new Error(`WebGL2 could not allocate a ${label} shader.`);
      shaders.push(s); gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`WebGL2 ${label} shader: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`WebGL2 ${label} program: ${gl.getProgramInfoLog(p)}`);
    return p;
  } catch (error) { gl.deleteProgram(p); throw error; } finally { for (const s of shaders) gl.deleteShader(s); }
}
function dataTexture(gl: WebGL2RenderingContext, unit: number, texture: WebGLTexture, internal: number, format: number, type: number, width: number, height: number, data: ArrayBufferView): void {
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindSampler(unit, null); gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, data);
}
export interface GLCameraUniforms { focus: number[]; angles: number[]; viewport: number[]; lens: number[]; light: number[]; ambient: number[] }

interface Resident { atoms: WebGLTexture; colors: WebGLTexture; count: number; identity: string; staticIdentity?: string; used: number }
export class GLAtoms {
  private programs: Partial<Record<'direct' | 'cinematic', { program: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> }>> = {};
  private resident = new Map<string, Resident>();
  private instances: WebGLTexture;
  private vao: WebGLVertexArrayObject;
  private frame?: AtomFrame;
  private frameIndex = 0;
  constructor(private gl: WebGL2RenderingContext) {
    const instances = gl.createTexture(), vao = gl.createVertexArray();
    if (!instances || !vao) throw new Error('WebGL2 could not allocate atom resources.');
    this.instances = instances; this.vao = vao;
  }
  private use(mode: 'direct' | 'cinematic') {
    let entry = this.programs[mode];
    if (!entry) {
      const gl = this.gl, p = program(gl, atomGLSLVertex, atomGLSLFragment(mode === 'cinematic'), `atom ${mode}`);
      const uniforms = Object.fromEntries(['atomData', 'atomColor', 'instanceData', 'instanceBase', 'focus', 'angles', 'viewport', 'lens', 'light', 'ambient'].map(n => [n, gl.getUniformLocation(p, n)]));
      gl.useProgram(p); gl.uniform1i(uniforms.atomData, UNIT.atoms); gl.uniform1i(uniforms.atomColor, UNIT.colors); gl.uniform1i(uniforms.instanceData, UNIT.instances);
      entry = this.programs[mode] = { program: p, uniforms };
    }
    return entry;
  }
  /** Compile programs ahead of playback so shader failures surface during preparation. */
  prepare(cinematic: boolean): void { this.use('direct'); if (cinematic) this.use('cinematic'); }
  beginFrame(frame: AtomFrame | undefined): void {
    this.frame = frame; this.frameIndex++;
    if (!frame) return;
    const gl = this.gl, count = frame.instances.length / INSTANCE_FLOATS, rows = Math.max(1, Math.ceil(count / GL_INSTANCES_PER_ROW));
    const padded = new Float32Array(GL_INSTANCES_PER_ROW * 6 * 4 * rows); padded.set(frame.instances);
    dataTexture(gl, UNIT.instances, this.instances, gl.RGBA32F, gl.RGBA, gl.FLOAT, GL_INSTANCES_PER_ROW * 6, rows, padded);
    for (const draws of frame.draws) for (const draw of draws) this.upload(draw);
  }
  private upload(draw: AtomDraw): void {
    const existing = this.resident.get(draw.key);
    if (existing?.identity === draw.identity) { existing.used = this.frameIndex; return; }
    const gl = this.gl, n = draw.level.count, rows = Math.ceil(n / GL_ATOM_WIDTH);
    if (rows > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error(`Atom buffer (${n} atoms) exceeds the WebGL2 texture size limit`);
    const atoms = packAtomPositions(draw.level, new Float32Array(GL_ATOM_WIDTH * rows * 4));
    const resident = existing ?? { atoms: gl.createTexture()!, colors: gl.createTexture()!, count: n, identity: draw.identity, used: this.frameIndex };
    dataTexture(gl, UNIT.atoms, resident.atoms, gl.RGBA32F, gl.RGBA, gl.FLOAT, GL_ATOM_WIDTH, rows, atoms);
    // Progress-driven slots keep their color texture while the static attributes are unchanged.
    if (!existing || existing.count !== n || existing.staticIdentity !== draw.staticIdentity) {
      const colors = new Uint8Array(GL_ATOM_WIDTH * rows * 4); colors.set(new Uint8Array(packAtomColors(draw.level).buffer));
      dataTexture(gl, UNIT.colors, resident.colors, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, GL_ATOM_WIDTH, rows, colors);
    }
    Object.assign(resident, { count: n, identity: draw.identity, staticIdentity: draw.staticIdentity, used: this.frameIndex });
    this.resident.set(draw.key, resident);
  }
  hasDraws(batch: number): boolean { return Boolean(this.frame?.draws[batch]?.length); }
  draw(batch: number, camera: GLCameraUniforms, mode: 'direct' | 'cinematic'): void {
    const draws = this.frame?.draws[batch]; if (!draws?.length) return;
    const gl = this.gl, { program: p, uniforms: u } = this.use(mode);
    gl.useProgram(p); gl.bindVertexArray(this.vao);
    gl.uniform4fv(u.focus, camera.focus); gl.uniform4fv(u.angles, camera.angles); gl.uniform4fv(u.viewport, camera.viewport);
    gl.uniform4fv(u.lens, camera.lens); gl.uniform4fv(u.light, camera.light); gl.uniform4fv(u.ambient, camera.ambient);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0 + UNIT.instances); gl.bindSampler(UNIT.instances, null); gl.bindTexture(gl.TEXTURE_2D, this.instances);
    for (const draw of draws) {
      const r = this.resident.get(draw.key)!;
      gl.activeTexture(gl.TEXTURE0 + UNIT.atoms); gl.bindSampler(UNIT.atoms, null); gl.bindTexture(gl.TEXTURE_2D, r.atoms);
      gl.activeTexture(gl.TEXTURE0 + UNIT.colors); gl.bindSampler(UNIT.colors, null); gl.bindTexture(gl.TEXTURE_2D, r.colors);
      gl.uniform1i(u.instanceBase, draw.first);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * r.count, draw.count);
    }
    gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
  }
  endFrame(): void { for (const [key, r] of this.resident) if (this.frameIndex - r.used > 600) { this.gl.deleteTexture(r.atoms); this.gl.deleteTexture(r.colors); this.resident.delete(key); } }
  dispose(): void {
    for (const r of this.resident.values()) { this.gl.deleteTexture(r.atoms); this.gl.deleteTexture(r.colors); }
    this.resident.clear(); this.gl.deleteTexture(this.instances); this.gl.deleteVertexArray(this.vao);
    for (const entry of Object.values(this.programs)) if (entry) this.gl.deleteProgram(entry.program);
  }
}

type Stage = keyof typeof postGLSL;
interface Targets { width: number; height: number; scene: WebGLFramebuffer; color: WebGLTexture; normal: WebGLTexture; depth: WebGLTexture;
  ao: WebGLFramebuffer; aoTex: WebGLTexture; blur: WebGLFramebuffer; blurTex: WebGLTexture; display: WebGLFramebuffer; displayTex: WebGLTexture; dof: WebGLFramebuffer; dofTex: WebGLTexture }
export class GLPost {
  private programs: Record<Stage, WebGLProgram>;
  private targets?: Targets;
  private vao: WebGLVertexArrayObject;
  /** False when the scene framebuffer cannot be completed on this device. */
  available = true;
  private hdr: boolean;
  constructor(private gl: WebGL2RenderingContext) {
    this.hdr = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const made: WebGLProgram[] = [];
    try { this.programs = Object.fromEntries((Object.keys(postGLSL) as Stage[]).map(stage => { const p = program(gl, postGLSLVertex, postGLSL[stage], `post ${stage}`); made.push(p); return [stage, p]; })) as Record<Stage, WebGLProgram>; }
    catch (error) { for (const p of made) gl.deleteProgram(p); throw error; }
    this.vao = gl.createVertexArray()!;
  }
  private ensure(width: number, height: number): Targets | undefined {
    if (this.targets?.width === width && this.targets.height === height) return this.targets;
    this.release();
    const gl = this.gl, hw = Math.ceil(width / 2), hh = Math.ceil(height / 2);
    const texture = (internal: number, w: number, h: number, filter: number = gl.NEAREST) => {
      const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + UNIT.post); gl.bindSampler(UNIT.post, null); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
    };
    const framebuffer = (colors: WebGLTexture[], depth?: WebGLTexture) => {
      const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('incomplete');
      return f;
    };
    const color = texture(this.hdr ? gl.RGBA16F : gl.RGBA8, width, height), normal = texture(gl.RGBA8, width, height), depth = texture(gl.DEPTH_COMPONENT24, width, height);
    const aoTex = texture(gl.RGBA8, hw, hh), blurTex = texture(gl.RGBA8, hw, hh), displayTex = texture(gl.RGBA8, width, height, gl.LINEAR), dofTex = texture(gl.RGBA8, width, height, gl.LINEAR);
    const partial = { width, height, color, normal, depth, aoTex, blurTex, displayTex, dofTex } as Partial<Targets> & { width: number; height: number };
    this.targets = partial as Targets;
    try {
      Object.assign(partial, { scene: framebuffer([color, normal], depth), ao: framebuffer([aoTex]), blur: framebuffer([blurTex]), display: framebuffer([displayTex]), dof: framebuffer([dofTex]) });
    } catch { this.release(); this.available = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.targets;
  }
  /** Bind and clear the scene targets for one view; returns false when the post chain is unavailable. */
  beginScene(rect: number[], width: number, height: number): boolean {
    const t = this.available ? this.ensure(width, height) : undefined; if (!t) return false;
    const gl = this.gl, [x, top, w, h] = rect;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene); gl.disable(gl.SCISSOR_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1, 0]); gl.depthMask(true); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.viewport(x, height - top - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, height - top - h, w, h);
    return true;
  }
  /** Post chain into the default framebuffer for one view (color and depth). Leaves GL state for ordinary drawing. */
  composite(look: ResolvedLook, camera: CameraState, rect: number[], width: number, height: number, light?: number[]): void {
    const gl = this.gl, t = this.targets!, data = postUniform(look, camera, rect, width, height, light), [x, top, w, h] = rect, y = height - top - h;
    const halfY = Math.ceil(height / 2), hx = Math.floor(x / 2), hTop = Math.floor(top / 2), hw = Math.ceil((x + w) / 2) - hx, hh = Math.ceil((top + h) / 2) - hTop;
    gl.disable(gl.BLEND); gl.bindVertexArray(this.vao);
    const run = (stage: Stage, target: WebGLFramebuffer | null, textures: [string, WebGLTexture][], area: number[]) => {
      const p = this.programs[stage]; gl.useProgram(p);
      ['rect', 'size', 'cam', 'ao', 'fogColor', 'fog', 'dof', 'tone', 'bg', 'light'].forEach((name, i) => gl.uniform4fv(gl.getUniformLocation(p, name), data.subarray(i * 4, i * 4 + 4)));
      textures.forEach(([name, texture], i) => { gl.activeTexture(gl.TEXTURE0 + UNIT.post + i); gl.bindSampler(UNIT.post + i, null); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(gl.getUniformLocation(p, name), UNIT.post + i); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(area[0], area[1], area[2], area[3]); gl.enable(gl.SCISSOR_TEST); gl.scissor(area[0], area[1], area[2], area[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const half = [hx, halfY - hTop - hh, hw, hh], full = [x, y, w, h];
    if (look.ao) { run('ao', t.ao, [['depthTex', t.depth], ['normalTex', t.normal]], half); run('blur', t.blur, [['depthTex', t.depth], ['aoTex', t.aoTex]], half); }
    run('composite', t.display, [['depthTex', t.depth], ['colorTex', t.color], ['aoTex', t.blurTex]], full);
    const dof = data[27] > 0;
    if (dof) run('dof', t.dof, [['displayTex', t.displayTex]], full);
    // Final: FXAA into the canvas and restore atom depth so ordinary geometry depth-tests against it.
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
    const p = this.programs.final; gl.useProgram(p);
    ['rect', 'size'].forEach((name, i) => gl.uniform4fv(gl.getUniformLocation(p, name), data.subarray(i * 4, i * 4 + 4)));
    for (const [i, [name, texture]] of ([['depthTex', t.depth], ['source', dof ? t.dofTex : t.displayTex]] as const).entries()) { gl.activeTexture(gl.TEXTURE0 + UNIT.post + i); gl.bindSampler(UNIT.post + i, null); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(gl.getUniformLocation(p, name), UNIT.post + i); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.viewport(x, y, w, h);
  }
  private release(): void {
    const t = this.targets, gl = this.gl; if (!t) return;
    for (const f of [t.scene, t.ao, t.blur, t.display, t.dof]) if (f) gl.deleteFramebuffer(f);
    for (const tex of [t.color, t.normal, t.depth, t.aoTex, t.blurTex, t.displayTex, t.dofTex]) if (tex) gl.deleteTexture(tex);
    this.targets = undefined;
  }
  dispose(): void { this.release(); for (const p of Object.values(this.programs)) this.gl.deleteProgram(p); this.gl.deleteVertexArray(this.vao); }
}
