import { CanvasRenderer } from '../src/renderer.js';
import { SceneSequence } from '../src/sequence.js';
import { registerAtomTestFixtures } from '../src/molecular-resources.js';

// Real-browser WebGL2 regression for atom impostors and the cinematic post chain (WebGPU is forced unavailable).
// demo/atoms-test.html exposes window.atomsTests (Promise) and window.atomsResult for automation.
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
export const atomsBrowserSource = (look: string) => `export default scene({ mode: '3d'${look} }, s => {
  s.atoms('hero', { source: { generator: 'fixture', params: { count: 120000, radius: 56, seed: 3 } }, color: Color.BLUE_D, wiggle: { amplitude: 0.2 } });
  const transforms = [];
  for (let i = 0; i < 400; i++) { const q = [Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5], n = Math.hypot(...q);
    transforms.push((Math.random() - .5) * 60, (Math.random() - .5) * 34, -12 - Math.random() * 40, ...q.map(v => v / n), 0.8 + Math.random() * 0.6); }
  s.atoms('crowd', { source: { generator: 'fixture', params: { count: 600, radius: 14, seed: 5 } }, color: Color.TEAL_D, instances: { transforms }, thermal: { amplitude: 0.1, rotation: 0.05, frequency: 0.3, seed: 1 } });
  s.rectangle('behind', { width: 40, height: 4, position: [0, 0, -4], fill: Color.RED });
  s.rectangle('front', { width: 2, height: 2, position: [-3.5, 0, 7], fill: Color.GREEN });
  s.text('caption', { text: 'Cinematic', glow: true, position: [0, 6.5, 0] });
  s.play(s.camera.animate({ yaw: 0, pitch: 0, target: [0, 0, 0], distance: 20, height: 16 }), { duration: 0 });
  s.wait(4);
});`;

export async function runAtomsTests() {
  registerAtomTestFixtures();
  const tests: { name: string; ok: boolean; error?: string }[] = [], timings: Record<string, number> = {}, images: Record<string, string> = {};
  const stage = document.querySelector<HTMLDivElement>('#stage')!;
  const originalGPU = Object.getOwnPropertyDescriptor(navigator, 'gpu');
  Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true });
  Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
  const canvas = document.createElement('canvas'); stage.append(canvas);
  const renderer = new CanvasRenderer(canvas), errors: string[] = [];
  renderer.onError = error => errors.push(error.message);
  const sequence: SceneSequence = new SceneSequence({ prepare: scenes => renderer.prepare(scenes) });
  const test = async (name: string, run: () => Promise<void>) => {
    try { await run(); tests.push({ name, ok: true }); } catch (error) { tests.push({ name, ok: false, error: error instanceof Error ? error.stack : String(error) }); }
    document.querySelector('#results')!.textContent = JSON.stringify({ tests, timings }, null, 2);
  };
  const draw = (time = 1) => {
    renderer.render(sequence.frame(0, time), sequence.compiled[0].options);
    const surface = renderer.canvasElement, gl = surface.getContext('webgl2')!, w = surface.width, h = surface.height, data = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    assert(gl.getError() === gl.NO_ERROR, 'WebGL reported an error'); assert(!errors.length, errors.join('\n'));
    // GL rows are bottom-up.
    const px = (x: number, y: number) => [...data.slice(((h - 1 - y) * w + x) * 4, ((h - 1 - y) * w + x) * 4 + 3)];
    return { px, w, h, url: () => surface.toDataURL('image/png') };
  };
  const isRed = (p: number[]) => p[0] > 200 && p[1] < 140 && p[2] < 120, isGreen = (p: number[]) => p[1] > 150 && p[0] < 170 && p[2] < 140;
  const load = async (look: string) => { const result = await sequence.submit({ type: 'load', scenes: [{ id: 'atoms', source: atomsBrowserSource(look) }] }); assert(result.ok, JSON.stringify(result)); };
  try {
    for (const [name, look] of [['cinematic', ", look: 'cinematic'"], ['direct', '']] as const) await test(`${name} WebGL2 atoms depth-test against ordinary geometry`, async () => {
      await load(look); assert(renderer.backend === 'webgl2', `expected WebGL2, got ${renderer.backend}`);
      const { px, w, h, url } = draw(), center = px(w / 2, h / 2), unit = h / 16;
      assert(center[2] > center[0] + 40 && !isRed(center), `hero center ${center}`);
      assert(isRed(px(20, h / 2)) && isRed(px(w - 20, h / 2)), `background rectangle ${px(20, h / 2)}`);
      const front = px(Math.round(w / 2 - 3.5 * unit * 20 / 13), h / 2);
      assert(isGreen(front), `front rectangle ${front}`);
      if (name === 'cinematic') { const corner = px(3, 3); assert(corner[2] >= corner[0] && corner[0] < 60, `navy/fog corner ${corner}`); }
      images[name] = url();
      const times: number[] = [];
      for (let i = 0; i < 20; i++) { const start = performance.now(); draw(i / 5); times.push(performance.now() - start); }
      timings[name] = times.sort((a, b) => a - b)[10];
    });
  } finally {
    sequence.dispose(); renderer.dispose();
    if (originalGPU) Object.defineProperty(navigator, 'gpu', originalGPU); else Reflect.deleteProperty(navigator, 'gpu');
  }
  return { ok: tests.every(t => t.ok), tests, timings, images, atoms: 120000 + 400 * 600 };
}
