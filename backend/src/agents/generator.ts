import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Frame } from 'animlib/core';
import type { Generator, GenerationContext } from '../videos.js';
import { buildSceneAgentInput, compactFrame, validateSceneAgainstNarration } from '../narration/handoff.js';
import type { NarrationService } from '../narration/service.js';
import { silence, wav } from '../narration/audio.js';
import { atomicWrite, readSaved } from '../files.js';
import { bundledModelCatalog } from '../bundled-models.js';
import { logEvent, logStage } from '../logging.js';
import { AgentError } from './config.js';
import { prepareLesson, prepareNarration } from './generation-input.js';
import { jobModels } from './model-publication.js';
import { attachTimingPrelude } from './timing-prelude.js';
import { metricsSink, validationMessage } from './runtime.js';
import type { AgentRunner, AgentTask } from './runtime.js';
import { scenePlanningContext } from './planning.js';
import { validateSceneQuality } from './scene-quality.js';
import { validateScenePlan } from './scene-plan.js';
import { instructionSnapshot, loadPrompt } from './prompts.js';
import { buildAuthoringReference } from './authoring-reference.js';
import { scenePacket, styleAudit, styleImages, styleInstructions } from './visual-references.js';
import { runWithValidationRecovery } from './recovery.js';
import { reviewGeneratedScene } from './visual-gate.js';
import { inspectInWorker, sampleInWorker } from './scene-inspection-client.js';
import type { SceneCandidate } from './scene-inspection.js';
import type { ScenePreviewRenderer } from './scene-preview.js';

const referencePath = new URL('../../../shared/animlib/docs/reference.md', import.meta.url);
let referenceSource: Promise<string> | undefined;
const reference = (familyIds: readonly string[], omitSections: readonly string[] = []) =>
  (referenceSource ??= readFile(referencePath, 'utf8')).then(source => buildAuthoringReference(source, { familyIds, omitSections }));
/** Cinematic molecular scenes: no legacy schematic molecule APIs, mesh/material recipes or domain recipes; controls,
 * dragging, behaviors and independent views only when the scene plans an interaction. */
export function molecularReferenceOmissions(interactive: boolean): string[] {
  return ['11.1', '11.2', '11.3', '11.4', '11.5', '11.6', '12', '14.1', '14.2', '14.3', '14.4', '14.5', '14.6',
    ...(interactive ? [] : ['9.1', '9.4', '10', '11.9'])];
}

export function sceneSource(output: string): string {
  const fenced = /^```(?:js|javascript)?\s*\n([\s\S]*?)\n```$/.exec(output.trim());
  return (fenced ? fenced[1] : output).trim();
}

