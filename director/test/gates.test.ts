/** Fail-closed gates and the review-round fixes: editorial approval, run-directory requests, anchors, captions, logs, look. */
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeFilm, REVISIONS } from '../src/film.ts';
import type { Llm, LlmTask, LlmResult } from '../src/llm.ts';
import { redact } from '../src/llm.ts';
import { checkTime, parseAnchor, resolveTime, withNarration, narrationPrelude } from '../src/timing.ts';
import type { BeatTiming } from '../src/timing.ts';
import { WORD_TOKEN } from '../src/narration/alignment.ts';
import { narrateScene } from '../src/narration/index.ts';
import { maxFilmSeconds } from '../src/planner.ts';
import { Workbench } from '../src/workbench.ts';
import { SceneBench } from '../src/scene-bench.ts';

const plan = {
  title: 'A ball rolls', topic: 'rolling', audience: 'test', question: 'Does the ball reach the wall?', answer: 'It touches the wall.',
  claims: [{ id: 'reach', text: 'The ball reaches the wall', basis: 'test fixture' }],
  scenes: [{
    id: 'scene-0', kit: 'general', mode: '2d', duration: 4, purpose: 'roll', setup: 'ball at left', transition: 'cut', continuity: 'opening', endState: 'ball at wall',
    entities: [{ id: 'ball', meaning: 'ball', look: 'red disc' }], events: [{ id: 'roll', start: 0, end: 3, what: 'ball rolls right', cause: 'push', continues: 'nothing', actors: ['ball'] }],
    shots: [{ start: 0, camera: 'static wide' }], labels: [], assertions: [{ kind: 'exists', ids: ['ball'], during: [0, 4] }],
  }, {
    id: 'scene-1', kit: 'general', mode: '2d', duration: 4, purpose: 'rest', setup: 'ball at wall', transition: 'fade', continuity: 'same ball', endState: 'ball at wall',
    entities: [{ id: 'ball', meaning: 'ball', look: 'red disc' }], events: [{ id: 'rest', start: 0, end: 3, what: 'ball rests', cause: 'wall', continues: 'nothing', actors: ['ball'] }],
    shots: [{ start: 0, camera: 'static wide' }], labels: [], assertions: [{ kind: 'exists', ids: ['ball'], during: [0, 4] }],
  }],
};

/** Planner that always submits the fixture; the editor's behaviour is given. */
class Editorial implements Llm {
  label = 'editorial';
  plans = 0; edits = 0;
  editor: 'approve' | 'revise' | 'throw' | 'approve-after-1';
  constructor(editor: Editorial['editor']) { this.editor = editor; }
  async run(task: LlmTask): Promise<LlmResult> {
    const names = (task.tools ?? []).map(t => t.name), tool = (n: string) => task.tools!.find(t => t.name === n)!;
    if (names.includes('submit_plan')) { this.plans++; await tool('submit_plan').execute({ plan }, new AbortController().signal); return { text: '', turns: [], terminatedBy: 'submit_plan' }; }
    if (names.includes('submit_edit')) {
      this.edits++;
      if (this.editor === 'throw') throw new Error('provider unavailable');
      const approve = this.editor === 'approve' || (this.editor === 'approve-after-1' && this.edits > 1);
      await tool('submit_edit').execute(approve ? { verdict: 'approve', notes: [], summary: 'clear' }
        : { verdict: 'revise', notes: [{ scene: 'scene-0', severity: 'major', problem: 'the push is never shown', fix: 'show the push' }], summary: 'missing cause' }, new AbortController().signal);
      return { text: '', turns: [], terminatedBy: 'submit_edit' };
    }
    throw new Error(`unexpected task: ${names.join(', ')}`);
  }
}
const request = { topic: 'rolling', seconds: 8, narration: 'none' as const };

