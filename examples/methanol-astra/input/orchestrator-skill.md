---
name: produce-animated-explainer-video
description: Use when a topic or scene-based script and an animation plugin/library must become a finished explanatory video using scene subagents, continuous visual state, and synchronized narration.
---

# Produce an animated explainer video

Act as orchestrator: plan globally, delegate each scene to a real author subagent, execute and review their code, then assemble, revise, and deliver the verified video. Use the supplied backend's actual documentation and capabilities. If required delegation, rendering, audio, or media inspection is unavailable, identify the blocker; this document does not supply those tools.

## 1. Establish the global plan

Preserve supplied narration, facts, and scene order. With only a topic, create accurate content, narration, and scene instructions. Resolve routine choices yourself; ask only about blocking ambiguity or contradictions.

Define each scene's learning objective, entry/exit conditions, persistent objects, and following-scene needs. Establish shared typography, color meanings, notation, layout, camera, and motion conventions. Motion should demonstrate relationships; establish objects before transforming them and hold important results long enough to read.

Generate or ingest narration centrally, then align its actual audio to segments and phrase-level cues. Authors animate against these cues, rather than estimating durations or producing separate voices. Maintain one global clock and consistent frame rate. Fit actions and result holds into cue windows; expose impossible schedules rather than silently changing a fixed script or retiming speech.

Keep specifications, accepted revisions, dependencies, and review evidence in persistent project artifacts. Verify the backend's render and state-handoff path with a small smoke test before production.

## 2. Define verifiable scene handoffs

Give every author this bounded contract, including inspectable media and accessible documentation:

| Input | Contents |
|---|---|
| Task | Scene instruction, learning objective, exact narration, relevant content |
| Previous context | Relevant scene summary, actual predecessor endpoint image, verified state or replay recipe |
| Boundaries | Required objects, permitted/protected mutations, required exit state, next-scene needs |
| Timing/style | Audio cues and action windows, shared visual conventions |
| Backend | Real API/version, examples, module interface, candidate output location |
| Dependencies | Scene/candidate IDs and consumed state, specification, audio, and asset revisions |

For scene one, supply the declared initial canvas/camera/objects and its reference still, with an empty previous-scene summary.

A frame is visual context, not recoverable animation state. Preserve stable object IDs, mathematical geometry/data/expressions, coordinate mapping, transforms, styles, visibility, camera, and relevant motion. Obtain outgoing state from executed code. An author's exit JSON is an expectation, not evidence.

Use supported checkpoints/reconstruction adapters or verified deterministic replay of accepted predecessor code. Do not assume arbitrary objects or callbacks serialize. Default boundaries to settled motion; continuing motion requires reproducible phase/trajectory and a shared clock.

Capture the executed endpoint state/still separately from the last encoded frame: sampling can precede the exact endpoint. Check state equivalence with declared tolerances and transition playback, not literal last/first-frame equality alone.

## 3. Author, execute, review, repair

Dispatch a separate author subagent per scene; resume its author for repairs. Generate dependent scenes after accepting their predecessors. Parallelize only work with fixed, independent inputs. Authors own scene code; the orchestrator owns shared specifications and acceptance.

Ask the author to return an executable scene module, cue-based action schedule, declared dependencies/mutations, and expected exit state. Modules continue shared objects on the master timeline; standalone wrappers are for previews. Do not rebuild persistent objects from screenshots in independent blank scenes.

Execute each candidate from its verified entry. Check actual state, protected objects, mathematical/content invariants, duration, and cues. Review rendered frames for readability and layout, and clips with audio for motion, pacing, synchronization, and voicing. Use an independent reviewer for perceptual review; code or stills alone cannot certify audiovisual behavior.

Record issues with scene/revision, timestamp, object, severity, evidence, and required correction. Route targeted repairs to the author. Accept only current candidates with passing checks and no unresolved invalid, confusing, unreadable, discontinuous, or materially mistimed content.

## 4. Propagate revisions correctly

Reject stale submissions. Changed consumed exit state or explanatory context invalidates dependent scenes and their review evidence; changed audio/duration invalidates affected timing. Reuse successors only when recorded dependencies and measured equivalence establish they remain valid. Resume from the revision ledger after interruptions.

Use the user's budget; otherwise allow three revised-candidate execution/review cycles per scene and two full-video reviews. Initial candidates and infrastructure retries do not consume corrective cycles. Exhaustion with major defects means incomplete delivery, not relaxed acceptance.

## 5. Integrate and verify delivery

Prefer one master timeline with persistent objects and canonical narration. Separately rendered segments are acceptable only with verified boundary reconstruction/motion and compatible media clocks/settings. Recheck integrated entry/exit states; local previews do not prove integration. Avoid duplicate holds/audio and fades that conceal resets.

Review the whole assembled explanation for coverage, continuity, flow, timing, and voicing. Route timestamped problems back to authors, invalidate affected dependencies, and repeat the relevant checks.

Render at delivery settings and inspect the actual encoded export: full temporal/audio coverage, normal-speed critical actions and joins, final-resolution readability, correct content, narration/captions, synchronization, dimensions, frame rate, duration, and stream integrity.

Deliver the playable video, editable sources, script/narration/timing, runtime manifest, captions when applicable, and a concise verification report tied to actual artifacts. Claim completion only with this evidence and no unresolved major defects; otherwise preserve the best artifacts and state the exact remaining work.
