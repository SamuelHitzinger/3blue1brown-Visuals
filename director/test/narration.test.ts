import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  narrateScene,
  narrationEnv,
  NarrationError,
  SAMPLE_RATE,
  srt,
} from '../src/narration/index.ts';
import type { Alignment, Beat } from '../src/narration/index.ts';
import { atomicWrite } from '../src/narration/audio.ts';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'narration-test-'): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

/** Build synthetic s16le 24 kHz mono PCM (constant non-zero marker value) and matching character alignment. */
function makeSyntheticSpeech(
  text: string,
  durationSec: number,
  options: { marker?: number; trailingSilenceSec?: number } = {},
): { pcm: Uint8Array; audio_base64: string; normalized_alignment: Alignment } {
  const samples = Math.round(durationSec * SAMPLE_RATE);
  const pcm = new Uint8Array(samples * 2);
  const view = new DataView(pcm.buffer);
  const marker = options.marker ?? 1234;
  for (let i = 0; i < samples; i++) view.setInt16(i * 2, marker, true);

  const speechDuration = durationSec - (options.trailingSilenceSec ?? 0);
  const characters = Array.from(text);
  const step = speechDuration / characters.length;
  const starts: number[] = [];
  const ends: number[] = [];
  for (let i = 0; i < characters.length; i++) {
    starts.push(Number((i * step).toFixed(4)));
    ends.push(Number(((i + 1) * step).toFixed(4)));
  }

  return {
    pcm,
    audio_base64: Buffer.from(pcm).toString('base64'),
    normalized_alignment: {
      characters,
      character_start_times_seconds: starts,
      character_end_times_seconds: ends,
    },
  };
}

interface RecordedCall {
  url: string;
  init: RequestInit;
  body: Record<string, unknown>;
}

function createMockFetch(
  fixtures: Record<string, { durationSec: number; marker?: number; trailingSilenceSec?: number }>,
): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const body = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
    calls.push({ url, init, body });
    const text = String(body.text ?? '');
    const spec = fixtures[text] ?? { durationSec: 1.0 };
    const payload = makeSyntheticSpeech(text, spec.durationSec, {
      marker: spec.marker,
      trailingSilenceSec: spec.trailingSilenceSec,
    });
    return new Response(
      JSON.stringify({
        audio_base64: payload.audio_base64,
        normalized_alignment: payload.normalized_alignment,
        alignment: payload.normalized_alignment,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'request-id': `req-${calls.length}` },
      },
    );
  };
  return { fetchImpl, calls };
}

const TEST_SECRET = 'sk_test_super_secret_do_not_leak_987654';
const TEST_VOICE = 'voice_test_abc123';
const TEST_ENV = { ELEVENLABS_API_KEY: TEST_SECRET, ELEVENLABS_VOICE_ID: TEST_VOICE };

