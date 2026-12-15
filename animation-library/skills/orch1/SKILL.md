---
name: produce-animated-explainer-video
description: Use when a topic or scene-based script and an animation library must become a finished explanatory animation, including real-time interactive canvas lessons, live parameter changes and direct manipulation, or encoded video, with scene subagents and synchronized narration when requested.
---

# Produce an animated explainer

Act as orchestrator: plan globally, delegate each scene to a real author subagent, execute and review their code, then assemble, revise, and deliver the verified animation. Use the supplied backend's actual documentation and capabilities. If required delegation, rendering, audio, or media inspection is unavailable, identify the blocker; this document does not supply those tools.

## 1. Establish the global plan

Preserve supplied narration, facts, and scene order. Establish delivery mode (live player or encoded video) and audio mode first. With only a topic, create accurate content and scene instructions; create narration only when that mode calls for it. Resolve routine choices yourself; ask only about blocking ambiguity or contradictions.

When instructions request interaction, read
[real-time production](references/realtime-production.md). Translate each action
into a behavior contract, including playback/paused behavior, continuity, recovery
clock, resets and observable evidence. Verify the required native capabilities
before assigning interfaces to authors. A seeker is transport, not direct object
manipulation; a separate paused explorer does not satisfy interaction while playing.
Apply this branch only to requested interactive scope.

Define each scene's learning objective, entry/exit conditions, persistent objects, and following-scene needs. Establish shared typography, color meanings, notation, layout, camera, and motion conventions. Motion should demonstrate relationships; establish objects before transforming them and hold important results long enough to read.

For narrated work, generate or ingest narration centrally, then align its actual audio to segments and phrase-level cues. Authors animate against these cues, rather than estimating durations or producing separate voices. For silent work, use explicit action windows and reading holds without generating audio. Maintain one canonical lesson/audio clock and consistent sampling; give auxiliary interaction clocks explicit ownership and pause policies. Fit actions and result holds into cue windows; expose impossible schedules rather than silently changing a fixed script or retiming speech.

Keep specifications, accepted revisions, dependencies, and review evidence in persistent project artifacts. Verify the backend's render and state-handoff path with a small smoke test before production.

## 2. Define verifiable scene handoffs

Give every author this bounded contract, including inspectable media and accessible documentation:

| Input | Contents |
|---|---|
| Task | Scene instruction, learning objective, exact narration, relevant content |
| Previous context | Relevant scene summary, actual predecessor endpoint image, verified state or replay recipe |
| Boundaries | Required objects, permitted/protected mutations, required exit state, next-scene needs |
| Timing/style | Audio cues when applicable, action windows, shared visual conventions, intended viewport and occupied player-control regions |
| Backend | Real API/version, examples, module interface, candidate output location |
| Dependencies | Scene/candidate IDs and consumed state, specification, audio, and asset revisions |
| Interaction, when requested | Behavior-contract revision; triggers and stable target IDs; parameters and invariants; state/clock ownership; play/pause, seek, recovery and replacement policies; verified host/scene interface; native input witnesses |

For scene one, supply the declared initial canvas/camera/objects and its reference still, with an empty previous-scene summary.

A frame is visual context, not recoverable animation state. Preserve stable object IDs, mathematical geometry/data/expressions, coordinate mapping, transforms, styles, visibility, camera, and relevant motion. Obtain outgoing state from executed code. An author's exit JSON is an expectation, not evidence.

Use supported checkpoints/reconstruction adapters or verified deterministic replay of accepted predecessor code. Do not assume arbitrary objects or callbacks serialize. Default boundaries to settled motion; continuing motion requires reproducible phase/trajectory and a shared clock.

Capture the executed endpoint state/still separately from the last encoded frame: sampling can precede the exact endpoint. Check state equivalence with declared tolerances and transition playback, not literal last/first-frame equality alone.

## 3. Author, execute, review, repair

Dispatch a separate author subagent per scene; resume its author for repairs. Generate dependent scenes after accepting their predecessors. Parallelize only work with fixed, independent inputs. Authors own scene code; the orchestrator owns shared specifications and acceptance.

For interactive work, assign one owner to shared input, camera, player lifecycle
and runtime integration. Scene authors own subject parameters, stable targets,
effective geometry, attached annotations and content invariants. Agree and test
their actual interface before dependent work; do not let scene authors invent
incompatible hooks or independently patch the shared runtime. Prove the hardest
requested interaction in the native player before expanding the lesson.

Ask the author to return an executable scene module, cue-based action schedule, declared dependencies/mutations, and expected exit state. Modules continue shared objects on the master timeline; standalone wrappers are for previews. Do not rebuild persistent objects from screenshots in independent blank scenes.

Require a compact author inspection receipt: exact candidate revision, native
rendered setup/interior/result images viewed, sampled times, and remaining limits.
An image of a rejected predecessor is not inspection of its repair. When renderer
or browser access is shared, schedule one owner at a time to capture source-bound
images, then let the author inspect them; use a separate production tab from the
independent reviewer. Do not silently omit this step under concurrency pressure.
If native rendering is unavailable, label the submission visually uninspected and
retain the independent gate. Keep numerical checks, author inspection, production
preflight, and independent acceptance as distinct evidence.

