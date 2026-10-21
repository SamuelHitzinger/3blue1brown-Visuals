import { afterEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { authorReviewedLesson, MAX_EDITORIAL_ROUNDS, type EditorialReview } from '../src/agents/editorial.js';
import type { PlannedLesson } from '../src/agents/planning.js';
import type { AgentTask } from '../src/agents/runtime.js';
import { AgentError } from '../src/agents/config.js';

const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))); });
async function directory() { const root = await mkdtemp(join(tmpdir(), 'aha-editorial-resume-')); roots.push(root); return root; }
const request = { title: 'Halves', topic: 'Halve sixteen twice', documents: [{ name: 'notes.txt', text: 'Sixteen, eight, four.' }] };
const signal = () => new AbortController().signal;
function lesson(value = 'four'): PlannedLesson {
  return { schemaVersion: 1, markdown: `# Halves\n\n## Beat 1 — Halve\n\nContent needed: Halve sixteen twice to get ${value}.\n\nNarration: Halve sixteen twice to get ${value}.`, plan: {
    audience: 'Newcomer', prerequisites: [], learningGoal: 'Halve twice', centralQuestion: 'What remains?', keyInsight: 'Two halvings divide by four',
    runningExample: `Sixteen, eight, ${value}`, misconceptions: [], entities: [], scenes: [{ id: 'beat-1', purpose: 'Follow two halvings', whyNow: 'Opening example',
      keyPoints: [`Result ${value}`], visualDescription: `Sixteen, eight, ${value}`, endsWith: `${value} remains`, carry: [], cleanup: [],
      sourceRefs: [{ document: 'notes.txt', location: 'supplied text', supports: 'The halving example' }], interactions: [] }],
  } };
}
function review(verdict: 'pass' | 'revise' = 'pass'): EditorialReview {
  return { schemaVersion: 1, verdict, summary: 'Checked the two halvings', issues: verdict === 'pass' ? []
    : [{ severity: 'error', sceneId: 'beat-1', detail: 'Halving sixteen twice gives four. Preserve the example and correct the result.' }], checks: ['16 / 2 / 2 = 4.'] };
}
function payload(task: AgentTask) { return JSON.parse(task.prompt.slice(task.prompt.indexOf('\n') + 1)); }
test('author can prepare models before review, and every repair/review sees current asset evidence', async () => {
  const root = await directory(); let calls = 0;
  const assets: Record<string, unknown> = {}, context: Record<string, unknown> = {};
  const approved = await authorReviewedLesson({ async run(task) {
    const input = payload(task), index = calls++;
    if (index === 0) {
      expect(input.modelAssets).toEqual({});
      await task.publishModel!({ fixtureId: 'fixture-a' }, task.signal!);
      return JSON.stringify(lesson('five'));
    }
    expect(input.modelAssets['fixture-a']).toEqual({ nodes: ['chain-a'], units: 'angstrom' });
    expect(input.modelAssetContext['fixture-a']).toEqual({ source: 'database-a', selection: 'chain A' });
    if (index === 1) { expect(task.publishModel).toBeUndefined(); return JSON.stringify(review('revise')); }
    if (index === 2) {
      await task.publishModel!({ fixtureId: 'fixture-b' }, task.signal!);
      return JSON.stringify(lesson());
    }
    expect(input.modelAssets['fixture-b']).toEqual({ nodes: ['chain-a'], units: 'angstrom' });
    expect(input.modelAssetContext['fixture-b']).toEqual({ source: 'database-a', selection: 'chain A' });
    return JSON.stringify(review());
  } }, request, root, signal(), {
    videoId: 'test-video',
    async publishModel(input) {
      assets[input.fixtureId!] = { nodes: ['chain-a'], units: 'angstrom' };
      context[input.fixtureId!] = { source: 'database-a', selection: 'chain A' };
      return { id: input.fixtureId };
    },
    modelAssets: () => assets, modelAssetContext: () => context,
  });
  expect(calls).toBe(4); expect(approved.markdown).toContain('four');
});

test('draft recovery reuses model evidence published before the prior turn limit', async () => {
  const root = await directory(); let drafts = 0, publications = 0;
  const assets: Record<string, unknown> = {}, context: Record<string, unknown> = {};
  const approved = await authorReviewedLesson({ async run(task) {
    if (task.logContext?.stage === 'draft' && ++drafts === 1) {
      expect(payload(task).modelAssets).toEqual({});
      await task.publishModel!({ fixtureId: 'prepared-molecule' }, task.signal!);
      throw new AgentError('TURN_LIMIT', 'Agent exceeded its turn limit.');
    }
    // Recovery appends feedback after the JSON planning context.
    const prompt = task.prompt.split('\n\nThe previous attempt did not finish.')[0];
    const input = JSON.parse(prompt.slice(prompt.indexOf('\n') + 1));
    expect(input.modelAssets['prepared-molecule']).toEqual({ nodes: ['chain-F'] });
    expect(input.modelAssetContext['prepared-molecule']).toEqual({ source: 'deposited structure', landmarks: ['F/264/CA'] });
    if (task.logContext?.stage === 'draft') {
      expect(input.documents).toEqual(request.documents);
      return JSON.stringify(lesson());
    }
    return JSON.stringify(review());
  } }, request, root, signal(), {
    videoId: 'test-video',
    async publishModel(input) {
      publications++;
      assets[input.fixtureId!] = { nodes: ['chain-F'] };
      context[input.fixtureId!] = { source: 'deposited structure', landmarks: ['F/264/CA'] };
      return { id: input.fixtureId };
    },
    modelAssets: () => assets, modelAssetContext: () => context,
  });
  expect(drafts).toBe(2); expect(publications).toBe(1);
  expect(approved.markdown).toContain('four');
});

test('interrupted review resumes its checkpoint draft and still requires a passing review', async () => {
  const root = await directory(); let calls = 0;
  await expect(authorReviewedLesson({ async run() {
    const outputs = [lesson('five'), review('revise'), lesson('six')];
    if (calls === outputs.length) throw new Error('Process interrupted');
    return JSON.stringify(outputs[calls++]);
  } }, request, root, signal())).rejects.toThrow('Process interrupted');
  calls = 0;
  await authorReviewedLesson({ async run(task) {
    calls++;
    expect(task.logContext?.stage).toBe('review');
    expect(payload(task).draft).toEqual(lesson('six'));
    return JSON.stringify(review());
  } }, request, root, signal());
  expect(calls).toBe(1);
});

test('editorial review stops after its round budget with a terminal error', async () => {
  const root = await directory(); let calls = 0;
  await expect(authorReviewedLesson({ async run(task) {
    calls++;
    return JSON.stringify(task.logContext?.stage === 'draft' ? lesson('wrong') : review('revise'));
  } }, request, root, signal())).rejects.toMatchObject({ code: 'RECOVERY_EXHAUSTED' });
  expect(calls).toBe(2 * MAX_EDITORIAL_ROUNDS);
});
