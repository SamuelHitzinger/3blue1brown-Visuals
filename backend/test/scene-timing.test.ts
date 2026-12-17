import { afterEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compileSource, evaluateScene } from 'animlib/core';
import { createPiGenerator as createProductionGenerator } from '../src/agents/generator.js';
import { reviewGeneratedScene } from '../src/agents/visual-gate.js';
import { sourceHash } from '../src/agents/visual-edits.js';
import type { AgentTask } from '../src/agents/runtime.js';
import type { NarrationService } from '../src/narration/service.js';
import type { NarrationScenePackage } from '../src/narration/types.js';
import { savedLesson } from './helpers/lesson.js';
import { hash } from '../src/narration/audio.js';

// Fake narration packages carry the real hash of the script they were given, as the service does.
let lastScript = '';

const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))); });
const packet: NarrationScenePackage = {
  id: 'saved-audio', scriptHash: 'fixed', totalScenes: 1,
  scenes: [{ id: 'beat-1', title: 'Dot', context: 'Move a dot', startSec: 0, durationSec: 1,
    audio: { id: 'saved-audio.beat-1', url: '/unused.wav', sha256: 'fixed', sampleCount: 24000 },
    utterances: [{ id: 'beat-1.u1', role: 'narration', text: 'One dot.', spokenText: 'One dot.',
      source: { start: 0, end: 8, line: 7 }, startSec: 0, endSec: 1,
      words: [{ id: 'beat-1.u1.w1', utteranceId: 'beat-1.u1', text: 'One', startSec: 0.125, endSec: 0.625, characterRange: [0, 3] }],
      sentences: [{ id: 'beat-1.u1.s1', wordIds: ['beat-1.u1.w1'], text: 'One dot.', startSec: 0, endSec: 1 }],
    }], pauses: [] }],
};
const raw = `export default scene({audio:__narration.audioAssetId,end:__narration.endMode},s=>{
  const dot=s.circle('dot');s.wait(__narration.start('beat-1.u1.w1'));
  s.play(dot.moveTo([1,0]),{duration:__narration.end('beat-1.u1.w1')-__narration.start('beat-1.u1.w1')});
  s.wait(__narration.durationSec-__narration.end('beat-1.u1.w1'));
});`;
const literal = `export default scene({audio:'saved-audio.beat-1',end:'hold'},s=>{
  const dot=s.circle('dot');s.wait(0.125);s.play(dot.moveTo([1,0]),{duration:0.5});s.wait(0.375);
});`;
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'aha-timing-')); roots.push(root);
  const context = { videoId: crypto.randomUUID(), owner: 'test-owner', signal: new AbortController().signal };
  const directory = join(root, context.videoId); await mkdir(directory);
  await writeFile(join(directory, 'lesson.json'), savedLesson('# Dot\n\n## Beat 1\n\nContent needed: Move a dot.\n\nNarration: One dot.'));
  const audio = join(root, 'audio.wav'); await writeFile(audio, new Uint8Array([1, 2, 3]));
  const narration = { available: true, async submit(_owner: string, script: string) { lastScript = script; return { id: packet.id, status: 'complete' }; },
    async get() { return { id: packet.id, status: 'complete' }; }, async scenePackage() { return { ...packet, scriptHash: hash(lastScript) }; },
    async audio() { return audio; } } as unknown as NarrationService;
  return { root, context, directory, narration, request: { title: 'Dot', topic: 'One dot', documents: [] } };
}

{
  test('host timing validates raw output and persists a standalone scene', async () => {
    const f = await fixture(); let calls = 0;
    const runner = { async run(task: AgentTask) {
      calls++; expect(task.outputMode).toBe('validated-reference');
      expect(task.systemPrompt).toContain('__narration.start(wordId)');
      await expect(task.validate!(raw.replaceAll('beat-1.u1.w1', 'absent'))).rejects.toThrow('Unknown narration word ID');
      await task.validate!(raw); await task.validate!(raw);
      const report = await task.sceneTools!.inspect(raw, { times: [0, 1], objectIds: ['dot'] }, f.context.signal);
      expect(report.bounds[1].bounds!.left).toBeGreaterThan(report.bounds[0].bounds!.left);
      return '```javascript\n' + raw + '\n```';
    } };
    const generate = createPiGenerator(runner, f.narration, f.root);
    const first = await generate(f.request, 0, f.context);
    const saved = await readFile(join(f.directory, 'scene-0.js'), 'utf8');
    expect(saved).toBe(first!.scene.source);
    const [actual, expected] = await Promise.all([compileSource(saved), compileSource(literal)]);
    expect(actual).toEqual(expected);
    for (const t of [0, 0.125, 0.375, 0.625, 1]) expect(evaluateScene(actual, t)).toEqual(evaluateScene(expected, t));
    const cached = await generate(f.request, 0, f.context);
    expect(cached!.scene.source).toBe(saved); expect(calls).toBe(1);
  });
}