describe('editorial gate (fails closed)', () => {
  it('stops before narration when the editor never approves, after the allowed revisions', async () => {
    const out = await mkdtemp(join(tmpdir(), 'gate-revise-')), llm = new Editorial('revise');
    await expect(makeFilm(request, { out, llm, until: 'audio' })).rejects.toThrow(/did not approve the plan after 3 revisions.*push is never shown/s);
    expect(llm.edits).toBe(REVISIONS + 1);
    expect(llm.plans).toBe(REVISIONS + 1);
    const files = await readdir(out);
    expect(files).not.toContain('plan.json');
    expect(files).not.toContain('plan.resolved.json');
    expect(await readdir(join(out, 'editorial'))).toContain(`edit${REVISIONS}.json`);
  });

  it('stops when the editor fails, instead of treating the plan as approved', async () => {
    const out = await mkdtemp(join(tmpdir(), 'gate-throw-'));
    await expect(makeFilm(request, { out, llm: new Editorial('throw'), until: 'plan' })).rejects.toThrow(/Editorial review failed.*provider unavailable/);
    expect(await readdir(out)).not.toContain('plan.json');
  });

  it('approves a revised plan and records the approval; resume reuses it without asking again', async () => {
    const out = await mkdtemp(join(tmpdir(), 'gate-ok-')), llm = new Editorial('approve-after-1');
    await makeFilm(request, { out, llm, until: 'plan' });
    expect([llm.plans, llm.edits]).toEqual([2, 2]);
    const approval = JSON.parse(await readFile(join(out, 'editorial', 'approval.json'), 'utf8'));
    expect(approval.editorial).toBe(true);
    const again = new Editorial('throw');
    await makeFilm(request, { out, llm: again, until: 'plan' });
    expect([again.plans, again.edits]).toEqual([0, 0]);
  });

  it('refuses a plan that changed after approval, or one made without the editor', async () => {
    const out = await mkdtemp(join(tmpdir(), 'gate-tamper-'));
    await makeFilm(request, { out, llm: new Editorial('approve'), until: 'plan' });
    const planPath = join(out, 'plan.json');
    await writeFile(planPath, (await readFile(planPath, 'utf8')).replace('A ball rolls', 'A ball flies'));
    await expect(makeFilm(request, { out, llm: new Editorial('approve'), until: 'plan' })).rejects.toThrow(/changed after it was approved/);
    const skipped = await mkdtemp(join(tmpdir(), 'gate-skip-'));
    await makeFilm(request, { out: skipped, llm: new Editorial('throw'), until: 'plan', editorial: false });
    await expect(makeFilm(request, { out: skipped, llm: new Editorial('approve'), until: 'plan' })).rejects.toThrow(/--no-editorial/);
  });

  it('never reuses a run directory\'s plan for a different request', async () => {
    const out = await mkdtemp(join(tmpdir(), 'gate-request-'));
    await makeFilm(request, { out, llm: new Editorial('approve'), until: 'plan' });
    await expect(makeFilm({ ...request, topic: 'sliding' }, { out, llm: new Editorial('approve'), until: 'plan' })).rejects.toThrow(/different request/);
    await expect(makeFilm({ ...request, seconds: 9 }, { out, llm: new Editorial('approve'), until: 'plan' })).rejects.toThrow(/different request/);
    expect(JSON.parse(await readFile(join(out, 'request.json'), 'utf8')).topic).toBe('rolling');
  });

  it('caps requests at what eight scenes can hold', async () => {
    expect(maxFilmSeconds('voice')).toBe(480);
    expect(maxFilmSeconds('none')).toBe(600);
    await expect(makeFilm({ topic: 'x', seconds: 600, narration: 'captions' }, { out: await mkdtemp(join(tmpdir(), 'gate-long-')), llm: new Editorial('approve'), until: 'plan' })).rejects.toThrow(/8–480/);
  });
});

describe('narration reuse', () => {
  it('reuses a run\'s timed narration when the script is unchanged and re-times it when a beat changes', async () => {
    const out = await mkdtemp(join(tmpdir(), 'narr-reuse-'));
    const narrated = { ...plan, scenes: [{ ...plan.scenes[0], duration: undefined, beats: [{ id: 'b1', say: 'The ball rolls to the wall.', pauseAfter: 3.5, focus: 'ball rolls' }],
      events: [{ ...plan.scenes[0].events[0], start: 'b1', end: 'b1.end' }], assertions: [{ kind: 'exists', ids: ['ball'], during: ['start', 'end'] }] }] };
    const llm: Llm = { label: 'n', run: async task => {
      const t = task.tools!.find(x => x.name === 'submit_plan') ?? task.tools!.find(x => x.name === 'submit_edit')!;
      await t.execute(t.name === 'submit_plan' ? { plan: narrated } : { verdict: 'approve', notes: [], summary: 'ok' }, new AbortController().signal);
      return { text: '', turns: [], terminatedBy: t.name };
    } };
    const events: string[] = [];
    const r = { topic: 'rolling', seconds: 8, narration: 'captions' as const };
    await makeFilm(r, { out, llm, until: 'audio', onEvent: e => events.push(e.type) });
    await makeFilm(r, { out, llm, until: 'audio', onEvent: e => events.push(e.type) });
    expect(events.filter(e => e === 'narration')).toHaveLength(1);
    expect(events.filter(e => e === 'narration-reused')).toHaveLength(1);
    const saved = JSON.parse(await readFile(join(out, 'audio', 'scene-0.json'), 'utf8'));
    expect(saved.script).toMatch(/^[0-9a-f]+$/);
  });
});

