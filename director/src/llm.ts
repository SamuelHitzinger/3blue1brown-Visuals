/**
 * LLM access through pi-coding-agent on an existing Pi login (default: openai-codex OAuth in ~/.pi/agent,
 * model gpt-6.3-astra). One fresh in-memory conversation per task; host tools only (no file, shell or web
 * tools unless a task adds them); bounded turns; provider errors reduced to fixed messages.
 */
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createAgentSession, DefaultResourceLoader, defineTool, ModelRuntime, readStoredCredential, SessionManager, SettingsManager } from '@earendil-works/pi-coding-agent';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import type { ImageContent } from '@earendil-works/pi-ai';

export type Thinking = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export interface LlmConfig { provider: string; model: string; thinking: Thinking; agentDir: string }

export function llmConfig(env: Record<string, string | undefined> = process.env): LlmConfig {
  const thinking = (env.FILM_THINKING ?? 'high') as Thinking;
  if (!['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(thinking)) throw new LlmError('CONFIG', 'FILM_THINKING must be off|minimal|low|medium|high|xhigh|max.');
  return {
    provider: env.FILM_PROVIDER ?? 'openai-codex',
    model: env.FILM_MODEL ?? 'gpt-6.3-astra',
    thinking,
    agentDir: resolve(env.PI_CODING_AGENT_DIR ?? join(homedir(), '.pi', 'agent')),
  };
}

/**
 * Provider error text for debug logs: credentials (bearer tokens, key=value secrets, long key-like strings),
 * e-mail addresses and URL query strings are masked, and the text is capped.
 */
export function redact(text: string): string {
  return text
    .replace(/\b(bearer|basic)\s+[^\s"',;]+/gi, '$1 [redacted]')
    .replace(/\b([\w-]*(?:key|token|secret|password|authorization|cookie|session)[\w-]*)(["']?\s*[:=]\s*["']?)[^\s"',;&}]+/gi, '$1$2[redacted]')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/(https?:\/\/[^\s?"']+)\?[^\s"']*/g, '$1?[redacted]')
    .replace(/\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{32,}\b/g, '[redacted]')
    .slice(0, 600);
}

export type LlmErrorCode ='CONFIG' | 'AUTH' | 'MODEL' | 'LIMIT' | 'PROVIDER' | 'ABORTED' | 'TURN_LIMIT' | 'OUTPUT';
export class LlmError extends Error {
  readonly code: LlmErrorCode; readonly retryable: boolean;
  constructor(code: LlmErrorCode, message: string, retryable = false) {
    super(message); this.name = 'LlmError'; this.code = code; this.retryable = retryable;
  }
}

/** Provider errors can carry request content; keep only a classification. */
export function classify(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const status = Number(/\b([45]\d{2})\b/.exec(message)?.[1]);
  if (/model.*(not supported|does not exist|not found|unavailable)/i.test(message)) return new LlmError('MODEL', 'The configured model is unavailable for this login.');
  if (status === 401 || status === 403 || /unauthorized|oauth|credential|invalid.grant|revoked|token has expired/i.test(message)) return new LlmError('AUTH', 'Authentication failed: refresh the Pi login (pi /login).');
  if (/quota|usage.limit|billing/i.test(message)) return new LlmError('LIMIT', 'The account usage limit was reached.');
  if (status === 429 || /rate.limit|too many requests/i.test(message)) return new LlmError('LIMIT', 'The provider is rate limiting; retry later.', true);
  if (!status || status >= 500 || status === 408) {
    if (/fetch failed|network|socket|ECONN|ETIMEDOUT|timed?\s*out|terminated|overloaded|server|stream (ended|closed)|incomplete/i.test(message)) return new LlmError('PROVIDER', 'Transient provider failure.', true);
  }
  return new LlmError('PROVIDER', 'The model request failed.');
}

export interface ToolResult { text: string; images?: ImageContent[]; error?: boolean; terminate?: boolean }
export interface HostTool<A = any> {
  name: string; description: string; parameters: any; // TypeBox schema
  execute(args: A, signal: AbortSignal): Promise<ToolResult>;
}
export interface LlmTask {
  system: string;
  prompt: string;
  images?: ImageContent[];
  tools?: HostTool[];
  /** Maximum assistant turns (tool round trips) before aborting. */
  maxTurns?: number;
  signal?: AbortSignal;
  /** Called after every turn with cumulative usage. */
  onTurn?: (turn: TurnInfo) => void;
  thinking?: Thinking;
}
export interface TurnInfo { index: number; inputTokens: number; outputTokens: number; toolCalls: string[]; text: string }
export interface LlmResult { text: string; turns: TurnInfo[]; terminatedBy?: string }

export interface Llm { run(task: LlmTask): Promise<LlmResult>; readonly label: string }

export class PiLlm implements Llm {
  private runtime?: Promise<ModelRuntime>;
  readonly config: LlmConfig;
  constructor(config: LlmConfig = llmConfig()) { this.config = config; }
  get label() { return `${this.config.provider}/${this.config.model}`; }

  private async models() {
    const { agentDir, provider } = this.config;
    if (readStoredCredential(provider, join(agentDir, 'auth.json'))?.type !== 'oauth' && !process.env.OPENAI_API_KEY)
      throw new LlmError('AUTH', `No ${provider} login in ${agentDir}. Log in with the pi CLI first.`);
    return this.runtime ??= ModelRuntime.create({ authPath: join(agentDir, 'auth.json'), modelsStorePath: join(agentDir, 'models-store.json'), modelsPath: null, allowModelNetwork: false, refreshOnCreate: false })
      .catch(error => { this.runtime = undefined; throw classify(error); });
  }

  async run(task: LlmTask): Promise<LlmResult> {
    let refreshed = false;
    for (let attempt = 1; ; attempt++) {
      try { return await this.attempt(task); }
      catch (error) {
        const failure = task.signal?.aborted ? new LlmError('ABORTED', 'Cancelled.') : classify(error);
        // A token the server rejects before its local expiry: force one refresh through the refresh token.
        if (failure.code === 'AUTH' && !refreshed) {
          refreshed = true;
          const runtime = await this.models();
          const stored = readStoredCredential(this.config.provider, join(this.config.agentDir, 'auth.json'));
          const remaining = stored?.type === 'oauth' && typeof stored.expires === 'number' ? stored.expires - Date.now() : 0;
          // Asking for more validity than the stored token has forces the refresh; the new token may still
          // be shorter-lived than requested, which the runtime reports after storing it.
          await runtime.getAuth(this.config.provider, { minOAuthValidityMs: Math.max(0, remaining) + 60_000, signal: task.signal }).catch(() => undefined);
          attempt--; continue;
        }
        if (process.env.FILM_DEBUG) console.error(`[llm] attempt ${attempt} failed: ${failure.code} ${redact(failure.message)}${error instanceof Error && !(error instanceof LlmError) ? ` (${redact(error.message).slice(0, 300)})` : ""}`);
        if (!failure.retryable || attempt >= 3) throw failure;
        await new Promise(ok => setTimeout(ok, 2000 * 2 ** (attempt - 1)));
      }
    }
  }

  private async attempt(task: LlmTask): Promise<LlmResult> {
    const runtime = await this.models();
    // Refreshes an expired OAuth access token through the stored refresh token.
    if (!await runtime.getAuth(this.config.provider, { signal: task.signal })) throw new LlmError('AUTH', `No usable ${this.config.provider} login.`);
    const model = runtime.getModel(this.config.provider, this.config.model);
    if (!model) throw new LlmError('MODEL', `${this.label} is not in the Pi model catalog.`);
    const controller = new AbortController();
    const signal = task.signal ? AbortSignal.any([task.signal, controller.signal]) : controller.signal;
    const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false, provider: { maxRetries: 0 } } });
    const resourceLoader = new DefaultResourceLoader({ cwd: this.config.agentDir, agentDir: this.config.agentDir, settingsManager,
      noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
      systemPrompt: task.system, appendSystemPromptOverride: () => [] });
    await resourceLoader.reload();
    let terminatedBy: string | undefined;
    // Watchdog: a provider stream that goes silent (no events, no tool calls) is abandoned and retried.
    let lastActivity = Date.now();
    const touch = () => { lastActivity = Date.now(); };
    const customTools: ToolDefinition[] = (task.tools ?? []).map(tool => defineTool({
      name: tool.name, label: tool.name, description: tool.description, parameters: tool.parameters,
      async execute(_id: string, args: any) {
        touch();
        try {
          const result = await tool.execute(args, signal);
          if (result.terminate && !result.error) terminatedBy = tool.name;
          touch();
          return { content: [{ type: 'text' as const, text: result.text }, ...(result.images ?? [])], details: {},
            ...(result.error ? { isError: true } : {}), ...(result.terminate && !result.error ? { terminate: true } : {}) };
        } catch (error) {
          return { content: [{ type: 'text' as const, text: error instanceof Error ? error.message : String(error) }], details: {}, isError: true };
        }
      },
    }) as ToolDefinition);
    const { session } = await createAgentSession({ modelRuntime: runtime, model, thinkingLevel: task.thinking ?? this.config.thinking,
      cwd: this.config.agentDir, agentDir: this.config.agentDir, settingsManager, resourceLoader,
      sessionManager: SessionManager.inMemory(this.config.agentDir), tools: customTools.map(t => t.name), customTools });
    const turns: TurnInfo[] = [];
    const abort = () => { void session.abort(); };
    signal.addEventListener('abort', abort, { once: true });
    const stallMs = Number(process.env.FILM_LLM_STALL_MS) || 10 * 60_000;
    const watchdog = setInterval(() => {
      if (Date.now() - lastActivity > stallMs && !controller.signal.aborted)
        controller.abort(new LlmError('PROVIDER', `No model activity for ${Math.round(stallMs / 1000)} s; the request was abandoned.`, true));
    }, Math.max(1000, Math.min(30_000, stallMs / 4)));
    try {
      session.subscribe(event => {
        touch();
        if (process.env.FILM_DEBUG && !['message_update', 'tool_execution_update'].includes(event.type)) console.error(`[llm:event] ${new Date().toISOString().slice(11, 19)} ${event.type}${'toolName' in event ? ` ${(event as { toolName?: string }).toolName}` : ''}`);
        if (event.type === 'turn_end' && event.message.role === 'assistant') {
          const m = event.message;
          const info: TurnInfo = { index: turns.length + 1, inputTokens: m.usage.input, outputTokens: m.usage.output,
            toolCalls: m.content.filter(b => b.type === 'toolCall').map(b => (b as { name: string }).name),
            text: m.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('') };
          turns.push(info); task.onTurn?.(info);
          if (turns.length >= (task.maxTurns ?? 24) && !terminatedBy) controller.abort(new LlmError('TURN_LIMIT', 'Turn limit reached.'));
        }
      });
      try { await session.prompt(task.prompt, task.images?.length ? { images: task.images } : undefined); }
      catch (error) { if (controller.signal.reason instanceof LlmError) throw controller.signal.reason; throw error; }
      if (controller.signal.aborted && controller.signal.reason instanceof LlmError) throw controller.signal.reason;
      signal.throwIfAborted();
      const last = [...session.messages].reverse().find(m => m.role === 'assistant') as { stopReason?: string; errorMessage?: string } | undefined;
      if (last?.stopReason === 'length') throw new LlmError('OUTPUT', 'Response exceeded the output limit.');
      if (!terminatedBy && last?.stopReason !== 'stop') {
        if (process.env.FILM_DEBUG) console.error('[llm] stop', last?.stopReason, redact(last?.errorMessage ?? ''));
        throw classify(new Error(last?.errorMessage ?? 'Incomplete model response'));
      }
      return { text: session.getLastAssistantText()?.trim() ?? '', turns, ...(terminatedBy ? { terminatedBy } : {}) };
    } finally {
      clearInterval(watchdog);
      signal.removeEventListener('abort', abort);
      session.dispose();
    }
  }
}

export function pngImage(data: Uint8Array): ImageContent {
  return { type: 'image', data: Buffer.from(data).toString('base64'), mimeType: 'image/png' };
}
