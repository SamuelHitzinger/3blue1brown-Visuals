import { afterEach, expect, test } from 'bun:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compileSource } from 'animlib/core';
import { createPiGenerator } from '../src/agents/generator.js';
import { reviewGeneratedScene } from '../src/agents/visual-gate.js';
import { sourceHash } from '../src/agents/visual-edits.js';
import type { AgentTask } from '../src/agents/runtime.js';
import type { NarrationService } from '../src/narration/service.js';

const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(path => rm(path, { recursive: true, force: true }))); });
const image = (text: string, mimeType = 'image/png') => ({ type: 'image' as const, mimeType, data: Buffer.from(text).toString('base64') });
const references = [image('source A'), image('source B', 'image/jpeg')];
const source = `export default scene({audio:'voice',end:'hold'},s=>{s.text('label',{text:'DNA',position:[5,0]});s.wait(4);});`;
const repaired = source.replace('[5,0]', '[0,0]');
const rejected = JSON.stringify({ approved: false, findings: [{ timeSec: 4, objectIds: ['label'], problem: 'Clipped', fix: 'Move inside' }] });
const approved = JSON.stringify({ approved: true, findings: [] });
const patch = JSON.stringify({ sourceSha256: sourceHash(source), edits: [{ finding: 0, before: '[5,0]', after: '[0,0]' }] });

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'source-reference-')); roots.push(directory);
  const path = join(directory, 'sheet.png'); await writeFile(path, 'native sheet');
  const readPreviousGeometry = async () => ({ vertices: [[0, 0, 0]] });
  return {
    directory, source, index: 0, videoId: crypto.randomUUID(), signal: new AbortController().signal,
    recoveryWait: async () => {},
    task: { systemPrompt: 'Author contract.', prompt: 'Request and document evidence.', images: references, readPreviousGeometry },
    input: { audioAssetId: 'voice', endMode: 'hold' as const, scene: { id: 'beat-1', durationSec: 4 }, planning: {} },
    validate: async (value: string) => { await compileSource(value); },
    renderFrames: async () => ({ backend: 'test', frames: [{ path, time: 4, width: 960, height: 540 }], sheets: [{ path, width: 960, height: 540, columns: 1, times: [4] }] }),
  };
}

function expectEvidence(task: AgentTask) {
  expect(task.images?.slice(0, 3)).toEqual([...references, image('native sheet')]);
  expect(task.images).toHaveLength(4);
  expect(task.images?.[3].mimeType).toBe('image/jpeg');
}

test.each([true, false])('scene author and gate retain full source documents (images: %s)', async withImages => {
  const root = await mkdtemp(join(tmpdir(), 'generator-references-')); roots.push(root);
  const videoId = crypto.randomUUID(), directory = join(root, videoId); await mkdir(directory);
  await writeFile(join(directory, 'script.md'), '# Dots\n\n## Beat 1\n\nContent needed: Show one dot.\n\nNarration: One dot.');
  const documents = [{ name: 'notes.md', text: 'Keep both regions visible.\n' + 'x'.repeat(20000) }];
  const uploads = [{ name: 'first.png', mimeType: 'image/png', size: 8, sha256: 'a'.repeat(64) }, { name: 'notes.md', mimeType: 'text/markdown', size: 42, sha256: 'b'.repeat(64) }, { name: 'second.jpg', mimeType: 'image/jpeg', size: 8, sha256: 'c'.repeat(64) }];
  const sourceImages = withImages ? references : undefined;
  let authored = false, gated = false;
  const generator = createPiGenerator({ async run(task) {
    authored = true;
    expect(task.images).toEqual(sourceImages);
    const packet = JSON.parse(task.prompt.slice(task.prompt.indexOf('\n') + 1));
    expect(packet.request.documents).toEqual(documents);
    expect(packet.request.uploads).toEqual(uploads);
    return `export default scene({audio:${JSON.stringify(packet.audioAssetId)},end:${JSON.stringify(packet.endMode)}},s=>{s.circle('dot');s.wait(${packet.scene.durationSec});});`;
  } }, { available: false } as NarrationService, root, { visualGate: async options => {
    gated = true; expect(options.task.images).toEqual(sourceImages);
    expect(JSON.parse(options.task.prompt.slice(options.task.prompt.indexOf('\n') + 1)).request.documents).toEqual(documents);
    await options.validate(options.source); return options.source;
  } });
  const result = await generator({ title: 'Dots', topic: 'Use the sources.', documents, uploads, narrationMode: 'subtitles' }, 0, { videoId, owner: 'owner', signal: new AbortController().signal, images: sourceImages });
  expect(authored && gated).toBe(true); expect(result?.scene.source).toContain("s.circle('dot')");
});

