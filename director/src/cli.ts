#!/usr/bin/env node
/**
 *   film make "<topic>" [--seconds 40] [--out films/<slug>] [--size 1920x1080] [--fps 30] [--audience "…"] [--notes "…"]
 *                       [--repairs 2] [--no-review]
 *   film resume <dir>        continue a run (same request)
 *   film check              verify the model login and catalogue (one tiny request)
 * Model: FILM_PROVIDER (openai-codex) / FILM_MODEL (gpt-6.3-astra) / FILM_THINKING (high); Pi login in ~/.pi/agent.
 * ffmpeg: $FFMPEG or ffmpeg on PATH.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { makeFilm } from './film.ts';
import type { FilmEvent } from './film.ts';
import { PiLlm } from './llm.ts';
import type { FilmRequest } from './planner.ts';

const args = process.argv.slice(2), command = args[0];
const flag = (name: string, fallback?: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'film';
const log = (e: FilmEvent) => {
  const { type, ...rest } = e;
  if (type === 'turn' || type === 'plan-turn') { const r = rest as { scene?: string; index: number; tools?: string[] }; process.stderr.write(`  ${r.scene ?? 'plan'} turn ${r.index}: ${(r.tools ?? []).join(', ') || 'text'}\n`); return; }
  if (type === 'render-progress') return;
  process.stderr.write(`[${type}] ${JSON.stringify(rest)}\n`);
};

async function main() {
  if (command === 'check') {
    const llm = new PiLlm(), r = await llm.run({ system: 'Reply with exactly OK.', prompt: 'Connection check.', thinking: 'low' });
    console.log(`${llm.label}: ${r.text}`); return;
  }
  let request: FilmRequest, out: string;
  if (command === 'make' && args[1] && !args[1].startsWith('--')) {
    request = { topic: args[1], seconds: Number(flag('seconds', '40')), ...(flag('audience') ? { audience: flag('audience') } : {}), ...(flag('notes') ? { notes: flag('notes') } : {}) };
    if (!(request.seconds >= 8 && request.seconds <= 600)) throw new Error('--seconds must be 8–600.');
    out = flag('out', join('films', slug(request.topic)))!;
  } else if (command === 'resume' && args[1]) {
    out = args[1]; request = JSON.parse(await readFile(join(out, 'request.json'), 'utf8'));
  } else {
    console.error('usage: film make "<topic>" [--seconds 40] [--out dir] [--size 1920x1080] [--fps 30] | film resume <dir> | film check'); process.exit(2);
  }
  const [w, h] = (flag('size', '1920x1080')!).split('x').map(Number);
  const result = await makeFilm(request, { out, size: [w, h], fps: Number(flag('fps', '30')), repairRounds: Number(flag('repairs', '2')), review: !args.includes('--no-review'), onEvent: log });
  console.log(JSON.stringify({ film: result.film, duration: result.duration, scenes: result.scenes.map(s => ({ id: s.id, status: s.status, rounds: s.rounds, scores: s.review?.scores, failing: s.failing })) }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? `${error.name}: ${error.message}` : String(error)); process.exit(1); });
