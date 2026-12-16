/**
 * Topic → film, one pipeline for every field:
 *
 *   plan (script beats + visual plan) → editorial gate (≤ 3 revisions, fails closed, before anything is spent)
 *   → narration (voice: ElevenLabs, cached per beat; captions: reading clock; none: numeric times)
 *   → resolve beat anchors to seconds → per scene: author ⇄ host checks → critic → ≤ 2 repairs
 *   → render → frame-accurate assembly (dip fades in silence, one audio track, subtitles from the same edit list).
 *
 * Resumable: every stage writes its artifact into the run directory and is reused when it is still valid
 * (plan.json, audio/<scene>.json, scenes/<id>/accepted.js + outcome.json under an evaluation contract,
 * renders/<id>-<hash>.mp4); the film itself is re-assembled every run.
 *
 *   const result = await makeFilm({ topic: 'Why the derivative of sin is cos', seconds: 75, narration: 'voice' }, { out: 'films/sin' });
 */
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { authorScene, passing } from './author.ts';
import type { Candidate } from './author.ts';
import { compareKeys, findingsText, reviewKey, reviewPasses, reviewScene } from './critic.ts';
import type { Review } from './critic.ts';
import { editDraft, editPasses, editText } from './editorial.ts';
import type { Edit } from './editorial.ts';
import { PiLlm } from './llm.ts';
import type { Llm } from './llm.ts';
import { lookFor, resolveScene, validateDraft } from './plan.ts';
import type { FilmDraft, FilmPlan, NarrationMode, ScenePlan, SceneDraft } from './plan.ts';
import { narrationOf, planFilm } from './planner.ts';
import type { FilmRequest } from './planner.ts';
import { defaultLibrary, listLibrary, registryFor, catalog } from './assets.ts';
import type { AssetLibrary } from './assets.ts';
import { Workbench, hash } from './workbench.ts';
import { SceneBench } from './scene-bench.ts';
import { CAPTION_BAND, LEAD_IN, tailAfter, withNarration } from './timing.ts';
import type { BeatTiming } from './timing.ts';
import { narrateScene, srt } from './narration/index.ts';
import { settingsFromEnv } from './narration/env.ts';
import { speechText } from './narration/pronunciation.ts';
import type { Cue } from './narration/index.ts';

const run = promisify(execFile);
export type FilmEvent = { type: string; [k: string]: unknown };
export interface FilmOptions {
  out: string; llm?: Llm; library?: AssetLibrary; size?: [number, number]; fps?: number;
  repairRounds?: number; review?: boolean; ffmpeg?: string; signal?: AbortSignal; onEvent?: (e: FilmEvent) => void;
  /** Opening title card from the plan (default on). */
  title?: boolean;
  /** Editorial review of the plan before narration and animation (default on; at most REVISIONS revisions; fails closed). */
  editorial?: boolean;
  /** Stop after the approved plan, or after the narration is timed. */
  until?: 'plan' | 'audio';
  /** Narration chunk cache shared by all films (default ~/.cache/film-narration). */
  narrationCache?: string;
  /** Environment for narration credentials (default process.env). */
  env?: Record<string, string | undefined>;
}
export interface SceneOutcome {
  id: string; status: 'accepted' | 'best-effort' | 'failed'; candidate?: string; review?: Review; failing: number[];
  disputes: { index: number; reason: string }[]; rounds: number;
  /** Evaluation contract the evidence was produced under (scene plan, engine, director); a mismatch re-validates. */
  contract?: string;
}
export interface FilmResult { dir: string; script: FilmDraft; plan?: FilmPlan; scenes: SceneOutcome[]; film?: string; subtitles?: string; duration?: number; draft: boolean }

