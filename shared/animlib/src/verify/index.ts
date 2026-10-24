/**
 * Evidence about a scene, measured on its own sampled state (not pixels): typed, interval-bound assertions that
 * return pass | fail | unknown with metric, units, coverage and a witness time. Loads without WebGPU or ffmpeg.
 */
export { evaluateAssertions, validateAssertion, parseTarget, ASSERTION_KINDS, ASSERTION_DOC, CONTACT_MIN_GAP, HANDOFF_TOLERANCE, verifiedHandoffs, visibleAtoms, ledgerAtoms } from './assertions.js';
export type { Assertion, AssertionResult, Interval, Sampler } from './assertions.js';
