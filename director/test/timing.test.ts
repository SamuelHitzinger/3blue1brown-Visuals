import { execFile } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { checkTime, estimateSeconds, narrationPrelude, tailAfter, withNarration, LEAD_IN, TAIL } from '../src/timing.ts';
import type { BeatTiming } from '../src/timing.ts';
import { resolveScene, validateDraft } from '../src/plan.ts';
import { assemble, readWav, wavBytes } from '../src/film.ts';
import { Workbench } from '../src/workbench.ts';

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg', FFPROBE = process.env.FFPROBE ?? 'ffprobe';

const beat = (id: string, start: number, speechEnd: number, end: number, say = 'one two three'): BeatTiming =>
  ({ id, say, start, speechEnd, end, words: say.split(' ').map((w, i, a) => ({ id: `${id}.w${i}`, text: w, start: start + (speechEnd - start) * i / a.length, end: start + (speechEnd - start) * (i + 1) / a.length })) });

const draftScene = {
  id: 'intro', kit: 'math', mode: '2d', purpose: 'p', setup: 's', endState: 'e', transition: 'cut', continuity: 'opening',
  beats: [{ id: 'b1', say: 'Here is a circle.', pauseAfter: 0.5, focus: 'circle appears' }, { id: 'b2', say: 'Watch its radius turn.', pauseAfter: 2, focus: 'radius sweeps' }],
  entities: [{ id: 'circle', meaning: 'unit circle', look: 'blue ring' }, { id: 'radius', meaning: 'radius', look: 'yellow line' }],
  events: [{ id: 'appear', start: 'b1', end: 'b1.end', what: 'circle draws', cause: 'narration', continues: 'nothing', actors: ['circle'] },
    { id: 'sweep', start: 'b2+0.2', end: 'end-0.5', what: 'radius turns', cause: 'angle grows', continues: 'circle', actors: ['radius'] }],
  shots: [{ start: 0, camera: 'wide' }],
  labels: [{ text: 'radius', for: 'radius', start: 'b2', end: 'b2+0.1' }],
  assertions: [{ kind: 'moves', id: 'radius', during: ['b2', 'end'], minDistance: 0.5 }],
};
const film = (scene: unknown) => ({ title: 't', topic: 't', audience: 'a', question: 'q', answer: 'a', claims: [{ id: 'c', text: 't', basis: 'b' }], scenes: [scene] });

describe('beat-anchored plans', () => {
  it('accepts anchors in narrated films and rejects stray seconds or unknown beats', () => {
    const d = validateDraft(film(draftScene), 'captions', { minScenes: 1, maxScenes: 8, maxSeconds: 100 });
    expect(d.scenes[0].events[1].start).toBe('b2+0.2');
    expect(() => validateDraft(film({ ...draftScene, events: [{ ...draftScene.events[0], start: 1.5 }] }), 'voice')).toThrow(/beat anchor|beats/);
    expect(() => validateDraft(film({ ...draftScene, events: [{ ...draftScene.events[0], start: 'b9' }] }), 'voice')).toThrow(/names no beat/);
    expect(() => validateDraft(film(draftScene), 'none')).toThrow(/duration/);
    expect(() => checkTime('b1.middle', 'x', { beats: new Set(['b1']), narrated: true })).toThrow(/not a time anchor/);
  });

  it('estimates a narrated scene from words and pauses', () => {
    // The last pause (2 s) already holds the picture longer than TAIL, so no tail is added after it.
    expect(tailAfter(draftScene.beats)).toBe(0);
    expect(estimateSeconds(draftScene.beats)).toBeCloseTo(LEAD_IN + 8 / 2.6 + 2.5, 5);
    expect(tailAfter([{ pauseAfter: 0.5 }])).toBeCloseTo(TAIL - 0.5, 9);
  });

  it('resolves anchors to seconds and never fails after narration exists', () => {
    const d = validateDraft(film(draftScene), 'voice').scenes[0];
    const { scene, adjustments } = resolveScene(d, { beats: [beat('b1', 0.8, 2.0, 2.5), beat('b2', 2.5, 4.0, 6.0)], duration: 7.2 });
    expect(scene.duration).toBe(7.2);
    expect(scene.events.map(e => [e.start, e.end])).toEqual([[0.8, 2.0], [2.7, 6.7]]);
    expect(scene.assertions[0].during).toEqual([2.5, 7.2]);
    // A label shorter than its reading time is extended, and the adjustment is reported.
    expect(scene.labels[0].end - scene.labels[0].start).toBeGreaterThanOrEqual(0.85 - 1e-9);
    expect(adjustments.join(' ')).toMatch(/extended/);
  });
});

