import { validateAlignment } from './alignment.ts';
import { sampleCount, SAMPLE_RATE } from './audio.ts';
import { NarrationError } from './types.ts';
import type { SpeechSettings, SynthesisInput, SynthesisResult } from './types.ts';

const REQUEST_TIMEOUT_MS = 120_000;
const MAX_AUDIO_BASE64_LENGTH = 80_000_000;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Synthesize one beat via ElevenLabs `/with-timestamps?output_format=pcm_24000`.
 *
 * Billing safety: NEVER auto-retries a request that timed out, disconnected, or failed after being sent.
 * Security: NEVER includes the API key in thrown errors or return values.
 */
export async function synthesizeBeat(
  input: SynthesisInput,
  config: { apiKey: string; settings: SpeechSettings },
  options: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<SynthesisResult> {
  const { apiKey, settings } = config;
  const fetcher = options.fetchImpl ?? fetch;

  if (!apiKey.trim() || !settings.voiceId.trim()) {
    throw new NarrationError('NOT_CONFIGURED', 'Voice mode requires ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID to be set.');
  }
  if (options.signal?.aborted) {
    throw new NarrationError('ABORTED', 'Narration synthesis was aborted before sending the request.');
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}/with-timestamps?output_format=${settings.outputFormat}`;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetcher(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      signal: requestSignal,
      body: JSON.stringify({
        text: input.text,
        model_id: settings.modelId,
        voice_settings: settings.voiceSettings,
        previous_text: input.previousText || undefined,
        next_text: input.nextText || undefined,
        apply_text_normalization: 'auto',
      }),
    });
  } catch {
    if (options.signal?.aborted) {
      throw new NarrationError(
        'ABORTED',
        'The speech request was aborted after dispatch. Its billing outcome is unknown; do not auto-retry.',
      );
    }
    // A timed-out or disconnected POST may already have generated/billed audio; never auto-retry.
    throw new NarrationError(
      'PROVIDER_OUTCOME_UNKNOWN',
      'The speech request disconnected or timed out. Its billing outcome is unknown; explicitly retry to continue.',
      true,
    );
  }

  if (!response.ok) {
    const raw = (await response.json().catch(() => null)) as { detail?: { status?: string } } | null;
    const code = raw?.detail?.status;
    if (code === 'quota_exceeded' || code === 'insufficient_credits') {
      throw new NarrationError('QUOTA', 'ElevenLabs has insufficient credits for this narration.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new NarrationError('PROVIDER_AUTH', 'ElevenLabs rejected the API key, permissions, voice, or audio format access.');
    }
    if (response.status === 404 || code === 'voice_not_found') {
      throw new NarrationError('VOICE_UNAVAILABLE', 'The configured voice is unavailable to this ElevenLabs account. Select an available ELEVENLABS_VOICE_ID.');
    }
    throw new NarrationError(
      'PROVIDER_REJECTED',
      `ElevenLabs rejected speech generation (HTTP ${response.status}).`,
      response.status >= 500 || response.status === 429,
    );
  }

  let data: { audio_base64?: unknown; alignment?: unknown; normalized_alignment?: unknown };
  try {
    data = (await response.json()) as { audio_base64?: unknown; alignment?: unknown; normalized_alignment?: unknown };
  } catch {
    throw new NarrationError('PROVIDER_INVALID', 'ElevenLabs returned unreadable audio response JSON.');
  }

  if (
    typeof data.audio_base64 !== 'string' ||
    !BASE64_PATTERN.test(data.audio_base64) ||
    data.audio_base64.length > MAX_AUDIO_BASE64_LENGTH
  ) {
    throw new NarrationError('AUDIO_INVALID', 'ElevenLabs returned invalid base64 audio data.');
  }

  const pcm = new Uint8Array(Buffer.from(data.audio_base64, 'base64'));
  const duration = sampleCount(pcm) / SAMPLE_RATE;
  // `alignment` times the characters of the text we sent (the script); `normalized_alignment` those of the
  // provider's rewritten text ("205" spelled out), which would not match the beat or the captions.
  const rawAlignment = data.alignment ?? data.normalized_alignment;
  validateAlignment(rawAlignment, duration);

  return {
    pcm,
    alignment: rawAlignment,
    requestId: response.headers.get('request-id') ?? undefined,
  };
}
