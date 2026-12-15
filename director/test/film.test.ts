import { mkdtemp, readFile, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeFilm } from '../src/film.ts';
import type { Llm, LlmTask, LlmResult } from '../src/llm.ts';

const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';

const plan = {
  title: 'A ball rolls', topic: 'rolling', audience: 'test', question: 'Does the ball reach the wall?', answer: 'It touches the wall.',
  claims: [{ id: 'reach', text: 'The ball reaches the wall', basis: 'test fixture' }],
  scenes: [0, 1].map(i => ({
    id: `scene-${i}`, kit: 'general', mode: '2d', duration: 4, purpose: 'roll', setup: 'ball at left', transition: i ? 'fade' : 'cut', continuity: i ? 'same ball' : 'opening', endState: 'ball at wall',
    entities: [{ id: 'ball', meaning: 'ball', look: 'red disc' }, { id: 'wall', meaning: 'wall', look: 'grey bar' }],
    events: [{ id: 'roll', start: 0, end: 3, what: 'ball rolls right', cause: 'push', continues: 'nothing', actors: ['ball'] }],
    shots: [{ start: 0, camera: 'static wide' }], labels: [],
    assertions: [{ kind: 'exists', ids: ['ball', 'wall'], during: [0, 4] }, { kind: 'near', a: 'ball', b: 'wall', during: [3.2, 4], maxGap: 0.1 }, { kind: 'moves', id: 'ball', during: [0, 3], minDistance: 3 }],
  })),
};
const scene = (target: number) => `export default scene({ mode: '2d', look: 'schematic' }, s => {
  s.rectangle('wall', { position: [3.2, 0], width: 0.2, height: 2, fill: Color.GREY });
  const ball = s.circle('ball', { position: [-3, 0], radius: 0.4, fill: Color.RED });
  s.play(ball.moveTo([${target}, 0]), { duration: 3 });
  s.wait(1);
});`;

/** Scripted model: plans, writes a scene that fails the contact check, repairs it via edit, and accepts on review. */
class ScriptedLlm implements Llm {
  label = 'scripted';
  log: string[] = [];
  async run(task: LlmTask): Promise<LlmResult> {
    const tool = (name: string) => task.tools!.find(t => name === t.name)!;
    const call = async (name: string, args: unknown) => { const r = await tool(name).execute(args, new AbortController().signal); this.log.push(`${name}:${r.error ? 'error' : 'ok'}${r.terminate ? ':end' : ''}`); return r; };
    const names = (task.tools ?? []).map(t => t.name);
    if (names.includes('submit_plan')) { await call('submit_plan', { plan }); return { text: '', turns: [], terminatedBy: 'submit_plan' }; }
    if (names.includes('submit_edit')) { await call('submit_edit', { verdict: 'approve', notes: [], summary: 'clear' }); return { text: '', turns: [], terminatedBy: 'submit_edit' }; }
    if (names.includes('submit_review')) {
      await call('submit_review', { verdict: 'accept', scores: { causal: 3, concurrency: 3, motion: 3, camera: 3, labels: 3, completeness: 3, teaching: 3, sync: 3 }, findings: [], insufficient: [], summary: 'fine' });
      return { text: '', turns: [], terminatedBy: 'submit_review' };
    }
    // Author: a near-miss first (gap 0.4 > 0.1), the gate must reject it; then fix by edit and submit.
    await call('compile', { source: scene(2.3) });
    const check = await call('check', {});
    expect(check.text).toMatch(/near: FAIL/);
    const rejected = await call('submit', { candidateId: 'c1' });
    expect(rejected.error).toBe(true);
    await call('edit', { candidateId: 'c1', edits: [{ find: 'moveTo([2.3, 0])', replace: 'moveTo([2.7, 0])' }] });
    const look = await call('look', { candidateId: 'c2', motionAt: [1.5] });
    expect(look.images?.length).toBe(2);
    await call('submit', { candidateId: 'c2' });
    return { text: '', turns: [], terminatedBy: 'submit' };
  }
}

