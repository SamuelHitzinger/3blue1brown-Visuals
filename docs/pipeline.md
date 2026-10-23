# Topic → film pipeline

Status 2026-10-23. Branch `film-pipeline`. Generation model: `openai-codex/gpt-6-astra` through pi-coding-agent
(existing Pi login), labels-only output, CLI + TypeScript SDK.

## Architecture

```
topic ──► planner (LLM) ──► plan.json ──► for each scene:
                                          author (LLM + host tools) ──► gate ──► critic (LLM, separate) ─┐
                                          ▲                                                           │
                                          └──────────── repair (≤ 2 rounds, findings + evidence) ◄────┘
          ──► render (native WebGPU → ffmpeg, content-keyed) ──► title card + transitions ──► film.mp4 / film.draft.mp4
```

| Part | Where | What it does |
|---|---|---|
| Plan | `director/src/plan.ts`, `planner.ts` | Typed plan: question, visible answer, sourced claims; scenes = one continuously evaluated system (camera cuts inside keep state) with entities, overlapping events (what / cause / what continues), shots, labels with reading time, continuity, assertions. Molecular scenes pick and fetch PDB structures before committing. |
| Author | `author.ts` | One model session per scene with host tools on immutable, hash-identified candidates: `compile`, `edit`, `check`, `look`, `docs`, `dispute`, `submit`. Exemplars per kit (`director/exemplars`) and the API reference sections for the kit. |
| Gate | `author.ts`, `assertions.ts` | Submit only if it compiles, creates every planned entity, hits the duration and passes every undisputed assertion. Host adds a `cutHolds` assertion at every planned cut. |
| Evidence | `assertions.ts`, `workbench.ts` | Interval assertions on the production sampler (~30 samples/s): exists, onScreen, moves, still, near, apart, smooth, follows (expression), areaRatio, textClear, **contact** (closest atom surfaces), **ropeIntegrity** (strand material), **cutHolds**. pass / fail / unknown with measured value, limit, worst time and coverage. Advisory measured composition (span, centring, off-screen, edge, legibility) and scene-boundary continuity. |
| Critic | `critic.ts` | Separate session: plan, film claims, structured evidence, witness frames (failing / uncertain / disputed first), motion strips, ≤ 2 extra looks, read-only source. Six 0–4 scores, timestamped findings, rulings on every author dispute. |
| Accept | `film.ts` | Accepted = gate passes AND explicit accept, nothing "insufficient", no blocker/major, all scores ≥ 3, every dispute upheld. Best attempt chosen lexicographically. A film with any non-accepted scene is written as `film.draft.mp4`. |
| Resume | `film.ts` | Every artifact reused only under the same evaluation contract (engine build tree, director code/prompts/exemplars, scene plan, film claims, predecessor scene, structure bytes, review policy); atomic writes; renders keyed by contract + size + fps. |

## Library additions (shared/animlib)

- **One scheduler:** `s.parallel`, `s.at`, `s.mark`, `s.stagger`, `s.now`; chronological normalization for every
  scene (start states from the timeline, hierarchical channel ownership, time-aware lifetimes); the molecular stage
  runs on the same cursor (parents, ramps, progress and labels resolved in time order).
- **Native rope kernel:** rope solve + material frames run natively behind a validated, budgeted data boundary
  (`molecular/rope-host.ts`); orchestration stays in the QuickJS sandbox.
- **`s.simulate`:** baked fixed-step RK4 trajectories with Hermite interpolation for physics without closed forms.
- **`s.camera.follow`:** auto-framing that keeps chosen elements in frame every frame (pure; blends in and out).
- **`worldAtoms` / `atomGap`:** world-space atoms through the renderer's atom store, for contact evidence.
- **Offline rendering library** (`animlib/offline`): frames, stills, contact sheets, MP4.
- Irregular polymer writhe (no visible standing waveforms).
- **Binding mode:** `dock(dna, { site: { basePair }, binding: { chain, strand } })` places a structure as in its
  deposited protein–DNA complex, lays the strand's own material along the deposited path, and hands the bound
  range to the experimental strand (centreline warps gain per-node `seat` and `vacate`).

## Measurements

