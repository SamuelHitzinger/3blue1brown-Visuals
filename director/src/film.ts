/**
 * Topic → film. Resumable: every stage writes its artifact into the run directory and is skipped when the
 * artifact exists (plan.json, scenes/<id>/accepted.js, renders/<id>-<hash>.mp4, film.mp4).
 *
 *   const result = await makeFilm({ topic: 'How a transistor switches', seconds: 40 }, { out: 'films/transistor' });
 */
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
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

const exists = (p: string) => stat(p).then(s => s.size > 0, () => false);
/** Earlier exports are kept but renamed out of the current names. */
async function supersede(dir: string, names: string[]): Promise<{ from: string; to: string }[]> {
  const moved: { from: string; to: string }[] = [];
  for (const name of names) if (await exists(join(dir, name))) { const to = `${name.replace(/\.mp4$/, '')}.superseded-${Date.now()}.mp4`; await rename(join(dir, name), join(dir, to)); moved.push({ from: name, to }); }
  return moved;
}
/** Write to a temporary file and rename: a crash never leaves a half-written artifact under its final name. */
async function atomicWrite(path: string, data: string | Uint8Array) {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, path);
}
/** Produce `path` through a temporary file that is renamed only after `make` succeeds. */
async function atomically<T>(path: string, make: (tmp: string) => Promise<T>): Promise<T> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = path.replace(/(\.[a-z0-9]+)$/i, `.partial-${process.pid}$1`);
  const result = await make(tmp);
  if (!await exists(tmp)) throw new Error(`${tmp} was not produced`);
  await rename(tmp, path);
  return result;
}
const readJson = async <T>(p: string): Promise<T | undefined> => (await exists(p)) ? JSON.parse(await readFile(p, 'utf8')) as T : undefined;

/**
 * One film run is one revision. Before any work, earlier exports are moved aside and the manifest says `running`
 * (pointing at the previous revision and its renamed media); the run then publishes `accepted`, `draft` or
 * `failed` — or, if it throws, `failed` / `interrupted` with the error. A previous film is never left looking current.
 */
