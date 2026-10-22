import { modelMetadata } from '../model-assets.js';
import type { RenderModelAssets } from '../model-assets.js';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { compileSource } from 'animlib/core';
import type { CompiledScene, Frame } from 'animlib/core';
import type { AgentRunner, AgentTask, AgentRunMetrics } from './runtime.js';
import { renderSceneFrames } from './frame-renderer.js';
import type { FrameRenderer } from './frame-renderer.js';
import { applyVisualEdits, parseVisualVerification, sourceHash } from './visual-edits.js';
import type { VisualVerification } from './visual-edits.js';
import type { ScenePlan } from './planning.js';
import { loadPrompt } from './prompts.js';
import { atomicWrite } from '../files.js';
import { logStage, logEvent } from '../logging.js';
import { AgentError } from './config.js';
import { validationMessage } from './runtime.js';
import { runWithValidationRecovery, waitForRecovery } from './recovery.js';

/** Initial review plus four repairs. Self-repair gains plateau after a few rounds; exhaustion stops
 * the job with its published scenes intact rather than publishing a rejected candidate. */
/** Reviews per candidate line: the first review plus two repairs. Repair effectiveness decays fast, so a scene that
 * is still rejected gets one fresh author run (with the failure notes) and a final review instead of more patching. */
export const MAX_VISUAL_ROUNDS = 3;
import { styleImages, styleAudit, type StylePacket } from './visual-references.js';

/** Bound image cost while sampling actual action interiors, holds and camera transitions. */
export function sampleReviewTimes(scene: CompiledScene): number[] {
  const duration=scene.duration, times=new Set([0,Math.min(0.5,duration/4),duration]);
  const candidates=new Set<number>();
  for(let i=1;i<12;i++)candidates.add(duration*i/12);
  // Prioritize label changes and camera motion; farthest-gap sampling alone
  // consistently skips short but unreadable annotation transitions.
  const critical=scene.tracks.filter(t=>t.duration>0 && (t.action.type==='camera' || t.action.type==='morph' ||
    Object.values(t.from).some(e=>['text','latex','group'].includes(e.geometry.kind))))
    .map(t=>t.start+t.duration/2);
  const uniqueCritical=[...new Set(critical)].sort((a,b)=>a-b);
  // Spread a crowded priority set across the whole scene, including late changes.
  const priority=uniqueCritical.length<=13 ? uniqueCritical :
    Array.from({length:13},(_,i)=>uniqueCritical[Math.round(i*(uniqueCritical.length-1)/12)]!);
  for(const t of priority)times.add(t);
  for(const track of scene.tracks)for(const t of [track.start,track.start+track.duration/2,track.start+track.duration])candidates.add(t);
  for(const event of scene.lifecycle)candidates.add(event.time);
  while(times.size<16) {
    let best:number|undefined,gap=1e-6;
    for(const t of candidates){if(t<0||t>duration)continue;const distance=Math.min(...[...times].map(other=>Math.abs(other-t)));if(distance>gap){best=t;gap=distance;}}
    if(best===undefined)break;times.add(best);
  }
  return [...times].sort((a,b)=>a-b);
}

export interface SceneVerificationInput {
  audioAssetId: string; endMode: 'hold' | 'advance'; scene: { id: string; durationSec: number };
  visualReferences?: ReturnType<typeof styleAudit>;
  previousFrame?: Frame; planning: { current?: ScenePlan };
}

export interface VisualGateInput {
  runner: AgentRunner; source: string; input: SceneVerificationInput;
  task: Pick<AgentTask,'systemPrompt'|'prompt'|'cacheKey'>;
  directory: string; index: number; videoId: string; signal: AbortSignal;
  validate: (source: string) => Promise<unknown>;
  /** Compile catalog for published atoms assets (same as authoring validation). */
  assetCatalog?: import('animlib/core').CompileInput['assetCatalog'];
  /** Turns raw model output into complete scene source (e.g. adds the host timing prelude). */
  assemble?: (output: string) => string;
  renderFrames?: FrameRenderer;
  models?: RenderModelAssets;
  recoveryWait?: typeof waitForRecovery;
  /** Reviewer system prompt (defaults to the author contract); the reviewer needs no authoring tutorial. */
  reviewContract?: string;
  /** Current compile catalog and render assets (re-read before each review: a fresh author run may publish assets). */
  resources?: () => Promise<{ assetCatalog?: import('animlib/core').CompileInput['assetCatalog']; models?: RenderModelAssets }>;
  /** One fresh author run from the plan plus failure notes, with the real author tools; returns assembled source. */
  freshAuthor?: (notes: string) => Promise<string>;
  stylePacket?: StylePacket;
  sourceImages?: AgentTask['images'];
}