describe('anchor grammar (one parser for plans and the prelude)', () => {
  const beats: BeatTiming[] = [{ id: 'b1', say: 'a b', start: 0.8, speechEnd: 2, end: 2.5, words: [] }, { id: 'b2', say: 'c d', start: 2.5, speechEnd: 4, end: 6, words: [] }];
  it('rejects what the prelude cannot evaluate and accepts subtraction', () => {
    const ctx = { beats: new Set(['b1', 'b2']), narrated: true };
    expect(() => checkTime('end.end', 'x', ctx)).toThrow(/not a time anchor|names no beat/);
    expect(() => checkTime('start.end', 'x', ctx)).toThrow(/not a time anchor|names no beat/);
    expect(checkTime('b2-1', 'x', ctx)).toBe('b2-1');
    expect(resolveTime('b2-1', new Map(beats.map(b => [b.id, b])), 7.2)).toBeCloseTo(1.5, 6);
    expect(resolveTime('b2.end + 0.5', new Map(beats.map(b => [b.id, b])), 7.2)).toBeCloseTo(4.5, 6);
    // Beat ids have no hyphens, so b-2 can only mean two seconds before beat b starts.
    expect(parseAnchor('b-2')).toMatchObject({ base: 'beat', beat: 'b', offset: -2 });
    expect(parseAnchor('b2.middle')).toBeUndefined();
  });
  it('the prelude resolves every anchor the plan accepts to the same second', async () => {
    const prelude = narrationPrelude(beats, 7.2);
    const at = new Function(`${prelude}; return __narration.at;`)() as (v: string | number) => number;
    const map = new Map(beats.map(b => [b.id, b]));
    for (const v of ['start', 'end', 'end-1', 'b1', 'b1.end', 'b2+1.5', 'b2-1', 'b2.end - 0.25', 0]) expect(at(v)).toBeCloseTo(resolveTime(v as string, map, 7.2), 6);
    expect(() => at('end.end')).toThrow();
  });
});

describe('captions keep numbers whole', () => {
  it('3.14 and 1,000 are one token each; sentence punctuation still splits', () => {
    expect('Pi is 3.14, and 1,000 pieces. Then, 2.'.match(WORD_TOKEN)).toEqual(['Pi', 'is', '3.14', 'and', '1,000', 'pieces', 'Then', '2']);
  });
  it('a captions cue never breaks a number', async () => {
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: 'The value is 3.14 today.', pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
    expect(audio.captions.map(c => c.text).join(' ')).toContain('3.14');
    expect(audio.beats[0].words.map(w => w.text)).toContain('3.14');
  });
});

describe('debug logs never carry credentials', () => {
  it('masks keys, bearer tokens, e-mail addresses and query strings', () => {
    const raw = 'HTTP 401 at https://api.example.com/v1/x?key=abc123: Authorization: Bearer sk-proj-ABCdef1234567890ABCdef1234567890 api_key="xyz-987" from someone@example.org; id 9f8e7d6c5b4a39281706f5e4d3c2b1a0ffee';
    const out = redact(raw);
    for (const secret of ['abc123', 'sk-proj-ABCdef', 'xyz-987', 'someone@example.org', '9f8e7d6c5b4a39281706f5e4d3c2b1a0ffee']) expect(out).not.toContain(secret);
    expect(out).toMatch(/HTTP 401/);
  });
});

describe('look check reads the compiled scene', () => {
  const body = `s => { s.circle('c', { position: [0, 0], radius: 1 }); s.wait(1); }`;
  it('a comment or another call does not count as a declared look; the option does', async () => {
    const bench = new SceneBench(new Workbench(undefined), { beats: [], duration: 1, kit: 'math' });
    const declared = await bench.compile(`export default scene({ mode: '2d', look: 'schematic' }, ${body});`);
    expect(declared.warnings.join(' ')).not.toMatch(/Declare look/);
    const commented = await bench.compile(`// look: 'schematic'\nexport default scene({ mode: '2d' }, ${body});`);
    expect(commented.warnings.join(' ')).toMatch(/Declare look: 'schematic'/);
    const wrong = await bench.compile(`export default scene({ mode: '2d', look: 'cinematic' }, ${body});`);
    expect(wrong.warnings.join(' ')).toMatch(/not 'cinematic'/);
    void withNarration;
  });
});