test('generator previews assembled host-timing sources and preserves private review evidence', async () => {
  const f = await fixture();
  const image = { type: 'image' as const, mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGOQi7rzHwAEQgJUZSSrPwAAAABJRU5ErkJggg==' };
  let rendered = 0;
  const generate = createPiGenerator({ async run(task) {
    expect(task.systemPrompt).toContain('preview_scene');
    expect(task.systemPrompt).not.toContain('Rendered preview is unavailable');
    const previews = await task.sceneTools!.preview!(raw, { times: [0, 1] }, f.context.signal);
    expect(previews.map(p => p.time)).toEqual([0, 1]);
    return raw;
  } }, f.narration, f.root, { preview: {
    async render(compiled, samples, signal) {
      rendered++; expect(signal).toBe(f.context.signal);
      expect(compiled.options.audio).toBe(packet.scenes[0].audio.id);
      expect(samples.map(sample => sample.frame.elements.find(e => e.id === 'dot')!.position[0])).toEqual([0, 1]);
      return samples.map(sample => ({ time: sample.time, image }));
    },
  } });
  const result = await generate(f.request, 0, f.context);
  expect(rendered).toBe(1); expect(result?.scene.source).toContain('const __narration');
  const runs = await readdir(join(f.directory, 'scene-inspection'));
  expect(runs).toHaveLength(1);
  const artifacts = join(f.directory, 'scene-inspection', runs[0]);
  expect(JSON.parse(await readFile(join(artifacts, '1-preview.json'), 'utf8')).times).toEqual([0, 1]);
  expect(await readFile(join(artifacts, '1-preview.js'), 'utf8')).toBe(result!.scene.source);
  expect(await readFile(join(artifacts, '1-preview-0.png'))).toEqual(Buffer.from(image.data, 'base64'));
});

test('cached literal scenes are reused byte for byte', async () => {
  const f = await fixture(); await writeFile(join(f.directory, 'scene-0.js'), literal);
  const generate = createPiGenerator({ async run() { throw new Error('Cached scene should not regenerate'); } }, f.narration, f.root);
  const result = await generate(f.request, 0, f.context);
  expect(result!.scene.source).toBe(literal);
  expect(await readFile(join(f.directory, 'scene-0.js'), 'utf8')).toBe(literal);
});

test('scene author receives original visual request and persists library final state', async () => {
  const f = await fixture();
  const request = { ...f.request, topic: 'Use a spatial introduction, then flatten the same object.' };
  const generate = createPiGenerator({ async run(task) {
    const input = JSON.parse(task.prompt.slice(task.prompt.indexOf('\n') + 1));
    expect(input.request.topic).toBe(request.topic);
    expect(task.systemPrompt).toContain('# Scene craft');
    expect(task.systemPrompt).not.toContain('# Current animation quality policy');
    await task.validate!(literal); return literal;
  } }, f.narration, f.root);
  await generate(request, 0, f.context);
  const frame = JSON.parse(await readFile(join(f.directory, 'scene-0.final-frame.json'), 'utf8'));
  expect(frame).toEqual(evaluateScene(await compileSource(literal), 1));
});

test('quality repairs reject new collisions but preserve cached legacy playback', async () => {
  const f = await fixture();
  const overlap = literal.replace("const dot=s.circle('dot');", "s.text('a',{text:'HH'});s.text('b',{text:'HH'});const dot=s.circle('dot');");
  const generate = createPiGenerator({ async run(task) {
    await expect(task.validate!(overlap)).rejects.toThrow('Text overlap');
    await task.validate!(literal); return literal;
  } }, f.narration, f.root);
  await generate(f.request, 0, f.context);
  await writeFile(join(f.directory, 'scene-0.js'), overlap);
  const cached = await generate(f.request, 0, f.context);
  expect(cached!.scene.source).toBe(overlap);
  const diagnostics = JSON.parse(await readFile(join(f.directory, 'scene-0.diagnostics.json'), 'utf8'));
  expect(diagnostics[0]).toContain('Text overlap');
});

// These tests isolate narration/timing contracts. visual-gate.test.ts covers rendered review.
function createPiGenerator(...args: Parameters<typeof createProductionGenerator>) {
  return createProductionGenerator(args[0], args[1], args[2], { ...args[3], visualGate: async ({ source }) => source });
}

test('production generator publishes only the re-rendered approved repair and its evaluated handoff', async () => {
  const f = await fixture(), renders: string[] = [];
  const repair = literal.replace('moveTo([1,0])', 'moveTo([2,0])');
  let reviews = 0;
  const generate = createProductionGenerator({ async run(task) {
    if (task.logContext?.stage === 'scene') return literal;
    // Neither the initial source nor a proposed repair may escape before approval.
    await expect(readFile(join(f.directory, 'scene-0.js'))).rejects.toThrow();
    if (task.logContext?.stage === 'repair') {
      const sourceSha256 = /Original candidate sourceSha256: ([a-f0-9]{64})/.exec(task.prompt)![1];
      const patch = JSON.stringify({ sourceSha256, edits: [{ finding: 0, before: 'moveTo([1,0])', after: 'moveTo([2,0])' }] });
      await task.validate!(patch); return patch;
    }
    const result = reviews++ === 0
      ? { approved: false, findings: [{ severity: 'blocker', timeSec: 1, objectIds: ['dot'], problem: 'Dot placement', fix: 'Move dot' }] }
      : { approved: true, findings: [] };
    await task.validate!(JSON.stringify(result)); return JSON.stringify(result);
  } }, f.narration, f.root, { visualGate: options => reviewGeneratedScene({ ...options, renderFrames: async input => {
    renders.push(input.source);
    const path = join(input.directory, 'test.png'); await writeFile(path, 'Test renderer boundary');
    return { backend: 'test', frames: [{ path, time: 1, width: 1280, height: 720 }],
      sheets: [{ path, width: 1280, height: 720, times: [1], columns: 2 }] };
  } }) });
  const result = await generate(f.request, 0, f.context);
  // Published sources carry the host's timing prelude ahead of the authored scene.
  expect(renders).toHaveLength(2); expect(renders[0].endsWith(literal)).toBe(true); expect(renders[1].endsWith(repair)).toBe(true);
  expect(result!.scene.source).toBe(renders[1]);
  expect(await readFile(join(f.directory, 'scene-0.js'), 'utf8')).toBe(renders[1]);
  expect(JSON.parse(await readFile(join(f.directory, 'scene-0.final-frame.json'), 'utf8')))
    .toEqual(evaluateScene(await compileSource(repair), 1));
  await generate(f.request, 0, f.context); expect(reviews).toBe(2);
});

test('cached validation returns isolated frames and rejects changed invalid source', async () => {
  const f = await fixture();
  const expected = evaluateScene(await compileSource(literal), 1);
  const generate = createProductionGenerator({ async run() { return literal; } }, f.narration, f.root, {
    visualGate: async ({ source, validate }) => {
      const first = await validate(source) as typeof expected;
      Object.assign(first, { elements: [] });
      expect(await validate(source)).toEqual(expected);
      await expect(validate(source.replace('s.wait(0.375)', 's.wait(1)'))).rejects.toThrow();
      expect(await validate(source)).toEqual(expected);
      return source;
    },
  });
  await generate(f.request, 0, f.context);
  expect(JSON.parse(await readFile(join(f.directory, 'scene-0.final-frame.json'), 'utf8'))).toEqual(expected);
});

test('narration saved for a different script is never paired with the current plan', async () => {
  const f = await fixture();
  const stale = { ...f.narration, async scenePackage() { return { ...packet, scriptHash: 'different-script' }; } } as unknown as NarrationService;
  const generate = createPiGenerator({ async run() { throw new Error('No scene should be authored'); } }, stale, f.root);
  await expect(generate(f.request, 0, f.context)).rejects.toMatchObject({ code: 'INCOMPATIBLE' });
});