interface VisualProgress {
  contextHash: string;
  source: string;
  attempt: number;
  phase: 'review' | 'repair';
  history: VisualVerification[];
  rewrite?: boolean;
  evidenceSheets?: string[];
  /** The fresh author run has been used (its candidate gets one final review). */
  fresh?: boolean;
}

/** Every candidate must pass validation, actual rendering and independent review.
 * A checkpoint preserves review rounds across interruptions.
 */
export async function reviewGeneratedScene(options: VisualGateInput): Promise<string> {
  const { runner, input, directory, index, videoId, signal } = options;
  const wait = options.recoveryWait ?? waitForRecovery;
  const assemble = options.assemble ?? ((output: string) => output);
  signal.throwIfAborted();
  const [genericGuidance, repairGuidance] = await Promise.all([
    loadPrompt('scene-verify'), loadPrompt('scene-repair'),
  ]);
  const guidance = genericGuidance + (options.stylePacket?.families.some(f => f.id === 'molecular-mechanisms')
    ? '\n\n' + await loadPrompt('molecular-verify') : '');
  const contextHash = sourceHash(JSON.stringify({ input, visualReferences: options.stylePacket && styleAudit(options.stylePacket),
    sourceImages: options.sourceImages }));
  const checkpoint = join(directory, `scene-${index}.visual-state.json`);
  let state: VisualProgress = { contextHash, source: options.source, attempt: 0, phase: 'review', history: [] };
  try {
    const saved = JSON.parse(await readFile(checkpoint, 'utf8')) as VisualProgress;
    if (saved.contextHash === contextHash) state = saved;
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  const save = () => atomicWrite(checkpoint, JSON.stringify(state));
  const authorContract = options.task.systemPrompt;
  const run = async (task: AgentTask, attemptDirectory: string, phase: 'review' | 'repair', maxAttempts?: number) => {
    let metrics: AgentRunMetrics | undefined;
    const started = performance.now();
    await atomicWrite(join(attemptDirectory, `${phase}.prompt.md`), `${task.systemPrompt}\n\n${task.prompt}`);
    try {
      return await logStage({ videoId, sceneIndex: index, stage: phase, attempt: state.attempt }, () => runWithValidationRecovery(runner, {
        ...task, cacheKey: options.task.cacheKey, onMetrics: value => { metrics = value; },
      }, { diagnosticsPath: join(attemptDirectory, `${phase}.diagnostics.json`), maxAttempts, wait }));
    } finally {
      await atomicWrite(join(attemptDirectory, `${phase}.metrics.json`), JSON.stringify(metrics ?? { elapsedMs: performance.now() - started }, null, 2));
    }
  };
  const rounds = () => MAX_VISUAL_ROUNDS + (state.fresh ? 1 : 0);
  for (;;) {
    signal.throwIfAborted();
    if (state.attempt >= rounds()) throw new AgentError('RECOVERY_EXHAUSTED', `Visual review did not approve the scene after ${state.attempt} reviews.`);
    const attemptDirectory = join(directory, `scene-${index}.visual`, String(state.attempt));
    await mkdir(attemptDirectory, { recursive: true });
    // A repaired candidate needs new evidence; old frames must never describe it.
    if (state.phase === 'review') state.evidenceSheets = [];
    await save();
    // Keep rendered evidence bounded independently of the number of repairs.
    if (state.attempt >= 3) await rm(join(directory, `scene-${index}.visual`, String(state.attempt - 3)), { recursive: true, force: true });
    let evidenceImages = await Promise.all((state.evidenceSheets ?? []).map(async path =>
      ({ type: 'image' as const, mimeType: 'image/png', data: (await readFile(path)).toString('base64') })));
    let attached = styleImages(options.stylePacket, options.sourceImages, evidenceImages);
    if (state.phase === 'review') {
      await atomicWrite(join(attemptDirectory, 'candidate.js'), state.source);
      let evidence: Awaited<ReturnType<FrameRenderer>> | undefined;
      let renderProblem: string | undefined;
      for (let renderAttempt = 0; renderAttempt < 2; renderAttempt++) {
        let validating = true;
        try {
          await options.validate(state.source);
          const current = options.resources ? await options.resources() : { assetCatalog: options.assetCatalog, models: options.models };
          const compiled = await compileSource(state.source, { previous: input.previousFrame,
            models: modelMetadata(current.models?.assets ?? {}), ...(current.assetCatalog?.length ? { assetCatalog: current.assetCatalog } : {}) });
          validating = false;
          evidence = await (options.renderFrames ?? renderSceneFrames)({ source: state.source, previousFrame: input.previousFrame,
            models: current.models, times: sampleReviewTimes(compiled), directory: attemptDirectory, signal });
          break;
        } catch (error) {
          signal.throwIfAborted();
          // An unavailable renderer needs infrastructure recovery, not another model rewrite.
          if (!validating && !(error instanceof AgentError && error.code === 'RENDER_SOURCE')) throw error;
          renderProblem = validationMessage(error);
          await atomicWrite(join(attemptDirectory, 'render-error.json'), JSON.stringify({ detail: renderProblem }));
          if (renderAttempt === 0) await wait(1000, signal);
        }
      }
      if (evidence) {
        signal.throwIfAborted();
        state.evidenceSheets = evidence.sheets.map(sheet => sheet.path);
        evidenceImages = await Promise.all(evidence.sheets.map(async sheet => ({ type: 'image' as const, mimeType: 'image/png', data: (await readFile(sheet.path)).toString('base64') })));
        attached = styleImages(options.stylePacket, options.sourceImages, evidenceImages);
        const offset = (options.sourceImages?.length ?? 0) + (options.stylePacket?.references.length ?? 0);
        const sampleMap = evidence.sheets.map((sheet, i) => ({ image: offset + i + 1, width: sheet.width, height: sheet.height, columns: sheet.columns, times: sheet.times }));
        const output = await run({
          systemPrompt: `${options.reviewContract ?? authorContract}\n\n${guidance}`,
          prompt: `Verify these actual native WebGPU frames. Contact sheets read left-to-right, then top-to-bottom; each cell is one whole viewport. Sampling map: ${JSON.stringify(sampleMap)}. ${attached.roleMap}\nEarlier verification (preserve corrections): ${JSON.stringify(state.history)}\nAuthoritative request and narration:\n${options.task.prompt}\nCurrent candidate source (SHA-256 ${sourceHash(state.source)}):\n${state.source}`,
          images: attached.images, signal, outputMode: 'submit-only', logContext: { videoId, sceneIndex: index, stage: 'review' },
          validate: async output => { parseVisualVerification(output, input.scene.durationSec); },
        }, attemptDirectory, 'review');
        const review = parseVisualVerification(output, input.scene.durationSec);
        signal.throwIfAborted();
        await atomicWrite(join(attemptDirectory, 'review.json'), JSON.stringify({ sourceSha256: sourceHash(state.source), sampleMap, ...review }, null, 2));
        if (review.approved) {
          if (review.findings.length) logEvent('scene.polish_deferred', { videoId, sceneIndex: index, warnings: review.findings.length });
          await atomicWrite(join(directory, `scene-${index}.visual-review.json`), JSON.stringify({ approved: true,
            sourceSha256: sourceHash(state.source), attempt: state.attempt, evidence, review }, null, 2));
          return state.source;
        }
        state.history = [...state.history, { ...review, findings: review.findings.filter(f => f.severity === 'blocker') }].slice(-3);
        state.rewrite = false;
      } else {
        state.history = [...state.history, { approved: false, findings: [{ severity: 'blocker' as const, timeSec: null, objectIds: [],
          problem: `The candidate cannot be compiled/rendered reliably: ${renderProblem}`,
          fix: 'Simplify expensive geometry, loops and timeline construction. Preserve narration, timing, IDs and planned interactions. Use supported animation APIs and keep within the existing compiler resource limits.',
        }] }].slice(-3);
        state.rewrite = true;
      }
      state.phase = 'repair';
      await save();
    }
    const review = state.history.at(-1)!;
    // Never repair a candidate that will not be reviewed: after the last rejected review, either start one fresh
    // author run from the plan plus the failure notes, or stop.
    if (state.attempt + 1 >= rounds()) {
      if (state.fresh || !options.freshAuthor) throw new AgentError('RECOVERY_EXHAUSTED', `Visual review did not approve the scene after ${state.attempt + 1} reviews.`);
      logEvent('scene.fresh_author', { videoId, sceneIndex: index, attempt: state.attempt }, 'warn');
      state.fresh = true;
      state.source = await options.freshAuthor(`A previous implementation of this scene was rejected by visual review. Write a fresh implementation that avoids these problems (do not patch the old approach): ${JSON.stringify(state.history.flatMap(h => h.findings.map(f => ({ problem: f.problem, fix: f.fix }))))}`);
      state.attempt++; state.phase = 'review'; state.evidenceSheets = []; state.rewrite = false; state.history = [];
      await save();
      continue;
    }
    const originalSource = state.source;
    const validatedPatches = new Map<string, string>();
    const validatePatch = async (output: string) => {
      signal.throwIfAborted();
      const cached = validatedPatches.get(output);
      if (cached !== undefined) return cached;
      const repaired = applyVisualEdits(output, originalSource, review.findings.length);
      await options.validate(repaired);
      signal.throwIfAborted();
      if (validatedPatches.size >= 4) validatedPatches.delete(validatedPatches.keys().next().value!);
      validatedPatches.set(output, repaired);
      return repaired;
    };
    if (!state.rewrite) {
      try {
        const patch = await run({
          systemPrompt: `${authorContract}\n\n${repairGuidance}`,
          prompt: `Repair these verified findings (zero-based indexes): ${JSON.stringify(review.findings)}.\n${attached.roleMap}\nPreserve corrections from earlier reviews: ${JSON.stringify(state.history.slice(0, -1))}.\nAuthoritative request and narration:\n${options.task.prompt}\nOriginal candidate sourceSha256: ${sourceHash(originalSource)}\n${originalSource}`,
          images: attached.images, signal, outputMode: 'submit-only', logContext: { videoId, sceneIndex: index, stage: 'repair' },
          validate: async output => { await validatePatch(output); },
        }, attemptDirectory, 'repair', 3);
        state.source = await validatePatch(patch);
        await atomicWrite(join(attemptDirectory, 'repair.json'), patch);
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof AgentError) || !['VALIDATION', 'OUTPUT', 'TURN_LIMIT'].includes(error.code)) throw error;
        state.rewrite = true;
        await save();
      }
    }
    if (state.rewrite) {
      logEvent('scene.regenerating', { videoId, sceneIndex: index, attempt: state.attempt }, 'warn');
      state.source = assemble(await run({
        systemPrompt: `${authorContract}\n\nReturn complete replacement scene JavaScript, without markdown fences. Preserve the authoritative narration, exact duration, inherited IDs, planned controls and earlier corrections.`,
        prompt: `Repair this scene with a complete implementation. The targeted patch or rendering path could not finish. Simplify the implementation where needed; do not relax its required behavior.\n${attached.roleMap}\nFindings: ${JSON.stringify(state.history)}\nAuthoritative request:\n${options.task.prompt}\nCurrent source:\n${originalSource}`,
        signal, images: attached.images, outputMode: 'text', logContext: { videoId, sceneIndex: index, stage: 'repair' }, validate: async output => { await options.validate(assemble(output)); },
      }, attemptDirectory, 'repair'));
    }
    signal.throwIfAborted();
    state.attempt++;
    state.phase = 'review';
    state.evidenceSheets = [];
    state.rewrite = false;
    await save();
  }
}
