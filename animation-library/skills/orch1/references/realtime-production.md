# Producing interactive explanations

Use this branch when instructions request interaction in a real-time lesson.
Preserve the chosen visual style and explanatory sequence. Live delivery alone
does not require every gesture; encoded-only delivery does not require this branch.

## Convert instructions into an acceptance contract

For each requested action, record the trigger, target, visible effect, allowed
range or constraint, protected invariants, dependent annotations and an observable
native-player witness. Distinguish view changes, persistent model parameters and
temporary deformation. Include behavior during playback and pause, recovery clock,
seek/reset policy, cancellation and object replacement where applicable.

Keep explicit requirements separate from routine assumptions. Resolve ordinary
choices within the task; clarify only material contradictions. “While playing”
means the running scene must accept the input. A pause-only exploration mode may
supplement that behavior but cannot silently replace it.

Specify clocks rather than inheriting an accidental implementation default.
“Always spring back” needs recovery and redraw independent of paused lesson time;
an instruction to freeze the simulation on pause needs a different policy. Keep
narration tied to its canonical clock. Playful shape recovery is not evidence of
physical equilibrium and should not be presented as such.

## Establish capabilities and ownership before scene delegation

Inspect the supplied library revision, current demo and source-level documentation.
Classify each required behavior as verified native support, host adaptation or a
necessary local extension. Orbit does not imply pan, selection does not imply
depth-correct picking, and a previous demo's private callback is not an upstream
API. Prove the evaluation/input/render path with a small native test.

Use the selected engine's actual compiler/evaluator and renderer. Prefer supported
interfaces; isolate necessary extensions, record their changed files and protect
shared consumers. Do not silently modify an unrelated shared checkout or invent
public methods. The user's authorized implementation scope permits ordinary local
adapters; this checkpoint is not an extra permission gate.

Assign responsibilities explicitly:

| Owner | Responsibility |
| --- | --- |
| Orchestrator | Behavior contract, capability decision, shared interface and revision ledger, integration, independent acceptance. |
| Host/runtime owner | Input arbitration, effective-camera picking, control plumbing, pointer capture/cancellation, redraw and resize, player replacement/disposal, runtime extensions. |
| Scene author | Stable IDs, editable parameters, current authored targets, subject constraints, effective geometry and attached labels/connectors/values, boundary continuity. |
| Independent reviewer | Exercise native inputs against the immutable candidate; inspect visual reasoning and behavior, report evidence and limits. |

These are responsibilities, not mandatory extra agents or API names. One author
may cover a small adapter and scene if ownership remains clear. Avoid concurrent
edits to the same shared runtime or competing browser ownership.

Add the following to each affected scene handoff: relevant user instructions and
contract revision; actual tested interface/examples; allowed parameter ranges;
stable target IDs; timeline, parameter, view and transient-state ownership;
attachment rules; seek/reset/replacement policies; expected invariants and native
input witnesses. Carry persistent user state across scene boundaries when the
contract requires it. An endpoint screenshot cannot reconstruct that state.

## Integrate one coherent effective scene

Keep authored timeline state, persistent parameters, view state and transient
interaction state separate. Agree where they combine before native rendering.
Labels, leaders, bonds and displayed measurements must derive from the same
effective positions as manipulated objects. Gesture ownership must prevent an
object drag from also rotating the camera.

Parameter or model changes should retain phase, play state and view unless the
instructions require a reset. A supported scene recompile is acceptable: evaluate
the replacement at current lesson/audio time, reject stale asynchronous results,
clear incompatible grabbed IDs and rebuild dependent notation coherently. Do not
restore a request-time timestamp after playback has advanced. Verify actual
narration for parameter-dependent claims; resolve those conflicts specifically.

Give scene authors a verified target/attachment mechanism rather than asking each
to patch the render loop. Define what happens when a target disappears during a
drag, a canvas is replaced, or a seek crosses a scene boundary. Keep camera reset,
experiment reset and explanation restart distinct where those controls exist.
Paused input and responsive resizing must redraw updated geometry and annotations
without advancing lesson time or restarting audio.

## Require interaction evidence, not only transport evidence

Before full production, run the hardest requested gesture or parameter change
inside the native player while time advances. Inspect intermediate deformation,
attachments and recovery, not only a clean final frame. Retain the existing
object-led style: controls should support the construction, not turn the lesson
into a dashboard.

Choose a small set of witnesses relevant to the contract:

- Camera movement followed by picking/dragging, with gesture arbitration.
- Parameter extremes and a model replacement while playing, including notation
  and incompatible transient-state cleanup.
- Release/recovery while playing or paused according to the chosen clock.
- Pause/resume, backward/forward seek and each distinct reset actually provided.
- Paused resize at a different aspect; pointer cancellation or canvas replacement
  when the integration can encounter them.
- Uninterrupted narration and truthful parameter-dependent claims when audio exists.

Do not require an exhaustive cross-product or features outside the request.
Numerical checks can establish invariants, picking transforms or convergence;
stills establish appearance; native input establishes working behavior. Keep those
claims separate. An independent reviewer should exercise the candidate, not merely
repeat the author's statement that the gestures work.

Record scene, host and runtime revisions; viewport; lesson time; input sequence;
parameters and target IDs; expected invariant and observed result; evidence paths
and modality. Capture view/transient state through supported inspection where
available and mark unknowns honestly. Include author inspection and independent
review separately. If native input cannot be exercised, report that behavior as
unverified rather than treating a screenshot or passing unit test as acceptance.

Tie evidence to an immutable integrated candidate. Changes to input routing,
camera transforms, redraw, parameter replacement or the runtime invalidate
affected interaction evidence even if scene code is unchanged. Recheck the affected
cases without rerunning unrelated work.

Deliver the live URL and launch command, editable source, concise controls guide,
contract and revision manifest, added-interface documentation where needed, and
observed verification results. Preserve unresolved limits explicitly. Do not claim
fullscreen, mobile support or audio continuity unless those behaviors were tested.
