import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { alignWords, attachDisplayTokens, validateAlignment, WORD_TOKEN } from './alignment.ts';
import type { AlignedBeat } from './alignment.ts';
import { atomicWrite, encodeWav, joinPcm, sampleCount, SAMPLE_RATE, sha256, silence, trimSpeech } from './audio.ts';
import { buildCues, clockBeat } from './captions.ts';
import { synthesizeBeat } from './elevenlabs.ts';
import { settingsFromEnv } from './env.ts';
import { speechText } from './pronunciation.ts';
import { NarrationError } from './types.ts';
import type { Alignment, Beat, BeatTime, NarrateSceneInput, SceneAudio, SpeechSettings, WordTime } from './types.ts';

const CACHE_VERSION = 2 as const; // 2: alignment of the original text, not the normalized one

function validateInput(input: NarrateSceneInput): void {
  if (typeof input.sceneId !== 'string' || !input.sceneId.trim()) {
    throw new NarrationError('INVALID_INPUT', 'sceneId must be a non-empty string.');
  }
  if (/[\\/]|\.\./.test(input.sceneId)) {
    throw new NarrationError('INVALID_INPUT', `sceneId "${input.sceneId}" must not contain path separators or "..".`);
  }
  if (input.mode !== 'voice' && input.mode !== 'captions') {
    throw new NarrationError('INVALID_INPUT', `Unsupported narration mode "${String(input.mode)}". Expected "voice" or "captions".`);
  }
  if (typeof input.leadIn !== 'number' || !Number.isFinite(input.leadIn) || input.leadIn < 0) {
    throw new NarrationError('INVALID_INPUT', 'leadIn must be a non-negative finite number.');
  }
  if (typeof input.tail !== 'number' || !Number.isFinite(input.tail) || input.tail < 0) {
    throw new NarrationError('INVALID_INPUT', 'tail must be a non-negative finite number.');
  }
  if (!Array.isArray(input.beats)) {
    throw new NarrationError('INVALID_INPUT', 'beats must be an array.');
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < input.beats.length; i++) {
    const beat: Beat = input.beats[i]!;
    if (typeof beat.id !== 'string' || !beat.id.trim()) {
      throw new NarrationError('INVALID_INPUT', `Beat at index ${i} must have a non-empty id.`);
    }
    if (seenIds.has(beat.id)) {
      throw new NarrationError('INVALID_INPUT', `Duplicate beat id "${beat.id}" in scene "${input.sceneId}".`);
    }
    seenIds.add(beat.id);
    if (typeof beat.say !== 'string' || !beat.say.trim()) {
      throw new NarrationError('INVALID_INPUT', `Beat "${beat.id}" has empty say text.`);
    }
    if (typeof beat.pauseAfter !== 'number' || !Number.isFinite(beat.pauseAfter) || beat.pauseAfter < 0) {
      throw new NarrationError('INVALID_INPUT', `Beat "${beat.id}" has negative or invalid pauseAfter (${String(beat.pauseAfter)}).`);
    }
  }
}

export function beatCacheKey(params: {
  text: string;
  previous?: string;
  next?: string;
  settings: SpeechSettings;
}): string {
  return sha256(JSON.stringify({
    text: params.text,
    previous: params.previous ?? null,
    next: params.next ?? null,
    voiceId: params.settings.voiceId,
    modelId: params.settings.modelId,
    settings: params.settings.voiceSettings,
    version: CACHE_VERSION,
  }));
}

async function readCachedBeat(cacheDir: string, key: string): Promise<{ pcm: Uint8Array; alignment: Alignment } | undefined> {
  const pcmPath = join(cacheDir, `${key}.pcm`);
  const jsonPath = join(cacheDir, `${key}.json`);
  try {
    const [pcmBuf, alignmentText] = await Promise.all([readFile(pcmPath), readFile(jsonPath, 'utf8')]);
    const pcm = new Uint8Array(pcmBuf.buffer, pcmBuf.byteOffset, pcmBuf.byteLength);
    const duration = sampleCount(pcm) / SAMPLE_RATE;
    const alignment: unknown = JSON.parse(alignmentText);
    validateAlignment(alignment, duration);
    return { pcm, alignment };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    // A damaged cache entry (truncated write, bad alignment) is treated as a miss and replaced.
    if (error instanceof SyntaxError || (error instanceof NarrationError && error.code === 'ALIGNMENT_INVALID')) return undefined;
    throw error;
  }
}

async function writeCachedBeat(cacheDir: string, key: string, pcm: Uint8Array, alignment: Alignment): Promise<void> {
  await atomicWrite(join(cacheDir, `${key}.pcm`), pcm);
  await atomicWrite(join(cacheDir, `${key}.json`), JSON.stringify(alignment));
}

