Read ani1, realtime-interactions, visual-baseline, and review-gate; viewed all three bundled images. No files changed or demos built. The images establish composition references, not temporal similarity or working interaction.

**A) Existing live pendulum**

Before implementation, record a compact interaction contract: orbit/pan during advancing playback; constrained bob dragging; release recovery during playback and pause; length changes without restarting; paused resize. Preserve the existing lesson’s visual reasoning and controls.

First inspect the actual engine revision, scene, player examples, and evaluation/render path. Timeline, play, seek, orbit, and selection are the supplied capabilities. Selection does not establish ray picking; orbit does not establish pan; neither establishes a post-evaluation transform hook. Identify actual callable interfaces and verify whether evaluation overwrites object changes.

Use native capabilities where verified. For missing behavior, propose a host-owned adapter or narrow local extension using the engine’s real evaluator and renderer. Isolate extension work from the shared upstream checkout; document ownership, changed files, added interfaces, and compatibility checks. Do not describe invented callbacks as existing APIs. If supported interfaces cannot accomplish the pipeline, explicitly identify the required extension before implementing it.

State ownership:

- Lesson: authored time, play/pause, deterministic seek behavior.
- Experiment: persistent length and other explicitly editable parameters.
- View: user orbit/pan plus responsive presentation transforms.
- Interaction: grabbed stable bob ID, pointer ownership, constrained offset, and release-recovery state.
- Rendering: one coherent evaluation of effective geometry, rod, bob, leaders, labels, and displayed values.

For a rigid pendulum, keep the pivot fixed and rod length equal to the selected length. Map dragging to the pendulum’s permitted arc/plane rather than allowing the rod to stretch. Treat recovery as return toward the current authored pose, not as an unsupported claim about physical equilibrium. Verify whether the existing lesson uses a rigid pendulum before fixing that assumption.

“Always springs back” requires a bounded wall-time recovery independent of paused lesson time, with redraws while paused. Use a stable damped response and settle exactly within a defined tolerance/deadline. Re-grabbing supersedes recovery. Pointer cancellation/lost capture releases ownership and starts the same recovery. Browser suspension cannot display frames; on return, evaluate elapsed recovery time instead of replaying a backlog.

Picking and pointer conversion must use the effective camera and actual canvas CSS/pixel dimensions. Bob drag owns its gesture; camera movement must not compete. Length changes preserve elapsed lesson time, play state, view, and the lesson’s meaningful phase; inspect the existing length/frequency relationship to avoid an angular jump or scientifically misleading rate. Recompilation is acceptable if required. Define replacement-ID cleanup and a policy for changing length during dragging.

Proposed seek policy: preserve parameters/view, discard transient displacement, and evaluate the destination deterministically. Paused resize recomputes fitting, annotations, picking coordinates, and redraw immediately. Do not add unrelated reset controls.

Witness: in the actual player, orbit/pan while time advances, grab/release, pause mid-recovery, drag/release while paused, change length during playback and recovery, resize while paused, then seek backward/forward. Include cancellation and one replacement case. Check rod-length invariance and label attachment numerically and visually.

**B) Silent 30-second matrix-multiplication MP4**

Use the encoded-video workflow only: no website, live controls, interaction adapter, or narration pipeline.

Before scene code, record delivery/audio modes and a compact style contract. A suitable focused argument is matrix action by columns: preserve an input vector’s components, show each weighting the corresponding matrix column, join the contributions, then develop the resulting product beside the construction. Use one continuous mathematical world, stable object/color identities, and a readable final hold. Confirm whether the intended topic is matrix–vector action or matrix–matrix multiplication; if no clarification arrives, state the chosen scope explicitly rather than claiming broader coverage.

Create a representative 3–8-second motion proof covering the difficult transformation, intermediate annotation spacing, endpoint, and hold. Inspect native frames and motion against the bundled baseline, then obtain the separate review gate before expansion when independent review is available. Extend to 30 seconds and verify the actual exported file’s duration, resolution, frame rate, decodability, and absence of audio. Mathematical, readability, style, and delivery verdicts remain separate.

**C) Narrated sine lesson with compile-only parameters**

Keep the existing narration clock and play state. Slider changes update persistent amplitude; recompilation is the supported path, not a reason to restart playback or invent a mutable-parameter API.

Inspect recompilation latency and scene replacement behavior. Keep the current scene active while preparing the latest amplitude; discard obsolete compilation results. At replacement, evaluate the new scene at the **current** lesson/audio time, preserving view and play state rather than restoring the stale request-time timestamp. Rebind canvas listeners only if replacement requires it.

Generate the curve, selected points, ordinates, labels, leaders, and values from the same effective amplitude and time. Check whether narration makes amplitude-specific claims; constrain ranges or revise the affected content explicitly if necessary.

Screenshots establish appearance only. Working playback, phase continuity, responsive slider latency, label tracking, replacement behavior, and uninterrupted audio remain unverified until native input and audio playback are exercised. Record source/runtime revision, viewport, input values, times, target IDs, expected invariants, observations, and evidence modality for every claimed behavior.
