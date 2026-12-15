import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NarrationError } from './types.ts';
import type { SpeechSettings } from './types.ts';

function unescapeDoubleQuoted(raw: string): string {
  return raw.replace(/\\(.)/g, (_, ch: string) => {
    switch (ch) {
      case 'n': return '\n';
      case 'r': return '\r';
      case 't': return '\t';
      case '"': return '"';
      case '\\': return '\\';
      default: return `\\${ch}`;
    }
  });
}

function parseValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"')) {
    const match = /^"((?:[^"\\]|\\.)*)"(?:\s*(?:#.*)?)?$/.exec(trimmed);
    if (match) return unescapeDoubleQuoted(match[1]!);
    if (trimmed.endsWith('"') && trimmed.length >= 2) return unescapeDoubleQuoted(trimmed.slice(1, -1));
    return trimmed.slice(1);
  }
  if (trimmed.startsWith("'")) {
    const match = /^'([^']*)'(?:\s*(?:#.*)?)?$/.exec(trimmed);
    if (match) return match[1]!;
    if (trimmed.endsWith("'") && trimmed.length >= 2) return trimmed.slice(1, -1);
    return trimmed.slice(1);
  }
  // Strip inline comment only when preceded by whitespace so values containing `#` stay intact.
  const commentIndex = trimmed.search(/\s+#/);
  return (commentIndex >= 0 ? trimmed.slice(0, commentIndex) : trimmed).trim();
}

/**
 * Parse `${repoRoot}/backend/.env.local` (KEY=VALUE, comments, quotes) without logging or printing values.
 * Returns `{}` when the file does not exist.
 */
export function narrationEnv(repoRoot: string): Record<string, string> {
  let content: string;
  try {
    content = readFileSync(join(repoRoot, 'backend', '.env.local'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw new NarrationError('ENV_READ_FAILED', 'Could not read backend/.env.local.');
  }

  const result: Record<string, string> = {};
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
    if (!match) continue;
    const key = match[1]!;
    result[key] = parseValue(match[2] ?? '');
  }
  return result;
}

/**
 * Resolve ElevenLabs voice configuration from environment variables (ported from main's settingsFromEnv).
 * Never includes any secret values in errors.
 */
export function settingsFromEnv(env: Record<string, string | undefined> = process.env): { apiKey: string; settings: SpeechSettings } {
  const apiKey = env.ELEVENLABS_API_KEY?.trim() ?? '';
  const voiceId = env.ELEVENLABS_VOICE_ID?.trim() ?? '';
  if (!apiKey && !voiceId) {
    throw new NarrationError('NOT_CONFIGURED', 'Voice mode requires ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID to be set.');
  }
  if (!apiKey) {
    throw new NarrationError('NOT_CONFIGURED', 'Voice mode requires ELEVENLABS_API_KEY to be set.');
  }
  if (!voiceId) {
    throw new NarrationError('NOT_CONFIGURED', 'Voice mode requires ELEVENLABS_VOICE_ID to be set.');
  }

  const configuredSpeed = env.ELEVENLABS_SPEED;
  const speed = configuredSpeed === undefined ? 1.0 : Number(configuredSpeed);
  if (configuredSpeed?.trim() === '' || !Number.isFinite(speed) || speed !== 1) {
    throw new NarrationError(
      'CONFIG',
      'ELEVENLABS_SPEED must be 1.0: generated scenes use normal-speed speech. Add pauses instead of retiming narration.',
    );
  }

  const modelId = env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_multilingual_v2';
  return {
    apiKey,
    settings: {
      voiceId,
      modelId,
      outputFormat: 'pcm_24000',
      voiceSettings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.2,
        use_speaker_boost: true,
        speed,
      },
    },
  };
}