describe('second review round (Neon, Opus, playback)', () => {
  const words = (id: string, say: string, start: number, step = 0.4) => say.split(' ').map((w, i) => ({ id: `${id}.w${i}`, text: w, start: start + i * step, end: start + (i + 1) * step - 0.05 }));
  const beats: BeatTiming[] = [{ id: 'b1', say: 'Don’t forget 3.14, Newton’s value.', start: 0.8, speechEnd: 2.8, end: 3.2, words: words('b1', 'Don’t forget 3.14, Newton’s value.', 0.8) }];
  const at = new Function(`${narrationPrelude(beats, 4.4)}; return __narration;`)() as { word: (b: string, w: string) => number; at: (v: string) => number };

  it('word() matches curly and straight apostrophes and whole numbers; beat lookup ignores Object.prototype', () => {
    expect(at.word('b1', "don't")).toBeCloseTo(0.8, 6);
    expect(at.word('b1', "Newton's")).toBeCloseTo(0.8 + 3 * 0.4, 6);
    expect(at.word('b1', '3.14')).toBeCloseTo(0.8 + 2 * 0.4, 6);
    expect(() => at.at('constructor')).toThrow(/no beat/);
    expect(() => at.word('toString', 'x')).toThrow(/no beat/);
  });

  it('a narrated scene that ends before its narration does not pass compile', async () => {
    const bench = new SceneBench(new Workbench(undefined), { beats, duration: 4.4, kit: 'math' });
    const short = await bench.compile(`export default scene({ mode: '2d', look: 'schematic' }, s => { s.circle('c', { radius: 1 }); s.wait(3); });`);
    expect(short.warnings.join(' ')).toMatch(/narration runs to 4\.40 s/);
    const full = await bench.compile(`export default scene({ mode: '2d', look: 'schematic' }, s => { s.circle('c', { radius: 1 }); s.wait(__narration.at('end')); });`);
    expect(full.warnings).toEqual([]);
  });

  it('captions never strand one or two words of a beat on their own cue', async () => {
    const say = 'The heavier swing takes a few milliseconds longer than the gentle one, and that tiny gap grows only slowly, a little longer.';
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say, pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
    expect(audio.captions.length).toBeGreaterThan(1);
    for (const c of audio.captions) expect(c.text.split(/\s+/).length).toBeGreaterThanOrEqual(3);
  });

  it('caption cues break at phrase boundaries, never after a function word', async () => {
    const says = [
      'Twice the arc means nearly twice the offset, so nearly twice the downhill acceleration.',
      'From rest, that gives nearly twice the speed and distance in the same time, which is what we see on the screen here.',
      'The ribosome reads the next codon on the messenger strand and waits for a matching transfer molecule to arrive with its amino acid.',
    ];
    for (const say of says) {
      const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say, pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
      const cues = audio.captions.map(c => c.text.replace(/\n/g, ' '));
      expect(cues.join(' ')).toBe(say);
      for (const c of cues.slice(0, -1)) expect(c).not.toMatch(/\b(the|a|an|of|to|and|with|its|on)$/i);
      for (const c of audio.captions) for (const line of c.text.split('\n')) expect(line.length).toBeLessThanOrEqual(42);
    }
    const first = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: says[0], pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
    expect(first.captions[0].text.replace(/\n/g, ' ')).toBe('Twice the arc means nearly twice the offset,');
  });

  it('the title card leaves out a question that points at a picture and fits long titles', async () => {
    const { titleCard } = await import('../src/film.ts');
    expect(titleCard({ title: 'Sine', question: 'Here, how fast does the height change?' })).not.toContain('question');
    expect(titleCard({ title: 'Sine', question: 'How fast does the height change?' })).toContain("s.text('question'");
    const long = titleCard({ title: 'A'.repeat(100), question: '' });
    expect(Number(/fontSize: (\d+)/.exec(long)![1])).toBeLessThan(72);
  });

  it('a failed encode leaves no subtitle file under its published name', async () => {
    const { assemble } = await import('../src/film.ts');
    const out = await mkdtemp(join(tmpdir(), 'srt-'));
    await expect(assemble([{ path: join(out, 'missing.mp4'), frames: 10, fadeIn: false, background: '0x0D1117', cues: [{ start: 0, end: 0.5, text: 'hello there friend' }] }],
      join(out, 'film.mp4'), { ffmpeg: process.env.FFMPEG ?? 'ffmpeg', fps: 10, narration: 'captions', subtitles: join(out, 'film.srt'), work: out })).rejects.toThrow();
    expect(await readdir(out)).toEqual([]);
  });
});

