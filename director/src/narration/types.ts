/** Public and internal types for scene-level narration audio, alignment, and captions. */

export interface Beat {
  id: string;
  say: string;
  /** Seconds of silence after the beat. */
  pauseAfter: number;
}

export interface WordTime {
  /** Word identifier `${beatId}.w${n}` (0-based). */
  id: string;
  text: string;
  /** Word start in scene seconds. */
  start: number;
  /** Word end in scene seconds. */
  end: number;
}

export interface BeatTime {
  id: string;
  /** Beat start in scene seconds. */
  start: number;
  /** Beat end in scene seconds (speech plus pauseAfter). */
  end: number;
  /** End of spoken audio (last character end in voice mode) in scene seconds. */
  speechEnd: number;
  words: WordTime[];
}

export interface Cue {
  start: number;
  end: number;
  text: string;
}

export interface SceneAudio {
  mode: 'voice' | 'captions';
  beats: BeatTime[];
  duration: number;
  wav?: string;
  captions: Cue[];
}

export interface NarrateSceneInput {
  sceneId: string;
  beats: Beat[];
  leadIn: number;
  tail: number;
  mode: 'voice' | 'captions';
  /** Neighbouring scenes' text for prosody continuity at scene edges. */
  previousText?: string;
  nextText?: string;
  cacheDir: string;
  outDir: string;
  signal?: AbortSignal;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  /** Injectable for tests. */
  env?: Record<string, string | undefined>;
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export interface VoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
  speed: number;
}

export interface SpeechSettings {
  voiceId: string;
  modelId: string;
  outputFormat: 'pcm_24000';
  voiceSettings: VoiceSettings;
}

export interface SynthesisInput {
  text: string;
  previousText?: string;
  nextText?: string;
}

export interface SynthesisResult {
  pcm: Uint8Array;
  alignment: Alignment;
  requestId?: string;
}

export class NarrationError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.name = 'NarrationError';
    this.code = code;
    this.retryable = retryable;
  }
}
