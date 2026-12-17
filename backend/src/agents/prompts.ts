import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export type PromptName = 'guidance' | 'visual-planning' | 'scene-request-guidance' | 'scene-verify' | 'scene-repair' | 'scene-craft' | 'story-review' | 'topics-system' | 'topics-format' | 'thumbnail' | 'molecular-planning' | 'molecular-craft' | 'molecular-verify';

/** Version of the host-enforced lesson policy, recorded with each saved prompt snapshot. */
export const INSTRUCTION_VERSION = 10;

const cache = new Map<string, Promise<string>>();
/** Prompts are immutable for the life of the process; read each file once. */
export function loadPrompt(name: PromptName): Promise<string> {
  let prompt = cache.get(name);
  if (!prompt) {
    prompt = readFile(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
    prompt.catch(() => cache.delete(name));
    cache.set(name, prompt);
  }
  return prompt;
}

/** Fingerprint a saved stage system prompt for later debugging. */
export function instructionSnapshot(systemPrompt: string) {
  return { version: INSTRUCTION_VERSION, sha256: createHash('sha256').update(systemPrompt).digest('hex') };
}
