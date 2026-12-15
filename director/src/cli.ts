#!/usr/bin/env node
/**
 *   film make "<topic>" [--seconds 60] [--narration voice|captions|none] [--out films/<slug>] [--size 1920x1080] [--fps 30]
 *                       [--audience "…"] [--notes "…"] [--repairs 2] [--no-review] [--no-editorial] [--until plan|audio]
 *   film resume <dir> [--until plan|audio]   continue a run (same request)
 *   film check                               verify the model login and catalogue (one tiny request)
 * Model: FILM_PROVIDER (openai-codex) / FILM_MODEL (gpt-6.3-astra) / FILM_THINKING (high); Pi login in ~/.pi/agent.
 * Voice: ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID from the environment or backend/.env.local (this checkout, else the
 * main checkout of this repository). Narration chunks are cached in FILM_NARRATION_CACHE (~/.cache/film-narration).
 * ffmpeg: $FFMPEG or ffmpeg on PATH (with libass for captions mode).
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeFilm } from './film.ts';
import type { FilmEvent } from './film.ts';
import { PiLlm } from './llm.ts';
import type { FilmRequest } from './planner.ts';
import { maxFilmSeconds } from './planner.ts';
import { NARRATION_MODES } from './plan.ts';
import type { NarrationMode } from './plan.ts';
import { narrationEnv } from './narration/index.ts';

const args = process.argv.slice(2), command = args[0];
const flag = (name: string, fallback?: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'film';
const log = (e: FilmEvent) => {
  const { type, ...rest } = e;
  if (type === 'turn' || type === 'plan-turn') { const r = rest as { scene?: string; index: number; tools?: string[] }; process.stderr.write(`  ${r.scene ?? 'plan'} turn ${r.index}: ${(r.tools ?? []).join(', ') || 'text'}\n`); return; }
  if (type === 'render-progress') return;
  process.stderr.write(`[${type}] ${JSON.stringify(rest)}\n`);
};

/** ElevenLabs settings: the environment wins; otherwise backend/.env.local here or in the main checkout. Values are never printed. */
function voiceEnv(): Record<string, string | undefined> {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  let file = narrationEnv(root);
  if (!file.ELEVENLABS_API_KEY) {
    try {
      const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
      file = { ...narrationEnv(dirname(common)), ...file };
    } catch { /* not a git checkout */ }
  }
  const env: Record<string, string | undefined> = { ...process.env };
  for (const [k, v] of Object.entries(file)) if (k.startsWith('ELEVENLABS_') && !env[k]) env[k] = v;
  return env;
}

async function main() {
  if (command === 'check') {
    const llm = new PiLlm(), r = await llm.run({ system: 'Reply with exactly OK.', prompt: 'Connection check.', thinking: 'low' });
    console.log(`${llm.label}: ${r.text}`);
    const env = voiceEnv();
    console.log(`voice: ${env.ELEVENLABS_API_KEY ? 'ElevenLabs key found' : 'no ELEVENLABS_API_KEY (use --narration captions or none)'}`);
    return;
  }
  let request: FilmRequest, out: string;
  if (command === 'make' && args[1] && !args[1].startsWith('--')) {
    const narration = flag('narration', 'voice') as NarrationMode;
    if (!NARRATION_MODES.includes(narration)) throw new Error(`--narration must be one of ${NARRATION_MODES.join(', ')}.`);
    request = { topic: args[1], seconds: Number(flag('seconds', '60')), narration, ...(flag('audience') ? { audience: flag('audience') } : {}), ...(flag('notes') ? { notes: flag('notes') } : {}) };
    if (!(request.seconds >= 8 && request.seconds <= maxFilmSeconds(narration))) throw new Error(`--seconds must be 8–${maxFilmSeconds(narration)} for --narration ${narration}.`);
    out = flag('out', join('films', slug(request.topic)))!;
  } else if (command === 'resume' && args[1]) {
    out = args[1]; request = JSON.parse(await readFile(join(out, 'request.json'), 'utf8'));
  } else {
    console.error('usage: film make "<topic>" [--seconds 60] [--narration voice|captions|none] [--out dir] [--size 1920x1080] [--fps 30] [--until plan|audio] | film resume <dir> | film check'); process.exit(2);
  }
  const until = flag('until') as 'plan' | 'audio' | undefined;
  if (until && until !== 'plan' && until !== 'audio') throw new Error('--until must be plan or audio.');
  const [w, h] = (flag('size', '1920x1080')!).split('x').map(Number);
  const result = await makeFilm(request, { out, size: [w, h], fps: Number(flag('fps', '30')), repairRounds: Number(flag('repairs', '2')), review: !args.includes('--no-review'),
    editorial: !args.includes('--no-editorial'), until, env: voiceEnv(), onEvent: log });
  console.log(JSON.stringify({ film: result.film, subtitles: result.subtitles, duration: result.duration, narration: result.script.narration,
    scenes: result.scenes.map(s => ({ id: s.id, status: s.status, rounds: s.rounds, scores: s.review?.scores, failing: s.failing })) }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error)); process.exit(1); });
