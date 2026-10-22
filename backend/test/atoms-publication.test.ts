import { afterEach, expect, spyOn, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { decodeAATM } from '../src/aatm.js';
import { ModelAssets, modelMetadata } from '../src/model-assets.js';
import { prepareBundledAtoms } from '../src/molecular-atoms.js';
import { createHandler } from '../src/server.js';
import { jobModels } from '../src/agents/model-publication.js';
import { inspectInWorker } from '../src/agents/scene-inspection-client.js';
import { compileSource } from 'animlib/core';
import type { AgentTask } from '../src/agents/runtime.js';
import { STRUCTURE_CIF } from './helpers/atoms.js';

type PublishInput = Parameters<NonNullable<AgentTask['publishModel']>>[0];
const saved = { assets: process.env.MODEL_ASSET_DIR, cache: process.env.MOLECULAR_MODEL_CACHE_DIR };
const roots: string[] = [];
let fetchSpy: ReturnType<typeof spyOn> | undefined;
afterEach(async () => {
  fetchSpy?.mockRestore(); fetchSpy = undefined;
  for (const [key, value] of [['MODEL_ASSET_DIR', saved.assets], ['MOLECULAR_MODEL_CACHE_DIR', saved.cache]] as const) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});
async function environment() {
  const root = await mkdtemp(join(tmpdir(), 'aha-atoms-publication-')); roots.push(root);
  process.env.MODEL_ASSET_DIR = join(root, 'assets'); process.env.MOLECULAR_MODEL_CACHE_DIR = join(root, 'cache');
  await mkdir(join(root, 'job')); await mkdir(join(root, 'other'));
  return { root, job: join(root, 'job'), assets: join(root, 'assets') };
}

test('publishes, serves and renders immutable AATM assets with metadata and provenance', async () => {
  const { assets: dir } = await environment();
  const store = new ModelAssets(dir), prepared = await prepareBundledAtoms('1crn');
  const a = await store.publishAtoms(prepared.bytes, { source: 'https://files.rcsb.org/download/1CRN.pdb', license: 'CC0-1.0', atoms: prepared.summary });
  const b = await store.publishAtoms(prepared.bytes);
  expect(a).toEqual(b);
  expect(a.id).toBe(`atoms-${a.asset.sha256}`);
  expect(a.asset).toEqual({ kind: 'atoms', url: `/api/models/${a.asset.sha256}.aatm`, sha256: a.asset.sha256,
    metadata: { version: 1, format: 'AATM', count: 327, units: 'angstrom', origin: prepared.header.origin, bounds: prepared.header.bounds, chains: prepared.header.chains.map(({ residueNumbers: _numbers, ...chain }) => chain), byteLength: prepared.bytes.length } });
  const handler = createHandler(undefined, undefined, undefined, store), response = await handler(new Request(`http://localhost${a.asset.url}`));
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('application/vnd.aha.aatm');
  expect(response.headers.get('cache-control')).toBe('private, max-age=31536000, immutable');
  expect(response.headers.get('x-content-sha256')).toBe(a.asset.sha256!);
  expect(response.headers.get('etag')).toBe(`"${a.asset.sha256}"`);
  const served = new Uint8Array(await response.arrayBuffer());
  expect(served).toEqual(prepared.bytes);
  expect(decodeAATM(served).header.count).toBe(327);
  const head = await handler(new Request(`http://localhost${a.asset.url}`, { method: 'HEAD' }));
  expect(head.headers.get('content-length')).toBe(String(prepared.bytes.length)); expect(await head.text()).toBe('');
  expect((await handler(new Request(`http://localhost${a.asset.url}`, { headers: { 'If-None-Match': `"${a.asset.sha256}"` } }))).status).toBe(304);
  expect((await handler(new Request(`http://localhost/api/models/${a.asset.sha256}.glb`))).status).toBe(404);
  expect((await handler(new Request(`http://localhost/api/models/${a.asset.sha256}.bin`))).status).toBe(404);
  expect((await handler(new Request(`http://localhost${a.asset.url}`, { method: 'DELETE' }))).status).toBe(405);
  expect(JSON.parse(await readFile(join(dir, `${a.asset.sha256}.json`), 'utf8')).provenance.atoms.count).toBe(327);
  const render = await store.forRendering({ crambin: a.asset });
  expect(new Uint8Array(Buffer.from(render.files[a.asset.url], 'base64'))).toEqual(prepared.bytes);
  await expect(store.forRendering({ crambin: { ...a.asset, url: `/api/models/${a.asset.sha256}.glb` } })).rejects.toThrow('identity');
  expect((await store.provenance({ crambin: a.asset })).crambin.atoms?.chains[0].id).toBe('A');
  expect(modelMetadata({ crambin: a.asset })).toEqual({});
  await expect(store.publishAtoms(new Uint8Array([1, 2, 3]))).rejects.toThrow('Not an AATM');
});

test('publish_model prepares RCSB atoms assets, keeps them out of compiler metadata and restores them after restart', async () => {
  const { job } = await environment();
  const requests: string[] = [];
  fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (input: URL | RequestInfo) => { requests.push(String(input)); return new Response(gzipSync(STRUCTURE_CIF)); }) as typeof fetch) as typeof fetchSpy;
  const models = await jobModels(job), signal = new AbortController().signal;
  const published = await models.publish({ pdbId: '9xyz', representation: 'atoms', assembly: '1' }, signal) as Record<string, unknown> & { id: string; chains: { id: string }[]; provenance: Record<string, unknown> };
  expect(requests).toEqual(['https://files.rcsb.org/download/9XYZ-assembly1.cif.gz']);
  expect(published).toMatchObject({ kind: 'atoms', count: 10, units: 'angstrom',
    chains: [{ id: 'A', name: 'Test kinase', kind: 'protein', atomCount: 5 }, { id: 'C', name: "DNA (5'-D(*CP*G)-3')", kind: 'dna', atomCount: 3 },
      { id: 'A:ATP', name: "ADENOSINE-5'-TRIPHOSPHATE", kind: 'ligand', atomCount: 1 }, { id: 'A:MG', name: 'MAGNESIUM ION', kind: 'ligand', atomCount: 1 }],
    provenance: { source: 'RCSB PDB', accession: '9XYZ', assembly: '1', license: 'CC0 1.0', altloc: 'highest-occupancy' } });
  expect(published.id).toMatch(/^atoms-[a-f0-9]{64}$/);
  expect(Object.keys(published)).toEqual(expect.arrayContaining(['id', 'kind', 'count', 'chains', 'bounds', 'units', 'provenance']));
  expect(models.assets[published.id].kind).toBe('atoms');
  expect(models.metadata()).toEqual({});
  expect(models.atoms()[published.id].count).toBe(10);
  expect((models.context()[published.id] as { count: number }).count).toBe(10);
  const ligandFree = await models.publish({ pdbId: '9XYZ', representation: 'atoms', assembly: '1', ligands: false, pdbChains: ['A'] }, signal) as { id: string; count: number };
  expect(ligandFree.count).toBe(5);
  expect(requests).toHaveLength(1);
  const persisted = JSON.parse(await readFile(join(job, 'model-assets.json'), 'utf8'));
  expect(Object.keys(persisted).sort()).toEqual([published.id, ligandFree.id].sort());
  const restarted = await jobModels(job);
  expect((restarted.context()[published.id] as { chains: unknown[] }).chains).toHaveLength(4);
  expect(Object.keys((await restarted.forRendering()).files)).toHaveLength(2);
});

