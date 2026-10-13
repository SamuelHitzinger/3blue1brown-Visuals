import { expect, test } from 'bun:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withOfflineScene } from 'animlib/core';
import type { AgentTask } from '../src/agents/runtime.js';
import type { NarrationService } from '../src/narration/service.js';
import { createPiGenerator } from '../src/agents/generator.js';

test('scene continuation gives authors resolvable evaluated geometry while the gate keeps the exact frame', async () => {
  const root = await mkdtemp(join(tmpdir(), 'inherited-generator-'));
  try {
    const videoId = crypto.randomUUID(), directory = join(root, videoId); await mkdir(directory);
    await writeFile(join(directory, 'script.md'), '# Shape\n\n## Beat 1\n\nContent needed: Establish the shape.\n\nNarration: One shape moves.\n\n## Beat 2\n\nContent needed: Keep the same shape.\n\nNarration: The same shape remains.');
    const previousSource = `export default scene({mode:'3d',orbit:false,end:'advance'},s=>{const m=s.mesh('carried',{vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]});s.deform(m,[s.time],([x,y,z],i,t)=>[x+t,y,z]);s.keep(m);s.wait(2);});`;
    await writeFile(join(directory, 'scene-0.subtitles.js'), previousSource);
    const previousFrame = await withOfflineScene(previousSource, {}, sampler => sampler.sample());
    const original = JSON.stringify(previousFrame);
    const expected = previousFrame.elements.find(element => element.id === 'carried')!;
    expect(expected.geometry.vertices?.[0][0]).toBe(2);
    let authored = false, gated = false;
    const runner = { async run(task: AgentTask) {
      authored = true;
      const packet = JSON.parse(task.prompt.slice(task.prompt.indexOf('\n') + 1));
      const mesh = packet.previousFrame.elements.find((element: { id: string }) => element.id === 'carried');
      expect(Array.isArray(mesh.geometry.vertices)).toBe(false);
      expect(packet.previousSource.source).toBe(previousSource);
      expect(task.systemPrompt).toContain('read_previous_geometry');
      const buffer = mesh.geometry.vertices;
      const resolved = await task.readPreviousGeometry!({ ref: buffer.ref, sha256: buffer.sha256, start: 0, count: buffer.length }, new AbortController().signal) as { data: unknown };
      expect(resolved.data).toEqual(expected.geometry.vertices);
      return `export default scene({mode:'3d',orbit:false,audio:${JSON.stringify(packet.audioAssetId)},end:${JSON.stringify(packet.endMode)}},s=>{s.keep(s.previous.get('carried'));s.wait(${packet.scene.durationSec});});`;
    } };
    const generator = createPiGenerator(runner, { available: false } as NarrationService, root, { visualGate: async options => {
      gated = true; expect(options.input.previousFrame).toBe(previousFrame);
      expect(options.task.readPreviousGeometry).toBeDefined();
      await options.validate(options.source); return options.source;
    } });
    const result = await generator({ title: 'Shape', topic: 'Keep its geometry.', documents: [], narrationMode: 'subtitles' }, 1,
      { videoId, owner: 'test', signal: new AbortController().signal, previousFrame });
    expect(authored && gated).toBe(true); expect(result).not.toBeNull();
    expect(JSON.stringify(previousFrame)).toBe(original);
    const final = JSON.parse(await readFile(join(directory, 'scene-1.final-frame.json'), 'utf8'));
    expect(final.elements.find((element: { id: string }) => element.id === 'carried').geometry.vertices).toEqual(expected.geometry.vertices);
  } finally { await rm(root, { recursive: true, force: true }); }
});
