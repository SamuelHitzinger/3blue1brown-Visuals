import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { NarrationError } from './types.ts';

export const SAMPLE_RATE = 24000 as const;

export function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

export function sampleCount(pcm: Uint8Array, allowEmpty = false): number {
  if ((!allowEmpty && !pcm.length) || pcm.length % 2 !== 0) {
    throw new NarrationError('AUDIO_INVALID', 'Expected mono 16-bit PCM audio with even byte length.');
  }
  return pcm.length / 2;
}

export function silence(seconds: number): Uint8Array {
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new NarrationError('INVALID_INPUT', 'Silence duration must be a non-negative finite number.');
  }
  return new Uint8Array(Math.round(seconds * SAMPLE_RATE) * 2);
}

/**
 * One beat's speech, cut `keep` seconds after its last word ends and faded over `fade` seconds at both
 * ends. The voice sometimes adds a breath or click well after the last word; cut there it would sound as a blip.
 */
export function trimSpeech(pcm: Uint8Array, lastWordEnd: number, keep = 0.25, fade = 0.01): Uint8Array {
  const total = sampleCount(pcm);
  const n = Math.min(total, Math.max(1, Math.round((lastWordEnd + keep) * SAMPLE_RATE)));
  const out = new Uint8Array(pcm.subarray(0, n * 2));
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const ramp = Math.min(Math.round(fade * SAMPLE_RATE), Math.floor(n / 2));
  for (let i = 0; i < ramp; i++) {
    const g = i / ramp;
    view.setInt16(2 * i, Math.round(view.getInt16(2 * i, true) * g), true);
    view.setInt16(2 * (n - 1 - i), Math.round(view.getInt16(2 * (n - 1 - i), true) * g), true);
  }
  return out;
}

export function joinPcm(parts: Uint8Array[]): Uint8Array {
  const totalBytes = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalBytes);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

/** Encode mono 24 kHz s16le PCM into a standard 44-byte RIFF/WAVE file. */
export function encodeWav(pcm: Uint8Array): Uint8Array {
  sampleCount(pcm, true);
  if (pcm.length > 0xffffffff - 36) {
    throw new NarrationError('AUDIO_INVALID', 'PCM buffer exceeds maximum RIFF/WAVE file size.');
  }
  const output = new Uint8Array(44 + pcm.length);
  const view = new DataView(output.buffer);
  const ascii = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) output[offset + i] = s.charCodeAt(i);
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM format (1 = linear PCM)
  view.setUint16(22, 1, true); // channels (1 = mono)
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // byte rate = sampleRate * channels * bytesPerSample
  view.setUint16(32, 2, true); // block align = channels * bytesPerSample
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  view.setUint32(40, pcm.length, true);
  output.set(pcm, 44);
  return output;
}

/**
 * Write via temporary file + rename so readers never see a partially written file.
 * Handles transient Windows rename contention (EPERM/EACCES/EBUSY) without unlinking the destination.
 */
export async function atomicWrite(filePath: string, data: string | Uint8Array): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, data, { mode: 0o600 });
    for (let attempt = 0; ; attempt++) {
      try {
        await rename(tmp, filePath);
        return;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (attempt >= 4 || !['EPERM', 'EACCES', 'EBUSY'].includes(code ?? '')) throw error;
        await delay(10 * 2 ** attempt);
      }
    }
  } catch (error) {
    await unlink(tmp).catch(() => {});
    throw error;
  }
}