test('review, patch and complete rewrite preserve references, native evidence and geometry access', async () => {
  const input = await fixture(); let renders = 0, rewrites = 0, patches = 0;
  const result = await reviewGeneratedScene({ ...input, renderFrames: async () => { renders++; return input.renderFrames(); }, runner: { async run(task) {
    expectEvidence(task); expect(task.readPreviousGeometry).toBe(input.task.readPreviousGeometry);
    if (task.logContext?.stage === 'repair') {
      if (task.outputMode === 'text') { rewrites++; return repaired; }
      patches++; return JSON.stringify({ sourceSha256: 'stale', edits: [] });
    }
    return renders === 1 ? rejected : approved;
  } } });
  expect(result).toBe(repaired); expect(patches).toBe(3); expect(rewrites).toBe(1);
  const review = JSON.parse(await readFile(join(input.directory, 'scene-0.visual/0/review.json'), 'utf8'));
  expect(review.sampleMap).toEqual([{ image: 3, width: 960, height: 540, columns: 1, times: [4] }]);
});

test('repair resume reloads exact source and native images without rerendering the rejected candidate', async () => {
  const input = await fixture(); let rendered = 0;
  const renderFrames = async () => { rendered++; return input.renderFrames(); };
  await expect(reviewGeneratedScene({ ...input, renderFrames, runner: { async run(task) {
    if (task.logContext?.stage === 'repair') throw new Error('Interrupted');
    return rejected;
  } } })).rejects.toThrow('Interrupted');
  const stages: string[] = [];
  const result = await reviewGeneratedScene({ ...input, renderFrames, runner: { async run(task) {
    stages.push(task.logContext!.stage!); expectEvidence(task); expect(task.readPreviousGeometry).toBe(input.task.readPreviousGeometry);
    return task.logContext?.stage === 'repair' ? patch : approved;
  } } });
  expect(result).toBe(repaired); expect(stages).toEqual(['repair', 'review']); expect(rendered).toBe(2);
});

test.each(['content', 'mime', 'order', 'system', 'prompt'] as const)('changed %s invalidates a saved repair checkpoint', async change => {
  const input = await fixture();
  await expect(reviewGeneratedScene({ ...input, runner: { async run(task) {
    if (task.logContext?.stage === 'repair') throw new Error('Interrupted'); return rejected;
  } } })).rejects.toThrow('Interrupted');
  const task = { ...input.task, images: [...references] };
  if (change === 'content') task.images[0] = image('changed A');
  if (change === 'mime') task.images[0] = { ...references[0], mimeType: 'image/webp' };
  if (change === 'order') task.images.reverse();
  if (change === 'system') task.systemPrompt += ' New contract.';
  if (change === 'prompt') task.prompt += ' New request.';
  const stages: string[] = [];
  await reviewGeneratedScene({ ...input, task, runner: { async run(next) {
    stages.push(next.logContext!.stage!);
    if (next.logContext?.stage === 'repair') throw new Error('Stale checkpoint reused');
    return approved;
  } } });
  expect(stages).toEqual(['review']);
});

test.each(['sheet', 'metadata'])('missing saved native %s reopens review before repair', async missing => {
  const input = await fixture(); let renders = 0;
  const renderFrames = async () => { renders++; await writeFile(join(input.directory, 'sheet.png'), 'native sheet'); return input.renderFrames(); };
  await expect(reviewGeneratedScene({ ...input, renderFrames, runner: { async run(task) {
    if (task.logContext?.stage === 'repair') throw new Error('Interrupted'); return rejected;
  } } })).rejects.toThrow('Interrupted');
  if (missing === 'sheet') await rm(join(input.directory, 'sheet.png'));
  else {
    const path = join(input.directory, 'scene-0.visual-state.json'), state = JSON.parse(await readFile(path, 'utf8'));
    delete state.evidence; await writeFile(path, JSON.stringify(state));
  }
  const stages: string[] = [];
  await reviewGeneratedScene({ ...input, renderFrames, runner: { async run(task) {
    stages.push(task.logContext!.stage!); if (task.logContext?.stage === 'repair') throw new Error('Repair has no native evidence');
    expectEvidence(task); return approved;
  } } });
  expect(stages).toEqual(['review']); expect(renders).toBe(2);
});

test('render-source failure still gives complete rewrite every source reference', async () => {
  const input = await fixture(); let rewrites = 0;
  await reviewGeneratedScene({ ...input, source: 'invalid source', runner: { async run(task) {
    if (task.logContext?.stage === 'repair') {
      rewrites++; expect(task.outputMode).toBe('text'); expect(task.images).toEqual(references);
      expect(task.readPreviousGeometry).toBe(input.task.readPreviousGeometry); return repaired;
    }
    return approved;
  } } });
  expect(rewrites).toBe(1);
});