describe('narrateScene (voice mode)', () => {
  it('synthesizes beats with prosody context, exact timeline math, 0-based word ids, and valid WAV header', async () => {
    const root = await makeTempDir();
    const cacheDir = join(root, 'cache');
    const outDir = join(root, 'out');
    const beats: Beat[] = [
      { id: 'intro', say: "Hello, don't blink — look!", pauseAfter: 0.4 },
      { id: 'reveal', say: 'Notice the non-linear curve.', pauseAfter: 0.25 },
    ];
    const { fetchImpl, calls } = createMockFetch({
      [beats[0]!.say]: { durationSec: 1.5, marker: 1000 },
      [beats[1]!.say]: { durationSec: 1.0, marker: 2000 },
    });

    const result = await narrateScene({
      sceneId: 'scene-01',
      beats,
      leadIn: 0.5,
      tail: 0.3,
      mode: 'voice',
      previousText: 'Previously on this topic.',
      nextText: 'Next we generalize.',
      cacheDir,
      outDir,
      fetchImpl,
      env: TEST_ENV,
    });

    expect(calls).toHaveLength(2);
    // Verify ElevenLabs endpoint, headers, model, voice settings, and prosody edge context.
    expect(calls[0]!.url).toBe(
      `https://api.elevenlabs.io/v1/text-to-speech/${TEST_VOICE}/with-timestamps?output_format=pcm_24000`,
    );
    expect((calls[0]!.init.headers as Record<string, string>)['xi-api-key']).toBe(TEST_SECRET);
    expect(calls[0]!.body).toMatchObject({
      text: beats[0]!.say,
      model_id: 'eleven_multilingual_v2',
      previous_text: 'Previously on this topic.',
      next_text: beats[1]!.say,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.2,
        use_speaker_boost: true,
        speed: 1.0,
      },
    });
    expect(calls[1]!.body).toMatchObject({
      text: beats[1]!.say,
      previous_text: beats[0]!.say,
      next_text: 'Next we generalize.',
    });

    // Timeline math: 0.5 leadIn + 1.5 beat0 + 0.4 pause0 + 1.0 beat1 + 0.25 pause1 + 0.3 tail = 3.95 s.
    expect(result.mode).toBe('voice');
    expect(result.duration).toBeCloseTo(3.95, 6);
    expect(result.beats).toHaveLength(2);

    const [b0, b1] = result.beats;
    expect(b0!.id).toBe('intro');
    expect(b0!.start).toBeCloseTo(0.5, 6);
    expect(b0!.speechEnd).toBeCloseTo(2.0, 4);
    expect(b0!.end).toBeCloseTo(2.4, 6);
    expect(b0!.words.map(w => w.id)).toEqual(['intro.w0', 'intro.w1', 'intro.w2', 'intro.w3']);
    expect(b0!.words.map(w => w.text)).toEqual(['Hello', "don't", 'blink', 'look']);
    expect(b0!.words[0]!.start).toBeCloseTo(0.5, 4);
    expect(b0!.words.at(-1)!.end).toBeLessThanOrEqual(b0!.speechEnd + 1e-6);

    expect(b1!.id).toBe('reveal');
    expect(b1!.start).toBeCloseTo(2.4, 6);
    expect(b1!.speechEnd).toBeCloseTo(3.4, 4);
    expect(b1!.end).toBeCloseTo(3.65, 6);
    expect(b1!.words.map(w => w.id)).toEqual(['reveal.w0', 'reveal.w1', 'reveal.w2', 'reveal.w3']);
    expect(b1!.words.map(w => w.text)).toEqual(['Notice', 'the', 'non-linear', 'curve']);

    // WAV header & exact sample-level layout verification.
    expect(result.wav).toBe(join(outDir, 'scene-01.wav'));
    const wavBytes = await readFile(result.wav!);
    const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
    const ascii = (start: number, len: number) => Buffer.from(wavBytes.subarray(start, start + len)).toString('ascii');

    expect(ascii(0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(wavBytes.length - 8);
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(SAMPLE_RATE);
    expect(view.getUint32(28, true)).toBe(SAMPLE_RATE * 2);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(36, 4)).toBe('data');

    const dataBytes = view.getUint32(40, true);
    expect(wavBytes.length).toBe(44 + dataBytes);
    expect(dataBytes / 2 / SAMPLE_RATE).toBe(result.duration);

    // Check samples at leadIn (0), beat0 (1000), pause0 (0), beat1 (2000), pause1/tail (0).
    const sampleAt = (sec: number) => view.getInt16(44 + Math.floor(sec * SAMPLE_RATE) * 2, true);
    expect(sampleAt(0.25)).toBe(0);
    expect(sampleAt(1.0)).toBe(1000);
    expect(sampleAt(2.2)).toBe(0);
    expect(sampleAt(2.8)).toBe(2000);
    expect(sampleAt(3.5)).toBe(0);
    expect(sampleAt(3.8)).toBe(0);
  });

  it('sets speechEnd to last character end when PCM includes trailing room tone', async () => {
    const root = await makeTempDir();
    const { fetchImpl } = createMockFetch({
      'Hello world.': { durationSec: 1.2, trailingSilenceSec: 0.1 },
    });

    const result = await narrateScene({
      sceneId: 'trailing',
      beats: [{ id: 'b0', say: 'Hello world.', pauseAfter: 0.5 }],
      leadIn: 0.2,
      tail: 0.3,
      mode: 'voice',
      cacheDir: join(root, 'cache'),
      outDir: join(root, 'out'),
      fetchImpl,
      env: TEST_ENV,
    });

    expect(result.beats[0]!.start).toBeCloseTo(0.2, 6);
    expect(result.beats[0]!.speechEnd).toBeCloseTo(1.3, 4); // 0.2 + (1.2 - 0.1)
    expect(result.beats[0]!.end).toBeCloseTo(1.9, 6); // 0.2 + 1.2 + 0.5
    expect(result.duration).toBeCloseTo(2.2, 6); // 1.9 + 0.3
  });

  it('hits per-beat disk cache with zero fetch calls and expected sha256 key', async () => {
    const root = await makeTempDir();
    const cacheDir = join(root, 'cache');
    const outDir = join(root, 'out');
    const beats: Beat[] = [{ id: 'b0', say: 'Cached sentence here.', pauseAfter: 0.2 }];
    const first = createMockFetch({ [beats[0]!.say]: { durationSec: 1.0 } });

    const r1 = await narrateScene({
      sceneId: 'cached',
      beats,
      leadIn: 0.1,
      tail: 0.1,
      mode: 'voice',
      previousText: 'Prev',
      nextText: 'Next',
      cacheDir,
      outDir,
      fetchImpl: first.fetchImpl,
      env: TEST_ENV,
    });
    expect(first.calls).toHaveLength(1);

    // Verify exact cache key & absence of leftover .tmp files or API key material.
    const expectedKey = createHash('sha256')
      .update(
        JSON.stringify({
          text: beats[0]!.say,
          previous: 'Prev',
          next: 'Next',
          voiceId: TEST_VOICE,
          modelId: 'eleven_multilingual_v2',
          settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2, use_speaker_boost: true, speed: 1.0 },
          version: 1,
        }),
      )
      .digest('hex');

    const cacheEntries = (await readdir(cacheDir)).sort();
    expect(cacheEntries).toEqual([`${expectedKey}.json`, `${expectedKey}.pcm`]);
    const cacheJson = await readFile(join(cacheDir, `${expectedKey}.json`), 'utf8');
    expect(cacheJson).not.toContain(TEST_SECRET);

    // Second run with throwing fetch must succeed via cache with zero network calls.
    let secondCalls = 0;
    const throwingFetch: typeof fetch = async () => {
      secondCalls++;
      throw new Error('fetch must not be called on cache hit');
    };
    const r2 = await narrateScene({
      sceneId: 'cached',
      beats,
      leadIn: 0.1,
      tail: 0.1,
      mode: 'voice',
      previousText: 'Prev',
      nextText: 'Next',
      cacheDir,
      outDir,
      fetchImpl: throwingFetch,
      env: TEST_ENV,
    });
    expect(secondCalls).toBe(0);
    expect(r2).toEqual(r1);

    // Removing the .json half simulates an interrupted cache write; next run recovers cleanly.
    await unlink(join(cacheDir, `${expectedKey}.json`));
    const third = createMockFetch({ [beats[0]!.say]: { durationSec: 1.0 } });
    await narrateScene({
      sceneId: 'cached',
      beats,
      leadIn: 0.1,
      tail: 0.1,
      mode: 'voice',
      previousText: 'Prev',
      nextText: 'Next',
      cacheDir,
      outDir,
      fetchImpl: third.fetchImpl,
      env: TEST_ENV,
    });
    expect(third.calls).toHaveLength(1);
  });

  it('never retries after a thrown/timeout fetch or HTTP error and never leaks the API key', async () => {
    const root = await makeTempDir();
    const beats: Beat[] = [{ id: 'b0', say: 'Do not double bill me.', pauseAfter: 0 }];

    // 1. Timeout / network error
    let timeoutCalls = 0;
    const timeoutFetch: typeof fetch = async () => {
      timeoutCalls++;
      const err = new DOMException(`Timed out with ${TEST_SECRET}`, 'TimeoutError');
      throw err;
    };
    let caught: unknown;
    try {
      await narrateScene({
        sceneId: 'timeout',
        beats,
        leadIn: 0,
        tail: 0,
        mode: 'voice',
        cacheDir: join(root, 'c1'),
        outDir: join(root, 'o1'),
        fetchImpl: timeoutFetch,
        env: TEST_ENV,
      });
    } catch (e) {
      caught = e;
    }
    expect(timeoutCalls).toBe(1);
    expect(caught).toBeInstanceOf(NarrationError);
    expect((caught as NarrationError).code).toBe('PROVIDER_OUTCOME_UNKNOWN');
    expect((caught as Error).message).not.toContain(TEST_SECRET);

    // 2. HTTP 503 error (still no auto-retry)
    let httpCalls = 0;
    const serverErrorFetch: typeof fetch = async () => {
      httpCalls++;
      return new Response(JSON.stringify({ detail: { status: 'busy' } }), { status: 503 });
    };
    await expect(
      narrateScene({
        sceneId: 'http503',
        beats,
        leadIn: 0,
        tail: 0,
        mode: 'voice',
        cacheDir: join(root, 'c2'),
        outDir: join(root, 'o2'),
        fetchImpl: serverErrorFetch,
        env: TEST_ENV,
      }),
    ).rejects.toThrow(/HTTP 503/);
    expect(httpCalls).toBe(1);

    // 3. HTTP 401 auth failure does not leak key
    const authFetch: typeof fetch = async () => new Response('{}', { status: 401 });
    let authErr: unknown;
    try {
      await narrateScene({
        sceneId: 'auth401',
        beats,
        leadIn: 0,
        tail: 0,
        mode: 'voice',
        cacheDir: join(root, 'c3'),
        outDir: join(root, 'o3'),
        fetchImpl: authFetch,
        env: TEST_ENV,
      });
    } catch (e) {
      authErr = e;
    }
    expect(authErr).toBeInstanceOf(NarrationError);
    expect((authErr as NarrationError).code).toBe('PROVIDER_AUTH');
    expect((authErr as Error).message).not.toContain(TEST_SECRET);

    // 4. Pre-aborted signal makes 0 fetch calls
    const ac = new AbortController();
    ac.abort();
    let abortedCalls = 0;
    await expect(
      narrateScene({
        sceneId: 'aborted',
        beats,
        leadIn: 0,
        tail: 0,
        mode: 'voice',
        cacheDir: join(root, 'c4'),
        outDir: join(root, 'o4'),
        signal: ac.signal,
        fetchImpl: async () => {
          abortedCalls++;
          return new Response('{}');
        },
        env: TEST_ENV,
      }),
    ).rejects.toThrow(/aborted/i);
    expect(abortedCalls).toBe(0);
  });
});

