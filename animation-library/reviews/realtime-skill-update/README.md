# Real-time skill update validation

Scope: user-requested update of project ANI1 and ORCH1 to author interactions from
instructions. Release name: `v7.1-realtime`, based on released v7. This is separate
from the existing batch-08/v8 checkpoint proposal. No demo or upstream runtime was
modified for this skill update.

## Evidence and limits

- `baseline.md`: fresh agent applied the original v7 pair before edits to live
  pendulum, encoded-only matrix multiplication and narrated wave scenarios.
- `ani-forward.md`: fresh agent applied updated ANI1 to related scenarios. This
  fixture explicitly required recovery while paused and disclosed compile-only
  parameter updates; it is not an identical controlled comparison with baseline.
- `pair-forward.md`: fresh agent applied the updated pair to molecular model
  replacement, a narrated wave with pause-freezes-simulation semantics, and an
  encoded-only regression case. It also checked for material instruction conflicts.

These are planning/application checks, not newly built animations or runtime
verification. One baseline and two forward checks cannot establish a statistical
improvement in model reliability or guarantee future compliance.

The baseline already inferred many useful practices: capability inspection,
isolated adaptations, explicit state, annotation attachment, native interaction
evidence, and keeping MP4-only work free of live UI. It did not establish a broad
failure of v7. Its pendulum response chose “pause freezes recovery” without an
explicit recovery-clock contract; its wave response prescribed “without recreating
the scene” before knowing the engine's parameter-update mechanism. The update
makes these decisions conditional on instructions and verified capabilities.

The updated ANI1 response distinguished the requested independent recovery clock
from lesson time, preserved the MP4-only path, and allowed supported recompilation
at current audio time with obsolete-result rejection. It treated undocumented
methods as unknown and required native input evidence. These are observed planning
behaviors, not proof of a working implementation.

The updated pair response supplied latest-generation replacement at current time,
atomic attachment rebinding, independent molecular recovery while paused, and a
different pause-freezes-motion policy for the wave. It kept encoded-only delivery
separate. It found no blocking contradiction but identified two wording risks:
ORCH1's inherited “one global clock” and unconditional delivery of supporting files.
The final text clarifies a canonical lesson/audio clock with explicitly owned
auxiliary clocks, and honors explicit final-media-only delivery while retaining
supporting evidence internally.

Prior demo experience motivating the generalized guidance is documented separately
in `examples/methanol-astra/interactive/ANIMLIB-EXTENSIONS.md`: requested interaction
must work during playback, annotations must follow effective geometry, and paused
resize must refresh responsive transforms. Demo-specific API names and spring
constants are deliberately not prescribed as upstream or universal behavior.

## Release checks

Both skills pass the skill-creator frontmatter validator. Release packaging also
checks relative Markdown dependencies, source/export/archive byte equality,
checksums, and preservation of unchanged visual references and bundled images.
The generated release validation JSON records the completed artifact checks.

Project skill files and portable release copies are updated. Global installed
skills, original Downloads attachments, released v7 files and the unrelated v8
proposal remain outside this update.
