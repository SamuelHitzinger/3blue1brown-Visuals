import { afterEach, expect, spyOn, test } from 'bun:test';
import { AgentSession } from '@earendil-works/pi-coding-agent';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAssistantMessageEventStream } from '@earendil-works/pi-ai';
import type { AssistantMessage, Context } from '@earendil-works/pi-ai';
import { createModelRuntime } from '../src/agents/auth.js';
import { agentConfig } from '../src/agents/config.js';
import { PiAgentRunner } from '../src/agents/runtime.js';
import type { AgentRunMetrics } from '../src/agents/runtime.js';

const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(path => rm(path, { recursive: true, force: true }))); });
function reply(text: string, stopReason: AssistantMessage['stopReason'] = 'stop'): AssistantMessage {
  return { role: 'assistant', content: [{ type: 'text', text }], provider: 'openai', api: 'openai-responses', model: 'gpt-6-astra',
    usage: { input: 100, output: 30, reasoning: 10, cacheRead: 40, cacheWrite: 0, totalTokens: 170,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason, timestamp: Date.now(),
    ...(stopReason === 'error' ? { errorMessage: '401 secret-provider-details' } : {}) };
}
function call(name: string, output: string, id = 'call-1') {
  const result = reply('', 'toolUse');
  result.content = [{ type: 'toolCall', id, name, arguments: { output } }];
  return result;
}
async function harness(outputs: AssistantMessage[]) {
  const root = await mkdtemp(join(tmpdir(), 'scene-runtime-')); roots.push(root);
  const config = agentConfig({ PI_CODING_AGENT_DIR: root, AGENT_AUTH_MODE: 'api-key', OPENAI_API_KEY: 'fake-test-key' });
  const runtime = await createModelRuntime(config);
  const contexts: Context[] = [];
  runtime.streamSimple = (_model, context) => {
    contexts.push(structuredClone(context));
    const stream = createAssistantMessageEventStream();
    const message = outputs.shift() ?? reply('', 'error');
    queueMicrotask(() => {
      stream.push({ type: 'start', partial: message });
      if (message.stopReason === 'error' || message.stopReason === 'aborted') stream.push({ type: 'error', reason: message.stopReason, error: message });
      else if (message.stopReason !== 'pending') stream.push({ type: 'done', reason: message.stopReason, message });
    });
    return stream;
  };
  return { runner: new PiAgentRunner(config, async () => runtime), contexts, runtime };
}
const base = { systemPrompt: 'Author a complete scene.', prompt: 'Generate a scene.' };

test('validated references preserve the review turn and select the final candidate rather than first valid output', async () => {
  const { runner, contexts } = await harness([call('validate_output', 'first', 'v1'), call('validate_output', 'revised', 'v2'), reply('{"candidateId":"candidate-2"}')]);
  const checked: string[] = [];
  expect(await runner.run({ ...base, outputMode: 'validated-reference', validate: async text => { checked.push(text); } })).toBe('revised');
  expect(checked).toEqual(['first', 'revised', 'revised']);
  expect(contexts).toHaveLength(3);
  expect(JSON.stringify(contexts[1])).toContain('candidate-1');
});

test('an unvalidated reference is repaired rather than accepted', async () => {
  const { runner } = await harness([reply('{"candidateId":"missing"}'), call('validate_output', 'repaired'), reply('{"candidateId":"candidate-1"}')]);
  expect(await runner.run({ ...base, outputMode: 'validated-reference', validate: async () => {} })).toBe('repaired');
});

test('failed validation never creates a reference', async () => {
  const { runner } = await harness([call('validate_output', 'bad'), reply('{"candidateId":"candidate-1"}'), reply('{"candidateId":"candidate-1"}'), reply('{"candidateId":"candidate-1"}')]);
  await expect(runner.run({ ...base, outputMode: 'validated-reference', validate: async () => { throw new Error('Invalid scene'); } })).rejects.toMatchObject({ code: 'VALIDATION' });
});

test('explicit submission returns validated source without a duplicate provider call', async () => {
  const { runner, contexts } = await harness([call('submit_output', 'final-source')]);
  const checked: string[] = [];
  expect(await runner.run({ ...base, outputMode: 'submit', validate: async text => { checked.push(text); } })).toBe('final-source');
  expect(checked).toEqual(['final-source', 'final-source']);
  expect(contexts).toHaveLength(1);
});

test('ordinary validation stays nonterminal in submission mode and invalid submissions can be repaired', async () => {
  const { runner, contexts } = await harness([call('validate_output', 'draft'), call('submit_output', 'bad'), call('submit_output', 'final-source')]);
  expect(await runner.run({ ...base, outputMode: 'submit', validate: async text => { if (text === 'bad') throw new Error('Fix duration'); } })).toBe('final-source');
  expect(contexts).toHaveLength(3);
  expect(JSON.stringify(contexts[2])).toContain('Fix duration');
});

test('a batch with multiple final submissions is rejected and repaired unambiguously', async () => {
  const batch = call('submit_output', 'first', 's1');
  batch.content.push(...call('submit_output', 'second', 's2').content);
  const { runner, contexts } = await harness([batch, call('submit_output', 'chosen', 's3')]);
  expect(await runner.run({ ...base, outputMode: 'submit', validate: async () => {} })).toBe('chosen');
  expect(contexts).toHaveLength(2);
});

for (const outputMode of ['validated-reference', 'submit'] as const) {
  test(`${outputMode} rejects provider errors after a valid draft`, async () => {
    const { runner } = await harness([call('validate_output', 'draft'), reply('secret-partial', 'error')]);
    await expect(runner.run({ ...base, outputMode, validate: async () => {} })).rejects.toMatchObject({ code: 'AUTH' });
  });
  test(`${outputMode} requires host validation`, async () => {
    const { runner, contexts } = await harness([reply('unvalidated')]);
    await expect(runner.run({ ...base, outputMode })).rejects.toMatchObject({ code: 'CONFIG' });
    expect(contexts).toHaveLength(0);
  });
}

test('aborting during submission validation cannot become success', async () => {
  const { runner } = await harness([call('submit_output', 'final-source')]);
  const controller = new AbortController();
  await expect(runner.run({ ...base, outputMode: 'submit', signal: controller.signal,
    validate: async () => { controller.abort(); } })).rejects.toMatchObject({ code: 'ABORTED' });
});

test('metrics report per-call usage and validation without storing source or errors', async () => {
  const { runner } = await harness([call('submit_output', 'private-source')]);
  let metrics: AgentRunMetrics | undefined;
  await runner.run({ ...base, outputMode: 'submit', validate: async () => {}, onMetrics: value => { metrics = value; } });
  expect(metrics!.providerCalls).toBe(1);
  expect(metrics!.turns).toHaveLength(1);
  expect(metrics!.turns[0]).toMatchObject({ inputTokens: 100, outputTokens: 30, reasoningTokens: 10, cacheReadTokens: 40, cacheWriteTokens: 0, textChars: 0 });
  expect(metrics!.turns[0].toolArgumentChars).toBeGreaterThan(0);
  expect(metrics!.turns[0].providerMs).toBeGreaterThanOrEqual(0);
  expect(metrics!.validations.map(item => item.kind)).toEqual(['tool', 'final']);
  expect(metrics!.elapsedMs).toBeGreaterThanOrEqual(0);
  expect(JSON.stringify(metrics)).not.toContain('private-source');
});

test('metrics callback failures cannot change the successful result', async () => {
  const { runner } = await harness([reply('result')]);
  expect(await runner.run({ ...base, onMetrics: () => { throw new Error('broken sink'); } })).toBe('result');
});


for (const completedCalls of [0, 1]) {
  test(`failure before provider stream records zero provider time after ${completedCalls} completed calls`, async () => {
    const { runner, contexts } = await harness([call('validate_output', 'draft')]);
    let metrics: AgentRunMetrics | undefined;
    const prompt = AgentSession.prototype.prompt;
    const intercept = spyOn(AgentSession.prototype, 'prompt').mockImplementation(async function (this: AgentSession, ...args: Parameters<AgentSession['prompt']>) {
      const prepare = this.agent.prepareRequest;
      this.agent.prepareRequest = async (...request) => {
        if (contexts.length === completedCalls) throw new Error('Request preparation failed.');
        return (await prepare?.(...request)) ?? undefined;
      };
      return prompt.apply(this, args);
    });
    try {
      await expect(runner.run({ ...base, validate: async () => {}, onMetrics: value => { metrics = value; } })).rejects.toMatchObject({ code: 'PROVIDER' });
    } finally { intercept.mockRestore(); }
    expect(metrics!.providerCalls).toBe(completedCalls);
    expect(metrics!.turns).toHaveLength(completedCalls + 1);
    expect(metrics!.turns.at(-1)).toMatchObject({ stopReason: 'error', providerMs: 0 });
  });
}

test('submit-only exposes only terminal submission and validates again before returning', async () => {
  const { runner, contexts } = await harness([call('submit_output', 'complete-source')]);
  const checked: string[] = [];
  expect(await runner.run({ ...base, outputMode: 'submit-only', validate: async output => { checked.push(output); } })).toBe('complete-source');
  expect(contexts).toHaveLength(1);
  const names = contexts[0].messages.flatMap(message => message.role === 'system' ? (message.toolsAdded ?? []).map(tool => tool.name) : []);
  expect(names).toEqual(['submit_output']);
  expect(checked).toEqual(['complete-source', 'complete-source']);
});

test('submit-only returns validation errors for repair before accepting a final submission', async () => {
  const { runner, contexts } = await harness([call('submit_output', 'bad-source', 's1'), call('submit_output', 'repaired-source', 's2')]);
  const checked: string[] = [];
  expect(await runner.run({ ...base, outputMode: 'submit-only', validate: async output => {
    checked.push(output);
    if (output === 'bad-source') throw new Error('Scene duration must match the narration.');
  } })).toBe('repaired-source');
  expect(contexts).toHaveLength(2);
  expect(JSON.stringify(contexts[1])).toContain('Scene duration must match the narration.');
  expect(checked).toEqual(['bad-source', 'repaired-source', 'repaired-source']);
});

test('submit-only repairs a failure in the final host validation', async () => {
  const { runner, contexts } = await harness([call('submit_output', 'first-source', 's1'), call('submit_output', 'revised-source', 's2')]);
  let checks = 0;
  expect(await runner.run({ ...base, outputMode: 'submit-only', validate: async () => {
    if (++checks === 2) throw new Error('Final host validation failed.');
  } })).toBe('revised-source');
  expect(checks).toBe(4);
  expect(contexts).toHaveLength(2);
  expect(JSON.stringify(contexts[1])).toContain('Final host validation failed.');
});

function referenceCall(sections: string[], id = 'read-1') {
  const result = reply('', 'toolUse');
  result.content = [{ type: 'toolCall', id, name: 'read_reference', arguments: { sections } }];
  return result;
}

test('reference lookup is absent by default and existing validation tools stay unchanged', async () => {
  const { runner, contexts } = await harness([reply('final')]);
  let metrics: AgentRunMetrics | undefined;
  expect(await runner.run({ ...base, validate: async () => {}, onMetrics: value => { metrics = value; } })).toBe('final');
  const names = contexts[0].messages.flatMap(message => message.role === 'system' ? (message.toolsAdded ?? []).map(tool => tool.name) : []);
  expect(names).toEqual(['validate_output']);
  expect(metrics!.referenceCalls).toBe(0);
  expect(metrics!.referenceReturnedChars).toBe(0);
});

test('opt-in reference lookup returns exact host sections and preserves explicit final review', async () => {
  const library = { index: '# Index\r\nRead full.\r\n', full: '# Guide\r\nExact Unicode: π\r\n', timing: 'Timing section\n' };
  const { runner, contexts } = await harness([referenceCall(['full', 'timing']), call('validate_output', 'scene'), reply('{"candidateId":"candidate-1"}')]);
  let metrics: AgentRunMetrics | undefined;
  const checked: string[] = [];
  expect(await runner.run({ ...base, outputMode: 'validated-reference', referenceLibrary: library,
    validate: async output => { checked.push(output); }, onMetrics: value => { metrics = value; } })).toBe('scene');
  const names = contexts[0].messages.flatMap(message => message.role === 'system' ? (message.toolsAdded ?? []).map(tool => tool.name) : []);
  expect(names).toEqual(['validate_output', 'read_reference']);
  const result = contexts[1].messages.find(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(result).toMatchObject({ isError: false, content: [{ type: 'text', text: library.full }, { type: 'text', text: library.timing }] });
  expect(checked).toEqual(['scene', 'scene']);
  expect(contexts).toHaveLength(3);
  expect(metrics!.referenceCalls).toBe(1);
  expect(metrics!.referenceReturnedChars).toBe(library.full.length + library.timing.length);
  expect(JSON.stringify(metrics)).not.toContain('Exact Unicode');
});

test('unknown reference IDs return actionable errors without blocking later validation', async () => {
  const { runner, contexts } = await harness([referenceCall(['constructor']), referenceCall(['timing'], 'read-2'), call('validate_output', 'scene'), reply('{"candidateId":"candidate-1"}')]);
  expect(await runner.run({ ...base, outputMode: 'validated-reference', referenceLibrary: { timing: 'Timing rules.' }, validate: async () => {} })).toBe('scene');
  const error = contexts[1].messages.find(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(error).toMatchObject({ isError: true });
  expect(JSON.stringify(error)).toContain('timing');
  expect(JSON.stringify(error)).toContain('Unknown reference section');
  const reads = contexts[2].messages.filter(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(reads.at(-1)).toMatchObject({ isError: false, content: [{ type: 'text', text: 'Timing rules.' }] });
});

test('reference contents are snapshotted before the conversation can mutate the host map', async () => {
  const library = { timing: 'Original timing rules.' };
  const { runner, contexts } = await harness([call('validate_output', 'scene'), referenceCall(['timing']), reply('{"candidateId":"candidate-1"}')]);
  expect(await runner.run({ ...base, outputMode: 'validated-reference', referenceLibrary: library,
    validate: async () => { library.timing = 'Changed host rules.'; } })).toBe('scene');
  const result = contexts[2].messages.find(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(result).toMatchObject({ content: [{ type: 'text', text: 'Original timing rules.' }] });
});

test('reference output is bounded without aborting the completion protocol', async () => {
  const { runner, contexts } = await harness([referenceCall(['large']), call('submit_output', 'scene')]);
  let metrics: AgentRunMetrics | undefined;
  expect(await runner.run({ ...base, outputMode: 'submit-only', referenceLibrary: { large: 'x'.repeat(256001) },
    validate: async () => {}, onMetrics: value => { metrics = value; } })).toBe('scene');
  const result = contexts[1].messages.find(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(result).toMatchObject({ isError: true });
  expect(JSON.stringify(result)).toContain('256000');
  expect(metrics!.referenceReturnedChars).toBe(0);
});

test('reference call limit rejects excess reads while permitting final submission', async () => {
  const batch = referenceCall(['timing'], 'r0');
  batch.content.push(...Array.from({ length: 12 }, (_, index) => referenceCall(['timing'], `r${index + 1}`).content).flat());
  const { runner, contexts } = await harness([batch, call('submit_output', 'scene')]);
  let metrics: AgentRunMetrics | undefined;
  expect(await runner.run({ ...base, outputMode: 'submit-only', referenceLibrary: { timing: 'rules' },
    validate: async () => {}, onMetrics: value => { metrics = value; } })).toBe('scene');
  const reads = contexts[1].messages.filter(message => message.role === 'toolResult' && message.toolName === 'read_reference');
  expect(reads).toHaveLength(13);
  expect(reads.filter(message => message.role === 'toolResult' && !message.isError)).toHaveLength(12);
  expect(reads.at(-1)).toMatchObject({ isError: true });
  expect(JSON.stringify(reads.at(-1))).toContain('limit');
  expect(metrics!.referenceCalls).toBe(13);
  expect(metrics!.referenceReturnedChars).toBe(60);
});