describe('atomicWrite', () => {
  it('replaces files atomically without leaving .tmp files behind', async () => {
    const dir = await makeTempDir();
    const target = join(dir, 'artifact.txt');
    await atomicWrite(target, 'first');
    await atomicWrite(target, 'second');

    expect(await readFile(target, 'utf8')).toBe('second');
    expect(await readdir(dir)).toEqual(['artifact.txt']);
  });
});

describe('narrateScene (captions mode)', () => {
  it('runs offline without API keys, scales word durations with length, and adds punctuation pauses', async () => {
    const root = await makeTempDir();
    let fetchCalls = 0;
    const result = await narrateScene({
      sceneId: 'cap-scene',
      beats: [
        { id: 'b0', say: 'A remarkably continuous field, then a pause. Watch closely.', pauseAfter: 0.6 },
        { id: 'b1', say: 'It snaps into equilibrium.', pauseAfter: 0.2 },
      ],
      leadIn: 0.4,
      tail: 0.5,
      mode: 'captions',
      cacheDir: join(root, 'cache'),
      outDir: join(root, 'out'),
      fetchImpl: async () => {
        fetchCalls++;
        throw new Error('captions mode must not call fetch');
      },
      env: {},
    });

    expect(fetchCalls).toBe(0);
    expect(result.mode).toBe('captions');
    expect(result.wav).toBeUndefined();
    expect(result.beats).toHaveLength(2);

    const [b0, b1] = result.beats;
    expect(b0!.start).toBeCloseTo(0.4, 6);
    expect(b0!.words.map(w => w.id)).toEqual([
      'b0.w0', 'b0.w1', 'b0.w2', 'b0.w3', 'b0.w4', 'b0.w5', 'b0.w6', 'b0.w7', 'b0.w8',
    ]);

    // Min duration ~0.18s for short word "A"; longer word "remarkably" takes longer.
    const shortDur = b0!.words[0]!.end - b0!.words[0]!.start;
    const longDur = b0!.words[1]!.end - b0!.words[1]!.start;
    expect(shortDur).toBeCloseTo(0.18, 4);
    expect(longDur).toBeGreaterThan(shortDur * 3);

    // Comma pause after "field," (~0.15s) and sentence pause after "pause." (~0.3s).
    const commaGap = b0!.words[4]!.start - b0!.words[3]!.end;
    const sentenceGap = b0!.words[7]!.start - b0!.words[6]!.end;
    expect(commaGap).toBeCloseTo(0.15, 4);
    expect(sentenceGap).toBeCloseTo(0.3, 4);

    // Timeline continuity: beat.end = speechEnd + pauseAfter, next beat starts at previous end, duration includes tail.
    expect(b0!.speechEnd).toBeCloseTo(b0!.words.at(-1)!.end, 6);
    expect(b0!.end).toBeCloseTo(b0!.speechEnd + 0.6, 6);
    expect(b1!.start).toBeCloseTo(b0!.end, 6);
    expect(b1!.end).toBeCloseTo(b1!.speechEnd + 0.2, 6);
    expect(result.duration).toBeCloseTo(b1!.end + 0.5, 6);
  });
});