describe('makeFilm (scripted model)', () => {
  it('plans, gates, reviews, renders, assembles and resumes', async () => {
    const out = await mkdtemp(join(tmpdir(), 'film-'));
    const llm = new ScriptedLlm();
    const result = await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm, size: [320, 180], fps: 15, ffmpeg: FFMPEG });
    expect(result.scenes.map(s => s.status)).toEqual(['accepted', 'accepted']);
    expect(llm.log.filter(l => l === 'submit:error')).toHaveLength(2);
    expect(await readFile(join(out, 'scenes', 'scene-0', 'accepted.js'), 'utf8')).toContain('[2.7, 0]');
    expect((await stat(result.film!)).size).toBeGreaterThan(1000);
    // Title card (3.8 s), then both scenes end to end: dips do not overlap clips.
    expect(result.duration).toBeCloseTo(3.8 + 8, 5);
    // Resume: nothing is re-authored or re-rendered.
    const again = new ScriptedLlm();
    const renders = await readdir(join(out, 'renders'));
    await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: again, size: [320, 180], fps: 15, ffmpeg: FFMPEG });
    expect(again.log).toEqual([]);
    expect(await readdir(join(out, 'renders'))).toEqual(renders);
  }, 120_000);

  it('re-validates instead of reusing when the review policy becomes stricter', async () => {
    const out = await mkdtemp(join(tmpdir(), 'film-policy-'));
    const first = new ScriptedLlm();
    await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: first, size: [160, 90], fps: 10, ffmpeg: FFMPEG, review: false, title: false });
    expect(first.log.some(l => l.startsWith('submit_review'))).toBe(false);
    const second = new ScriptedLlm(), events: string[] = [];
    await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: second, size: [160, 90], fps: 10, ffmpeg: FFMPEG, review: true, title: false, onEvent: e => events.push(e.type) });
    expect(events).toContain('scene-stale');
    expect(second.log.some(l => l.startsWith('submit_review'))).toBe(true);
  }, 120_000);
});


describe('publication (review round 4)', () => {
  it('a run with no usable scene supersedes the earlier film and records a failed manifest', async () => {
    const out = await mkdtemp(join(tmpdir(), 'film-fail-'));
    await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: new ScriptedLlm(), size: [160, 90], fps: 10, ffmpeg: FFMPEG, review: false, title: false });
    expect((await readdir(out)).includes('film.mp4')).toBe(true);
    // Every author now fails to compile anything: no usable scene.
    const broken: Llm = { label: 'broken', run: async task => { const t = task.tools?.find(x => x.name === 'compile'); if (t) await t.execute({ source: 'not a scene' }, new AbortController().signal); return { text: '', turns: [] }; } };
    const result = await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: broken, size: [160, 90], fps: 10, ffmpeg: FFMPEG, review: true, title: false });
    expect(result.film).toBeUndefined();
    const files = await readdir(out);
    expect(files.includes('film.mp4')).toBe(false);
    expect(files.some(f => f.startsWith('film.superseded-'))).toBe(true);
    expect(JSON.parse(await readFile(join(out, 'manifest.json'), 'utf8')).status).toBe('failed');
  }, 120_000);

  it('a run that throws leaves no earlier film looking current and records the failure with the previous revision', async () => {
    const out = await mkdtemp(join(tmpdir(), 'film-throw-'));
    await makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: new ScriptedLlm(), size: [160, 90], fps: 10, ffmpeg: FFMPEG, review: false, title: false });
    // Same plan and scene (reused), but the export cannot be encoded: the run throws during publication.
    await expect(makeFilm({ topic: 'rolling', seconds: 8, narration: 'none' }, { out, llm: new ScriptedLlm(), size: [160, 90], fps: 10, ffmpeg: join(out, 'no-such-ffmpeg'), review: false, title: false })).rejects.toThrow();
    const files = await readdir(out), manifest = JSON.parse(await readFile(join(out, 'manifest.json'), 'utf8'));
    expect(files.includes('film.mp4')).toBe(false);
    expect(manifest.status).toBe('failed');
    expect(manifest.error).toMatch(/ENOENT|ffmpeg/);
    expect(manifest.previous.status).toBe('accepted');
    expect(files).toContain(manifest.previous.media.file);
  }, 120_000);
});
