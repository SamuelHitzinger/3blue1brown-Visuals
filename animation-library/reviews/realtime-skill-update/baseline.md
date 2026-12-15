I read ani1, orch1, both ani1 references, and viewed all three bundled images. Their requirements establish strong visual and review gates; the live interaction interfaces below are proposed designs that still need backend verification.

**Case A — Interactive pendulum**

Deliver a live lesson preserving its existing composition, objects, typography, and color roles. Spring-like recovery is an intentional playful response; physical fidelity is secondary.

First inspect the current lesson, engine revision, native player lifecycle, and source-level examples. Native select does not establish pointer picking, and orbit does not establish pan. Verify picking, coordinate conversion, input capture, rendering invalidation, and evaluation order in a small capability probe. Do not invent an after-evaluation API.

Proposed ownership and handoff:

- Orchestrator owns the style contract, capability findings, timing/state policy, integration, and acceptance.
- A bounded runtime author owns input routing, camera adapters, resize behavior, and a verified evaluation-to-render integration point.
- A scene author owns the pendulum’s mathematical geometry, interaction response, and attached annotations. Their contract protects existing IDs, narration if present, and unrelated scene objects.
- An independent reviewer receives immutable candidate code, native captures, baseline, and actual interaction playback.

Use a project-local adapter against a pinned engine version. If a genuine engine change is necessary, develop it in an isolated checkout and consume that version explicitly. Do not patch the shared upstream checkout used by other lessons.

Proposed scene interface: `evaluateLesson(t, parameters)`, `applyInteraction(baseState, interactionState)`, and `deriveAnnotations(finalState, viewport)`. These are responsibilities, not claims about existing methods. There must be one verified order: native timeline evaluation → interaction composition → derived labels → render. If no supported hook exists, inspect whether a thin player-owned evaluation wrapper is feasible before committing to this architecture.

State is explicit: lesson time, play state, length, drag target, recovery displacement/velocity, camera, and viewport. Native transport remains authoritative. Recovery advances only with positive playback time, using a stable bounded integration step or analytic spring solution; pause freezes recovery. Pointer drag can still reposition the bob while paused and requests a redraw without advancing lesson time. Release starts from the displayed position, avoiding a snap.

Length changes retain current phase and playback state. Recompute the pendulum target, connection, and labels coherently. Decide and document the drag plane and any permitted rod stretch before implementation; a camera-relative plane is a reasonable playful default. Gesture arbitration gives bob dragging exclusive pointer ownership, while background gestures operate orbit/pan.

Seeking evaluates the requested lesson time deterministically, preserves chosen parameters/camera, and resets transient drag/recovery; document this behavior. Resize recomputes projection and annotation layout and redraws immediately even while paused.

Acceptance requires native playback demonstrating rotation, pan, hit testing after camera changes, drag/release during playback and pause, pointer cancellation, length changes during recovery, seeks, and paused resize across differing aspects. Check no competing animation loops, timeline overwrites, jumps on release/resume, detached labels, or controls obscuring content. Review a 3–8 second interaction proof before expanding. Unknowns are the actual hook, picking/pan support, current scene structure, and intended drag constraint.

**Case B — Silent 30-second matrix multiplication MP4**

Deliver the MP4 and editable sources. Use explicit action windows and reading holds; generate no narration or website.

Choose one causal argument: columns of \(AB\) arise by applying \(A\) to the columns of \(B\). For example,
\(A=\begin{pmatrix}1&1\\0&1\end{pmatrix}\),
\(B=\begin{pmatrix}1&0\\1&1\end{pmatrix}\),
so \(AB=\begin{pmatrix}2&1\\1&1\end{pmatrix}\).
Independently calculate the product before checking the rendered construction.

A proposed schedule: 0–6 seconds establish basis vectors and their images under \(B\); 6–18 apply \(A\) to those persistent columns; 18–25 assemble their coordinates as product columns with local algebra; 25–30 hold the earned result. Keep faint original vectors and stable column color meanings. Avoid a detached formula slideshow.

Delegate one continuous scene to one author, with the orchestrator owning timing and acceptance. If split, each successor consumes executed predecessor state or verified replay, including stable IDs, camera, geometry, and exact endpoint. Screenshots provide visual context only.

Acceptance includes the representative motion proof, author inspection receipt, independent reasoning/readability/style/delivery verdicts, and full export inspection. Verify column order, multiplication order, settled coordinates, meaningful operand transitions, and interior label clearance. Probe the actual MP4 for 30-second duration, intended resolution/frame rate, valid streams, and silence. No exact temporal-style match can be claimed from baseline stills alone.

**Case C — Amplitude slider on narrated sine lesson**

First locate the running lesson’s editable source, engine version, canonical audio, cues, and current state. Screenshots help recover appearance but cannot recover timeline, object identity, phase, or narration synchronization. If these assets truly are unavailable, faithful modification is blocked; an explicit reconstruction would be a separate scope decision.

The host owns the slider and parameter state. The scene author owns amplitude-dependent wave geometry, tracked points, ordinate markers, and labels. The orchestrator preserves the existing audio clock and checks narration compatibility.

Use a persistent amplitude parameter read on every scene evaluation. Slider input changes amplitude without recreating the scene, seeking, restarting audio, or resetting phase. Derive labels and leaders from the same final wave state after timeline evaluation. Verify the integration order rather than assuming a callback exists. Inspect narration for fixed numerical claims that arbitrary amplitude would contradict; surface an actual conflict before changing speech.

Acceptance uses the current candidate with audio: manipulate amplitude during several narrated cues, pause/resume, seek backward/forward, and inspect maximum/minimum supported values and zero if allowed. Confirm continuous phase, preserved audio synchronization, current labels, leader endpoints, collision-free swept bounds, and viewport readability. Record precisely which behaviors and motion intervals were observed; screenshot-only evidence cannot certify them.