const UNSPOKEN = /^[\s.,!?;:…"'“”‘’()\[\]{}—–-]*$/u;

/** Start time of the first character that is said aloud, in clip seconds. */
function firstSpokenStart(a: Alignment): number {
  const i = a.characters.findIndex(c => !UNSPOKEN.test(c));
  return i < 0 ? 0 : a.character_start_times_seconds[i]!;
}

/** End time of the last character that is said aloud, in clip seconds; punctuation and spaces are not. */
function lastSpokenEnd(a: Alignment): number {
  for (let i = a.characters.length - 1; i >= 0; i--) {
    if (!UNSPOKEN.test(a.characters[i]!)) return a.character_end_times_seconds[i]!;
  }
  return 0;
}

/**
 * Give aligned words the script's own spelling: respellings replace one word with one word, so the n-th word
 * timed is the n-th word of the script. Kept as aligned when the counts differ.
 */
export function inScriptWords(aligned: AlignedBeat, script: string): AlignedBeat {
  const matches = [...script.matchAll(WORD_TOKEN)];
  if (matches.length !== aligned.words.length) return aligned;
  const words = aligned.words.map((w, n) => ({ ...w, text: matches[n]![0] }));
  const spans = matches.map(m => ({ start: m.index!, end: m.index! + m[0].length }));
  return { ...aligned, text: script, words, displayTokens: attachDisplayTokens(script, spans, words) };
}

/**
 * Produce audio and word-level timing for one scene, in either `'voice'` (ElevenLabs + WAV)
 * or `'captions'` (offline reading clock, no WAV) mode.
 */
export async function narrateScene(input: NarrateSceneInput): Promise<SceneAudio> {
  validateInput(input);

  if (input.mode === 'captions') {
    let cursor = input.leadIn;
    const beats: BeatTime[] = [];
    const cueSources: Array<{ words: WordTime[]; displayTokens: string[] }> = [];

    for (const beat of input.beats) {
      const { beatTime, displayTokens } = clockBeat(beat, cursor);
      beats.push(beatTime);
      cueSources.push({ words: beatTime.words, displayTokens });
      cursor = beatTime.end;
    }

    const duration = cursor + input.tail;
    const captions = buildCues(cueSources, duration);
    return { mode: 'captions', beats, duration, captions };
  }

  // Voice mode: validate env configuration before any synthesis or filesystem writes.
  const config = settingsFromEnv(input.env ?? process.env);

  const parts: Uint8Array[] = [];
  let samples = 0;

  if (input.leadIn > 0) {
    const leadInPcm = silence(input.leadIn);
    if (leadInPcm.length > 0) {
      parts.push(leadInPcm);
      samples += leadInPcm.length / 2;
    }
  }

  const beats: BeatTime[] = [];
  const cueSources: Array<{ words: WordTime[]; displayTokens: string[] }> = [];

  for (let i = 0; i < input.beats.length; i++) {
    if (input.signal?.aborted) {
      throw new NarrationError('ABORTED', 'Narration was aborted.');
    }
    const beat = input.beats[i]!;
    const script = beat.say.trim();
    // The voice reads a respelled copy where it would mispronounce a word; captions and timings keep the script.
    const text = speechText(script);
    const said = (t: string | undefined) => (t?.trim() ? speechText(t.trim()) : undefined);
    const previous = said(i > 0 ? input.beats[i - 1]!.say : input.previousText);
    const next = said(i + 1 < input.beats.length ? input.beats[i + 1]!.say : input.nextText);

    const key = beatCacheKey({ text, previous, next, settings: config.settings });
    let synthesized = await readCachedBeat(input.cacheDir, key);
    if (!synthesized) {
      const result = await synthesizeBeat(
        { text, previousText: previous, nextText: next },
        config,
        { fetchImpl: input.fetchImpl, signal: input.signal },
      );
      await writeCachedBeat(input.cacheDir, key, result.pcm, result.alignment);
      synthesized = { pcm: result.pcm, alignment: result.alignment };
    }

    const offsetSec = samples / SAMPLE_RATE;
    const timed = alignWords(synthesized.alignment, beat.id, offsetSec, sampleCount(synthesized.pcm) / SAMPLE_RATE);
    // End where the voice falls quiet after the last spoken character (a word, or a symbol said aloud like %):
    // the end time of trailing punctuation can run past a breath or click the voice adds after the sentence.
    const speech = trimSpeech(synthesized.pcm, Math.max(timed.words.at(-1)!.end - offsetSec, lastSpokenEnd(synthesized.alignment)), { firstSpokenStart: firstSpokenStart(synthesized.alignment) });
    const beatSamples = sampleCount(speech);
    const beatPcmDuration = beatSamples / SAMPLE_RATE;
    const aligned = inScriptWords({ ...timed, speechEnd: Math.min(timed.speechEnd, offsetSec + beatPcmDuration) }, script);

    parts.push(speech);
    samples += beatSamples;

    if (beat.pauseAfter > 0) {
      const pausePcm = silence(beat.pauseAfter);
      if (pausePcm.length > 0) {
        parts.push(pausePcm);
        samples += pausePcm.length / 2;
      }
    }

    beats.push({
      id: beat.id,
      start: offsetSec,
      end: samples / SAMPLE_RATE,
      speechEnd: aligned.speechEnd,
      words: aligned.words,
    });
    cueSources.push({ words: aligned.words, displayTokens: aligned.displayTokens });
  }

  if (input.tail > 0) {
    const tailPcm = silence(input.tail);
    if (tailPcm.length > 0) {
      parts.push(tailPcm);
      samples += tailPcm.length / 2;
    }
  }

  const combinedPcm = joinPcm(parts);
  const wavBytes = encodeWav(combinedPcm);
  const wavPath = join(input.outDir, `${input.sceneId}.wav`);
  await atomicWrite(wavPath, wavBytes);

  const duration = samples / SAMPLE_RATE;
  const captions = buildCues(cueSources, duration);

  return {
    mode: 'voice',
    beats,
    duration,
    wav: wavPath,
    captions,
  };
}