describe('editor session without a verdict', () => {
  it('is asked once more, and a second miss fails the gate', async () => {
    const { editDraft } = await import('../src/editorial.ts');
    const { validateDraft } = await import('../src/plan.ts');
    const draft = validateDraft(plan, 'none');
    let sessions = 0;
    const flaky: Llm = { label: 'flaky', run: async task => { sessions++; if (sessions === 2) await task.tools!.find(t => t.name === 'submit_edit')!.execute({ verdict: 'approve', notes: [], summary: 'ok' }, new AbortController().signal); return { text: '', turns: [] }; } };
    expect((await editDraft({ llm: flaky, draft, seconds: 8 })).verdict).toBe('approve');
    expect(sessions).toBe(2);
    const silent: Llm = { label: 'silent', run: async () => ({ text: '', turns: [] }) };
    await expect(editDraft({ llm: silent, draft, seconds: 8 })).rejects.toThrow(/did not submit a verdict/);
  });
});

describe('plain-text labels', () => {
  it('a TeX escape in s.text is a compile warning (it renders literally)', async () => {
    const bench = new Workbench(undefined);
    const bad = await bench.compile(String.raw`export default scene({ mode: '2d', look: 'schematic' }, s => { s.text('pct', { text: '0.37\\% longer', fontSize: 0.4 }); s.wait(1); });`);
    expect(bad.warnings.join(' ')).toMatch(/TeX escapes literally: pct/);
    const ok = await bench.compile(`export default scene({ mode: '2d', look: 'schematic' }, s => { s.text('pct', { text: '0.37% longer', fontSize: 0.4 }); s.wait(1); });`);
    expect(ok.warnings).toEqual([]);
  });
});

describe('word anchors', () => {
  const say = 'Watch the tangent turn, Newton’s 3.14 radians.';
  const w = (t: string, s: number) => ({ id: 'x', text: t, start: s, end: s + 0.3 });
  const b: BeatTiming = { id: 'b2', say, start: 1, speechEnd: 4, end: 4.5, words: [w('Watch', 1), w('the', 1.3), w('tangent', 1.6), w('turn,', 2.0), w('Newton’s', 2.4), w('3.14', 2.9), w('radians.', 3.4)] };
  const ctx = { beats: new Set(['b2']), says: new Map([['b2', say]]), narrated: true };
  it('validates the word against the beat text', () => {
    expect(checkTime('b2@tangent', 'x', ctx)).toBe('b2@tangent');
    expect(checkTime("b2@newton's+0.2", 'x', ctx)).toBe("b2@newton's+0.2");
    expect(checkTime('b2@3.14-0.1', 'x', ctx)).toBe('b2@3.14-0.1');
    expect(checkTime('b2@newton+0.2', 'x', ctx)).toBe('b2@newton+0.2'); // a possessive matches its noun
    expect(() => checkTime('b2@cosine', 'x', ctx)).toThrow(/not a word of b2/);
    expect(parseAnchor('b2@two-1')).toMatchObject({ beat: 'b2', word: 'two', offset: -1 });
    expect(parseAnchor('b2@Sixty-four+0.5')).toMatchObject({ beat: 'b2', word: 'Sixty-four', offset: 0.5 });
    expect(checkTime('b2@well-known', 'x', { ...ctx, says: new Map([['b2', 'A well-known result.']]) })).toBe('b2@well-known');
  });
  it('resolves to the spoken word, the same in the plan and in the scene prelude', () => {
    const map = new Map([['b2', b]]);
    expect(resolveTime('b2@tangent', map, 6)).toBeCloseTo(1.6, 6);
    expect(resolveTime('b2@TURN+0.5', map, 6)).toBeCloseTo(2.5, 6);
    const n = new Function(`${narrationPrelude([b], 6)}; return __narration;`)() as { at: (v: string) => number };
    expect(resolveTime('b2@newton', map, 6)).toBeCloseTo(2.4, 6);
    for (const v of ['b2@tangent', 'b2@turn+0.5', "b2@Newton's", 'b2@newton', 'b2@3.14-0.1', 'b2.end', 'end-1']) expect(n.at(v)).toBeCloseTo(resolveTime(v, map, 6), 6);
  });
  it('falls back to the word position when the narration words differ from the script', () => {
    const odd: BeatTiming = { ...b, words: [] };
    expect(resolveTime('b2@turn', new Map([['b2', odd]]), 6)).toBeCloseTo(1 + 3 * 3 / 7, 6);
  });
});

