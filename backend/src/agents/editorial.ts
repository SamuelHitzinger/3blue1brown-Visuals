import { mkdir, readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import type { VideoRequest } from '../../../shared/video/contract.js';
import { parseStoryline } from '../narration/markdown.js';
import { atomicWrite, readSaved } from '../files.js';
import { buildStorylineMessages } from '../storyline-prompt.js';
import { AgentError } from './config.js';
import { runWithValidationRecovery } from './recovery.js';
import { PLANNING_CONTRACT, parsePlannedLesson } from './planning.js';
import type { PlannedLesson } from './planning.js';
import { metricsSink } from './runtime.js';
import type { AgentRunner, AgentTask } from './runtime.js';
import { logEvent, logStage } from '../logging.js';
import { INSTRUCTION_VERSION, instructionSnapshot, loadPrompt } from './prompts.js';
import { bundledModelCatalog } from '../bundled-models.js';
import { compactVideoRequestContext } from '../scene-requests.js';
import { prepareStylePacket, styleAudit, styleImages, styleInstructions, styleReferenceIds } from './visual-references.js';
import type { StylePacket } from './visual-references.js';

/** One draft plus three revisions. Later rounds rarely fix what earlier ones could not. */
export const MAX_EDITORIAL_ROUNDS = 4;

export interface EditorialReview {
  schemaVersion: 1; verdict: 'pass' | 'revise'; summary: string;
  issues: { severity: 'error' | 'warning'; sceneId: string | null; detail: string }[];
  checks: string[];
}

export interface ReviewedLesson extends PlannedLesson {
  instructionVersion: typeof INSTRUCTION_VERSION;
  /** Host-owned link to the approved draft/review pair. */
  editorialReview: { runId: string; attempt: number; draftSha256: string };
  visualReferences: ReturnType<typeof styleAudit>;
}

export interface EditorialCapabilities {
  /** Host-controlled catalog location; useful for isolated validation environments. */
  styleCatalogPath?: string;
  publishModel?: AgentTask['publishModel'];
  modelAssets?: () => unknown;
  modelAssetContext?: () => unknown;
}

const requestDigest = (request: VideoRequest, images?: AgentTask['images']) => createHash('sha256')
  .update(JSON.stringify({ request, images: images ?? [] })).digest('hex');

/** The lesson's style references, routed once and frozen for the whole job. */
export function lessonStyles(runner: AgentRunner, request: VideoRequest, directory: string, signal: AbortSignal, catalogPath?: string) {
  return prepareStylePacket(JSON.stringify(compactVideoRequestContext(request)), join(directory, 'lesson.styles.json'),
    catalogPath, runner.routeStyles?.bind(runner), signal);
}

export function parseEditorialReview(output: string, lesson: PlannedLesson): EditorialReview {
  const review = JSON.parse(output) as EditorialReview;
  const text = (value: unknown) => typeof value === 'string' && !!value.trim() && value.length <= 4000;
  if (!review || review.schemaVersion !== 1 || !['pass', 'revise'].includes(review.verdict) || !text(review.summary)
    || !Array.isArray(review.issues) || review.issues.length > 20 || !Array.isArray(review.checks)
    || !review.checks.length || review.checks.length > 20 || !review.checks.every(text)) throw new Error('Return review schemaVersion 1, verdict, summary, at most 20 issues and 1-20 specific checks.');
  const ids = new Set(lesson.plan.scenes.map(scene => scene.id));
  for (const issue of review.issues) {
    if (!issue || !['error', 'warning'].includes(issue.severity) || !text(issue.detail)
      || !(issue.sceneId === null || ids.has(issue.sceneId))) throw new Error('Every issue needs error/warning severity, an actual sceneId or null, and a concrete correction.');
  }
  if ((review.verdict === 'revise') !== review.issues.some(issue => issue.severity === 'error')) throw new Error('Use revise exactly when material error issues remain; warnings alone pass.');
  return review;
}

type Progress = { contextHash: string; runId: string; attempt: number; lesson?: PlannedLesson;
  repair?: { lesson: PlannedLesson; issues: EditorialReview['issues'] } };

/** Draft, review, and repair the lesson until approved. No speech starts before approval. */
export async function authorReviewedLesson(runner: AgentRunner, request: VideoRequest, directory: string, signal: AbortSignal,
  options: EditorialCapabilities & { images?: AgentTask['images']; videoId?: string; styles?: StylePacket } = {}): Promise<ReviewedLesson> {
  signal.throwIfAborted();
  const { images, videoId, ...capabilities } = options;
  const styles = options.styles ?? await lessonStyles(runner, request, directory, signal, capabilities.styleCatalogPath);
  const visualReferences = styleAudit(styles), attached = styleImages(styles, images), references = styleReferenceIds(styles);
  const molecular = styles.families.some(f => f.id === 'molecular-mechanisms');
  const [messages, reviewGuidance, molecularPlanning] = await Promise.all([buildStorylineMessages('', request.sceneRequest),
    loadPrompt('story-review'), molecular ? loadPrompt('molecular-planning') : '']);
  // Draft and review share the long guidance prefix so the provider can reuse its cached tokens.
  const sharedGuidance = `${messages[0].content}\n\n${styleInstructions(styles)}${molecularPlanning ? '\n\n' + molecularPlanning : ''}\n\n${attached.roleMap}`;
  const contextHash = createHash('sha256').update(JSON.stringify({ requestDigest: requestDigest(request, images), instructionVersion: INSTRUCTION_VERSION, visualReferences })).digest('hex');
  const checkpoint = join(directory, 'editorial-state.json');
  let state: Progress = { contextHash, runId: randomUUID(), attempt: 0 };
  try {
    const saved = JSON.parse(await readFile(checkpoint, 'utf8')) as Progress;
    if (saved.contextHash === contextHash) state = saved;
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  const save = () => atomicWrite(checkpoint, JSON.stringify(state));
  const { runId } = state, runDirectory = join(directory, 'editorial', runId);
  await mkdir(runDirectory, { recursive: true, mode: 0o700 });
  const modelCatalog = molecular ? await bundledModelCatalog() : [];
  const promptRequest = compactVideoRequestContext(request);
  const modelContext = () => ({ modelCatalog, modelAssets: capabilities.modelAssets?.() ?? {}, modelAssetContext: capabilities.modelAssetContext?.() ?? {} });
  const cacheKey = videoId && `aha-${videoId}`;
  const record = async (name: string, task: AgentTask) => {
    await atomicWrite(join(runDirectory, `${name}.instructions.json`), JSON.stringify(instructionSnapshot(task.systemPrompt)));
    await atomicWrite(join(runDirectory, `${name}.prompt.md`), `${task.systemPrompt}\n\n${task.prompt}`);
  };
  for (;;) {
    signal.throwIfAborted();
    const { attempt, repair } = state;
    if (attempt >= MAX_EDITORIAL_ROUNDS) throw new AgentError('RECOVERY_EXHAUSTED', `Editorial review did not approve the lesson after ${MAX_EDITORIAL_ROUNDS} drafts.`);
    await save();
    const draftPrompt = () => repair
      ? `Revise the complete lesson and plan to correct the material editorial errors below. Preserve sound content, requested scope, stable entity IDs/meanings, and scene IDs where possible. Update narration and planning together. Return the full planning envelope.\n${JSON.stringify({ request: promptRequest, draft: repair.lesson, issues: repair.issues, ...modelContext() })}`
      : `Write ${request.sceneRequest ? 'one inserted scene' : 'a complete visual explanation'} and its plan for this request:\n${JSON.stringify({ ...promptRequest, ...modelContext() })}`;
    const draftTask: AgentTask = {
      systemPrompt: `${sharedGuidance}\n\n${PLANNING_CONTRACT}${capabilities.publishModel ? '\n\nPrepare any model the plan needs with publish_model before finishing. Use the returned asset ID, node names, and scientific provenance as evidence; modelAssets and modelAssetContext list assets already prepared for this job.' : ''}`,
      prompt: draftPrompt(), cacheKey,
      signal, images: attached.images, publishModel: capabilities.publishModel, validate: async output => { parsePlannedLesson(output, request, references); },
      logContext: { videoId, stage: 'draft' }, onMetrics: metricsSink(join(runDirectory, `lesson-draft-${attempt}.metrics.json`), atomicWrite, readSaved),
    };
    await record(`lesson-draft-${attempt}`, draftTask);
    const lesson = state.lesson ?? parsePlannedLesson(await logStage({ videoId, stage: 'draft', attempt: attempt + 1 }, () => runWithValidationRecovery(runner, draftTask,
      { diagnosticsPath: join(runDirectory, `lesson-draft-${attempt}.diagnostics.json`), prompt: draftPrompt })), request, references);
    signal.throwIfAborted();
    const draft = JSON.stringify(lesson, null, 2);
    await atomicWrite(join(runDirectory, `lesson-draft-${attempt}.json`), draft);
    state.lesson = lesson; await save();
    const reviewTask: AgentTask = {
      systemPrompt: `${sharedGuidance}\n\n${reviewGuidance}`,
      prompt: `Review this complete lesson before speech synthesis. Source images are attached in the same order as for the author.\n${JSON.stringify({ request: promptRequest, draft: lesson, parsedScenes: parseStoryline(lesson.markdown).beats, ...modelContext() })}`,
      signal, images: attached.images, cacheKey, validate: async output => { parseEditorialReview(output, lesson); },
      logContext: { videoId, stage: 'review' }, onMetrics: metricsSink(join(runDirectory, `lesson-review-${attempt}.metrics.json`), atomicWrite, readSaved),
    };
    await record(`lesson-review-${attempt}`, reviewTask);
    const review = parseEditorialReview(await logStage({ videoId, stage: 'review', attempt: attempt + 1 }, () => runWithValidationRecovery(runner, reviewTask,
      { diagnosticsPath: join(runDirectory, `lesson-review-${attempt}.diagnostics.json`) })), lesson);
    signal.throwIfAborted();
    await atomicWrite(join(runDirectory, `lesson-review-${attempt}.json`), JSON.stringify(review, null, 2));
    logEvent(review.verdict === 'pass' ? 'script.approved' : 'script.revision_requested', { videoId, attempt: attempt + 1, sceneCount: lesson.plan.scenes.length });
    if (review.verdict === 'pass') {
      await atomicWrite(join(directory, 'storyline.prompt.md'), `${draftTask.systemPrompt}\n\n${draftTask.prompt}`);
      return { ...lesson, instructionVersion: INSTRUCTION_VERSION, visualReferences,
        editorialReview: { runId, attempt, draftSha256: createHash('sha256').update(draft).digest('hex') } };
    }
    state = { contextHash, runId, attempt: attempt + 1, repair: { lesson, issues: review.issues.filter(issue => issue.severity === 'error') } };
    await save();
  }
}
