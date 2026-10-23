/**
 * Topic → film. Resumable: every stage writes its artifact into the run directory and is skipped when the
 * artifact exists (plan.json, scenes/<id>/accepted.js, renders/<id>-<hash>.mp4, film.mp4).
 *
 *   const result = await makeFilm({ topic: 'How a transistor switches', seconds: 40 }, { out: 'films/transistor' });
 */
import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { authorScene, passing } from './author.ts';
import type { Candidate } from './author.ts';
import { compareKeys, findingsText, reviewKey, reviewPasses, reviewScene } from './critic.ts';
import type { Review } from './critic.ts';
import { PiLlm } from './llm.ts';
import type { Llm } from './llm.ts';
import { validatePlan } from './plan.ts';
import type { FilmPlan, ScenePlan } from './plan.ts';
import { planFilm } from './planner.ts';
import type { FilmRequest } from './planner.ts';
import { defaultLibrary, listLibrary, registryFor, catalog } from './assets.ts';
import type { AssetLibrary } from './assets.ts';
import { Workbench, hash } from './workbench.ts';

const run = promisify(execFile);
export type FilmEvent = { type: string; [k: string]: unknown };
export interface FilmOptions {
  out: string; llm?: Llm; library?: AssetLibrary; size?: [number, number]; fps?: number;
  repairRounds?: number; review?: boolean; ffmpeg?: string; signal?: AbortSignal; onEvent?: (e: FilmEvent) => void;
  /** Opening title card from the plan (default on). */
  title?: boolean;
}
export interface SceneOutcome {
  id: string; status: 'accepted' | 'best-effort' | 'failed'; candidate?: string; review?: Review; failing: number[];
  disputes: { index: number; reason: string }[]; rounds: number;
  /** Evaluation contract the evidence was produced under (scene plan, engine, director); a mismatch re-validates. */
  contract?: string;
}
export interface FilmResult { dir: string; plan: FilmPlan; scenes: SceneOutcome[]; film?: string; duration?: number; draft: boolean }

const exists = (p: string) => stat(p).then(() => true, () => false);
const readJson = async <T>(p: string): Promise<T | undefined> => (await exists(p)) ? JSON.parse(await readFile(p, 'utf8')) as T : undefined;

export async function makeFilm(request: FilmRequest, options: FilmOptions): Promise<FilmResult> {
  const dir = resolve(options.out), llm = options.llm ?? new PiLlm(), library = options.library ?? defaultLibrary();
  const emit = (e: FilmEvent) => options.onEvent?.(e);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'request.json'), JSON.stringify(request, null, 2));
  const planPath = join(dir, 'plan.json');
  const saved = await readJson<unknown>(planPath);
  const plan = saved ? validatePlan(saved, { minScenes: 1, maxScenes: 8, maxSeconds: 1e4 }) : await planFilm({ llm, request, library, path: planPath, signal: options.signal, onEvent: emit });
  emit({ type: 'plan', title: plan.title, scenes: plan.scenes.map(s => `${s.id} (${s.kit}, ${s.duration}s)`) });

  const structures = await listLibrary(library);
  const needed = new Set(plan.scenes.flatMap(s => s.structures?.map(x => x.id) ?? []));
  const modelAssets = needed.size ? await registryFor(structures.filter(s => needed.has(s.id)).map(s => s.path)) : undefined;
  const bench = new Workbench(modelAssets);
  const outcomes: SceneOutcome[] = [];
  try {
    let previous: { scene: ScenePlan; source: string } | undefined;
    for (const scene of plan.scenes) {
      const sceneDir = join(dir, 'scenes', scene.id);
      const done = await readJson<SceneOutcome>(join(sceneDir, 'outcome.json'));
      const contract = await evaluationContract(scene);
      if (done && await exists(join(sceneDir, 'accepted.js'))) {
        const source = await readFile(join(sceneDir, 'accepted.js'), 'utf8');
        if (done.contract === contract && done.candidate === hash(source)) {
          outcomes.push(done); previous = { scene, source };
          emit({ type: 'scene-reused', scene: scene.id, status: done.status }); continue;
        }
        emit({ type: 'scene-stale', scene: scene.id, reason: done.contract !== contract ? 'plan, engine or director changed' : 'accepted source changed' });
      }
      const sceneStructures = scene.structures?.length ? catalog(structures.filter(s => scene.structures!.some(x => x.id === s.id)), 60) : undefined;
      const outcome = await produceScene({ llm, bench, plan, scene, dir: sceneDir, previous, structures: sceneStructures, rounds: options.repairRounds ?? 2, review: options.review ?? true, signal: options.signal, emit, contract });
      outcomes.push(outcome.outcome);
      if (outcome.source) previous = { scene, source: outcome.source };
    }
    const usable = plan.scenes.map((s, i) => ({ scene: s, outcome: outcomes[i] })).filter(x => x.outcome.status !== 'failed');
    const draft = outcomes.some(o => o.status !== 'accepted');
    let film: string | undefined, duration: number | undefined;
    if (usable.length) {
      const [width, height] = options.size ?? [1920, 1080], fps = options.fps ?? 30;
      const clips: { path: string; duration: number; transition: 'fade' | 'cut' }[] = [];
      if (options.title !== false) {
        const source = titleCard(plan), compiled = await bench.compile(source);
        if (compiled.ok) {
          const path = join(dir, 'renders', `title-${hash(source)}-${width}x${height}@${fps}.mp4`);
          if (!await exists(path)) await bench.render(source, path, { width, height, fps, ffmpeg: options.ffmpeg ?? process.env.FFMPEG });
          clips.push({ path, duration: compiled.duration!, transition: 'cut' });
          if (usable[0]) usable[0] = { ...usable[0], scene: { ...usable[0].scene, transition: 'fade' } };
        } else emit({ type: 'title-skipped', reason: compiled.error });
      }
      for (const { scene } of usable) {
        const source = await readFile(join(dir, 'scenes', scene.id, 'accepted.js'), 'utf8');
        const path = join(dir, 'renders', `${scene.id}-${hash(source + await evaluationContract(scene))}-${width}x${height}@${fps}.mp4`);
        if (!await exists(path)) {
          emit({ type: 'render', scene: scene.id });
          await bench.render(source, path, { width, height, fps, ffmpeg: options.ffmpeg ?? process.env.FFMPEG, onProgress: (i, n) => { if (i % (fps * 5) === 0) emit({ type: 'render-progress', scene: scene.id, done: i, total: n }); } });
        }
        clips.push({ path, duration: (await bench.compile(source)).duration!, transition: scene.transition });
      }
      // Only a film whose every scene is accepted is the film; anything else is an explicitly labelled draft.
      film = join(dir, draft ? 'film.draft.mp4' : 'film.mp4');
      duration = await assemble(clips, film, options.ffmpeg ?? process.env.FFMPEG ?? 'ffmpeg');
      emit({ type: 'film', path: film, duration, draft });
    }
    const result: FilmResult = { dir, plan, scenes: outcomes, film, duration, draft };
    await writeFile(join(dir, 'report.json'), JSON.stringify({ ...result, plan: undefined, model: llm.label, finished: new Date().toISOString() }, null, 2));
    return result;
  } finally { await bench.dispose(); }
}