describe('final playback review (Neon)', () => {
  it('the voice reads a respelled copy; words, captions and anchors keep the script', async () => {
    const { speechText } = await import('../src/narration/pronunciation.ts');
    expect(speechText('So the derivative of sine is cosine.')).toBe('So the derivative of sine is co-sign.');
    expect(speechText('Cosines add up.')).toBe('Co-signs add up.');
    expect(speechText('The cosine’s sign flips; cosine-squared stays.')).toBe('The co-sign’s sign flips; co-sign-squared stays.');
    expect(speechText('Cosineish words stay.')).toBe('Cosineish words stay.');
    expect(speechText('Look below. A pairs with U, and G pairs with C.')).toBe('Look below. Ay pairs with U, and G pairs with C.');
    expect(speechText('A ribosome reads the strand.')).toBe('A ribosome reads the strand.');
    expect(speechText('A line connects P to Q.')).toBe('A line connects P to Q.');
    expect(speechText('The base A comes next.')).toBe('The base Ay comes next.');
    expect(speechText('A and B are points. Go from A to B.')).toBe('Ay and B are points. Go from Ay to B.');
    expect(speechText('Plan A works.')).toBe('Plan Ay works.');
    expect(speechText('It rises. A tiny step remains.')).toBe('It rises. A tiny step remains.');

    const sent: string[] = [];
    const rate = 24000, seconds = 2;
    const fetchImpl: typeof fetch = async (_url, init) => {
      const text = (JSON.parse(String(init!.body)) as { text: string }).text;
      sent.push(text);
      // Speech over the first 1.2 s, then silence, then a breath-like burst at 1.8 s.
      const samples = new Int16Array(seconds * rate);
      for (let i = 0; i < 1.2 * rate; i++) samples[i] = 8000;
      for (let i = 1.8 * rate; i < 1.85 * rate; i++) samples[i] = 12000;
      const chars = [...text], step = 1.2 / chars.length;
      return new Response(JSON.stringify({
        audio_base64: Buffer.from(samples.buffer).toString('base64'),
        alignment: { characters: chars, character_start_times_seconds: chars.map((_, i) => i * step), character_end_times_seconds: chars.map((_, i) => i === chars.length - 1 ? 1.9 : (i + 1) * step) },
      }), { status: 200 });
    };
    const dir = await mkdtemp(join(tmpdir(), 'say-'));
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: 'The slope is cosine.', pauseAfter: 0 }], leadIn: 0, tail: 0, mode: 'voice', cacheDir: dir, outDir: dir, fetchImpl, env: { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' } });
    expect(sent).toEqual(['The slope is co-sign.']);
    expect(audio.beats[0].words.map(w => w.text)).toEqual(['The', 'slope', 'is', 'cosine']);
    expect(audio.captions.map(c => c.text).join(' ')).toBe('The slope is cosine.');
    // Cut 0.06 s into the silence after the speech (which ends at 1.2 s): the burst at 1.8 s is gone.
    expect(audio.duration).toBeCloseTo(1.26, 2);
  });

  it('a question stays captioned through its thinking pause', async () => {
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: 'Will the same carrier stay?', pauseAfter: 3 }, { id: 'b2', say: 'No, it leaves.', pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
    const [question, answer] = audio.captions;
    expect(question.text).toMatch(/\?$/);
    expect(question.end).toBeCloseTo(answer.start, 6);
  });

  it('a new beat that stops mid-sentence is rejected with the word-anchor alternative; an approved plan still loads', async () => {
    const { validateDraft, checkNewPlan } = await import('../src/plan.ts');
    const voiced = (say: string) => ({ ...plan, scenes: plan.scenes.map(({ duration: _, ...sc }) => ({ ...sc, events: sc.events.map(e => ({ ...e, start: 'start', end: 'b1.end' })), assertions: [{ kind: 'exists', ids: ['ball'], during: ['start', 'end'] }], beats: [{ id: 'b1', say, pauseAfter: 0, focus: 'the ball' }] })) });
    expect(() => checkNewPlan(validateDraft(voiced('It brings'), 'voice'))).toThrow(/ends mid-sentence.*b1@word/);
    expect(validateDraft(voiced('It brings'), 'voice').scenes).toHaveLength(2); // resume of an approved plan
    for (const say of ['It brings the ball to the wall.', 'Is it “done.”', 'Wait for it…', 'Look:']) expect(() => checkNewPlan(validateDraft(voiced(say), 'voice'))).not.toThrow();
  });

  it('narration is brought to spoken-word loudness by one constant gain, the same before and after a silence', async () => {
    const { loudness, LOUDNESS } = await import('../src/film.ts');
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const ffmpeg = process.env.FFMPEG ?? 'ffmpeg', dir = await mkdtemp(join(tmpdir(), 'loud-'));
    // Two identical quiet "sentences" (-30 dBFS-ish with a sharp peak each) separated by 4 s of digital silence.
    const rate = 24000, samples = new Int16Array(12 * rate);
    for (const at of [1, 7]) for (let i = 0; i < 3 * rate; i++) samples[at * rate + i] = Math.round((i % 4800 === 0 ? 30000 : 1500) * Math.sin(2 * Math.PI * 220 * i / rate));
    const header = Buffer.alloc(44);
    header.write('RIFF', 0); header.writeUInt32LE(36 + samples.byteLength, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
    header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(samples.byteLength, 40);
    const wav = join(dir, 'a.wav'), out = join(dir, 'b.wav');
    await writeFile(wav, Buffer.concat([header, Buffer.from(samples.buffer)]));
    const filter = await loudness(ffmpeg, wav);
    expect(filter).toMatch(/^aresample=96000,volume=[\d.]+dB,alimiter=.*level=false.*,aresample=48000$/);
    const run = promisify(execFile);
    await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-af', filter, out]);
    const level = async (from: number) => Number(/mean_volume: (-?[\d.]+) dB/.exec((await run(ffmpeg, ['-hide_banner', '-nostats', '-ss', String(from), '-t', '3', '-i', out, '-af', 'volumedetect', '-f', 'null', '-'])).stderr)![1]);
    expect(Math.abs(await level(1) - await level(7))).toBeLessThan(0.2);
    const { stderr } = await run(ffmpeg, ['-hide_banner', '-nostats', '-i', out, '-af', 'loudnorm=dual_mono=true:print_format=json', '-f', 'null', '-']);
    const m = JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(stderr)![0]) as { input_i: string; input_tp: string };
    expect(Math.abs(Number(m.input_i) - LOUDNESS.I)).toBeLessThan(1);
    expect(Number(m.input_tp)).toBeLessThanOrEqual(LOUDNESS.TP + 0.3);
  });
});

