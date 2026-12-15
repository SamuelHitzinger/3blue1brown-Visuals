/**
 * Evidence about a scene, measured on its own sampled state (not pixels): typed, interval-bound assertions that
 * return pass | fail | unknown with metric, units, coverage and a witness time. Loads without WebGPU or ffmpeg.
 */
export {
  evaluateAssertions, validateAssertion, parseTarget, labelGlyphHeight, hostSceneAssertions,
  ASSERTION_KINDS, ASSERTION_DOC, CONTACT_MIN_GAP, HANDOFF_TOLERANCE,
  DEFAULT_LEGIBLE_MIN_HEIGHT, DEFAULT_SAFE_AREA_MARGIN, LABEL_VISIBLE_OPACITY, DEFAULT_NO_OVERPRINT_MAX_OVERLAP,
  verifiedHandoffs, visibleAtoms, ledgerAtoms,
} from './assertions.js';
export type { Assertion, AssertionResult, Interval, Sampler } from './assertions.js';