async function produceScene(input: { llm: Llm; bench: Workbench; plan: FilmPlan; scene: ScenePlan; dir: string; previous?: { scene: ScenePlan; source: string }; structures?: string; rounds: number; review: boolean; signal?: AbortSignal; emit: (e: FilmEvent) => void; contract: string }): Promise<{ outcome: SceneOutcome; source?: string }> {
  const { scene, dir, emit } = input;
  /** `valid`: compiles, creates every entity, hits the duration, every undisputed assertion passes. */
  type Attempt = { candidate: Candidate; review?: Review; disputes: { index: number; reason: string }[]; valid: boolean };
  /** Accepted = valid, and either reviewed and passed (disputes upheld by the reviewer) or — without review — no disputes at all. */
  const accepted = (a: Attempt) => a.valid && (input.review ? Boolean(a.review && reviewPasses(a.review, a.disputes)) : !a.disputes.length);
  const unresolved = (a: Attempt) => (a.candidate.checks ?? []).filter(r => r.status !== 'pass').length;
  /** Lexicographic: accepted, valid, fewer unresolved assertions (disputed ones included), review key, later round. */
  const key = (a: Attempt, i: number) => [Number(accepted(a)), Number(a.valid), -unresolved(a), ...reviewKey(a.review), i];
  const attempts: Attempt[] = [];
  let repair: { source: string; findings: string } | undefined;
  for (let round = 0; round <= input.rounds; round++) {
    emit({ type: 'author', scene: scene.id, round });
    const authored = await authorScene({ llm: input.llm, bench: input.bench, plan: input.plan, scene, dir: join(dir, `round${round}`), structures: input.structures, previous: input.previous, repair, signal: input.signal, onEvent: emit });
    const candidate = authored.accepted ?? authored.best;
    if (!candidate?.compiled?.ok) { emit({ type: 'author-failed', scene: scene.id, round }); if (!attempts.length && round === input.rounds) break; continue; }
    const valid = Boolean(authored.accepted) || passing(candidate, new Set(authored.disputes.map(d => d.index)));
    const attempt: Attempt = { candidate, disputes: authored.disputes, valid };
    attempts.push(attempt);
    if (!input.review) { if (accepted(attempt)) break; repair = { source: candidate.source, findings: 'The candidate does not pass the host checks without disputes; make every assertion pass.' }; continue; }
    emit({ type: 'review', scene: scene.id, round });
    try {
      attempt.review = await reviewScene({ llm: input.llm, bench: input.bench, plan: input.plan, scene, source: candidate.source, checks: candidate.checks ?? [], disputes: authored.disputes, dir, round, signal: input.signal, previous: input.previous });
    } catch (error) { emit({ type: 'review-failed', scene: scene.id, round, message: (error as Error).message }); }
    emit({ type: 'reviewed', scene: scene.id, round, verdict: attempt.review?.verdict, scores: attempt.review?.scores });
    if (accepted(attempt)) break;
    const failing = (candidate.checks ?? []).filter(r => r.status !== 'pass' && !authored.disputes.some(d => d.index === r.index));
    repair = { source: candidate.source, findings: [attempt.review ? findingsText(attempt.review) : '', failing.length ? `Failing host assertions:\n${failing.map(r => `- #${r.index} ${r.kind}: ${r.detail}`).join('\n')}` : ''].filter(Boolean).join('\n\n') };
  }
  const ranked = attempts.map((a, i) => ({ a, k: key(a, i) })).sort((x, y) => compareKeys(y.k, x.k));
  const best = ranked[0]?.a;
  const outcome: SceneOutcome = best
    ? { id: scene.id, status: accepted(best) ? 'accepted' : 'best-effort', candidate: best.candidate.hash, review: best.review,
        failing: (best.candidate.checks ?? []).filter(r => r.status !== 'pass').map(r => r.index), disputes: best.disputes, rounds: attempts.length, contract: input.contract }
    : { id: scene.id, status: 'failed', failing: [], disputes: [], rounds: attempts.length, contract: input.contract };
  if (best) await writeFile(join(dir, 'accepted.js'), best.candidate.source);
  await writeFile(join(dir, 'outcome.json'), JSON.stringify(outcome, null, 2));
  emit({ type: 'scene', scene: scene.id, status: outcome.status });
  return { outcome, source: best?.candidate.source };
}

/** Identifies what scene evidence depends on: the scene plan, the engine build and the director code. */
let engineHash: Promise<string> | undefined;
export async function evaluationContract(scene: ScenePlan): Promise<string> {
  engineHash ??= (async () => {
    const files = ['../../shared/animlib/dist/compiler.js', '../../shared/animlib/dist/runtime.js', '../../shared/animlib/dist/timeline.js', '../../shared/animlib/dist/molecular/stage.js', '../../shared/animlib/dist/molecular/rope.js', './assertions.ts', './workbench.ts', './author.ts', './critic.ts'];
    const parts = await Promise.all(files.map(f => readFile(new URL(f, import.meta.url), 'utf8').catch(() => f)));
    return hash(parts.join('\0'));
  })();
  return hash(`${await engineHash}\0${JSON.stringify(scene)}`);
}

/** Host-made opening title: the film title, and the question if it fits on one line. */
export function titleCard(plan: FilmPlan): string {
  const question = plan.question.length <= 72 ? plan.question : '';
  return `export default scene({ mode: '2d' }, s => {
  const title = s.text('title', { text: ${JSON.stringify(plan.title)}, space: 'screen', position: [0, ${question ? 30 : 0}], fontSize: 54 });
  ${question ? `const question = s.text('question', { text: ${JSON.stringify(question)}, space: 'screen', position: [0, -40], fontSize: 26, fill: Color.GREY_B });` : ''}
  s.play([title.fadeIn()${question ? ', question.fadeIn()' : ''}], { duration: 0.8 });
  s.wait(2.2);
  s.play([title.fadeOut()${question ? ', question.fadeOut()' : ''}], { duration: 0.6 });
});`;
}

/** Joins clips with ffmpeg xfade: 'fade' = 0.6 s crossfade, 'cut' = one-frame transition. */
export async function assemble(clips: { path: string; duration: number; transition: 'fade' | 'cut' }[], out: string, ffmpeg: string): Promise<number> {
  if (clips.length === 1) { await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', clips[0].path, '-c', 'copy', out]); return clips[0].duration; }
  let chain = '', label = '0:v', t = clips[0].duration;
  for (let i = 1; i < clips.length; i++) {
    const d = clips[i].transition === 'fade' ? 0.6 : 1 / 30;
    chain += `[${label}][${i}:v]xfade=transition=fade:duration=${d.toFixed(4)}:offset=${(t - d).toFixed(4)}[v${i}];`;
    label = `v${i}`; t += clips[i].duration - d;
  }
  await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...clips.flatMap(c => ['-i', c.path]), '-filter_complex', chain.replace(/;$/, ''), '-map', `[${label}]`,
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { maxBuffer: 16 << 20 });
  return t;
}