Per-frame sandbox update (median, 960×540, 45 frames from t=6 s; Astra-reproduced): shot 05 11.6 → 3.5 ms (3.3×),
09 25.6 → 1.7 ms (15×), 16 567 → 19 ms (30×). Native vs sandbox solver: max centreline difference 4.7×10⁻¹⁰ Å
over all film shots at the sampled times (tolerance 10⁻⁶). Single-lane scenes evaluate bit-identically before and
after the scheduler changes (snapshot fingerprints, max diff 0).

Binding (RPA chains A/B/C on 60 nt ssDNA, deposited chain K, 4GNX): plain dock floats (+0.8 nm, no contact);
binding without hand-off overlaps −0.33 to −0.37 nm with 7–48 atom pairs closer than 1 Å; with hand-off the
docked state measures −0.10 to −0.20 nm depending on staging (the deposited complex itself: −0.10 nm), with
junction links ≤ 0.86 nm. (An earlier figure of −0.13 to +0.01 nm came from a staging whose holds were farther
apart than the strand's contour, so it is not comparable.)
The contact assertion's default clash floor is therefore −0.15 nm.

## Review history (Astra, gpt-6-astra)

1. Design critique → phase order: thin end-to-end slice first; systems contract; one scheduler; typed evidence.
2. Design review → rejected general call replay; chose a native rope kernel; found scheduler and gate holes (fixed).
3. Film + code review → FAIL for "Phase 1 + 2–3 complete": gate/resume/scheduler/resource holes (fixed in
   0819cbb, 8fc8e33), biology contact evidence (added: contact, ropeIntegrity), verified cuts (added: cutHolds).
4. Verification review → FAIL, 12 findings: contact ignored interpenetration (r3-bio clashes −0.39 nm), rope host
   and follow-camera edge cases, evidence/publication coherence (fixed in 9ca781a, b86e805); biology mechanism
   (fixed by binding mode, 93e79c1).

## Generated films so far

All generated end to end by `gpt-6-astra` (plan, author, review, repair, render), no manual edits.

| Run | Topic | Outcome |
|---|---|---|
| **r2-math** | why a shear preserves area (40 s, 2 shots) | **accepted** under the corrected gate — 4/4/4/3/3/4 |
| **r3-physics** | weakly coupled pendulums trade energy (40 s, 2 shots) | **accepted** — 3/4/4/3/3/4 |
| r4-bio (runs a–d) | resection + RPA, binding mode (40 s) | **draft** — d: RPA contacts pass at the experimental gap; still failing: EXO1 carried independently (−0.37 nm), one RPA approaches from the far side of the strand, a 1.8 nm link during the last dock, a planner strand-integrity claim on the resected strand; critic 2/3/1/2/2/2. a–c each exposed a binding-mode defect, fixed in d63775d, 149fce2, cd88927 |
| r3-bio | resection exposes ssDNA that RPA coats (40 s, 2 shots) | accepted by the gate of the time (3/3/3/3/3/3), but Astra r4 measured clashes to −0.39 nm that contact then ignored — superseded |
| r2-physics | coupled pendulums | draft — the plan's formulas contradicted its event timing (fixed in the planner) |
| r2-bio | resection + RPA | draft — plan split the duplex into strand entities, author hand-built fakes (fixed in the planner) |
| q-math-fourier | square wave from circles (90 s) | draft — camera / labels at 2 |
| q-physics-kepler | Kepler's second law (90 s) | draft — causal / labels at 2 |
| q-bio-kinesin | kinesin walking (90 s) | draft — causal / camera / labels at 2 |
| pilot-* | first pilots (earlier, permissive gate) | superseded by the reruns above |

## Known limits

- Planners prefer one continuous scene per film; multi-scene handoffs beyond camera cuts are not yet exercised.
- Camera framing and label legibility are the most frequent reasons scenes stay drafts.
- Molecular authors can still hand-build strands; contact / ropeIntegrity make that fail or stay unknown rather
  than pass.
- Biology films stay drafts: binding mode makes a docked protein's footprint experimentally faithful, but moving
  enzymes (a nuclease riding a resection front) have no deposited-register mechanism yet, docking approaches can
  pass around the strand, and strand-integrity checks of 0.9 nm can flag free single strands on tight bends.
- No human-audience evaluation yet; the critic is the same model family as the author.
