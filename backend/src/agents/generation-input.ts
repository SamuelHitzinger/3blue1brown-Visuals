import { join } from 'node:path';
import { createHash } from 'node:crypto';
import type { Generator, GenerationContext } from '../videos.js';
import { parseStoryline } from '../narration/markdown.js';
import { atomicWrite, readSaved } from '../files.js';
import type { NarrationService } from '../narration/service.js';
import { buildSubtitlePackage } from '../narration/subtitles.js';
import { hash } from '../narration/audio.js';
import type { NarrationScenePackage } from '../narration/types.js';
import { AgentError } from './config.js';
import type { AgentRunner } from './runtime.js';
import { parsePlannedLesson, validateStory } from './planning.js';
import type { PlannedLesson } from './planning.js';
import { authorReviewedLesson, lessonStyles } from './editorial.js';
import type { EditorialCapabilities } from './editorial.js';
import { styleReferenceIds } from './visual-references.js';
import { logEvent, logStage } from '../logging.js';

/** Resume the approved lesson without rewriting its script or paid speech identity. */
export async function prepareLesson(runner: AgentRunner, request: Parameters<Generator>[0], directory: string, context: GenerationContext,
  capabilities: EditorialCapabilities = {}) {
  const { owner, videoId, signal } = context;
  const fingerprint = createHash("sha256").update(JSON.stringify({ owner, request })).digest("hex");
  const prior = await readSaved(join(directory, "request.sha256"));
  if (prior && prior !== fingerprint) throw new AgentError("CONTEXT", "Saved generation belongs to a different request.");
  if (!prior) await atomicWrite(join(directory, "request.sha256"), fingerprint);
  const lessonPath = join(directory, 'lesson.json');
  const cached = await readSaved(lessonPath);
  // Older versions saved script.md or started narration before lesson.json existed. Refuse them before any
  // model call (including style routing), so they fail terminally instead of being replanned or retried.
  if (!cached && (await readSaved(join(directory, 'script.md')) !== undefined || await readSaved(join(directory, 'narration-id')) !== undefined)) {
    throw new AgentError('INCOMPATIBLE', 'This unfinished video was planned by an older version of Aha. Delete it and create it again.');
  }
  const styles = await lessonStyles(runner, request, directory, signal, capabilities.styleCatalogPath);
  let lesson: PlannedLesson;
  if (cached) {
    try { lesson = parsePlannedLesson(cached, request, styleReferenceIds(styles)); }
    catch { throw new AgentError('INCOMPATIBLE', 'This unfinished video was planned by an older version of Aha. Delete it and create it again.'); }
    logEvent('script.reused', { videoId, cached: true });
  } else {
    context.onProgress?.({ stage: 'script' });
    const reviewed = await logStage({ videoId, stage: 'script' }, () => authorReviewedLesson(runner, request, directory, signal, { ...capabilities, images: context.images, videoId, styles }));
    signal.throwIfAborted();
    // The atomic envelope is authoritative; script.md is a readable export for local review.
    await atomicWrite(lessonPath, JSON.stringify(reviewed, null, 2));
    await atomicWrite(join(directory, "script.md"), reviewed.markdown);
    lesson = reviewed;
  }
  const story = parseStoryline(lesson.markdown); validateStory(story);
  return { markdown: lesson.markdown, story, plan: lesson.plan, styles };
}

/** Wait for one durable speech scene, or reuse the deterministic subtitle timing. */
export async function prepareNarration(narration: NarrationService, request: Parameters<Generator>[0], markdown: string,
  story: ReturnType<typeof parseStoryline>, directory: string, index: number, context: GenerationContext): Promise<NarrationScenePackage> {
  const { owner, videoId, signal } = context;
  if (request.narrationMode === 'subtitles') {
    const path = join(directory, 'subtitles.json');
    const cached = await readSaved(path);
    const packet: NarrationScenePackage = cached ? JSON.parse(cached) : buildSubtitlePackage(story);
    if (packet.scriptHash !== hash(markdown) || packet.timingBasis !== 'subtitle-reading') throw new AgentError('CONTEXT', 'Subtitle timing belongs to a different script.');
    if (!cached) await atomicWrite(path, JSON.stringify(packet));
    return packet;
  } else {
    const narrationId = await readSaved(join(directory, "narration-id"));
    const job = narrationId ? await narration.get(owner, narrationId) : await narration.submit(owner, markdown);
    if (!narrationId) await atomicWrite(join(directory, "narration-id"), job.id);
    if (job.status === 'interrupted' || job.status === 'failed') await narration.retry(owner, job.id);
    return await logStage({ videoId, narrationId: job.id, stage: 'narration', sceneIndex: index }, async () => {
      // Poll only local durable state; the speech service owns its work and retry policy.
      while (true) {
        signal.throwIfAborted();
        const ready = await narration.scenePackage(owner, job.id, index);
        if (ready && ready.scriptHash !== hash(markdown)) throw new AgentError('INCOMPATIBLE', 'Saved narration belongs to a different script.');
        if (ready) return ready;
        const status = await narration.get(owner, job.id);
        if (status.status === "failed" || status.status === "interrupted") throw new AgentError(status.error?.code ?? "NARRATION", "Narration is waiting for recovery.");
        await new Promise<void>((resolve, reject) => {
          const abort = () => { clearTimeout(timer); reject(signal.reason); };
          const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, 200);
          signal.addEventListener("abort", abort, { once: true });
        });
      }
    });
  }
}
