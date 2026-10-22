import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Player } from '../src/player.js';
import { CanvasRenderer } from '../src/renderer.js';
import { prepareSceneAtoms } from '../src/atom-render.js';
import { prepareAtomSourceSync, atomSourceFor } from '../src/molecular-resources.js';
import type { AtomsAsset } from '../src/model-types.js';
import type { AssetGeometryResolver } from '../src/asset-types.js';
import { Canvas } from './canvas-stub.js';
import { twoChainAtoms } from './atoms-fixture.js';

const bytes = twoChainAtoms() as Uint8Array<ArrayBuffer>;
const sha256 = createHash('sha256').update(bytes).digest('hex');
const asset = (overrides: Partial<AtomsAsset> = {}): AtomsAsset => ({ kind: 'atoms', url: '/api/assets/pair.aatm', sha256, ...overrides,
  metadata: { version: 1, format: 'AATM', count: 4, units: 'angstrom', origin: [0, 0, 0], bounds: { min: [0, 0, 0], max: [0, 0, 0] }, chains: [], byteLength: bytes.byteLength, ...overrides.metadata } as AtomsAsset['metadata'] });
const scene = { id: 'one', source: `export default scene({ mode: '3d' }, s => { s.atoms('m', { source: { asset: 'pair', chains: ['B'] } }); s.wait(1); });` };

let prepared: { count: number }[] = [];
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.spyOn(CanvasRenderer.prototype, 'render').mockImplementation(() => {});
  prepared = [];
  // Renderer preparation without a GPU: prepare atoms through the lease the player supplies.
  vi.spyOn(CanvasRenderer.prototype, 'prepare').mockImplementation(async function (this: unknown, scenes, assets?: AssetGeometryResolver) {
    const resolver = assets ?? (this as { assetGeometry: AssetGeometryResolver }).assetGeometry;
    await prepareSceneAtoms(scenes, undefined, resolver);
    for (const s of scenes) for (const e of s.lifecycle.flatMap(l => l.elements ?? [])) if (e.geometry.kind === 'atoms') prepared.push(prepareAtomSourceSync(atomSourceFor(e.geometry), resolver));
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('fetches, verifies and leases published atoms assets for compilation and rendering', async () => {
  const reads: string[] = [];
  const p = new Player({ canvas: new Canvas() as unknown as HTMLCanvasElement, atomsReader: async a => { reads.push(a.url); return bytes.slice(); } });
  try {
    p.registerAssets({ pair: asset(), narration: { kind: 'audio', url: '/a.mp3' } });
    const result = await p.submit({ type: 'load', scenes: [scene] });
    expect(result.ok).toBe(true);
    expect(reads).toEqual(['/api/assets/pair.aatm']);
    expect(prepared.map(b => b.count)).toEqual([2]);
    expect(p.getState()).toMatchObject({ scene: 'one', status: 'paused' });
  } finally { p.dispose(); }
});

it('rejects corrupted downloads and immutable-asset changes', async () => {
  const p = new Player({ canvas: new Canvas() as unknown as HTMLCanvasElement, atomsReader: async () => { const b = bytes.slice(); b[b.length - 1] ^= 1; return b; } });
  try {
    p.registerAssets({ pair: asset() });
    const result = await p.submit({ type: 'load', scenes: [scene] });
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0].message).toMatch(/Missing atoms asset: pair \(Atoms asset pair: .*hash mismatch/);
    expect(() => p.registerAssets({ pair: asset({ sha256: 'f'.repeat(64) }) })).toThrow(/immutable/);
  } finally { p.dispose(); }
});

it('uses the host digest when SubtleCrypto is unavailable', async () => {
  vi.stubGlobal('crypto', {});
  const p = new Player({ canvas: new Canvas() as unknown as HTMLCanvasElement, atomsReader: async () => bytes.slice() });
  try {
    p.registerAssets({ pair: asset() });
    expect((await p.submit({ type: 'load', scenes: [scene] })).ok).toBe(true);
  } finally { p.dispose(); }
});
