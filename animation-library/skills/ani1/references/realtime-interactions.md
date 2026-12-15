# Authoring real-time interaction

Read when the user requests interaction in an explanatory animation. Implement
the requested actions in the selected renderer and keep the existing visual
reasoning. The guidance applies to molecules, vectors, waves, mechanisms and other
subjects; molecular springs are one possible interaction, not a default template.

## Make the instructions executable

Add a compact interaction contract to the scene's style/content contract. For
each requested action, record:

| Field | Decision to make |
| --- | --- |
| Trigger and target | Gesture or control; selectable object/parameter IDs; useful keyboard or touch equivalent. |
| Effect and constraints | View-only change, model parameter, or temporary deformation; permitted range and subject invariants. |
| Time and continuity | Behavior while playing, paused and seeking; preserve elapsed phase/play state unless instructions require otherwise; relationship to narration. |
| Release and reset | Recovery target, clock, cancellation, replacement-object policy, and what each reset actually resets. |
| Dependent display | Geometry, labels, connectors, equations and measurements that must update together. |
| Witness | A short native interaction sequence with an observable outcome, including the difficult transition. |

Separate explicit requirements from routine assumptions. Resolve ordinary choices
within the authorized task; ask only when competing interpretations materially
change the lesson. Do not silently replace “while it plays” with pause-to-explore.

## Build on verified capabilities

Inspect the actual engine revision and player examples. Distinguish native
controls/orbit from picking, pan, deformation and redraw support. A local demo's
custom API is not proof that the supplied upstream library has that API.

Use supported APIs first. Where necessary, use a host adapter or a narrowly scoped
local extension with explicit source ownership. Continue using the selected
engine's real evaluation and renderer. Record added interfaces and changed files;
preserve shared consumers and avoid claiming the extension is already upstream.

## Keep state and clocks explicit

Separate authored timeline state, persistent user parameters, camera/view state,
and transient interaction state. Evaluate a consistent effective scene from them:

```text
timeline(time, parameters) → presentation/interaction transforms
                          → attached geometry and annotations → native render
```

This is an evaluation responsibility, not a prescribed API name. Parameter
updates may recompile a scene if the engine requires it; retain elapsed phase,
play state and view, clear incompatible transient IDs, and show the resulting
geometry and notation coherently. Do not force a restart merely because source
was recompiled. If rebuilding is asynchronous, discard obsolete results and
evaluate the replacement at the current lesson/audio time, not the request-time
timestamp. If parameters invalidate a narrated claim, resolve that specific
conflict through appropriate ranges, labels or agreed content changes.

Specify whether recovery uses lesson time, simulation time or elapsed wall time.
For instructions such as “always spring back,” use a bounded independent recovery
clock and redraw while the lesson is paused. When pause is meant to freeze the
simulation, freeze that state explicitly. Do not infer either policy universally.
Keep narration on its existing clock; interaction must not silently restart audio.

For playful dragging, one useful design is an offset from the current animated
target. Hold the grabbed world position while the target moves; after release,
decay the offset toward the current target with a stable damped response. Choose
parameters for the subject and scale; do not copy fixed molecular spring values
as a general law. Distinguish authored-shape recovery from physical equilibrium.

## Make manipulation agree with the rendered world

Use the effective camera, including user orbit/pan and presentation transforms,
for picking and pointer-to-world conversion. Account for CSS canvas size and pixel
coordinates. Resolve visible depth, drag plane/constraint and gesture ownership;
object grabs must not simultaneously rotate the camera. Keep a useful grab offset
and release ownership on pointer up, cancellation or lost capture. Rebind listeners
if the renderer replaces its canvas and clean up active loops on disposal.

Stable IDs bind movable objects to their labels and dependent geometry. Update
leaders, bonds, handles and measurements from effective positions, not obsolete
authored positions. Preserve meaningful endpoint/surface attachment and explicitly
handle disappearing or replaced objects. Screen-space guidance may stay fixed;
subject labels should keep their referents. Do not apply arbitrary-group picking
assumptions from a simple sphere demo to a different scene graph.

View reset, experiment reset and restart are different operations. Label and
implement only the required operations. A view reset should not silently restart
the explanation. Define what a seek does to transient manipulation separately
from which parameters and camera choices persist.

## Preserve style and verify behavior

The construction remains the main visual object while controls occupy quiet,
usable space. Start large enough to manipulate; pull back when the explanation
needs more context without disabling requested camera input. Check labels during
both authored and user movement. Fit actual annotation bounds after resize;
recompute responsive transforms while paused rather than reusing a stale frame.

Before expanding the lesson, demonstrate the hardest requested interaction in the
actual player. Include input during advancing playback, changed parameters at the
same phase, attached labels/connectors, and release/recovery. Add paused input,
paused resize, reset, seeks, cancellation or audio checks when those behaviors are
part of the contract. Choose meaningful parameter limits and a replacement case;
do not require an exhaustive matrix unrelated to the task.

Record source/runtime revision, viewport, sampled lesson time, input/control
values, relevant target IDs, expected invariant and observed result. Capture view
and transient state when reproducible through supported inspection; mark unknown
values honestly. Stills demonstrate appearance, unit tests demonstrate numerical
properties, and live input demonstrates interaction. None substitutes for the
others. If native interaction cannot be exercised, mark that behavior unverified
rather than certifying it from a screenshot or source review.