export async function makeFilm(request: FilmRequest, options: FilmOptions): Promise<FilmResult> {
  const dir = resolve(options.out), manifestPath = join(dir, 'manifest.json'), started = new Date().toISOString();
  await mkdir(dir, { recursive: true });
  const prior = await readJson<{ media?: { file?: string } } & Record<string, unknown>>(manifestPath);
  const moved = await supersede(dir, ['film.mp4', 'film.draft.mp4']);
  const previous = prior ? { ...prior, ...(prior.media ? { media: { ...prior.media, file: moved.find(m => m.from === prior.media!.file)?.to ?? prior.media.file } } : {}) } : undefined;
  await atomicWrite(manifestPath, JSON.stringify({ status: 'running', started, previous }, null, 2));
  try {
    return await produceFilm(request, options, { started, previous });
  } catch (error) {
    const aborted = options.signal?.aborted || (error as Error)?.name === 'AbortError';
    await atomicWrite(manifestPath, JSON.stringify({ status: aborted ? 'interrupted' : 'failed', error: String((error as Error)?.message ?? error), started, ended: new Date().toISOString(), previous }, null, 2));
    throw error;
  }
}
async function produceFilm(request: FilmRequest, options: FilmOptions, revision: { started: string; previous?: unknown }): Promise<FilmResult> {
  const dir = resolve(options.out), llm = options.llm ?? new PiLlm(), library = options.library ?? defaultLibrary();
  const run = newRunIdentity(); // engine, director and asset identity read afresh for this run only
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
    const policy = { review: options.review ?? true, repairRounds: options.repairRounds ?? 2 };
    const contracts: string[] = [];
    for (const planned of plan.scenes) {
      // Host template assertions: every planned camera cut inside a scene must preserve the system's state.
      const cuts = planned.shots.filter(s => s.start > 0.05 && s.start < planned.duration - 0.05);
      const scene: ScenePlan = { ...planned, assertions: [...planned.assertions,
        { kind: 'legible' as const, during: [0, planned.duration] as [number, number], why: 'host: every label is readable at delivery size' },
        ...cuts.map(s => ({ kind: 'cutHolds' as const, ids: planned.entities.map(e => e.id), during: [s.start, s.start] as [number, number], why: `host: state is preserved across the cut at ${s.start} s` }))] };
      const sceneDir = join(dir, 'scenes', scene.id);
      const done = await readJson<SceneOutcome>(join(sceneDir, 'outcome.json'));
      const contract = await evaluationContract(scene, { plan, previous: previous?.source, assets: structures.filter(s => scene.structures?.some(x => x.id === s.id)).map(s => s.path), policy, run });
      contracts.push(contract);
      if (done && await exists(join(sceneDir, 'accepted.js'))) {
        const source = await readFile(join(sceneDir, 'accepted.js'), 'utf8');
        // Reuse only evidence produced under this exact contract, and re-check the acceptance rule it claims.
        const gateHolds = done.status !== 'accepted' || !policy.review || Boolean(done.review && reviewPasses(done.review, done.disputes));
        if (done.contract === contract && done.candidate === hash(source) && gateHolds) {
          outcomes.push(done); previous = { scene, source };
          emit({ type: 'scene-reused', scene: scene.id, status: done.status }); continue;
        }
        emit({ type: 'scene-stale', scene: scene.id, reason: done.contract !== contract ? 'plan, predecessor, assets, policy, engine or director changed' : !gateHolds ? 'stored outcome does not satisfy the current gate' : 'accepted source changed' });
      }
      const sceneStructures = scene.structures?.length ? catalog(structures.filter(s => scene.structures!.some(x => x.id === s.id)), 60) : undefined;
      const outcome = await produceScene({ llm, bench, plan, scene, dir: sceneDir, previous, structures: sceneStructures, rounds: policy.repairRounds, review: policy.review, signal: options.signal, emit, contract });
      outcomes.push(outcome.outcome);
      if (outcome.source) previous = { scene, source: outcome.source };
    }
    const usable = plan.scenes.map((s, i) => ({ scene: s, outcome: outcomes[i], index: i })).filter(x => x.outcome.status !== 'failed');
    const draft = outcomes.some(o => o.status !== 'accepted');
    let film: string | undefined, duration: number | undefined;
    if (usable.length) {
      const [width, height] = options.size ?? [1920, 1080], fps = options.fps ?? 30;
      const clips: { path: string; duration: number; transition: 'fade' | 'cut' }[] = [];
      if (options.title !== false) {
        const source = titleCard(plan), compiled = await bench.compile(source);
        if (compiled.ok) {
          const path = join(dir, 'renders', `title-${hash(`${source}\0${await engineIdentity(run)}`)}-${width}x${height}@${fps}.mp4`);
          if (!await exists(path)) await atomically(path, tmp => bench.render(source, tmp, { width, height, fps, ffmpeg: options.ffmpeg ?? process.env.FFMPEG }));
          clips.push({ path, duration: compiled.duration!, transition: 'cut' });
          if (usable[0]) usable[0] = { ...usable[0], scene: { ...usable[0].scene, transition: 'fade' } };
        } else emit({ type: 'title-skipped', reason: compiled.error });
      }
      for (const { scene, index } of usable) {
        const source = await readFile(join(dir, 'scenes', scene.id, 'accepted.js'), 'utf8');
        const path = join(dir, 'renders', `${scene.id}-${hash(`${source}\0${contracts[index]}`)}-${width}x${height}@${fps}.mp4`);
        if (!await exists(path)) {
          emit({ type: 'render', scene: scene.id });
          await atomically(path, tmp => bench.render(source, tmp, { width, height, fps, ffmpeg: options.ffmpeg ?? process.env.FFMPEG, onProgress: (i, n) => { if (i % (fps * 5) === 0) emit({ type: 'render-progress', scene: scene.id, done: i, total: n }); } }));
        }
        clips.push({ path, duration: (await bench.compile(source)).duration!, transition: scene.transition });
      }
      // Only a film whose every scene is accepted is the film; anything else is an explicitly labelled draft.
      film = join(dir, draft ? 'film.draft.mp4' : 'film.mp4');
      const target = film;
      duration = await atomically(target, tmp => assemble(clips, tmp, options.ffmpeg ?? process.env.FFMPEG ?? 'ffmpeg'));
      emit({ type: 'film', path: film, duration, draft });
    }
    const result: FilmResult = { dir, plan, scenes: outcomes, film, duration, draft };
    // The current revision, in one file: what the export is, what it was made from, and how it was judged.
    const media = film ? await readFile(film).then(b => ({ file: film!.split(/[\\/]/).pop(), sha256: createHash('sha256').update(b).digest('hex'), bytes: b.length })) : undefined;
    await atomicWrite(join(dir, 'manifest.json'), JSON.stringify({ status: !film ? 'failed' : draft ? 'draft' : 'accepted', media, duration, size: options.size ?? [1920, 1080], fps: options.fps ?? 30,
      engine: await engineIdentity(run), policy, scenes: outcomes.map((o, i) => ({ id: o.id, status: o.status, candidate: o.candidate, contract: contracts[i] })), model: llm.label, started: revision.started, written: new Date().toISOString(), previous: revision.previous }, null, 2));
    await atomicWrite(join(dir, 'report.json'), JSON.stringify({ ...result, plan: undefined, model: llm.label, policy, contracts, finished: new Date().toISOString() }, null, 2));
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
  if (best) await atomicWrite(join(dir, 'accepted.js'), best.candidate.source);
  await atomicWrite(join(dir, 'outcome.json'), JSON.stringify(outcome, null, 2));
  emit({ type: 'scene', scene: scene.id, status: outcome.status });
  return { outcome, source: best?.candidate.source };
}