describe('caption cue splitting and srt()', () => {
  it('wraps long beats into <=42 chars/line, max 2 lines, and extends end up to +0.4s without overlapping next cue', async () => {
    const root = await makeTempDir();
    const longBeat =
      'Every point along the trajectory shifts smoothly when we apply a small shear transformation across the entire plane.';
    const result = await narrateScene({
      sceneId: 'cues',
      beats: [
        { id: 'long', say: longBeat, pauseAfter: 1.0 },
        { id: 'short', say: 'Hold still.', pauseAfter: 0.1 },
      ],
      leadIn: 0.2,
      tail: 0.15,
      mode: 'captions',
      cacheDir: join(root, 'cache'),
      outDir: join(root, 'out'),
      env: {},
    });

    expect(result.captions.length).toBeGreaterThanOrEqual(3);
    for (const cue of result.captions) {
      const lines = cue.text.split('\n');
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(42);
    }

    // All cues strictly ordered, non-overlapping, and bounded by scene duration.
    for (let i = 0; i < result.captions.length; i++) {
      const cue = result.captions[i]!;
      expect(cue.end).toBeGreaterThan(cue.start);
      expect(cue.end).toBeLessThanOrEqual(result.duration + 1e-9);
      if (i + 1 < result.captions.length) {
        expect(cue.end).toBeLessThanOrEqual(result.captions[i + 1]!.start + 1e-9);
      }
    }

    // First beat's final cue extends into the 1.0s pause by exactly +0.4s (not all the way to beat 2).
    const firstBeatLastWordEnd = result.beats[0]!.words.at(-1)!.end;
    const secondBeatFirstWordStart = result.beats[1]!.words[0]!.start;
    const penultimateCue = result.captions[result.captions.length - 2]!;
    expect(penultimateCue.end).toBeCloseTo(firstBeatLastWordEnd + 0.4, 6);
    expect(penultimateCue.end).toBeLessThan(secondBeatFirstWordStart);

    // Last cue has only 0.25s left (0.1 pause + 0.15 tail), so it clamps at scene duration.
    const lastCue = result.captions.at(-1)!;
    expect(lastCue.start).toBeCloseTo(secondBeatFirstWordStart, 6);
    expect(lastCue.end).toBeCloseTo(result.duration, 6);
  });

  it('formats SRT timestamps as HH:MM:SS,mmm and applies offsets accurately', () => {
    expect(srt([])).toBe('');
    const formatted = srt(
      [
        { start: 0.5, end: 1.9996, text: 'First line\nSecond line' },
        { start: 3661.25, end: 3665.004, text: 'Over an hour.' },
      ],
      2.5,
    );
    expect(formatted).toBe(
      [
        '1',
        '00:00:03,000 --> 00:00:04,500',
        'First line\nSecond line',
        '',
        '2',
        '01:01:03,750 --> 01:01:07,504',
        'Over an hour.',
        '',
      ].join('\n'),
    );
  });
});