describe('second final-review round (Astra)', () => {
  it('a symbol said aloud after the last word is kept when the speech is trimmed', async () => {
    const rate = 24000;
    const fetchImpl: typeof fetch = async (_url, init) => {
      const text = (JSON.parse(String(init!.body)) as { text: string }).text, chars = [...text];
      // Words end at 1.0 s; the "%" is spoken until 1.5 s.
      const starts = chars.map((_, i) => i * 1.0 / (chars.length - 2)), ends = starts.map((s, i) => i === chars.length - 2 ? 1.5 : i === chars.length - 1 ? 1.6 : s + 0.01);
      const pcm = new Int16Array(2 * rate); pcm.fill(500, 0, 1.5 * rate);
      return new Response(JSON.stringify({ audio_base64: Buffer.from(pcm.buffer).toString('base64'),
        alignment: { characters: chars, character_start_times_seconds: starts.map((s, i) => i >= chars.length - 2 ? Math.max(s, 1.0) : s), character_end_times_seconds: ends.map((e, i) => i >= chars.length - 2 ? e : Math.min(e, 1.0)) } }), { status: 200 });
    };
    const dir = await mkdtemp(join(tmpdir(), 'pct-'));
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: 'It rises by 25%.', pauseAfter: 0 }], leadIn: 0, tail: 0, mode: 'voice', cacheDir: dir, outDir: dir, fetchImpl, env: { ELEVENLABS_API_KEY: 'k', ELEVENLABS_VOICE_ID: 'v' } });
    expect(audio.duration).toBeCloseTo(1.56, 2);
  });

  it('a failed loudness measurement leaves no partial files', async () => {
    const { assemble } = await import('../src/film.ts');
    const out = await mkdtemp(join(tmpdir(), 'loudfail-'));
    const wav = join(out, 'scene.wav');
    const header = Buffer.alloc(44);
    header.write('RIFF', 0); header.writeUInt32LE(36 + 4800, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
    header.writeUInt32LE(24000, 24); header.writeUInt32LE(48000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(4800, 40);
    await writeFile(wav, Buffer.concat([header, Buffer.alloc(4800)]));
    await expect(assemble([{ path: join(out, 'missing.mp4'), frames: 10, fadeIn: false, background: '0x0D1117', wav, cues: [{ start: 0, end: 0.5, text: 'hello there friend' }] }],
      join(out, 'film.mp4'), { ffmpeg: join(out, 'no-such-ffmpeg'), fps: 10, narration: 'voice', subtitles: join(out, 'film.srt'), work: out })).rejects.toThrow();
    expect((await readdir(out)).sort()).toEqual(['scene.wav']);
  });
});

