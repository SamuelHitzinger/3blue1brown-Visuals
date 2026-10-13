import { expect, test } from 'bun:test';
import { compileSource, evaluateScene } from 'animlib/core';
import type { Frame } from 'animlib/core';
import { inheritedSceneContext } from '../src/agents/inherited-scene-context.js';
import type { GeometryReference, ReadPreviousGeometry } from '../src/agents/inherited-scene-context.js';

async function frameFixture() {
  const source = `export default scene({},s=>{
    const m=s.mesh('live',{vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],fill:Color.BLUE});
    s.deform(m,[s.time],([x,y,z],i,t)=>[x+t,y,z]);s.wait(2);
  });`;
  const compiled = await compileSource(source, {}, { sampleTime: 'end' });
  return { source, frame: evaluateScene(compiled, 2) };
}
function reference(value: unknown): GeometryReference {
  expect(value).toMatchObject({ kind: 'previous-geometry-reference' });
  return value as GeometryReference;
}
async function expand(value: unknown, read: ReadPreviousGeometry): Promise<unknown> {
  if (Array.isArray(value)) return Promise.all(value.map(item => expand(item, read)));
  if (!value || typeof value !== 'object') return value;
  const entry = value as Record<string, unknown>;
  if (entry.kind === 'previous-geometry-reference') {
    const ref = value as GeometryReference;
    if (ref.length === 0) return [];
    const result = await read({ ref: ref.ref, sha256: ref.sha256, start: 0, count: ref.length }, new AbortController().signal) as { data: unknown[] };
    return result.data;
  }
  return Object.fromEntries(await Promise.all(Object.entries(entry).map(async ([key, child]) => [key, await expand(child, read)])));
}

test('compact context roundtrips all evaluated state, hierarchy, morph geometry and more than 128 elements', async () => {
  const { frame, source } = await frameFixture();
  const mesh = frame.elements.find(e => e.id === 'live')!;
  expect(mesh.geometry.vertices![0][0]).toBe(2);
  frame.elements = Array.from({ length: 140 }, (_, index) => ({ ...structuredClone(mesh), id: `mesh-${index}` }));
  frame.elements.push({ ...structuredClone(mesh), id: 'assembly', geometry: { kind: 'group', children: ['mesh-0', 'mesh-139'] },
    morph: { from: structuredClone(mesh.geometry), to: { ...structuredClone(mesh.geometry), vertices: [] }, progress: 0.4 } });
  frame.cameraAnimated = true;
  const original = structuredClone(frame);
  const context = inheritedSceneContext(frame, source);
  expect(context.previousFrame!.elements).toHaveLength(141);
  const ref = reference(context.previousFrame!.elements[0].geometry.vertices);
  expect(ref.path).toBe('/elements/0/geometry/vertices');
  expect(ref.ref).toContain(ref.path);
  expect(ref.ref).toMatch(/^previous-geometry:[a-f0-9]{64}:/);
  expect(await expand(context.previousFrame, context.readPreviousGeometry!)).toEqual(original);
  expect(frame).toEqual(original);
  expect(context.previousSource).toMatchObject({ source, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) });
  expect(context.previousSource!.authority).toContain('subordinate');
  expect(context.previousSource!.authority).toContain('evaluated previousFrame');
});

test('geometry snapshot and returned ranges cannot be changed by caller mutation', async () => {
  const { frame } = await frameFixture();
  const context = inheritedSceneContext(frame);
  const ref = reference(context.previousFrame!.elements[0].geometry.vertices);
  const args = { ref: ref.ref, sha256: ref.sha256, start: 1, count: 2 };
  const read = () => context.readPreviousGeometry!(args, new AbortController().signal);
  frame.elements[0].geometry.vertices![1][0] = 999;
  frame.elements[0].position[0] = 999;
  const result = await read();
  expect(result).toEqual({ ...args, total: 3, data: [[3, 0, 0], [2, 1, 0]] });
  (result.data[0] as number[])[0] = 123;
  ref.sha256 = 'changed';
  expect(await read()).toEqual({ ...args, total: 3, data: [[3, 0, 0], [2, 1, 0]] });
  expect(context.previousFrame!.elements[0].position[0]).not.toBe(999);
});

test('lookup rejects wrong hashes, stale references and invalid ranges without truncation', async () => {
  const { frame } = await frameFixture();
  const context = inheritedSceneContext(frame);
  const ref = reference(context.previousFrame!.elements[0].geometry.vertices);
  const args = { ref: ref.ref, sha256: ref.sha256, start: 0, count: 1 };
  const signal = new AbortController().signal;
  for (const invalid of [{ ref: 'missing' }, { sha256: '0'.repeat(64) }, { start: -1 }, { start: 0.5 }, { count: 0 }, { count: 1.5 }, { count: 2049 }, { start: 2, count: 2 }, { start: 3 }, { count: NaN }]) {
    await expect(context.readPreviousGeometry!({ ...args, ...invalid }, signal)).rejects.toThrow();
  }
  const changed: Frame = structuredClone(frame);
  changed.elements[0].position[0] += 1;
  const newer = inheritedSceneContext(changed);
  await expect(newer.readPreviousGeometry!(args, signal)).rejects.toThrow('Unknown or stale');
  const controller = new AbortController(); controller.abort();
  await expect(context.readPreviousGeometry!(args, controller.signal)).rejects.toThrow();
});

test('source without a previous frame is omitted, and frames without mesh arrays need no geometry tool', async () => {
  expect(inheritedSceneContext(undefined, 'old source')).toEqual({ previousFrame: undefined, previousSource: undefined });
  const { frame } = await frameFixture();
  frame.elements[0].geometry = { kind: 'group', children: [] };
  const context = inheritedSceneContext(frame);
  expect(context.previousFrame).toEqual(frame);
  expect(context.readPreviousGeometry).toBeUndefined();
  expect(context.previousSource).toBeUndefined();
});