describe('narration prelude', () => {
  it('compiles in the sandbox, keeps line numbers and answers anchors and words', async () => {
    const beats = [beat('b1', 0.8, 2.0, 2.5, 'here is a circle'), beat('b2', 2.5, 4.0, 6.0, 'watch the radius turn')];
    const source = `export default scene({ mode: '2d' }, s => {
  const c = s.circle('c', { radius: 1 });
  s.at(__narration.word('b2', 'Radius'), () => s.play(c.fadeOut(), { duration: 0.5 }));
  s.wait(__narration.at('end'));
});`;
    const bench = new Workbench(undefined);
    try {
      const ok = await bench.compile(withNarration(source, { beats, duration: 7.2 }));
      expect(ok.ok).toBe(true);
      expect(ok.duration).toBeCloseTo(7.2, 5);
      const broken = await bench.compile(withNarration(source.replace("s.wait(__narration.at('end'));", "s.wait(__narration.at('end'));\n  undefinedThing();"), { beats, duration: 7.2 }));
      expect(broken.ok).toBe(false);
      expect(broken.error).toMatch(/line 5|:5/);
    } finally { await bench.dispose(); }
    expect(narrationPrelude([], 3)).toBe('');
  });
});

describe('assembly', () => {
  it('places clips, audio and subtitles on one frame-accurate edit list', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'assemble-')), fps = 10;
    const clip = async (name: string, seconds: number, color: string) => { const p = join(dir, `${name}.mp4`); await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${color}:s=160x90:r=${fps}:d=${seconds}`, '-pix_fmt', 'yuv420p', p]); return p; };
    // Scene audio: a 1 kHz tone for 1 s after a 0.5 s lead-in, at 24 kHz.
    const tone = new Int16Array(24000 * 3);
    for (let i = 12000; i < 36000; i++) tone[i] = Math.round(8000 * Math.sin(2 * Math.PI * 1000 * i / 24000));
    await writeFile(join(dir, 'a.wav'), wavBytes(tone, 24000));
    const clips = [
      { path: await clip('title', 2, 'black'), frames: 20, fadeIn: false, background: '0x0D1117', cues: [] },
      { path: await clip('a', 3, 'blue'), frames: 30, fadeIn: true, background: '0x0D1117', wav: join(dir, 'a.wav'), cues: [{ start: 0.5, end: 1.5, text: 'Hello there.' }] },
      { path: await clip('b', 2.95, 'red'), frames: 30, fadeIn: false, background: '0x0D1117', cues: [{ start: 0.2, end: 9, text: 'Second scene.' }] },
    ];
    const out = join(dir, 'film.mp4'), subtitles = join(dir, 'film.srt');
    const duration = await assemble(clips, out, { ffmpeg: FFMPEG, fps, narration: 'voice', subtitles, work: dir });
    expect(duration).toBe(8);
    const probe = JSON.parse((await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', out])).stdout);
    const kinds = probe.streams.map((s: { codec_type: string }) => s.codec_type).sort();
    expect(kinds).toEqual(['audio', 'subtitle', 'video']);
    const video = probe.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
    expect(Number(video.nb_frames)).toBe(80);
    const srt = await readFile(subtitles, 'utf8');
    expect(srt).toContain('00:00:02,500 --> 00:00:03,500');
    // The second scene's cue is cut at its clip's end (5 s + 3 s).
    expect(srt).toContain('00:00:05,200 --> 00:00:08,000');
    // The tone sits at title (2 s) + lead-in (0.5 s) in the mixed track.
    await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', out, '-map', '0:a', '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', join(dir, 'mix.wav')]);
    const mix = await readWav(join(dir, 'mix.wav'));
    const energy = (t0: number, t1: number) => { let e = 0; for (let i = Math.round(t0 * 24000); i < Math.round(t1 * 24000); i++) e += Math.abs(mix.samples[i] ?? 0); return e / ((t1 - t0) * 24000); };
    expect(energy(2.6, 3.4)).toBeGreaterThan(2000);
    expect(energy(1.0, 2.3)).toBeLessThan(200);
    expect(energy(3.7, 7.5)).toBeLessThan(200);
  }, 60_000);
});