Execute each candidate from its verified entry. Check actual state, protected objects, mathematical/content invariants, duration, and cues. Review rendered frames for readability and layout, native playback for motion and pacing, and requested audio for synchronization and voicing. Include interior motion where labels approach objects or other labels, not only clean endpoints. Use an independent reviewer for perceptual review; code or stills alone cannot certify audiovisual behavior.

Validate critical compiled text against intended labels, not just parser success
or glyph bounds. Make scientific inspection holds distinguishable from elapsed
physical time when an unmarked pause could change the implied mechanism.
Select a small number of scene-specific visible relations to verify alongside
numeric invariants: defining-point incidence, participant ownership, or the actual
interaction supporting a comparison. Include labels' own enclosures and obsolete
guide strokes in interior review. Derive those critical subject expectations
independently of authored literals, using a definition, calculation, or primary
subject source; agreement with an author's expected string alone is insufficient.
Include direct label grouping and competing referents even without connectors or
glyph overlap. Request an interior witness where outgoing and incoming annotations
are co-visible, including separate objects. Judge their combined meaning and
ownership rather than imposing a universal gap or banning co-visible labels.
Assess a leader's endpoint, color, and line weight with nearby referents; crossing
another curve alone does not establish a wrong association.
A correct slope or endpoint does not certify
the finite geometry shown. Record who first found each defect and whether a
parent cue preceded author inspection; repair counts alone are not evidence of
independent detection or improved generation.
In rendered review, include combined expression meaning, whole connector routes,
and the meaning of repeated-mark spacing where relevant. Correct individual
values and clear glyphs do not prove a truthful combined display. Separate
construction targets during motion from assertions of the current state; inspect
operation boundaries and settled holds without forbidding explanatory transforms.
For formula transitions, request an interior witness of the actual old/new glyph
layers, including common operators and unchanged results. Whole-element collision
checks cannot certify internal-layer readability. Keep meaningful operand mapping
available; require non-overlapping replacement only where correspondence is absent.

Publish an immutable candidate source snapshot for each review, identified by hash
or equivalent revision. The live player must load that snapshot while the author
continues editing elsewhere. Tie screenshots, exact inspected times, native checks,
and verdicts to that candidate. Announce replacements explicitly; edits to the
working source do not silently transfer an accepted verdict to the new version.

Record issues with scene/revision, timestamp, object, severity, evidence, and required correction. Route targeted repairs to the author. Accept only current candidates with passing checks and no unresolved invalid, confusing, unreadable, discontinuous, or materially mistimed content.

## 4. Propagate revisions correctly

Reject stale submissions. Changed consumed exit state or explanatory context invalidates dependent scenes and their review evidence; changed audio/duration invalidates affected timing. Reuse successors only when recorded dependencies and measured equivalence establish they remain valid. Resume from the revision ledger after interruptions.

Changed interaction contracts, host adapters or runtime extensions also invalidate
affected behavior evidence, even when scene source is unchanged. Record their
revisions with the scene and rerun the relevant witnesses.

Use the user's budget; otherwise allow three revised-candidate execution/review cycles per scene and two full-delivery reviews. Initial candidates and infrastructure retries do not consume corrective cycles. Exhaustion with major defects means incomplete delivery, not relaxed acceptance.

## 5. Integrate and verify delivery

Prefer one master timeline with persistent objects and canonical narration when requested. Separately rendered segments are acceptable only with verified boundary reconstruction/motion and compatible media clocks/settings. Recheck integrated entry/exit states; local previews do not prove integration. Avoid duplicate holds/audio and fades that conceal resets.

Review the whole assembled explanation for coverage, continuity, flow, timing, and voicing. Route timestamped problems back to authors, invalidate affected dependencies, and repeat the relevant checks.

For encoded delivery, render at delivery settings and inspect the actual export: temporal/audio coverage, normal-speed critical actions and joins, final-resolution readability, correct content, requested narration/captions, synchronization, dimensions, frame rate, duration, and stream integrity.

For live delivery, inspect the actual native player at the intended viewport with
navigation and seeker visible. Verify play/pause, backward/forward seeks, end state,
and annotation clearance from the controls. Test requested fullscreen behavior
separately from viewport-filling layout. Record sampled playback times and any
coverage or browser limitations. Do not generate MP4s merely to satisfy a video
workflow when the user requested live-only delivery.

For requested interaction, require actual native input with advancing playback
and the contract's pause, recovery, parameter-change, seek/reset and resize cases.
Check geometry, annotations and control values together. Record inputs and state
against scene, host and runtime revisions. Unit tests and stills support this
review but cannot establish working gestures or uninterrupted audio. Mark
unexercised behavior unverified; use the real-time production reference to bound
the checks to requested features.

After host or framing changes, also inspect the actual browser aspect, including a
different aspect from the authored stage. Check world and screen-space annotations
together after resize has settled. The host may uniformly fit a canonical stage;
do not assume a fixed-height camera preserves horizontal visibility. Keep shared
host validation separate from each scene's content and style review.

Deliver the live URL and launch command or playable video, plus editable sources, content/timing, runtime manifest, captions when applicable, and a concise verification report tied to actual artifacts. Honor explicit limits on delivered files; retain supporting source and evidence internally when the user requests only the final media. Claim completion only with this evidence and no unresolved major defects; otherwise preserve the best artifacts and state the exact remaining work.
