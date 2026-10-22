import { createAgentUsageObserver } from '../token-usage.js';
import { createAgentSession, DefaultResourceLoader, defineTool, SessionManager, SettingsManager } from "@earendil-works/pi-coding-agent";
import type { ModelRuntime, ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { AssistantMessage, ImageContent } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import { createModelRuntime } from "./auth.js";
import { agentConfig, AgentError, agentFailure } from "./config.js";
import type { AgentConfig } from "./config.js";
import { SceneCompileError } from 'animlib/core';
import { setTimeout as delay } from 'node:timers/promises';
import { logEvent } from '../logging.js';
import type { LogFields } from '../logging.js';
import { fileURLToPath } from 'node:url';
import type { InspectionOptions, InspectionReport, PreviewOptions } from './scene-inspection.js';
import type { PreviewFrame } from './scene-preview.js';

const webAccessExtension = fileURLToPath(import.meta.resolve('pi-web-access/dist/index.js'));

export function validationMessage(error: unknown): string {
  if (error instanceof SceneCompileError) {
    const d = error.diagnostic;
    return `${d.code}${d.line !== undefined ? ` at line ${d.line}${d.column !== undefined ? `:${d.column}` : ''}` : ''}: ${d.message}${d.hint ? `\nHint: ${d.hint}` : ''}`;
  }
  return error instanceof Error ? error.message : 'Invalid output.';
}

export interface AgentTurnMetrics {
  index: number;
  elapsedMs: number;
  providerMs: number;
  stopReason: AssistantMessage['stopReason'];
  inputTokens: number;
  outputTokens: number;
  /** A subset of outputTokens; undefined when the provider does not report it. */
  reasoningTokens?: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  textChars: number;
  toolArgumentChars: number;
}
export interface AgentValidationMetrics { kind: 'tool' | 'final'; elapsedMs: number; valid: boolean }
export interface AgentRunMetrics {
  elapsedMs: number;
  /** Logical provider stream calls, not transport retries or HTTP requests. */
  providerCalls: number;
  turns: AgentTurnMetrics[];
  validations: AgentValidationMetrics[];
}
/** Appends each run's metrics to a JSON array file (all runs of one stage), for cost and loop analysis. */
export function metricsSink(path: string, write: (path: string, text: string) => Promise<void>, read?: (path: string) => Promise<string | undefined>): (metrics: AgentRunMetrics) => void {
  // Resumed generation appends to the runs already recorded instead of overwriting them.
  let queue: Promise<AgentRunMetrics[]> = (read ? read(path).then(text => { const saved = text ? JSON.parse(text) : []; return Array.isArray(saved) ? saved : []; }) : Promise.resolve([])).catch(() => []);
  return metrics => {
    queue = queue.then(async runs => { runs.push(metrics); await write(path, JSON.stringify(runs, null, 2)).catch(() => undefined); return runs; });
  };
}
export interface AgentTask {
  /** Host-owned asset publication, scoped to this generation job. */
  publishModel?: (input: { fixtureId?: string; url?: string; generated?: string; pdbId?: string; pdbChains?: string[]; representation?: 'atoms' | 'model'; assembly?: string; ligands?: boolean; license?: string; attribution?: string }, signal: AbortSignal) => Promise<unknown>;
  systemPrompt: string;
  prompt: string;
  validate?: (output: string) => Promise<void>;
  signal?: AbortSignal;
  images?: ImageContent[];
  logContext?: Pick<LogFields, 'videoId' | 'stage' | 'sceneIndex'>;
  outputMode?: 'text' | 'validated-reference' | 'submit-only';
  /** Provider prompt-cache routing key. Reuse it only for calls that never run concurrently. */
  cacheKey?: string;
  /** Scene-only, nonterminal tools. Sources still pass the authoritative validator. */
  sceneTools?: {
    inspect(output: string, options: InspectionOptions, signal: AbortSignal): Promise<InspectionReport>;
    preview?: (output: string, options: PreviewOptions, signal: AbortSignal) => Promise<PreviewFrame[]>;
  };
  /** Called once on success or failure; carries no prompt, source, credentials, or error text. */
  onMetrics?: (metrics: AgentRunMetrics) => void;
}
export const AGENT_COMPLETION_INSTRUCTIONS: Record<NonNullable<AgentTask['outputMode']>, string> = {
  text: '',
  'validated-reference': '\n\nOutput completion protocol: validate_output stores each valid complete output and returns its candidateId. You may review and revise it further. When finished, return only {"candidateId":"the chosen validated candidate ID"}. Do not repeat the source in your final response. This replaces earlier final-output formatting instructions only.',
  'submit-only': '\n\nOutput completion protocol: submit_output is the only output validation tool. Web research tools are available for gathering evidence before submission. submit_output validates your complete final output and finishes the task on success. If validation fails, it returns errors so you can repair and resubmit. When satisfied with correctness and explanatory quality, call submit_output with the complete final output as the only tool call in that turn. Do not submit a draft or repeat the source afterward. This replaces earlier final-output formatting and mandatory validate_output instructions only; all content and quality requirements still apply.',
};
export interface AgentRunner {
  run(task: AgentTask): Promise<string>;
  /** Production semantic routing; lightweight offline runners may use metadata scoring. */
  routeStyles?(task: AgentTask): Promise<string>;
}

/** One credential runtime, a fresh conversation for every script or scene. */
export class PiAgentRunner implements AgentRunner {
  routeStyles(task: AgentTask): Promise<string> { return this.run(task); }
  private runtime?: Promise<ModelRuntime>;
  constructor(readonly config: AgentConfig = agentConfig(), private runtimeFactory = () => createModelRuntime(config),
    private wait: (ms: number, signal?: AbortSignal) => Promise<void> = async (ms, signal) => { await delay(ms, undefined, { signal }); }) {}

  async run(task: AgentTask): Promise<string> {
    const started = performance.now();
    const metrics: AgentRunMetrics = { elapsedMs: 0, providerCalls: 0, turns: [], validations: [] };
    const sceneBudget = { inspections: 0, previews: 0 };
    try {
      const agentRunId = crypto.randomUUID();
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const result = await this.runAttempt(task, metrics, sceneBudget);
          if (attempt > 1) logEvent('agent.recovered', { ...task.logContext, agentRunId, providerAttempt: attempt });
          return result;
        } catch (error) {
          const failure = agentFailure(error);
          const retry = failure.diagnostics.retryable === true && attempt < 3 && !task.signal?.aborted;
          const retryDelayMs = retry ? 1000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 250) : undefined;
          logEvent(retry ? 'agent.retrying' : 'agent.failed', { ...task.logContext, agentRunId, providerAttempt: attempt,
            code: failure.code, ...failure.diagnostics, retryDelayMs }, retry ? 'warn' : 'error');
          if (!retry) throw failure;
          try { await this.wait(retryDelayMs!, task.signal); }
          catch (error) {
            if (task.signal?.aborted) throw task.signal.reason instanceof AgentError ? task.signal.reason : new AgentError('ABORTED', 'Agent generation was cancelled.');
            throw agentFailure(error);
          }
        }
      }
      throw new AgentError('PROVIDER', 'Agent retry attempts exhausted.');
    } finally {
      metrics.elapsedMs = performance.now() - started;
      try { task.onMetrics?.(metrics); } catch { /* Metrics sinks cannot alter generation outcomes. */ }
    }
  }

  /** Recreate the conversation so failed partial output never enters a retry. */
  private async runAttempt(task: AgentTask, metrics: AgentRunMetrics, sceneBudget: { inspections: number; previews: number }): Promise<string> {
    const mode = task.outputMode ?? 'text';
    const isSubmission = mode === 'submit-only';
    const controller = new AbortController();
    const signal = task.signal ? AbortSignal.any([task.signal, controller.signal]) : controller.signal;
    let session: Awaited<ReturnType<typeof createAgentSession>>["session"] | undefined;
    const usage = createAgentUsageObserver();
    const abort = () => { void session?.abort(); };
    signal.addEventListener("abort", abort, { once: true });
    const validate = async (output: string, kind: AgentValidationMetrics['kind']) => {
      if (!task.validate) return;
      const validationStarted = performance.now();
      let valid = false;
      try { await task.validate(output); valid = true; }
      finally { metrics.validations.push({ kind, elapsedMs: performance.now() - validationStarted, valid }); }
    };
    try {
      signal.throwIfAborted();
      if (mode !== 'text' && !task.validate) throw new AgentError('CONFIG', 'Validated completion modes require a host validator.');
      const runtime = await (this.runtime ??= this.runtimeFactory().catch(error => { this.runtime = undefined; throw error; }));
      const auth = await runtime.getAuth(this.config.provider, { signal });
      if (!auth) throw new AgentError("AUTH", "Agent login is missing. Run agents:login.");
      const model = runtime.getModel(this.config.provider, this.config.model);
      if (!model) throw new AgentError("MODEL", "AGENT_MODEL is not in the pinned Pi model catalog.");
      const completion = AGENT_COMPLETION_INSTRUCTIONS[mode] + (task.sceneTools && mode === 'validated-reference'
        ? '\nYou may also select a candidateId returned by inspect_scene or preview_scene; both run the same host validation before inspection. No extra validate_output call is needed for that candidate.' : '');
      const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false, provider: { maxRetries: 0 } } });
      const resourceLoader = new DefaultResourceLoader({ cwd: this.config.agentDir, agentDir: this.config.agentDir, settingsManager,
        additionalExtensionPaths: [webAccessExtension],
        noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
        systemPrompt: task.systemPrompt + completion, appendSystemPromptOverride: () => [] });
      await resourceLoader.reload();
      const webExtensions = resourceLoader.getExtensions();
      if (webExtensions.errors.length) throw new AgentError('CONFIG', 'Could not load pi-web-access. Check the installed package and web-search.json configuration.');
      const webTools = webExtensions.extensions.flatMap(extension => [...extension.tools.keys()]);
      // Every validated proposal becomes an immutable revision (valid or not), so failing drafts can be repaired by
      // edit_output instead of being regenerated; only valid revisions are candidates for selection.
      const candidates = new Map<string, string>(), revisions = new Map<string, string>();
      const remember = (output: string) => {
        for (const [id, source] of revisions) if (source === output) return id;
        if (revisions.size >= 24) throw new Error('Revision limit reached. Select or inspect an existing candidate.');
        const id = `candidate-${revisions.size + 1}`;
        revisions.set(id, output);
        return id;
      };
      const editable = mode === 'validated-reference' || !!task.sceneTools;
      const check = async (output: string) => {
        const revision = editable ? remember(output) : undefined;
        try {
          if (mode !== 'text' && !output.trim()) throw new Error('Output must not be empty.');
          await validate(output, 'tool');
          if (editable) {
            signal.throwIfAborted();
            candidates.set(revision!, output);
            return { content: [{ type: 'text' as const, text: JSON.stringify({ valid: true, candidateId: revision }) }], details: {} };
          }
          return { content: [{ type: "text" as const, text: "Valid." }], details: {} };
        } catch (error) {
          const text = revision ? `Revision ${revision} is invalid: ${validationMessage(error)}\nRepair it with edit_output({ revision: "${revision}", edits }) rather than resending the whole output.` : validationMessage(error);
          return { content: [{ type: "text" as const, text }], details: {}, ...(mode === 'text' ? {} : { isError: true }) };
        }
      };
      const submissions = new Map<string, string>();
      let currentAssistant: AssistantMessage | undefined;
      const validationTool = defineTool({ name: "validate_output", label: "Validate output",
        description: mode === 'text' ? "Validate your complete proposed output. Fix any reported errors before returning it as your final answer."
          : 'Validate your complete proposed output. This check does not finish the task; you may revise the output afterward.',
        parameters: Type.Object({ output: Type.String({ maxLength: 256000 }) }),
        async execute(_id, { output }) { return check(output); },
      });
      const editTool = defineTool({ name: 'edit_output', label: 'Edit a revision',
        description: 'Repair a revision returned by validate_output or edit_output (valid or invalid) with exact find/replace edits, then validate the result as a new revision. Each `find` must occur exactly once in that revision; edits must not overlap. Prefer this to resending the whole output.',
        parameters: Type.Object({ revision: Type.String({ maxLength: 64 }),
          edits: Type.Array(Type.Object({ find: Type.String({ minLength: 1, maxLength: 20000 }), replace: Type.String({ maxLength: 40000 }) }), { minItems: 1, maxItems: 24 }) }),
        async execute(_id, { revision, edits }) {
          try {
            const base = revisions.get(revision);
            if (base === undefined) throw new Error(`Unknown revision ${revision}. Use an id returned by validate_output or edit_output.`);
            const spans = edits.map(({ find, replace }) => {
              const at = base.indexOf(find);
              if (at < 0) throw new Error(`Edit text not found in ${revision}: ${JSON.stringify(find.slice(0, 120))}`);
              if (base.indexOf(find, at + 1) >= 0) throw new Error(`Edit text occurs more than once in ${revision}; include more context: ${JSON.stringify(find.slice(0, 120))}`);
              return { at, end: at + find.length, replace };
            }).sort((a, b) => a.at - b.at);
            for (let i = 1; i < spans.length; i++) if (spans[i].at < spans[i - 1].end) throw new Error('Edits overlap; merge them into one edit.');
            let output = '', cursor = 0;
            for (const span of spans) { output += base.slice(cursor, span.at) + span.replace; cursor = span.end; }
            output += base.slice(cursor);
            if (output.length > 256000) throw new Error('Edited output exceeds 256,000 characters.');
            return check(output);
          } catch (error) { return { content: [{ type: 'text' as const, text: validationMessage(error) }], details: {}, isError: true }; }
        },
      });
      const submissionTool = defineTool({ name: 'submit_output', label: 'Submit final output',
        description: 'Submit your complete final output. On successful host validation this ends the task. Use only when satisfied with its correctness and explanatory quality. Call alone, with no other tool calls in the turn. Failed validation returns diagnostics so you can repair and resubmit.',
        parameters: Type.Object({ output: Type.String({ maxLength: 256000 }) }),
        async execute(id, { output }) {
          try {
            signal.throwIfAborted();
            if (currentAssistant?.content.filter(block => block.type === 'toolCall').length !== 1) throw new Error('Call submit_output alone to select one unambiguous final output.');
            if (!output.trim()) throw new Error('Output must not be empty.');
            await validate(output, 'tool');
            signal.throwIfAborted();
            submissions.set(id, output);
            return { content: [{ type: 'text', text: 'Final output accepted.' }], details: {}, terminate: true };
          } catch (error) { return { content: [{ type: 'text', text: validationMessage(error) }], details: {}, isError: true }; }
        },
      });
      const modelTools = task.publishModel ? [defineTool({
        name: 'publish_model', label: 'Publish 3D model',
        description: 'Prepare and publish a model before making claims that depend on its geometry. Provide exactly one of fixtureId (from modelCatalog), pdbId (RCSB PDB accession, with optional pdbChains author-chain IDs), url (self-contained static GLB from public HTTPS), or generated (JSON geometry). pdbId downloads deposited coordinates and prepares molecular geometry; use returned chain mappings, gaps, source warnings, and representation limits as evidence. Research a suitable accession first. Reuse an existing matching modelAssets entry instead of republishing. Generated JSON: {parts:[{name,vertices:[[x,y,z]],triangles:[[a,b,c]],normals?:[[x,y,z]],vertexColors?:[[r,g,b,a]],uv?:[[u,v]],position?:[x,y,z],baseColor?:[r,g,b,a],metalness?:number,roughness?:number,unlit?:boolean,texture?:{base64:string,mime:"image/png"|"image/jpeg"}}]}. Vertex colors are linear RGBA, one per vertex, each component 0–1. Returns a stable asset ID, bounds, named part IDs, materials and prepared scientific context when applicable. Use returned asset ID with s.model; fixtureId is only a selection key. Preserve element colors, attribution and representation limits; never put binary data in scene source. representation:"atoms" (with pdbId, or fixtureId "1crn"/"1bna") instead prepares every deposited heavy atom as spheres (first model, no H/water, highest-occupancy altlocs; assembly:"1" for the biological assembly; ligands:false drops ligand chains; pdbChains then takes returned chain IDs such as "A", "A-2" or "A:ATP"). It returns {id, kind:"atoms", count, chains:[{id,name,kind,atomCount,residueRange?}], bounds, origin, units:"angstrom", provenance}; positions are origin-centered Å; reference chains by id; residueRange is the author residue numbering for residue-range domains. Limits: 2,000,000 atoms per asset, 6,000,000 per lesson.',
        parameters: Type.Object({ fixtureId: Type.Optional(Type.String({maxLength:64})), pdbId: Type.Optional(Type.String({pattern:'^[1-9][A-Za-z0-9]{3}$'})), pdbChains: Type.Optional(Type.Array(Type.String({pattern:'^[A-Za-z0-9_:#/-]{0,24}$',maxLength:24}),{minItems:1,maxItems:64})), representation: Type.Optional(Type.Union([Type.Literal('atoms'),Type.Literal('model')])), assembly: Type.Optional(Type.String({pattern:'^[1-9][0-9]{0,2}$'})), ligands: Type.Optional(Type.Boolean()), url: Type.Optional(Type.String({maxLength:4096})), generated: Type.Optional(Type.String({maxLength:1000000})), license: Type.Optional(Type.String({maxLength:2000})), attribution: Type.Optional(Type.String({maxLength:2000})) }),
        async execute(_id, input) {
          try {const result=await task.publishModel!(input,signal);return {content:[{type:'text' as const,text:JSON.stringify(result)}],details:{}};}
          catch(error){return {content:[{type:'text' as const,text:validationMessage(error)}],details:{},isError:true};}
        },
      })] : [];
      const customTools: ToolDefinition[] =
        [...modelTools, ...(task.validate ? [isSubmission ? submissionTool : validationTool] : []), ...(task.validate && editable && !isSubmission ? [editTool] : [])];
      if (task.sceneTools) {
        if (!task.validate) throw new AgentError('CONFIG', 'Scene inspection requires a host validator.');
        const select = async ({ output, candidateId }: { output?: string; candidateId?: string }) => {
          signal.throwIfAborted();
          if ((output === undefined) === (candidateId === undefined)) throw new Error('Provide exactly one of output or candidateId.');
          if (candidateId !== undefined) {
            const source = candidates.get(candidateId);
            if (source === undefined) throw new Error('Unknown candidateId. Use the ID returned by validate_output or inspect_scene.');
            return { output: source, candidateId };
          }
          if (!output?.trim()) throw new Error('Output must not be empty.');
          await validate(output, 'tool');
          const id = remember(output); candidates.set(id, output);
          return { output, candidateId: id };
        };
        const selector = {
          candidateId: Type.Optional(Type.String({ maxLength: 64 })),
          output: Type.Optional(Type.String({ maxLength: 256000 })),
        };
        customTools.push(defineTool({ name: 'inspect_scene', label: 'Inspect scene layout',
          description: 'Inspect a complete scene before final submission. Pass output once or reuse a candidateId. Returns sampled advisory text collisions, framing, small-text warnings, and optional object bounds at 960×540. At most four inspections per run, including retries; does not finish the task.',
          parameters: Type.Object({ ...selector,
            times: Type.Optional(Type.Array(Type.Number({ minimum: 0 }), { minItems: 1, maxItems: 24 })),
            objectIds: Type.Optional(Type.Array(Type.String({ maxLength: 256 }), { maxItems: 20 })),
            includeAnimating: Type.Optional(Type.Boolean()),
          }),
          async execute(_id, args) {
            try {
              if (sceneBudget.inspections++ >= 4) throw new Error('Scene inspection budget exhausted (four calls). Finish using the available feedback.');
              const candidate = await select(args);
              const report = await task.sceneTools!.inspect(candidate.output, args, signal);
              return { content: [{ type: 'text', text: JSON.stringify({ candidateId: candidate.candidateId, ...report }) }], details: {} };
            } catch (error) { return { content: [{ type: 'text', text: validationMessage(error) }], details: {}, isError: true }; }
          },
        }));
        if (task.sceneTools.preview) customTools.push(defineTool({ name: 'preview_scene', label: 'Preview scene frames',
          description: 'Render 1–6 scene frames with the production WebGL2 renderer on CPU, before final submission. Reuse candidateId or provide complete output. Optional local times and focusObjectId for a crop. At most two batches per run, including retries; use the second to verify a repair. Still frames cannot verify continuous motion or audio sync.',
          parameters: Type.Object({ ...selector,
            times: Type.Optional(Type.Array(Type.Number({ minimum: 0 }), { minItems: 1, maxItems: 6 })),
            focusObjectId: Type.Optional(Type.String({ maxLength: 256 })),
          }),
          async execute(_id, args) {
            try {
              if (sceneBudget.previews++ >= 2) throw new Error('Scene preview budget exhausted (two batches). Finish using the available feedback.');
              const candidate = await select(args);
              const frames = await task.sceneTools!.preview!(candidate.output, args, signal);
              return { content: [
                { type: 'text' as const, text: JSON.stringify({ candidateId: candidate.candidateId, viewport: { width: 960, height: 540 },
                  times: frames.map(f => f.time), focusObjectId: args.focusObjectId, remainingPreviews: 2 - sceneBudget.previews }) },
                ...frames.flatMap(frame => [{ type: 'text' as const, text: `Local time: ${frame.time}s` }, frame.image]),
              ], details: {} };
            } catch (error) { return { content: [{ type: 'text', text: validationMessage(error) }], details: {}, isError: true }; }
          },
        }));
      }
      ({ session } = await createAgentSession({ modelRuntime: runtime, model, thinkingLevel: this.config.thinking,
        cwd: this.config.agentDir, agentDir: this.config.agentDir, settingsManager, resourceLoader,
        sessionManager: SessionManager.inMemory(this.config.agentDir, task.cacheKey ? { id: task.cacheKey } : undefined), tools: [...customTools.map(tool => tool.name), ...webTools], customTools }));
      await session.bindExtensions({ mode: 'print' });
      signal.throwIfAborted();
      session.subscribe(usage);
      let turns = 0, turnStarted = 0, providerMs = 0;
      let providerStarted: number | undefined;
      const stream = session.agent.streamFunction;
      session.agent.streamFunction = async (...args) => {
        metrics.providerCalls++;
        providerStarted = performance.now();
        usage.startRequest(args[0].maxTokens, signal);
        try { return await stream(...args); }
        catch (error) { usage.stopRequest(); throw error; }
      };
      session.subscribe(event => {
        if (event.type === 'turn_start') {
          turnStarted = performance.now(); providerStarted = undefined; providerMs = 0;
          if (++turns > 12) controller.abort(new AgentError('TURN_LIMIT', 'Agent exceeded its turn limit.'));
        }
        if (event.type === 'message_end' && event.message.role === 'assistant') {
          currentAssistant = event.message;
          providerMs = providerStarted === undefined ? 0 : performance.now() - providerStarted;
        }
        if (event.type === 'turn_end' && event.message.role === 'assistant') {
          const { usage, content, stopReason } = event.message;
          metrics.turns.push({ index: metrics.turns.length + 1, elapsedMs: performance.now() - turnStarted, providerMs, stopReason,
            inputTokens: usage.input, outputTokens: usage.output, reasoningTokens: usage.reasoning,
            cacheReadTokens: usage.cacheRead, cacheWriteTokens: usage.cacheWrite,
            textChars: content.reduce((total, block) => total + (block.type === 'text' ? block.text.length : 0), 0),
            toolArgumentChars: content.reduce((total, block) => total + (block.type === 'toolCall' ? JSON.stringify(block.arguments).length : 0), 0) });
        }
      });
      let prompt = task.prompt;
      for (let attempt = 0; attempt < 3; attempt++) {
        await session.prompt(prompt, attempt === 0 ? { images: task.images } : undefined);
        signal.throwIfAborted();
        const last = [...session.messages].reverse().find(message => message.role === "assistant");
        if (last?.stopReason === 'aborted') throw new AgentError('ABORTED', 'Agent generation was cancelled.');
        if (last?.stopReason === 'length') throw new AgentError('OUTPUT', 'The agent response exceeded the model output limit.');
        if (!last || (last.stopReason !== 'stop' && !(isSubmission && last.stopReason === 'toolUse'))) throw agentFailure(new Error(last?.errorMessage ?? "Incomplete model response"));
        const text = session.getLastAssistantText()?.trim();
        if (mode === 'text' && (!text || text.length > 256000)) throw new AgentError('OUTPUT', 'The agent returned an empty or oversized result.');
        try {
          let output = text!;
          if (mode === 'validated-reference') {
            let reference: unknown;
            try { reference = JSON.parse(text ?? ''); } catch { throw new Error('Return only JSON with candidateId from successful validate_output.'); }
            const id = reference && typeof reference === 'object' && Object.keys(reference).length === 1 && 'candidateId' in reference ? reference.candidateId : undefined;
            if (typeof id !== 'string' || !candidates.has(id)) throw new Error('Select a candidateId returned by successful validate_output.');
            output = candidates.get(id)!;
          } else if (isSubmission) {
            const calls = last.content.filter(block => block.type === 'toolCall');
            const call = calls.length === 1 ? calls[0] : undefined;
            if (!call || call.name !== 'submit_output' || !submissions.has(call.id)) throw new Error('Finish by calling submit_output alone with your complete final output.');
            output = submissions.get(call.id)!;
          }
          await validate(output, 'final');
          if (mode !== 'text') signal.throwIfAborted();
          return output;
        } catch (error) {
          signal.throwIfAborted();
          if (attempt === 2) throw new AgentError('VALIDATION', 'The agent could not produce valid output after three attempts.');
          const finish = mode === 'text' ? 'Return the complete corrected output.' : mode === 'validated-reference'
            ? 'Validate the complete corrected output, then return only JSON with its candidateId.'
            : 'Call submit_output alone with the complete corrected final output.';
          prompt = `Correct only the reported problems in the previous output. Validation failed: ${validationMessage(error)}. Preserve the task's facts, IDs, inherited state, and timing. ${finish}`;
        }
      }
      throw new AgentError("OUTPUT", "The agent did not complete.");
    } catch (error) {
      if (signal.aborted) throw signal.reason instanceof AgentError ? signal.reason : new AgentError("ABORTED", "Agent generation was cancelled.");
      throw agentFailure(error);
    } finally {
      usage.dispose();
      signal.removeEventListener("abort", abort);
      try { await session?.extensionRunner.emit({ type: 'session_shutdown', reason: 'quit' }); }
      finally { session?.dispose(); }
    }
  }
}