describe('third final-review round (Neon)', () => {
  it('trimming keeps a trailing consonant that outlasts the alignment, and keeps a clip that never falls quiet', async () => {
    const { trimSpeech } = await import('../src/narration/audio.ts');
    const rate = 24000, pcm = new Int16Array(2 * rate);
    pcm.fill(3000, 0, rate); pcm.fill(200, rate, 1.4 * rate); // a soft "s" running 0.4 s past the aligned end at 1.0 s
    const cut = trimSpeech(new Uint8Array(pcm.buffer), 1.0);
    expect(cut.length / 2 / rate).toBeCloseTo(1.46, 2);
    const loud = new Int16Array(rate).fill(3000);
    expect(trimSpeech(new Uint8Array(loud.buffer), 0.2).length).toBe(loud.byteLength);
  });

  it('"A" before a lone letter that is not a joined symbol keeps its article', async () => {
    const { speechText } = await import('../src/narration/pronunciation.ts');
    expect(speechText('A T cell responds.')).toBe('A T cell responds.');
    expect(speechText('A point P moves. A force F pulls.')).toBe('A point P moves. A force F pulls.');
    expect(speechText('A triangle with vertices A, B, and C has area K.')).toBe('A triangle with vertices Ay, B, and C has area K.');
    expect(speechText('A pairs with U.')).toBe('Ay pairs with U.');
  });

  it('a closing question is cleared before the scene dips out', async () => {
    const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say: 'What happens next?', pauseAfter: 3 }], leadIn: 0.5, tail: 0, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
    expect(audio.captions.at(-1)!.end).toBeLessThanOrEqual(audio.duration - 0.4 + 1e-9);
    expect(audio.captions.at(-1)!.end).toBeGreaterThan(audio.duration - 1);
  });
});

describe('v4 playback check (Neon)', () => {
  it('base and amino-acid names the voice misread are respelled; phenylalanine is left alone', async () => {
    const { speechText } = await import('../src/narration/pronunciation.ts');
    expect(speechText('Guanine pairs with cytosine. Uracil pairs with adenine.')).toBe('Gwah-neen pairs with cytosine. Uracil pairs with adda-neen.');
    expect(speechText('Alanine joins phenylalanine; two alanines.')).toBe('Alla-neen joins phenylalanine; two alla-neens.');
  });

  it('no caption line ends on "the", "how" or "between" when another break fits', async () => {
    for (const say of ['The horizontal part of the radius is the cosine of x.', 'The derivative of sine measures how fast that height changes per radian.',
      'The ribosome forms a peptide bond between them. Now the second carrier holds both.']) {
      const audio = await narrateScene({ sceneId: 's', beats: [{ id: 'b1', say, pauseAfter: 0 }], leadIn: 0.5, tail: 0.5, mode: 'captions', cacheDir: tmpdir(), outDir: tmpdir() });
      for (const c of audio.captions) for (const line of c.text.split('\n').slice(0, -1)) expect(line).not.toMatch(/\b(the|how|between)$/i);
    }
  });

  it('an inhale before the first word is silenced without moving word times', async () => {
    const { trimSpeech } = await import('../src/narration/audio.ts');
    const rate = 24000, pcm = new Int16Array(rate);
    pcm.fill(2000, 0, 0.1 * rate); pcm.fill(6000, 0.3 * rate, 0.8 * rate); // inhale, then speech from 0.3 s
    const out = new Int16Array(trimSpeech(new Uint8Array(pcm.buffer), 0.8, { firstSpokenStart: 0.3 }).buffer.slice(0));
    expect(Math.max(...out.subarray(0, 0.2 * rate).map(Math.abs))).toBe(0);
    expect(out[Math.round(0.3 * rate)]).toBe(6000);
    expect(out.length).toBeGreaterThan(0.8 * rate);
  });
});