describe('validation errors', () => {
  it('rejects empty say, duplicate beat ids, negative pauses, and missing voice credentials', async () => {
    const root = await makeTempDir();
    const base = {
      sceneId: 's1',
      leadIn: 0,
      tail: 0,
      mode: 'captions' as const,
      cacheDir: join(root, 'c'),
      outDir: join(root, 'o'),
      env: {},
    };

    await expect(
      narrateScene({ ...base, beats: [{ id: 'b0', say: '   ', pauseAfter: 0 }] }),
    ).rejects.toThrow(/empty say/i);

    await expect(
      narrateScene({
        ...base,
        beats: [
          { id: 'dup', say: 'One.', pauseAfter: 0 },
          { id: 'dup', say: 'Two.', pauseAfter: 0 },
        ],
      }),
    ).rejects.toThrow(/duplicate beat id/i);

    await expect(
      narrateScene({ ...base, beats: [{ id: 'b0', say: 'One.', pauseAfter: -0.1 }] }),
    ).rejects.toThrow(/pauseAfter/i);

    await expect(
      narrateScene({ ...base, leadIn: -1, beats: [{ id: 'b0', say: 'One.', pauseAfter: 0 }] }),
    ).rejects.toThrow(/leadIn/i);

    await expect(
      narrateScene({ ...base, tail: -0.5, beats: [{ id: 'b0', say: 'One.', pauseAfter: 0 }] }),
    ).rejects.toThrow(/tail/i);

    // Missing API key and/or voice ID in voice mode; error must never include secret values.
    await expect(
      narrateScene({ ...base, mode: 'voice', beats: [{ id: 'b0', say: 'Hi.', pauseAfter: 0 }], env: {} }),
    ).rejects.toThrow(/ELEVENLABS_API_KEY/);

    let missingVoiceErr: unknown;
    try {
      await narrateScene({
        ...base,
        mode: 'voice',
        beats: [{ id: 'b0', say: 'Hi.', pauseAfter: 0 }],
        env: { ELEVENLABS_API_KEY: TEST_SECRET },
      });
    } catch (e) {
      missingVoiceErr = e;
    }
    expect(missingVoiceErr).toBeInstanceOf(NarrationError);
    expect((missingVoiceErr as Error).message).toMatch(/ELEVENLABS_VOICE_ID/);
    expect((missingVoiceErr as Error).message).not.toContain(TEST_SECRET);
  });
});

describe('narrationEnv', () => {
  it('returns {} when backend/.env.local is absent and parses comments, quotes, and values otherwise', async () => {
    const repo = await makeTempDir();
    expect(narrationEnv(repo)).toEqual({});

    await mkdir(join(repo, 'backend'), { recursive: true });
    await writeFile(
      join(repo, 'backend', '.env.local'),
      [
        '# Comment line',
        '',
        'ELEVENLABS_API_KEY="sk_quoted_value=123==" # inline comment',
        "ELEVENLABS_VOICE_ID='single_quoted_voice'",
        'export ELEVENLABS_MODEL_ID=eleven_multilingual_v2 # trailing comment',
        'HASH_INSIDE=abc#def',
        'ESCAPED="line1\\nline2"',
      ].join('\r\n'),
      'utf8',
    );

    expect(narrationEnv(repo)).toEqual({
      ELEVENLABS_API_KEY: 'sk_quoted_value=123==',
      ELEVENLABS_VOICE_ID: 'single_quoted_voice',
      ELEVENLABS_MODEL_ID: 'eleven_multilingual_v2',
      HASH_INSIDE: 'abc#def',
      ESCAPED: 'line1\nline2',
    });
  });
});