/** Host-owned stages. Script and narration identity survive restarts; model tools cannot access disk. */
export function createPiGenerator(runner: AgentRunner, narration: NarrationService, root: string, options: {
  preview?: ScenePreviewRenderer; visualGate?: typeof reviewGeneratedScene; styleCatalogPath?: string;
} = {}): Generator {
  return async (request, index, context?: GenerationContext) => {
    if (!context) throw new AgentError('CONTEXT', 'Pi generation requires a video job context.');
    const { videoId, owner, previousFrame, signal } = context;
    if (!/^[a-f0-9-]{36}$/.test(videoId)) throw new AgentError('CONTEXT', 'Invalid video job ID.');
    signal.throwIfAborted();
    const subtitles = request.narrationMode === 'subtitles';
    if (!subtitles && !narration.available) throw new AgentError('NARRATION', 'Configure ElevenLabs before generating a narrated video.');
    const directory = join(root, videoId);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const models = await jobModels(directory);
    const { markdown, story, plan, styles: lessonStyles } = await prepareLesson(runner, request, directory, context,
      { publishModel: models.publish, modelAssets: models.metadata, modelAssetContext: models.context, styleCatalogPath: options.styleCatalogPath });
    if (index >= story.beats.length) return null;
    const progress = { sceneIndex: index, totalScenes: request.sceneRequest ? 1 : story.beats.length };
    context.onProgress?.({ stage: 'narration', ...progress });
    const pkg = await prepareNarration(narration, request, markdown, story, directory, index, context);
    const scene = pkg.scenes[index];
    if (!scene) return null;
    const { instructions, ...input } = buildSceneAgentInput(pkg, scene.id, previousFrame);
    const planning = scenePlanningContext(story, index, plan);
    const packet = { ...input, planning, request: { title: request.title, topic: request.topic } };
    const contract = plan?.scenes[index] ? { keep: plan.scenes[index].carry, remove: plan.scenes[index].cleanup } : undefined;
    const assemble = (output: string) => attachTimingPrelude(sceneSource(output), input, contract);
    const diagnostics: string[] = [];
    // Scoped to this immutable narration/previous-frame context; failures are never cached.
    const verified = new Map<string, { candidate: SceneCandidate; finalFrame: Frame }>();
    const validateCandidate = async (source: string, checkQuality = true) => {
      signal.throwIfAborted();
      const key = `${checkQuality}\0${source}`;
      const cached = verified.get(key);
      if (cached) return cached;
      try {
        const { compiled, finalFrame } = await validateSceneAgainstNarration(source, pkg, scene.id, previousFrame, models.metadata(), await models.atomsCatalog());
        if (Math.abs(compiled.duration - scene.durationSec) > 1e-6) throw new Error(`The scene must last ${scene.durationSec} seconds; it currently lasts ${compiled.duration}. Add the remaining time with a final s.wait().`);
        if (plan) validateScenePlan(compiled, finalFrame, plan.scenes[index]);
        if (checkQuality) validateSceneQuality(compiled);
        if (verified.size >= 4) verified.delete(verified.keys().next().value!);
        const result = { candidate: { source, compiled, previous: previousFrame, models: models.metadata(), assetCatalog: await models.atomsCatalog() }, finalFrame };
        verified.set(key, result);
        return result;
      } catch (error) {
        diagnostics.push(validationMessage(error));
        if (diagnostics.length > 20) diagnostics.shift();
        logEvent('scene.validation_failed', { videoId, sceneIndex: index, attempt: diagnostics.length }, 'warn');
        await atomicWrite(join(directory, `scene-${index}.diagnostics.json`), JSON.stringify(diagnostics, null, 2));
        throw error;
      }
    };
    const validateSource = async (source: string, checkQuality = true) => structuredClone((await validateCandidate(sceneSource(source), checkQuality)).finalFrame);
    const path = join(directory, subtitles ? `scene-${index}.subtitles.js` : `scene-${index}.js`);
    let source = await readSaved(path);
    if (source) {
      context.onProgress?.({ stage: 'validating', ...progress });
      // Published scenes stay playable when later quality policy tightens.
      const finalFrame = await validateSource(source, false);
      await atomicWrite(join(directory, `scene-${index}.final-frame.json`), JSON.stringify(finalFrame));
      logEvent('scene.reused', { videoId, sceneIndex: index, cached: true });
    } else {
      context.onProgress?.({ stage: 'scene', ...progress });
      const styles = scenePacket(lessonStyles, planning.current?.references);
      const visualReferences = styleAudit(styles), attached = styleImages(styles, context.images);
      const molecular = visualReferences.familyIds.includes('molecular-mechanisms');
      const modelCatalog = molecular ? await bundledModelCatalog() : [];
      // The prompt carries a compact inherited frame; the exact frame stays host-side (validation, rendering, s.previous).
      const sceneInput = () => ({ ...packet, previousFrame: compactFrame(previousFrame), visualReferences, modelAssets: models.metadata(), modelAssetContext: models.context(), modelCatalog });
      const scenePrompt = () => `Implement this scene from the authoritative narration packet and lesson plan:\n${JSON.stringify(sceneInput())}`;
      const omitted = molecular ? molecularReferenceOmissions(!!planning.current?.interactions?.length) : [];
      const [apiReference, craft, molecularCraft] = await Promise.all([reference(visualReferences.familyIds, omitted),
        loadPrompt('scene-craft'), molecular ? loadPrompt('molecular-craft') : '']);
      const reviewDirectory = join(directory, 'scene-inspection', `${index}-${crypto.randomUUID()}`);
      let inspectionNumber = 0;
      const record = async (kind: string, candidate: SceneCandidate, report: unknown) => {
        await mkdir(reviewDirectory, { recursive: true, mode: 0o700 });
        const prefix = join(reviewDirectory, `${++inspectionNumber}-${kind}`);
        await atomicWrite(`${prefix}.js`, candidate.source);
        await atomicWrite(`${prefix}.json`, JSON.stringify(report, null, 2));
        return prefix;
      };
      // Atoms bytes join the candidate only for the worker call (only referenced assets), never the validation cache.
      const withAtoms = async (candidate: SceneCandidate): Promise<SceneCandidate> => ({ ...candidate, atoms: await models.sceneAtoms(candidate.compiled) });
      const sceneTools: NonNullable<AgentTask['sceneTools']> = {
        inspect: async (output, inspection, toolSignal) => {
          const start = performance.now(), { candidate } = await validateCandidate(assemble(output));
          const report = await inspectInWorker(await withAtoms(candidate), inspection, toolSignal);
          const elapsedMs = performance.now() - start;
          await record('inspect', candidate, { ...report, elapsedMs });
          logEvent('scene.inspected', { videoId, sceneIndex: index, elapsedMs, warnings: report.warnings.length });
          return report;
        },
        ...(options.preview ? { preview: (async (output, preview, toolSignal) => {
          const start = performance.now(), { candidate } = await validateCandidate(assemble(output));
          const samples = await sampleInWorker(await withAtoms(candidate), preview, toolSignal);
          const frames = await options.preview!.render(candidate.compiled, samples, toolSignal, await models.forRendering());
          const elapsedMs = performance.now() - start;
          const prefix = await record('preview', candidate, { times: frames.map(f => f.time), focusObjectId: preview.focusObjectId, elapsedMs });
          for (let i = 0; i < frames.length; i++) await atomicWrite(`${prefix}-${i}.png`, Buffer.from(frames[i].image.data, 'base64'));
          logEvent('scene.previewed', { videoId, sceneIndex: index, elapsedMs, frames: frames.length });
          return frames;
        }) satisfies NonNullable<AgentTask['sceneTools']>['preview'] } : {}),
      };
      // Stable text first: the timing contract, craft, and API reference are identical across this
      // lesson's scenes and its review/repair calls, so the provider can reuse that cached prefix.
      const task: AgentTask = {
        systemPrompt: [instructions, craft, apiReference, molecularCraft, styleInstructions(styles), attached.roleMap,
          options.preview ? '' : 'Rendered preview is unavailable for this run: rely on inspect_scene and validation feedback.'].filter(Boolean).join('\n\n'),
        prompt: scenePrompt(), publishModel: models.publish, outputMode: 'validated-reference', cacheKey: `aha-${videoId}`,
        validate: async output => { await validateSource(assemble(output)); }, signal, images: attached.images,
        logContext: { videoId, sceneIndex: index, stage: 'scene' }, sceneTools,
        onMetrics: metricsSink(join(directory, `scene-${index}.author.metrics.json`), atomicWrite, readSaved),
      };
      await atomicWrite(join(directory, `scene-${index}.instructions.json`), JSON.stringify(instructionSnapshot(task.systemPrompt)));
      await atomicWrite(join(directory, `scene-${index}.prompt.md`), `${task.systemPrompt}\n\n${task.prompt}`);
      const pendingPath = join(directory, `scene-${index}.candidate.js`);
      source = await readSaved(pendingPath);
      if (!source) {
        source = assemble(await logStage({ videoId, sceneIndex: index, stage: 'scene' }, () => runWithValidationRecovery(runner, task,
          { diagnosticsPath: join(directory, `scene-${index}.author-retries.json`), prompt: scenePrompt, maxAttempts: 3, exhaustedCode: 'RECOVERY_EXHAUSTED' })));
        await atomicWrite(pendingPath, source);
      }
      context.onProgress?.({ stage: 'validating', ...progress });
      source = await (options.visualGate ?? reviewGeneratedScene)({ runner, source, input: { ...packet, visualReferences }, task: { ...task, prompt: scenePrompt() },
        stylePacket: styles, sourceImages: context.images, assemble, assetCatalog: await models.atomsCatalog(),
        // The reviewer judges frames against narration, plan and science; it does not need the authoring manual.
        reviewContract: [instructions, styleInstructions(styles), attached.roleMap].filter(Boolean).join('\n\n'),
        resources: async () => ({ assetCatalog: await models.atomsCatalog(), models: await models.forRendering() }),
        freshAuthor: async notes => assemble(await logStage({ videoId, sceneIndex: index, stage: 'scene' }, () => runWithValidationRecovery(runner,
          { ...task, prompt: `${scenePrompt()}\n\n${notes}` }, { diagnosticsPath: join(directory, `scene-${index}.fresh-retries.json`), prompt: () => `${scenePrompt()}\n\n${notes}`, maxAttempts: 2, exhaustedCode: 'RECOVERY_EXHAUSTED' }))),
        directory, index, videoId, signal, validate: validateSource, models: await models.forRendering() });
      const finalFrame = await validateSource(source);
      signal.throwIfAborted();
      await atomicWrite(path, source);
      await atomicWrite(join(directory, `scene-${index}.final-frame.json`), JSON.stringify(finalFrame));
    }
    const audio = subtitles ? wav(silence(scene.durationSec)) : new Uint8Array(await readFile(await narration.audio(owner, pkg.id, scene.audio.id)));
    return { audio, scene: { id: scene.id, index, source, assets: structuredClone(models.assets), duration: scene.durationSec,
      audio: { id: scene.audio.id },
      narration: scene.utterances.map(utterance => utterance.text).join(' '), visualDescription: scene.context,
      words: scene.utterances.flatMap(utterance => utterance.words.map(word => ({ id: word.id, text: word.text, start: word.startSec, end: word.endSec }))),
      captions: scene.utterances.flatMap(utterance => utterance.sentences.map(sentence => ({ start: sentence.startSec, end: sentence.endSec, text: sentence.text }))),
    } };
  };
}
