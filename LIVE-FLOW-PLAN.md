# Live flow implementation

Preserve v0.4.0 tag. Extend existing structured-scene API with a browser-side cue scheduler; no extra renderer, service, model provider or browser automation.

## Contract
- desmos_flow start/push/status/pause/resume/cancel. Push accepts timed scene/recipe/patch cues, default 350 ms smooth transitions.
- Interrupt starts from the current visible interpolated state and removes obsolete future cues. Append preserves planned chronology.
- Stable IDs support numeric geometry/parameter interpolation and object fade-in/out. Incompatible formula/type changes crossfade; arbitrary formula strings are never numerically guessed.
- Source sequence numbers reject stale packets. Queue bounded; late cues are skipped with status evidence. Accepted is distinct from rendered/verified.
- Existing tools remain available. Direct edits cancel competing flow. Checkpoints preserve visible state and resumable flow; reconnect restores paused to avoid replaying stale lecture instructions.
- Upstream lecture/transcription agent provides structured cues over MCP or existing authenticated local RPC. Plugin does not itself listen, understand speech, or schedule background chat turns.

## Proof
Deterministic scheduler tests: midpoint fade/tween, interruption continuity, queue order, late/stale rejection, pause/resume, bounds, persistence, formula crossfade.
Real Desmos/MCP test: timed additions, numeric edits, mid-transition interruption, rendered opacity/frame evidence, evaluator/errors, paused restoration.
Run existing unit and live regressions when engine integration changes. Keep default viewer content preserved. Install only verified release; commit/tag separately from baseline.