test('publish_model serves bundled atoms fixtures, validates options and enforces the lesson atom budget', async () => {
  const { job } = await environment();
  const models = await jobModels(job, { atomBudget: 400 }), signal = new AbortController().signal;
  const crambin = await models.publish({ fixtureId: '1crn', representation: 'atoms' }, signal) as { id: string; count: number };
  expect(crambin.count).toBe(327);
  // Same bytes through an alias: same asset, no double counting against the budget.
  expect((await models.publish({ fixtureId: '1crn-surface', representation: 'atoms' }, signal) as { id: string }).id).toBe(crambin.id);
  await expect(models.publish({ fixtureId: '1bna', representation: 'atoms' }, signal)).rejects.toThrow('Lesson atom budget exceeded: 327 atoms already published + 486 requested > 400');
  const invalid: [PublishInput, string][] = [
    [{ fixtureId: '1crn', assembly: '1' }, 'require representation "atoms"'],
    [{ fixtureId: '1crn', ligands: false }, 'require representation "atoms"'],
    [{ fixtureId: '1crn', representation: 'mesh' as 'atoms' }, 'representation must be'],
    [{ url: 'https://example.test/a.glb', representation: 'atoms' }, 'requires pdbId or fixtureId'],
    [{ fixtureId: '1crn', pdbChains: ['A'] }, 'pdbChains requires pdbId'],
    [{ fixtureId: '1bna', representation: 'atoms', assembly: '1' }, 'omit assembly'],
    [{ fixtureId: 'nope', representation: 'atoms' }, 'Unknown bundled atoms fixtureId'],
  ];
  for (const [input, message] of invalid) await expect(models.publish(input, signal)).rejects.toThrow(message);
  const dna = await (await jobModels(join(job, '..', 'other'))).publish({ fixtureId: '1bna', representation: 'atoms', pdbChains: ['A'] }, signal) as { count: number; chains: { id: string; name: string; kind: string; atomCount: number; residueRange?: number[] }[] };
  expect(dna.count).toBe(243); expect(dna.chains).toEqual([{ id: 'A', name: expect.stringContaining('DNA'), kind: 'dna', atomCount: 243, residueRange: [1, 12] }]);
  // Default representation is unchanged: bundled GLB fixtures still publish models.
  const model = await models.publish({ fixtureId: '1crn-beads' }, signal) as { id: string };
  expect(model.id).toMatch(/^model-/);
  expect(Object.keys(models.metadata())).toEqual([model.id]);
  expect(Object.keys(models.atoms())).toEqual([crambin.id]);
});

test('scene inspection receives only the referenced atoms assets from the job models', async () => {
  const { job } = await environment();
  const models = await jobModels(job), signal = new AbortController().signal;
  const crambin = await models.publish({ fixtureId: '1crn', representation: 'atoms' }, signal) as { id: string };
  const dna = await models.publish({ fixtureId: '1bna', representation: 'atoms' }, signal) as { id: string };
  const assetCatalog = await models.atomsCatalog();
  const source = `export default scene({mode:'3d'},s=>{const st=molecularStage(s,{crowd:false,thermal:false});
    st.filament('fil',{count:3,subunit:{asset:'${crambin.id}'},subunitRadius:8,assembled:1});
    st.play(st.get('fil').assemble(),{duration:1,ease:'linear'});s.wait(1);});`;
  const compiled = await compileSource(source, { assetCatalog });
  const atoms = await models.sceneAtoms(compiled);
  expect(atoms.map(a => a.id)).toEqual([crambin.id]);
  expect(atoms.map(a => a.id)).not.toContain(dna.id);
  expect(await models.sceneAtoms(await compileSource('export default scene({},s=>{s.wait(1);});'))).toEqual([]);
  const report = await inspectInWorker({ source, compiled, assetCatalog, atoms }, { times: [2], objectIds: ['fil'] });
  expect(report.bounds[0].bounds).not.toBeNull();
});
