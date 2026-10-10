# Further scene-generation experiments

Compare against Astra/high/validated-reference with full reference, the winner
from round one. Use the same three frozen two-scene lessons and prerecorded audio.
The primary checkout has unrelated scene-boundary edits; experiments remain in
the attached clean worktree at base 48118f2, without changing the running app.

Screen independently: (1) deterministic host timing constants instead of model
copying cue tables; (2) reversible word object tables, retaining every field and
number; (3) indexed reference with exact full sections and full guide available
through bounded read-only lookup. Only combine candidates supported by timing and
independent rendered-quality review. Do not shorten explanations, change models,
reduce reasoning effort, or remove validation/review turns.

Save raw model output, assembled runnable source, exact inputs/prompts, diagnostics,
tool and provider metrics, and failed attempts. For source assembly, prove exact
compiled-scene/frame equivalence on deterministic fixtures first. Counterbalance
fresh paired controls and promising candidates in a second round; retain existing
historical results but do not use them alone as the performance baseline. Every
profile receives all three topics. A mechanically lossless representation is not
proof of equivalent model output; rendered comparisons remain a separate gate.

After indexed retrieval introduced persistent fraction overlap in its derivative
output, reject that profile. Also test an information-preserving alternative:
reorder the complete guide so authoring chapters come first; retain every exact
chapter once and preserve total byte count. Word-table packing is retained as
experimental evidence but does not advance on latency alone if aggregate time
regresses. Counterbalanced repeat names are r2-control-repeat/r2-timing-repeat;
they compare the timing-data candidate against the already optimized control.