/** Dip-through-background fade at a 'fade' boundary (each side), inside the scene's silent lead-in / tail. */
export const DIP = 0.35;
const BACKGROUND = { schematic: '0x0D1117', cinematic: '0x050B16' } as const;
const exists = (p: string) => stat(p).then(s => s.size > 0, () => false);
/** Earlier exports are kept but renamed out of the current names. */
async function supersede(dir: string, names: string[]): Promise<{ from: string; to: string }[]> {
  const moved: { from: string; to: string }[] = [];
  const stamp = Date.now();
  for (const name of names) if (await exists(join(dir, name))) { const to = name.replace(/(\.[a-z0-9]+)$/i, `.superseded-${stamp}$1`); await rename(join(dir, name), join(dir, to)); moved.push({ from: name, to }); }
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
const EXPORTS = ['film.mp4', 'film.draft.mp4', 'film.srt', 'film.draft.srt'];

/**
 * One film run is one revision. Before any work, earlier exports are moved aside and the manifest says `running`
 * (pointing at the previous revision and its renamed media); the run then publishes `accepted`, `draft` or
 * `failed` — or, if it throws, `failed` / `interrupted` with the error. A previous film is never left looking current.
 */
export async function makeFilm(request: FilmRequest, options: FilmOptions): Promise<FilmResult> {
  const dir = resolve(options.out), manifestPath = join(dir, 'manifest.json'), started = new Date().toISOString();
  await mkdir(dir, { recursive: true });
  const prior = await readJson<{ media?: { file?: string; subtitles?: string } } & Record<string, unknown>>(manifestPath);
  const moved = options.until ? [] : await supersede(dir, EXPORTS);
  const renamed = (f?: string) => f && (moved.find(m => m.from === f)?.to ?? f);
  const previous = prior ? { ...prior, ...(prior.media ? { media: { ...prior.media, file: renamed(prior.media.file), ...(prior.media.subtitles ? { subtitles: renamed(prior.media.subtitles) } : {}) } } : {}) } : undefined;
  if (!options.until) await atomicWrite(manifestPath, JSON.stringify({ status: 'running', started, previous }, null, 2));
  try {
    return await produceFilm(request, options, { started, previous });
  } catch (error) {
    const aborted = options.signal?.aborted || (error as Error)?.name === 'AbortError';
    if (!options.until) await atomicWrite(manifestPath, JSON.stringify({ status: aborted ? 'interrupted' : 'failed', error: String((error as Error)?.message ?? error), started, ended: new Date().toISOString(), previous }, null, 2));
    throw error;
  }
}

/** Planner revisions the editor may ask for before the run stops (the editor reviews up to REVISIONS + 1 drafts). */
export const REVISIONS = 3;
/** What a run directory's plan was made for: a different request never reuses it. */
const requestKey = (r: FilmRequest) => hash(JSON.stringify({ topic: r.topic, seconds: r.seconds, audience: r.audience ?? null, notes: r.notes ?? null, narration: narrationOf(r) }));

/**
 * Plan, then the editorial gate, which fails closed: the editor must approve the exact draft that is used (no major
 * notes); the planner revises against its notes up to REVISIONS times. An editor error or a draft still not approved
 * stops the run before anything is spent. The approval is recorded with the draft's hash and re-checked on resume.
 */
async function approvedScript(request: FilmRequest, options: FilmOptions, ctx: { dir: string; llm: Llm; library: AssetLibrary; emit: (e: FilmEvent) => void }): Promise<FilmDraft> {
  const planPath = join(ctx.dir, 'plan.json'), approvalPath = join(ctx.dir, 'editorial', 'approval.json'), narration = narrationOf(request);
  const editorial = options.editorial !== false;
  const saved = await exists(planPath) ? await readFile(planPath, 'utf8') : undefined;
  if (saved) {
    const approval = await readJson<{ request?: string; draft?: string; editorial?: boolean }>(approvalPath);
    if (approval?.request !== requestKey(request))
      throw new Error(`${ctx.dir} holds a plan for a different request (or one from before requests were recorded). Use a new --out directory, or delete plan.json and editorial/ to plan again.`);
    if (approval.draft !== hash(saved)) throw new Error(`${planPath} changed after it was approved. Delete it (and editorial/) to plan again.`);
    if (editorial && approval.editorial === false) throw new Error(`${planPath} was made with --no-editorial; pass --no-editorial again, or delete it to plan with the editorial review.`);
    return validateDraft(JSON.parse(saved), narration, { minScenes: 1, maxScenes: 8, maxSeconds: 1e4 });
  }
  let draft = await planFilm({ llm: ctx.llm, request, library: ctx.library, signal: options.signal, onEvent: ctx.emit });
  if (editorial) {
    let last: Edit | undefined;
    for (let revision = 0; ; revision++) {
      await atomicWrite(join(ctx.dir, 'editorial', `draft${revision}.json`), JSON.stringify(draft, null, 2));
      let edit: Edit;
      try { edit = await editDraft({ llm: ctx.llm, draft, seconds: request.seconds, previous: last, signal: options.signal }); }
      catch (error) { throw new Error(`Editorial review failed (${(error as Error).message}); nothing was narrated or animated. Run again, or pass --no-editorial to skip the review.`, { cause: error }); }
      await atomicWrite(join(ctx.dir, 'editorial', `edit${revision}.json`), JSON.stringify(edit, null, 2));
      const majors = edit.notes.filter(n => n.severity === 'major');
      ctx.emit({ type: 'edit', revision, verdict: edit.verdict, majors: majors.length, minors: edit.notes.length - majors.length });
      if (editPasses(edit)) break;
      last = edit;
      if (revision >= REVISIONS)
        throw new Error(`The editor did not approve the plan after ${REVISIONS} revisions (${majors.length} major note${majors.length === 1 ? '' : 's'}: ${majors.map(n => `${n.scene}: ${n.problem}`).join('; ').slice(0, 400) || edit.summary}). See ${join(ctx.dir, 'editorial')}; refine the topic or notes and run again.`);
      draft = await planFilm({ llm: ctx.llm, request, library: ctx.library, revise: { draft, notes: editText(edit) }, signal: options.signal, onEvent: ctx.emit });
    }
  }
  const text = JSON.stringify(draft, null, 2);
  await atomicWrite(approvalPath, JSON.stringify({ request: requestKey(request), draft: hash(text), editorial, approved: new Date().toISOString() }, null, 2));
  await atomicWrite(planPath, text);
  return draft;
}

/** Voice identity for the narration fingerprint, or undefined when no voice is configured (captions need none). */
function voiceIdentity(env: Record<string, string | undefined>): string | undefined {
  try { const { settings } = settingsFromEnv(env); return hash(JSON.stringify({ voiceId: settings.voiceId, modelId: settings.modelId, voice: settings.voiceSettings })); } catch { return undefined; }
}

/**
 * Per-scene narration timing (and audio). A scene's audio/<id>.json (+ .wav) from an earlier run is reused when its
 * script fingerprint matches and — if a voice is configured now — the voice matches too; otherwise voice chunks come
 * from the shared cache, and only new text is synthesised.
 */
async function timeNarration(script: FilmDraft, options: FilmOptions, ctx: { dir: string; emit: (e: FilmEvent) => void }): Promise<{ beats: BeatTiming[]; duration: number; wav?: string; cues: Cue[] }[]> {
  type Saved = { script?: string; voice?: string; mode: string; duration: number; wav?: string; beats: BeatTiming[]; captions: Cue[] };
  const mode = script.narration, out: { beats: BeatTiming[]; duration: number; wav?: string; cues: Cue[] }[] = [];
  const env = options.env ?? process.env, voice = mode === 'voice' ? voiceIdentity(env) : undefined;
  for (const [i, s] of script.scenes.entries()) {
    if (mode === 'none') { out.push({ beats: [], duration: s.duration!, cues: [] }); continue; }
    const prev = script.scenes[i - 1]?.beats.at(-1)?.say, next = script.scenes[i + 1]?.beats[0]?.say;
    const input = { sceneId: s.id, beats: s.beats.map(b => ({ id: b.id, say: b.say, pauseAfter: b.pauseAfter })), leadIn: LEAD_IN, tail: tailAfter(s.beats), mode };
    // Version 3: the scene tail overlaps the last pause. A respelled beat (see speechText) changes what is said.
    const texts = [...s.beats.map(b => b.say), prev, next].map(t => t?.trim());
    const said = mode === 'voice' && texts.some(t => t && speechText(t) !== t) ? texts.map(t => t && speechText(t)) : undefined;
    const fingerprint = hash(JSON.stringify({ ...input, focus: s.beats.map(b => b.focus ?? null), prev: prev ?? null, next: next ?? null, said, version: 3 }));
    const jsonPath = join(ctx.dir, 'audio', `${s.id}.json`), saved = await readJson<Saved>(jsonPath);
    if (saved?.script === fingerprint && saved.mode === mode && (mode !== 'voice' || (saved.wav && await exists(join(ctx.dir, 'audio', saved.wav)) && (!voice || saved.voice === voice)))) {
      const wav = saved.wav ? join(ctx.dir, 'audio', saved.wav) : undefined;
      ctx.emit({ type: 'narration-reused', scene: s.id, mode, duration: +saved.duration.toFixed(2) });
      out.push({ beats: saved.beats, duration: saved.duration, wav, cues: saved.captions }); continue;
    }
    const audio = await narrateScene({ ...input, previousText: prev, nextText: next, cacheDir: options.narrationCache ?? process.env.FILM_NARRATION_CACHE ?? join(homedir(), '.cache', 'film-narration'),
      outDir: join(ctx.dir, 'audio'), signal: options.signal, env });
    // A beat starts when its first word does (the provider's leading silence is not part of it); it ends where the next begins.
    const beats: BeatTiming[] = audio.beats.map(b => { const d = s.beats.find(x => x.id === b.id)!; return { id: b.id, say: d.say, focus: d.focus, start: Math.min(b.words[0]?.start ?? b.start, b.speechEnd), speechEnd: b.speechEnd, end: b.end, words: b.words }; });
    await atomicWrite(jsonPath, JSON.stringify({ script: fingerprint, voice: mode === 'voice' ? voice : undefined, mode: audio.mode, duration: audio.duration, wav: audio.wav ? basename(audio.wav) : undefined, beats, captions: audio.captions } satisfies Saved, null, 2));
    ctx.emit({ type: 'narration', scene: s.id, mode, duration: +audio.duration.toFixed(2), beats: beats.length });
    out.push({ beats, duration: audio.duration, wav: audio.wav, cues: audio.captions });
  }
  return out;
}

/** Host template assertions: labels readable, inside the safe area and clear of each other; planned cuts keep state. */
function withHostChecks(scene: ScenePlan, narration: NarrationMode): ScenePlan {
  const whole: [number, number] = [0, scene.duration];
  const cuts = scene.shots.filter(s => s.start > 0.05 && s.start < scene.duration - 0.05);
  return { ...scene, assertions: [...scene.assertions,
    { kind: 'legible' as const, during: whole, why: 'host: every label is readable at delivery size' },
    { kind: 'textClear' as const, during: whole, why: 'host: no two labels overlap, including during transitions' },
    // Captions are burned in; a voiced film carries a subtitle track that players draw over the same band.
    { kind: 'safeArea' as const, during: whole, ...(narration !== 'none' ? { bottom: CAPTION_BAND } : {}), why: narration !== 'none' ? 'host: labels stay inside the safe area and above the subtitle band' : 'host: labels stay inside the safe area' },
    { kind: 'noOverprint' as const, during: whole, why: 'host: an expression is replaced by a morph or fade, never drawn over a visible one' },
    ...cuts.map(s => ({ kind: 'cutHolds' as const, ids: scene.entities.map(e => e.id), during: [s.start, s.start] as [number, number], why: `host: state is preserved across the cut at ${s.start} s` }))] };
}

async function produceFilm(request: FilmRequest, options: FilmOptions, revision: { started: string; previous?: unknown }): Promise<FilmResult> {
  const dir = resolve(options.out), llm = options.llm ?? new PiLlm(), library = options.library ?? defaultLibrary();
  const runId = newRunIdentity(); // engine, director and asset identity read afresh for this run only
  const emit = (e: FilmEvent) => options.onEvent?.(e);
  await mkdir(dir, { recursive: true });
  const script = await approvedScript(request, options, { dir, llm, library, emit });
  await writeFile(join(dir, 'request.json'), JSON.stringify(request, null, 2));
  emit({ type: 'plan', title: script.title, narration: script.narration, scenes: script.scenes.map(s => `${s.id} (${s.kit}${s.duration ? `, ${s.duration}s` : `, ${s.beats.length} beats`})`) });
  if (options.until === 'plan') return { dir, script, scenes: [], draft: true };

  const timings = await timeNarration(script, options, { dir, emit });
  const plan: FilmPlan = { ...script, scenes: script.scenes.map((s, i) => {
    const { scene, adjustments } = resolveScene(s, timings[i]);
    if (adjustments.length) emit({ type: 'timing-adjusted', scene: s.id, adjustments });
    return scene;
  }) };
  await atomicWrite(join(dir, 'plan.resolved.json'), JSON.stringify(plan, null, 2));
  if (options.until === 'audio') return { dir, script, plan, scenes: [], draft: true };

  const structures = await listLibrary(library);
  const needed = new Set(plan.scenes.flatMap(s => s.structures?.map(x => x.id) ?? []));
  const modelAssets = needed.size ? await registryFor(structures.filter(s => needed.has(s.id)).map(s => s.path)) : undefined;
  // Checks, sheets and layout readouts measure at the delivery size: screen-space text is sized in pixels.
  const [width, height] = options.size ?? [1920, 1080], fps = options.fps ?? 30;
  const bench = new Workbench(modelAssets, { width, height });
  const outcomes: SceneOutcome[] = [];
  try {
    let previous: { scene: ScenePlan; source: string } | undefined;
    const policy = { review: options.review ?? true, repairRounds: options.repairRounds ?? 2 };
    const contracts: string[] = [];
    for (const planned of plan.scenes) {
      const scene = withHostChecks(planned, plan.narration);
      const sceneDir = join(dir, 'scenes', scene.id);
      const done = await readJson<SceneOutcome>(join(sceneDir, 'outcome.json'));
      const contract = await evaluationContract(scene, { plan, previous: previous && withNarration(previous.source, previous.scene), size: [width, height], assets: structures.filter(s => scene.structures?.some(x => x.id === s.id)).map(s => s.path), policy, run: runId });
      contracts.push(contract);
      if (done && await exists(join(sceneDir, 'accepted.js'))) {
        const source = await readFile(join(sceneDir, 'accepted.js'), 'utf8');
        // Reuse only evidence produced under this exact contract, and re-check the acceptance rule it claims.
        // A best-effort scene is reused only if it was judged; one that missed its review (critic outage) is retried.
        const gateHolds = !policy.review || (done.status === 'accepted' ? Boolean(done.review && reviewPasses(done.review, done.disputes)) : done.status === 'failed' || Boolean(done.review) || done.failing.length > 0);
        if (done.contract === contract && done.candidate === hash(source) && gateHolds) {
          outcomes.push(done); previous = { scene, source };
          emit({ type: 'scene-reused', scene: scene.id, status: done.status }); continue;
        }
        emit({ type: 'scene-stale', scene: scene.id, reason: done.contract !== contract ? 'plan, narration, predecessor, assets, policy, engine or director changed' : !gateHolds ? 'stored outcome does not satisfy the current gate' : 'accepted source changed' });
      }
      const sceneStructures = scene.structures?.length ? catalog(structures.filter(s => scene.structures!.some(x => x.id === s.id)), 60) : undefined;
      const outcome = await produceScene({ llm, bench: new SceneBench(bench, scene), plan, scene, dir: sceneDir, previous, structures: sceneStructures, rounds: policy.repairRounds, review: policy.review, signal: options.signal, emit, contract });
      outcomes.push(outcome.outcome);
      if (outcome.source) previous = { scene, source: outcome.source };
    }
    const usable = plan.scenes.map((s, i) => ({ scene: s, outcome: outcomes[i], index: i })).filter(x => x.outcome.status !== 'failed');
    const draft = outcomes.some(o => o.status !== 'accepted');
    let film: string | undefined, subtitles: string | undefined, duration: number | undefined;
    if (usable.length) {
      const ffmpeg = options.ffmpeg ?? process.env.FFMPEG ?? 'ffmpeg';
      const clips: Clip[] = [];
      let titled = false;
      if (options.title !== false) {
        const source = titleCard(plan, [width, height]), titleBench = new SceneBench(bench, { beats: [], duration: 0 }), compiled = await titleBench.compile(source);
        if (compiled.ok) {
          const path = join(dir, 'renders', `title-${hash(`${source}\0${await engineIdentity(runId)}`)}-${width}x${height}@${fps}.mp4`);
          if (!await exists(path)) await atomically(path, tmp => titleBench.render(source, tmp, { width, height, fps, ffmpeg }));
          clips.push({ path, frames: Math.round(compiled.duration! * fps), fadeIn: false, background: BACKGROUND.schematic, cues: [] }); titled = true;
        } else emit({ type: 'title-skipped', reason: compiled.error });
      }
      for (const { scene, index } of usable) {
        const source = await readFile(join(dir, 'scenes', scene.id, 'accepted.js'), 'utf8'), sb = new SceneBench(bench, scene);
        const path = join(dir, 'renders', `${scene.id}-${hash(`${source}\0${contracts[index]}`)}-${width}x${height}@${fps}.mp4`);
        if (!await exists(path)) {
          emit({ type: 'render', scene: scene.id });
          await atomically(path, tmp => sb.render(source, tmp, { width, height, fps, ffmpeg, onProgress: (i, n) => { if (i % (fps * 5) === 0) emit({ type: 'render-progress', scene: scene.id, done: i, total: n }); } }));
        }
        // A narrated clip is never shorter than its audio: the last frame is held over any remainder.
        const rendered = (await sb.compile(source)).duration!, length = scene.beats.length ? Math.max(rendered, scene.duration) : rendered;
        clips.push({ path, frames: Math.round(length * fps), fadeIn: scene.transition === 'fade' || clips.length === 1 && titled,
          background: BACKGROUND[lookFor(scene.kit)], wav: timings[index].wav, cues: timings[index].cues });
      }
      // Only a film whose every scene is accepted is the film; anything else is an explicitly labelled draft.
      film = join(dir, draft ? 'film.draft.mp4' : 'film.mp4');
      subtitles = plan.narration === 'none' ? undefined : join(dir, draft ? 'film.draft.srt' : 'film.srt');
      const target = film;
      duration = await atomically(target, tmp => assemble(clips, tmp, { ffmpeg, fps, narration: plan.narration, subtitles, work: join(dir, 'renders') }));
      emit({ type: 'film', path: film, duration, draft });
    }
    const result: FilmResult = { dir, script, plan, scenes: outcomes, film, subtitles, duration, draft };
    // The current revision, in one file: what the export is, what it was made from, and how it was judged.
    const media = film ? await readFile(film).then(b => ({ file: basename(film!), sha256: createHash('sha256').update(b).digest('hex'), bytes: b.length, ...(subtitles ? { subtitles: basename(subtitles) } : {}) })) : undefined;
    await atomicWrite(join(dir, 'manifest.json'), JSON.stringify({ status: !film ? 'failed' : draft ? 'draft' : 'accepted', media, duration, narration: plan.narration, size: options.size ?? [1920, 1080], fps: options.fps ?? 30,
      engine: await engineIdentity(runId), policy, scenes: outcomes.map((o, i) => ({ id: o.id, status: o.status, candidate: o.candidate, contract: contracts[i] })), model: llm.label, started: revision.started, written: new Date().toISOString(), previous: revision.previous }, null, 2));
    await atomicWrite(join(dir, 'report.json'), JSON.stringify({ ...result, script: undefined, plan: undefined, model: llm.label, policy, contracts, finished: new Date().toISOString() }, null, 2));
    return result;
  } finally { await bench.dispose(); }
}

async function produceScene(input: { llm: Llm; bench: SceneBench; plan: FilmPlan; scene: ScenePlan; dir: string; previous?: { scene: ScenePlan; source: string }; structures?: string; rounds: number; review: boolean; signal?: AbortSignal; emit: (e: FilmEvent) => void; contract: string }): Promise<{ outcome: SceneOutcome; source?: string }> {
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
  const failingText = (c: Candidate, disputes: { index: number }[]) => {
    const failing = (c.checks ?? []).filter(r => r.status !== 'pass' && !disputes.some(d => d.index === r.index));
    return failing.length ? `Failing host assertions:\n${failing.map(r => `- #${r.index} ${r.kind}: ${r.detail}`).join('\n')}` : '';
  };
  for (let round = 0; round <= input.rounds; round++) {
    emit({ type: 'author', scene: scene.id, round });
    const authored = await authorScene({ llm: input.llm, bench: input.bench, plan: input.plan, scene, dir: join(dir, `round${round}`), structures: input.structures, previous: input.previous, repair, signal: input.signal, onEvent: emit });
    const candidate = authored.accepted ?? authored.best;
    if (!candidate?.compiled?.ok) { emit({ type: 'author-failed', scene: scene.id, round }); if (!attempts.length && round === input.rounds) break; continue; }
    const valid = Boolean(authored.accepted) || passing(candidate, new Set(authored.disputes.map(d => d.index)));
    const attempt: Attempt = { candidate, disputes: authored.disputes, valid };
    attempts.push(attempt);
    // The critic only judges candidates that pass the deterministic gate: a failing one goes straight back to
    // the author with the host's evidence (cheaper, and the critic would only restate it).
    if (!valid) { emit({ type: 'review-skipped', scene: scene.id, round, reason: 'host checks fail' }); repair = { source: candidate.source, findings: failingText(candidate, authored.disputes) || 'The candidate does not pass the host checks; make every assertion pass.' }; continue; }
    if (!input.review) { if (accepted(attempt)) break; repair = { source: candidate.source, findings: 'The candidate does not pass the host checks without disputes; make every assertion pass.' }; continue; }
    emit({ type: 'review', scene: scene.id, round });
    try {
      attempt.review = await reviewScene({ llm: input.llm, bench: input.bench, plan: input.plan, scene, source: candidate.source, checks: candidate.checks ?? [], disputes: authored.disputes, dir, round, signal: input.signal, previous: input.previous });
    } catch (error) { emit({ type: 'review-failed', scene: scene.id, round, message: (error as Error).message }); }
    emit({ type: 'reviewed', scene: scene.id, round, verdict: attempt.review?.verdict, scores: attempt.review?.scores });
    if (accepted(attempt)) break;
    repair = { source: candidate.source, findings: [attempt.review ? findingsText(attempt.review) : '', failingText(candidate, authored.disputes)].filter(Boolean).join('\n\n') };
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
  for (const d of dirs) await walk(fileURLToPath(d));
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
 * Identifies everything scene evidence depends on: the scene plan (with its timed narration), the film-level
 * claims, the predecessor scene's accepted source, the bytes of the structures it uses, the acceptance policy,
 * and the engine build plus director code and prompts. Any change re-validates the scene; renders are keyed by it too.
 */
export async function evaluationContract(scene: ScenePlan, context: { plan: FilmPlan; previous?: string; size?: [number, number]; assets: string[]; policy: { review: boolean; repairRounds: number }; run?: RunIdentity }): Promise<string> {
  // Asset bytes are hashed once per run (content, not size or timestamps); a later run re-reads them.
  const run = context.run ?? newRunIdentity();
  const assets = await Promise.all([...context.assets].sort().map(p => { let h = run.assets.get(p); if (!h) { h = readFile(p).then(b => hash(b.toString('latin1'))); run.assets.set(p, h); } return h; }));
  const film = { title: context.plan.title, question: context.plan.question, answer: context.plan.answer, claims: context.plan.claims, narration: context.plan.narration };
  return hash(JSON.stringify({ engine: await engineIdentity(run), scene, film, previous: context.previous ? hash(context.previous) : null, size: context.size ?? null, assets, policy: context.policy }));
}

/**
 * Host-made opening title: the film title, and the question if it fits on one line and stands alone (a question
 * that points at a picture — "Here, …", "This …" — is left out). Sizes are 1080p pixels scaled to the frame and
 * shrunk so a long title still fits its width.
 */
export function titleCard(plan: { title: string; question: string }, size: [number, number] = [1920, 1080]): string {
  const question = plan.question.length <= 72 && !/^(here|this|these|those|that|now|so)\b/i.test(plan.question.trim()) ? plan.question : '';
  const k = size[1] / 1080, fit = (px: number, text: string) => Math.max(12, Math.round(Math.min(px * k, 0.9 * size[0] / (0.56 * Math.max(1, text.length)))));
  const titleSize = fit(72, plan.title), questionSize = fit(38, question);
  return `export default scene({ mode: '2d', look: 'schematic' }, s => {
  const title = s.text('title', { text: ${JSON.stringify(plan.title)}, space: 'screen', position: [0, ${question ? Math.round(40 * k) : 0}], fontSize: ${titleSize} });
  ${question ? `const question = s.text('question', { text: ${JSON.stringify(question)}, space: 'screen', position: [0, ${Math.round(-50 * k)}], fontSize: ${questionSize}, fill: Color.GREY_B });` : ''}
  s.play([title.fadeIn()${question ? ', question.fadeIn()' : ''}], { duration: 0.8 });
  s.wait(${question ? 2.4 : 1.4});
  s.play([title.fadeOut()${question ? ', question.fadeOut()' : ''}], { duration: 0.6 });
});`;
}

export interface Clip {
  path: string; frames: number;
  /** Dip in from the background at the start (the previous clip dips out at its end). */
  fadeIn: boolean; background: string;
  /** Scene audio (24 kHz mono s16 WAV) starting at the clip's first frame; cues in clip seconds. */
  wav?: string; cues: Cue[];
}

/** Reads a PCM s16le WAV's samples (any chunk order). */
export async function readWav(path: string): Promise<{ rate: number; samples: Int16Array }> {
  const b = await readFile(path);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${path} is not a WAV file.`);
  let rate = 0, channels = 0, bits = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const id = b.toString('ascii', o, o + 4), size = b.readUInt32LE(o + 4), body = o + 8;
    if (id === 'fmt ') { channels = b.readUInt16LE(body + 2); rate = b.readUInt32LE(body + 4); bits = b.readUInt16LE(body + 14); }
    if (id === 'data') {
      if (channels !== 1 || bits !== 16) throw new Error(`${path}: expected mono 16-bit PCM (got ${channels} ch, ${bits} bit).`);
      const n = Math.min(size, b.length - body) >> 1, samples = new Int16Array(n);
      for (let i = 0; i < n; i++) samples[i] = b.readInt16LE(body + 2 * i);
      return { rate, samples };
    }
    o = body + size + (size & 1);
  }
  throw new Error(`${path} has no data chunk.`);
}
export function wavBytes(samples: Int16Array, rate: number): Buffer {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0, 'ascii'); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii'); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii'); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(samples[i], 44 + 2 * i);
  return b;
}

/** Spoken-word delivery loudness (EBU R128): -16 LUFS integrated, true peak at most -1.5 dBTP. */
export const LOUDNESS = { I: -16, TP: -1.5 } as const;

/**
 * The filter that brings a narration track to delivery loudness: its integrated loudness is measured (as dual mono,
 * since players send a mono track to both speakers), then one constant gain lifts it to LOUDNESS.I and a limiter
 * on 4x-oversampled audio holds peaks under LOUDNESS.TP. A constant gain keeps every sentence at the same level;
 * loudnorm's dynamic mode drifts by several dB across the long silences between scenes.
 */
export async function loudness(ffmpeg: string, wav: string): Promise<string> {
  const { stderr } = await run(ffmpeg, ['-hide_banner', '-nostats', '-i', wav, '-af', `loudnorm=I=${LOUDNESS.I}:TP=${LOUDNESS.TP}:dual_mono=true:print_format=json`, '-f', 'null', '-'], { maxBuffer: 16 << 20 });
  const json = /\{[^{}]*"input_i"[^{}]*\}/.exec(stderr);
  const measured = json ? Number((JSON.parse(json[0]) as { input_i?: string }).input_i) : NaN;
  // Silence (or no measurement) has no loudness to correct.
  if (!Number.isFinite(measured)) return 'aresample=48000';
  const gain = LOUDNESS.I - measured, limit = 10 ** ((LOUDNESS.TP - 0.5) / 20);
  return `aresample=96000,volume=${gain.toFixed(2)}dB,alimiter=limit=${limit.toFixed(4)}:level=false:attack=5:release=50:latency=true,aresample=48000`;
}

/**
 * Frame-accurate assembly from one edit list: clip i occupies frames [F_i, F_i + frames_i). Clips are padded or
 * trimmed to exactly their frame count, joined end to end (no overlap), and dip through the background at 'fade'
 * boundaries — inside the scenes' silent lead-in and tail. The audio track places each scene's narration at
 * sample round(F_i / fps × rate); subtitles use the same offsets. Captions mode burns the subtitles in; voice mode
 * muxes them as a soft track and writes the .srt beside the film. Returns the film's duration.
 */
export async function assemble(clips: Clip[], out: string, opts: { ffmpeg: string; fps: number; narration: NarrationMode; subtitles?: string; work: string }): Promise<number> {
  const { fps } = opts, starts: number[] = [];
  let total = 0;
  for (const c of clips) { starts.push(total); total += c.frames; }
  const seconds = (f: number) => f / fps;
  // Video: exact frame counts, dips at fade boundaries, concatenated.
  const parts = clips.map((c, i) => {
    const len = seconds(c.frames), d = Math.min(DIP, len / 3), fadeOut = clips[i + 1]?.fadeIn;
    return `[${i}:v]fps=${fps},tpad=stop_mode=clone:stop=-1,trim=end_frame=${c.frames},setpts=PTS-STARTPTS`
      + (c.fadeIn ? `,fade=t=in:st=0:d=${d.toFixed(3)}:color=${c.background}` : '')
      + (fadeOut ? `,fade=t=out:st=${(len - d).toFixed(4)}:d=${d.toFixed(3)}:color=${c.background}` : '') + `[c${i}]`;
  });
  let graph = `${parts.join(';')};${clips.map((_, i) => `[c${i}]`).join('')}concat=n=${clips.length}:v=1:a=0[v]`;
  // Subtitles: every cue shifted by its clip's start; one list for the sidecar, the soft track and burn-in.
  const cues: Cue[] = clips.flatMap((c, i) => c.cues.filter(q => q.start < seconds(c.frames) - 0.05).map(q => ({ ...q, start: q.start + seconds(starts[i]), end: Math.min(q.end, seconds(c.frames)) + seconds(starts[i]) })));
  const args = ['-hide_banner', '-loglevel', 'error', '-y', ...clips.flatMap(c => ['-i', c.path])];
  const maps = ['-map', '[v]'];
  // The sidecar is written under a partial name and published only once the film is encoded.
  const pendingSrt = opts.subtitles && cues.length ? opts.subtitles.replace(/(\.srt)?$/i, `.partial-${process.pid}.srt`) : undefined;
  if (pendingSrt) await atomicWrite(pendingSrt, srt(cues));
  if (opts.narration === 'captions' && pendingSrt) {
    // libass is given a path relative to the working directory (Windows drive colons break filter arguments).
    graph += `;[v]subtitles=${basename(pendingSrt)}:force_style='FontName=Arial,FontSize=13,PrimaryColour=&H00FFFFFF,OutlineColour=&H90000000,BorderStyle=1,Outline=1.4,Shadow=0,MarginV=18'[vs]`;
    maps[1] = '[vs]';
  }
  let audioInput: string | undefined;
  if (opts.narration === 'voice' && clips.some(c => c.wav)) {
    const rate = 24000, track = new Int16Array(Math.round(seconds(total) * rate));
    for (const [i, c] of clips.entries()) {
      if (!c.wav) continue;
      const w = await readWav(c.wav);
      if (w.rate !== rate) throw new Error(`${c.wav}: expected ${rate} Hz audio (got ${w.rate}).`);
      const at = Math.round(seconds(starts[i]) * rate), end = Math.round(seconds(starts[i] + c.frames) * rate);
      track.set(w.samples.subarray(0, Math.max(0, Math.min(w.samples.length, end - at))), at);
    }
    audioInput = join(opts.work, `film-audio-${process.pid}.wav`);
    await writeFile(audioInput, wavBytes(track, rate));
    args.push('-i', audioInput);
    const level = await loudness(opts.ffmpeg, audioInput).catch(async error => {
      await Promise.all([audioInput && rm(audioInput, { force: true }), pendingSrt && rm(pendingSrt, { force: true })]);
      throw error;
    });
    graph += `;[${clips.length}:a]${level}[a]`;
    maps.push('-map', '[a]');
  }
  if (opts.narration === 'voice' && pendingSrt) {
    args.push('-i', pendingSrt);
    maps.push('-map', `${clips.length + (audioInput ? 1 : 0)}:s`);
  }
  try {
    await run(opts.ffmpeg, [...args, '-filter_complex', graph, ...maps,
      '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps),
      ...(audioInput ? ['-c:a', 'aac', '-b:a', '192k'] : []),
      ...(opts.narration === 'voice' && pendingSrt ? ['-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng'] : []),
      '-movflags', '+faststart', resolve(out)], { maxBuffer: 16 << 20, cwd: pendingSrt ? dirname(pendingSrt) : undefined });
  } catch (error) { if (pendingSrt) await rm(pendingSrt, { force: true }); throw error; }
  // The joined narration is an intermediate: the film carries the levelled audio, the scenes keep their own WAVs.
  finally { if (audioInput) await rm(audioInput, { force: true }); }
  if (pendingSrt) await rename(pendingSrt, opts.subtitles!);
  return seconds(total);
}

export type { SceneDraft };
