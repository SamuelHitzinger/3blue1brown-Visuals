export type VideoMode = 'classic' | 'interactive'

/** Versioned delivery contract; source remains available for interactive recompilation. */
export interface VideoRequest {
  title: string
  /** Host-owned contextual follow-up: at most one scene. */
  sceneRequest?: boolean
  topic: string
  documents: { name: string; text: string }[]
  /** Legacy viewing metadata. New jobs normalize to interactive; saved jobs retain their original policy. */
  videoMode?: VideoMode
  /** Explicit subtitle-only delivery bypasses speech synthesis. */
  narrationMode?: 'speech' | 'subtitles'
  uploads?: { name: string; mimeType: string; size: number; sha256: string }[]
}

export interface VideoScene {
  assets?: Record<string, import("../animlib/src/model-types").ModelAsset | import("../animlib/src/model-types").AtomsAsset>
  id: string
  index: number
  source: string
  duration: number
  audio: { id: string; url: string }
  captions: { start: number; end: number; text: string }[]
  narration?: string
  visualDescription?: string
  words?: { id: string; text: string; start: number; end: number }[]
}

/** Provider totals plus provisional output estimates, including silent reasoning. */
export interface VideoTokenUsage {
  inputTokens: number
  outputTokens: number
  totalTokens: number
  estimatedOutputTokens: number
}

/** Approximate completion from observed milestones, not an elapsed-time prediction. */
export interface VideoProgress {
  stage: 'queued' | 'sources' | 'script' | 'narration' | 'scene' | 'validating' | 'finalizing' | 'complete' | 'failed'
  percent: number
  completedScenes: number
  totalScenes?: number
  sceneIndex?: number
}

export interface VideoManifest {
  schemaVersion: 1
  id: string
  title: string
  revision: number
  status: 'queued' | 'generating' | 'complete' | 'failed'
  provider: 'simulated' | 'pi'
  narrationMode?: 'speech' | 'subtitles'
  createdAt: string
  /** Archived videos retain their scenes and assets until permanently deleted. */
  archivedAt?: string
  scenes: VideoScene[]
  progress?: VideoProgress
  tokenUsage?: VideoTokenUsage
  thumbnail?: import('./thumbnail').ThumbnailArtwork
  thumbnailStatus?: 'generating' | 'complete' | 'failed'
  error?: string
  errorCode?: string
  /** Durable automatic recovery; published scenes remain playable while waiting. */
  recovery?: { attempt: number; code: string; nextRetryAt: string; message: string }
  /** Model-output failures that escaped their stage budgets (bounded separately from infrastructure retries). */
  semanticFailures?: number
}
