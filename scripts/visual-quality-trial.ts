import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentTask, AgentRunMetrics } from '../backend/src/agents/runtime.js';
import type { NarrationService } from '../backend/src/narration/service.js';
import type { VideoRequest } from '../shared/video/contract.js';
import type { Frame } from 'animlib/core';

export type Targets = { sceneCount: number; durationSec: [number, number]; narrationWords: [number, number] };
type TargetScene = { index: number; duration: number; narration?: string; nativeApproved: boolean };
export function assessTargets(targets: Targets, planned: number | undefined, scenes: TargetScene[]) {
  const durationSec = scenes.reduce((n, s) => n + s.duration, 0);
  const narrationWords = scenes.reduce((n, s) => n + (s.narration?.trim().match(/\S+/g)?.length ?? 0), 0);
  const checks = {
    sceneCount: scenes.length === targets.sceneCount,
    plannedScenesDelivered: planned !== undefined && planned > 0 && scenes.length === planned
      && new Set(scenes.map(s => s.index)).size === planned && scenes.every(s => s.index >= 0 && s.index < planned),
    duration: durationSec >= targets.durationSec[0] && durationSec <= targets.durationSec[1],
    words: narrationWords >= targets.narrationWords[0] && narrationWords <= targets.narrationWords[1],
    nativeCoverage: scenes.length > 0 && scenes.every(s => s.nativeApproved),
  };
  return { ...checks, passed: Object.values(checks).every(Boolean), durationSec, narrationWords };
}

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const sha = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex');
const json = async (path: string) => JSON.parse(await readFile(path, 'utf8'));
async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? files(join(directory, e.name)) : [join(directory, e.name)]))).flat().sort();
}
export async function referenceImages(paths: string[]) {
  return await Promise.all(paths.map(async path => {
    const absolute = resolve(path), extension = extname(path).toLowerCase();
    const mimeType = extension === '.png' ? 'image/png' : ['.jpg', '.jpeg'].includes(extension) ? 'image/jpeg' : undefined;
    if (!mimeType) throw Error('Reference images must be PNG or JPEG: ' + path);
    const bytes = await readFile(absolute);
    return { path: absolute, metadata: { name: basename(path), mimeType, size: bytes.length, sha256: sha(bytes) },
      image: { type: 'image' as const, mimeType, data: bytes.toString('base64') } };
  }));
}
async function main() {
  const args = process.argv.slice(2);
  const value = (flag: string, fallback?: string) => {
    const i = args.indexOf(flag);
    if (i < 0) return fallback;
    if (!args[i + 1] || args[i + 1].startsWith('--')) throw Error('Missing value for ' + flag);
    return args[i + 1];
  };
  const label = value('--label', 'baseline')!, caseId = value('--case', 'enzyme')!;
  if (![label, caseId].every(v => /^[a-z][a-z0-9-]*$/.test(v))) throw Error('Use simple case/label names.');
  const data = join(repo, 'data/visual-quality-eval');
  const snapshotPath = resolve(value('--snapshot', join(data, 'snapshots', label + '.json'))!);
  const casesPath = join(repo, 'scripts/fixtures/visual-quality-cases.json');
  const cases = await json(casesPath) as { id: string; request: VideoRequest; expectation: string; targets: Targets }[];
  const testCase = cases.find(c => c.id === caseId);
  if (!testCase || testCase.request.sceneRequest || testCase.request.narrationMode !== 'subtitles') throw Error('Choose a full-lesson subtitle case.');
  const imagePaths = args.flatMap((arg, index) => {
    if (arg !== '--reference-image') return [];
    const path = args[index + 1];
    if (!path || path.startsWith('--')) throw Error('Missing value for --reference-image');
    return [path];
  });
  const references = await referenceImages(imagePaths);
  if (references.length) testCase.request = { ...testCase.request, uploads: references.map(reference => reference.metadata) };
  const referenceIdentity = (items: Awaited<ReturnType<typeof referenceImages>>) => items.map(({ path, metadata }) => ({ path, ...metadata }));
  const variant = value('--variant-dir');
  const variantDirectory = variant ? resolve(repo, variant) : undefined;
  const fragments: { name: string; original: string; replacement: string }[] = [];
  if (variantDirectory) {
    const names = (await readdir(variantDirectory)).filter(n => n.endsWith('.md')).sort();
    if (JSON.stringify(names) !== JSON.stringify(['guidance.md', 'story-review.md'])) throw Error('Only guidance.md and story-review.md replacements are allowed.');
    for (const name of names) fragments.push({ name,
      original: await readFile(join(repo, 'backend/prompts', name), 'utf8'),
      replacement: await readFile(join(variantDirectory, name), 'utf8') });
    if (fragments.some(f => !f.replacement.trim() || f.original === f.replacement)) throw Error('Both candidate fragments must be nonempty changes.');
  }
  const { agentConfig, agentFailure } = await import('../backend/src/agents/config.js');
  const { MAX_REVIEW_ROUNDS } = await import('../backend/src/agents/recovery.js');
  const config = agentConfig({ ...process.env, AGENT_MODEL: 'gpt-6-astra', AGENT_THINKING: 'high',
    AGENT_SCENE_OUTPUT_MODE: 'validated-reference', AGENT_SCENE_TIMING_MODE: 'host' });
  const previewExecutable = resolve(value('--preview-chromium', process.env.SCENE_PREVIEW_CHROMIUM ?? '/usr/bin/chromium')!);
  const previewNoSandbox = process.env.SCENE_PREVIEW_NO_SANDBOX === '1';
  const previewExecutableSha256 = sha(await readFile(previewExecutable));
  const settings = { model: config.model, provider: config.provider, authMode: config.authMode, thinking: config.thinking,
    outputMode: config.sceneOutputMode, timingMode: config.sceneTimingMode, optionalPreview: true, previewExecutable, previewExecutableSha256, previewNoSandbox,
    timeoutMinutes: 35, maximumScenes: 3, normalReviewRounds: MAX_REVIEW_ROUNDS, trialRetries: 0 };
  const roots = ['backend/src', 'backend/prompts', 'backend/scripts', 'backend/dist', 'shared/animlib/src', 'shared/animlib/dist',
    'shared/animlib/docs', 'shared/animlib/tools', 'shared/video', 'node_modules/@earendil-works/pi-ai/dist',
    'node_modules/@earendil-works/pi-agent-core/dist', 'node_modules/@earendil-works/pi-coding-agent/dist', 'node_modules/pi-web-access/dist'];
  const fixed = ['package.json', 'package-lock.json', 'backend/package.json', 'shared/animlib/package.json',
    'scripts/visual-quality-trial.ts', 'scripts/visual-quality-trial.test.ts', 'scripts/fixtures/visual-quality-cases.json'];
  async function inventory() {
    const paths = [...fixed.map(p => join(repo, p)), ...(await Promise.all(roots.map(p => files(join(repo, p))))).flat()];
    const out: Record<string, string> = {};
    for (const path of paths.sort()) out[relative(repo, path).replaceAll('\\', '/')] = sha(await readFile(path));
    return out;
  }
  const inputs = { settings, referenceImages: referenceIdentity(references), variantDirectory: variantDirectory ?? null,
    variantHashes: Object.fromEntries(fragments.map(f => [f.name, sha(f.replacement)])), files: await inventory() };
  if (args.includes('--freeze')) {
    await mkdir(dirname(snapshotPath), { recursive: true });
    await writeFile(snapshotPath, JSON.stringify({ schemaVersion: 1, capturedAt: new Date().toISOString(), checkout: repo,
      commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), ...inputs }, null, 2), { flag: 'wx' });
  }
  const snapshot = await json(snapshotPath);
  const assertFrozen = async () => {
    if (sha(await readFile(previewExecutable)) !== snapshot.settings.previewExecutableSha256) throw Error('Frozen Chromium executable changed.');
    if (JSON.stringify(snapshot.referenceImages ?? []) !== JSON.stringify(referenceIdentity(await referenceImages(imagePaths)))) throw Error('Frozen reference images changed or reordered.');
    if (snapshot.checkout !== repo || JSON.stringify(snapshot.settings) !== JSON.stringify(settings)
      || snapshot.variantDirectory !== (variantDirectory ?? null)
      || JSON.stringify(snapshot.variantHashes) !== JSON.stringify(inputs.variantHashes)
      || JSON.stringify(snapshot.files) !== JSON.stringify(await inventory())) throw Error('Frozen source/settings/case inputs changed; create a distinct snapshot.');
    for (const f of fragments) if (sha(await readFile(join(variantDirectory!, f.name))) !== snapshot.variantHashes[f.name]) throw Error('Frozen candidate changed.');
  };
  await assertFrozen();
  if (args.includes('--dry-run') || args.includes('--freeze')) {
    console.log(JSON.stringify({ dryRun: true, label, caseId, settings, snapshotPath, snapshotSha256: sha(await readFile(snapshotPath)),
      sourceFiles: Object.keys(snapshot.files).length, variantFiles: Object.keys(inputs.variantHashes), request: testCase.request,
      targets: testCase.targets, referenceImages: inputs.referenceImages, allCaseTargets: cases.map(c => ({ id: c.id, ...c.targets })), inference: false }, null, 2));
    return;
  }

  const { PiAgentRunner, AGENT_COMPLETION_INSTRUCTIONS } = await import('../backend/src/agents/runtime.js');
  const { createPiGenerator } = await import('../backend/src/agents/generator.js');
  const { ChromiumScenePreview } = await import('../backend/src/agents/scene-preview.js');
  const { atomicWrite } = await import('../backend/src/narration/service.js');
  const id = randomUUID(), outputRoot = join(data, 'runs', label, caseId), directory = join(outputRoot, id);
  await mkdir(directory, { recursive: true });
  process.env.MODEL_ASSET_DIR = join(directory, 'model-assets');
  const result: any = { schemaVersion: 1, label, caseId, id, pid: process.pid, directory, status: 'running',
    createdAt: new Date().toISOString(), request: testCase.request, referenceImages: inputs.referenceImages, expectation: testCase.expectation, requestedTargets: testCase.targets,
    settings, snapshotPath, snapshotSha256: sha(await readFile(snapshotPath)), tasks: [], scenes: [],
    boundary: 'Fresh production createPiGenerator/PiAgentRunner: lesson planning/editorial review, subtitle timing, all planned scenes, compiler/inspection, mandatory native rendering/review/recovery. Current production recovery policy unchanged. No seeded lesson or source edits. Library storage/HTTP/thumbnail/export encoding outside this content pipeline trial.',
    inputCapture: 'Effective task system/user/completion/images and host scene/model tool inputs/results captured. SDK-injected tool schemas and final provider-turn message bodies are NOT captured. Generator prompt snapshots precede isolated fragment replacement.',
    mediaVerification: 'Native sampled evidence only; continuous playback, encoded output and interactive behavior require separate review.' };
  const save = () => atomicWrite(join(directory, 'result.json'), JSON.stringify(result, null, 2));
  await atomicWrite(join(directory, 'request.json'), JSON.stringify(testCase.request, null, 2));
  for (const [index, reference] of references.entries()) {
    await atomicWrite(join(directory, `reference-${index}.${reference.image.mimeType === 'image/png' ? 'png' : 'jpg'}`), Buffer.from(reference.image.data, 'base64'));
  }
  await atomicWrite(join(directory, 'snapshot.json'), JSON.stringify(snapshot, null, 2));
  await save();
  console.log(JSON.stringify({ event: 'trial.started', id, pid: process.pid, label, caseId, directory }));
  const pi = new PiAgentRunner(config);
  let number = 0;
  const runner = { async run(task: AgentTask) {
    await assertFrozen();
    const n = number++, index = task.logContext?.sceneIndex;
    const stage = index === undefined ? task.logContext?.stage ?? 'unknown'
      : task.logContext?.stage === 'review' ? 'visual-review' : task.logContext?.stage === 'repair' ? 'visual-repair' : task.logContext?.stage ?? 'scene';
    if (index !== undefined) {
      const lesson = await json(join(directory, 'lesson.json'));
      if (lesson.plan.scenes.length > settings.maximumScenes) throw Error('Planner exceeded three-scene trial guard.');
    }
    const matches: { name: string; start: number; end: number; replacement: string }[] = [];
    for (const f of fragments) {
      const start = task.systemPrompt.indexOf(f.original);
      if (start >= 0) {
        if (task.systemPrompt.indexOf(f.original, start + f.original.length) >= 0) throw Error('Ambiguous prompt fragment ' + f.name);
        matches.push({ name: f.name, start, end: start + f.original.length, replacement: f.replacement });
      }
    }
    const expected = index !== undefined ? [] : stage === 'draft' ? ['guidance.md'] : stage === 'review' ? ['guidance.md', 'story-review.md'] : [];
    if (variantDirectory && JSON.stringify(matches.map(m => m.name).sort()) !== JSON.stringify(expected.sort())) throw Error('Candidate stage coverage mismatch: ' + stage);
    matches.sort((a, b) => a.start - b.start);
    if (matches.some((m, i) => i > 0 && m.start < matches[i - 1].end)) throw Error('Overlapping prompt fragments.');
    let system = '', cursor = 0;
    for (const m of matches) { system += task.systemPrompt.slice(cursor, m.start) + m.replacement; cursor = m.end; }
    system += task.systemPrompt.slice(cursor);
    const mode = task.outputMode ?? 'text';
    const completion = AGENT_COMPLETION_INSTRUCTIONS[mode] + (task.sceneTools && mode === 'validated-reference'
      ? '\nYou may also select a candidateId returned by inspect_scene or preview_scene; both run the same host validation before inspection. No extra validate_output call is needed for that candidate.' : '');
    const prefix = join(directory, 'task-' + n + '-' + stage);
    const entry: any = { number: n, stage, sceneIndex: index, status: 'running', mode, matches: matches.map(m => m.name),
      originalSystemSha256: sha(task.systemPrompt), effectiveSystemSha256: sha(system), systemWithCompletionSha256: sha(system + completion),
      userSha256: sha(task.prompt), images: [], tools: [], metrics: null };
    result.tasks.push(entry); result.stage = stage;
    for (const [suffix, text] of [['system', system], ['completion', completion], ['user', task.prompt]]) await atomicWrite(prefix + '.' + suffix + '.txt', text);
    for (const [i, image] of (task.images ?? []).entries()) {
      const bytes = Buffer.from(image.data, 'base64'), path = prefix + '.image-' + i + '.' + (image.mimeType === 'image/jpeg' ? 'jpg' : 'png');
      await atomicWrite(path, bytes); entry.images.push({ path, mimeType: image.mimeType, sha256: sha(bytes) });
    }
    // Read-only evidence copy before the production gate prunes older attempts.
    if (stage.startsWith('visual-')) {
      const state = await json(join(directory, 'scene-' + index + '.visual-state.json'));
      const evidencePath = join(directory, 'evidence', 'scene-' + index, String(state.attempt));
      await cp(join(directory, 'scene-' + index + '.visual', String(state.attempt)), evidencePath, { recursive: true });
      entry.nativeAttempt = state.attempt; entry.nativeEvidencePath = evidencePath;
    }
    await atomicWrite(prefix + '.effective.json', JSON.stringify(entry, null, 2)); await save();
    console.log(JSON.stringify({ event: 'trial.task.start', id, caseId, number: n, stage, sceneIndex: index }));
    const tracked = <T extends (...args: any[]) => Promise<any>>(name: string, fn: T): T => (async (...input: Parameters<T>) => {
      const t: any = { name, startedAt: new Date().toISOString(), status: 'running' }, start = performance.now();
      const toolPath = prefix + '.tool-' + entry.tools.length; entry.tools.push(t);
      await atomicWrite(toolPath + '.input.json', JSON.stringify(input.filter(v => !(v instanceof AbortSignal)), null, 2));
      try { const output = await fn(...input); await atomicWrite(toolPath + '.output.json', JSON.stringify(output, null, 2)); t.status = 'complete'; return output; }
      catch (error) { t.status = 'failed'; throw error; }
      finally { t.elapsedMs = performance.now() - start; t.path = toolPath; }
    }) as T;
    const start = performance.now();
    try {
      const output = await pi.run({ ...task, systemPrompt: system,
        ...(task.publishModel ? { publishModel: tracked('publish_model', task.publishModel) } : {}),
        ...(task.readPreviousGeometry ? { readPreviousGeometry: tracked('read_previous_geometry', task.readPreviousGeometry) } : {}),
        ...(task.sceneTools ? { sceneTools: { inspect: tracked('inspect_scene', task.sceneTools.inspect),
          ...(task.sceneTools.preview ? { preview: tracked('preview_scene', task.sceneTools.preview) } : {}) } } : {}),
        onMetrics(metrics: AgentRunMetrics) { entry.metrics = metrics; task.onMetrics?.(metrics); } });
      await atomicWrite(prefix + '.output.txt', output); entry.status = 'complete'; return output;
    } catch (error) { entry.status = 'failed'; throw error; }
    finally { entry.elapsedMs = performance.now() - start; await atomicWrite(prefix + '.metrics.json', JSON.stringify(entry, null, 2)); await save();
      console.log(JSON.stringify({ event: 'trial.task.finish', id, caseId, number: n, stage, status: entry.status, elapsedMs: entry.elapsedMs })); }
  } };
  const preview = new ChromiumScenePreview(previewExecutable, previewNoSandbox);
  const generate = createPiGenerator(runner, { available: false } as NarrationService, outputRoot,
    { outputMode: config.sceneOutputMode, timingMode: config.sceneTimingMode, preview });
  const started = performance.now(), signal = AbortSignal.timeout(settings.timeoutMinutes * 60_000);
  let previousFrame: Frame | undefined;
  try {
    for (let index = 0; index < settings.maximumScenes; index++) {
      const output = await generate(testCase.request, index, { owner: 'visual-quality-eval', videoId: id, signal, previousFrame, ...(references.length ? { images: references.map(reference => reference.image) } : {}) });
      if (!output) break;
      const framePath = join(directory, 'scene-' + index + '.final-frame.json');
      const review = await json(join(directory, 'scene-' + index + '.visual-review.json'));
      const scene = { ...output.scene, sourceSha256: sha(output.scene.source), visualReview: review,
        nativeApproved: review.approved === true && review.sourceSha256 === sha(output.scene.source),
        previousFrameSha256: previousFrame ? sha(JSON.stringify(previousFrame)) : null, finalFrameSha256: sha(await readFile(framePath)) };
      result.scenes.push(scene); previousFrame = await json(framePath);
      await atomicWrite(join(directory, 'scene-' + index + '.silent-clock.wav'), output.audio);
      const lesson = await json(join(directory, 'lesson.json'));
      result.plannedSceneCount = lesson.plan.scenes.length; result.editorialAttempt = lesson.editorialReview.attempt;
      if (result.plannedSceneCount > settings.maximumScenes) throw Error('Planner exceeded three-scene trial guard.');
      await save();
      if (index + 1 === result.plannedSceneCount) break;
    }
    if (!result.scenes.length || result.scenes.length !== result.plannedSceneCount) throw Error('Full planned lesson did not complete.');
    await assertFrozen(); result.status = 'complete';
  } catch (error) {
    const failure = agentFailure(error);
    result.status = 'failed'; result.error = { code: failure.code, message: failure.message };
    result.localError = error instanceof Error ? error.message : String(error); process.exitCode = 1;
  } finally {
    await preview.close().catch(error => { result.previewCloseError = error instanceof Error ? error.message : String(error); });
    result.elapsedMs = performance.now() - started;
    result.targets = assessTargets(testCase.targets, result.plannedSceneCount, result.scenes);
    const known = result.tasks.filter((t: any) => t.metrics);
    const turns = known.flatMap((t: any) => t.metrics.turns);
    const sum = (key: string) => turns.reduce((n: number, t: any) => n + (t[key] ?? 0), 0);
    const reasoningKnown = turns.filter((t: any) => t.reasoningTokens !== undefined);
    result.effort = { taskCount: result.tasks.length, metricsTaskCount: known.length, missingMetricsTasks: result.tasks.length - known.length,
      providerCalls: known.length ? known.reduce((n: number, t: any) => n + t.metrics.providerCalls, 0) : null,
      providerCallsBoundary: 'Logical provider stream calls; excludes transport retry count.',
      turnCount: turns.length, inputTokens: turns.length ? sum('inputTokens') : null, outputTokens: turns.length ? sum('outputTokens') : null,
      cacheReadTokens: turns.length ? sum('cacheReadTokens') : null, reasoningTokens: reasoningKnown.length === turns.length && turns.length ? sum('reasoningTokens') : null,
      knownReasoningTokens: reasoningKnown.length ? sum('reasoningTokens') : null, reasoningUnknownTurns: turns.length - reasoningKnown.length };
    try { const assets = await files(process.env.MODEL_ASSET_DIR!); result.assetFiles = {};
      for (const path of assets) result.assetFiles[relative(directory, path)] = sha(await readFile(path));
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; result.assetFiles = {}; }
    await save();
    console.log(JSON.stringify({ event: 'trial.finished', id, label, caseId, status: result.status, directory, elapsedMs: result.elapsedMs,
      targets: result.targets, effort: result.effort, error: result.error }));
  }
}
if (import.meta.main) await main();