/** Hash of every file under the given directories (sorted, recursive): the engine build and the director. */
async function treeHash(dirs: URL[]): Promise<string> {
  const files: string[] = [];
  const walk = async (d: string) => { for (const e of await readdir(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'out') await walk(p); } else files.push(p); } };
  for (const d of dirs) await walk(resolve(new URL(d).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
  files.sort();
  const parts: string[] = [];
  for (const f of files) parts.push(`${f.replace(/\\/g, '/').split('/3yellow3white/').pop()}\0${hash(await readFile(f, 'latin1'))}`);
  return hash(parts.join('\n'));
}
/** Identity inputs read once per film run (never across runs): engine/director tree and asset bytes by path. */
export interface RunIdentity { engine?: Promise<string>; assets: Map<string, Promise<string>> }
export const newRunIdentity = (): RunIdentity => ({ assets: new Map() });
/** Engine build + director code identity (computed once per run). */
export function engineIdentity(run: RunIdentity = newRunIdentity()): Promise<string> {
  return run.engine ??= treeHash([new URL('../../shared/animlib/dist/', import.meta.url), new URL('../../shared/animlib/tools/', import.meta.url), new URL('./', import.meta.url), new URL('../prompts/', import.meta.url), new URL('../exemplars/', import.meta.url)]);
}
/**
 * Identifies everything scene evidence depends on: the scene plan, the film-level claims, the predecessor
 * scene's accepted source, the bytes of the structures it uses, the acceptance policy, and the engine build
 * plus director code and prompts. Any change re-validates the scene; renders are keyed by it too.
 */
export async function evaluationContract(scene: ScenePlan, context: { plan: FilmPlan; previous?: string; assets: string[]; policy: { review: boolean; repairRounds: number }; run?: RunIdentity }): Promise<string> {
  // Asset bytes are hashed once per run (content, not size or timestamps); a later run re-reads them.
  const run = context.run ?? newRunIdentity();
  const assets = await Promise.all([...context.assets].sort().map(p => { let h = run.assets.get(p); if (!h) { h = readFile(p).then(b => hash(b.toString('latin1'))); run.assets.set(p, h); } return h; }));
  const film = { title: context.plan.title, question: context.plan.question, answer: context.plan.answer, claims: context.plan.claims };
  return hash(JSON.stringify({ engine: await engineIdentity(run), scene, film, previous: context.previous ? hash(context.previous) : null, assets, policy: context.policy }));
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
