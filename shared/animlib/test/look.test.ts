import { afterEach, describe, expect, it, vi } from 'vitest';
import { CINEMATIC_BACKGROUND, SCHEMATIC_BACKGROUND, compileSource, evaluateScene, resolveLook, validateLook } from '../src/core.js';
import { postUniform } from '../src/gpu-post.js';
import { parseColor } from '../src/palette.js';
import type { CameraState } from '../src/types.js';

const glSpy = vi.hoisted(() => ({ prepareMolecular: vi.fn(), render: vi.fn(), dispose: vi.fn() }));
vi.mock('../src/webgl.js', () => ({ WebGLBackend: class {
  maxSize = 4096;
  prepareMolecular = glSpy.prepareMolecular;
  render = glSpy.render;
  dispose = glSpy.dispose;
} }));
import { CanvasRenderer } from '../src/renderer.js';

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

const camera: CameraState = { yaw: 0, pitch: 0, target: [0, 0, 0], height: 8, distance: 12, perspective: 0 };

describe('schematic look preset', () => {
  it('exports SCHEMATIC_BACKGROUND and resolves schematic without AO, fog, DOF or ACES', () => {
    expect(SCHEMATIC_BACKGROUND).toBe('#0D1117');
    expect(CINEMATIC_BACKGROUND).toBe('#050b16');
    expect(() => validateLook('schematic')).not.toThrow();
    expect(() => validateLook('cinematic')).not.toThrow();
    expect(() => validateLook('unknown-look')).toThrow(/Invalid look/);

    const resolved = resolveLook('schematic', camera)!;
    expect(resolved.background).toEqual(parseColor('#0D1117').slice(0, 3));
    expect(resolved.ao).toBeUndefined();
    expect(resolved.fog).toBeUndefined();
    expect(resolved.dof).toBeUndefined();
    expect(resolved.exposure).toBe(1);
    expect(resolved.aces).toBe(false);

    // Post uniform reflects disabled AO/fog/DOF, linear exposure 1, no ACES, exact schematic background.
    const u = postUniform(resolved, camera, [0, 0, 1280, 720], 1280, 720);
    expect(u[14]).toBe(0); // ao.enabled
    expect(u[19]).toBe(0); // fog.enabled
    expect(u[27]).toBe(0); // dof.enabled
    expect(u[28]).toBe(1); // exposure
    expect(u[29]).toBe(0); // aces off (none)
    expect(u[32]).toBeCloseTo(13 / 255, 6);
    expect(u[33]).toBeCloseTo(17 / 255, 6);
    expect(u[34]).toBeCloseTo(23 / 255, 6);
  });

  it('compiles cleanly for 2D scenes via scene options and s.look(), as well as 3D scenes', async () => {
    const s2d = await compileSource(`export default scene({ mode: '2d', look: 'schematic' }, s => {
      s.circle('c', { radius: 1, fill: Color.BLUE });
      s.wait(1);
    });`);
    expect(s2d.options.mode).toBe('2d');
    expect(s2d.options.look).toBe('schematic');

    const s2dCall = await compileSource(`export default scene({ mode: '2d' }, s => {
      s.look('schematic');
      s.rectangle('r', { width: 2, height: 1, fill: Color.YELLOW });
      s.wait(1);
    });`);
    expect(s2dCall.options.look).toBe('schematic');

    const s3d = await compileSource(`export default scene({ mode: '3d', look: 'schematic' }, s => {
      s.sphere('sp', { radius: 1, fill: Color.TEAL });
      s.wait(1);
    });`);
    expect(s3d.options.mode).toBe('3d');
    expect(s3d.options.look).toBe('schematic');
    expect(evaluateScene(s3d, 0).elements).toHaveLength(1);
  });

  it('passes through molecularStage({ look: "schematic" })', async () => {
    const scene = await compileSource(`export default scene({ mode: '3d', orbit: false }, s => {
      const st = molecularStage(s, { look: 'schematic', crowd: false, thermal: false });
      st.blob('p', { radius: 12 });
      st.wait(1);
    });`);
    expect(scene.options.look).toBe('schematic');
  });

  it('uses #0D1117 clear background when rendering a 2D scene with look: "schematic"', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('navigator', {});
    const canvas = {
      width: 640, height: 360, style: {}, getBoundingClientRect: () => ({ width: 640, height: 360 }),
      getContext: (kind: string) => kind === 'webgl2' ? {} : null,
      addEventListener() {}, removeEventListener() {},
    };
    const renderer = new CanvasRenderer(canvas as unknown as HTMLCanvasElement);
    try {
      const scene = await compileSource(`export default scene({ mode: '2d', look: 'schematic' }, s => {
        s.circle('c', { radius: 1, fill: Color.BLUE });
        s.wait(1);
      });`);
      await renderer.prepare([scene]);
      renderer.render(evaluateScene(scene, 0.5), scene.options);
      expect(glSpy.render).toHaveBeenCalledTimes(1);
      const [, batches, clear] = glSpy.render.mock.calls[0];
      expect(clear[0]).toBeCloseTo(13 / 255, 6);
      expect(clear[1]).toBeCloseTo(17 / 255, 6);
      expect(clear[2]).toBeCloseTo(23 / 255, 6);
      expect(clear[3]).toBe(1);
      expect(batches[0].look).toMatchObject({ exposure: 1, aces: false });
      expect(batches[0].look.ao).toBeUndefined();
      expect(batches[0].look.fog).toBeUndefined();
      expect(batches[0].look.dof).toBeUndefined();
    } finally { renderer.dispose(); }
  });
});
