# Topic → film pipeline

## Unified pipeline (2026-12, branch `unified-pipeline`)

One pipeline replaces the three ways films were made before: the Aha! narrated lessons (`main`: script →
ElevenLabs → scene generation, 3Blue1Brown-schematic), the director's labels-only films (`film-pipeline`: typed
plan → gated author → critic, WEHI-style) and the Manim Explanation Studio (archived as `archive/explanation-studio`).
The README describes the stages; this section records why the pieces were chosen.

### What the visual review found (Neon, frames and full playback)

| Source | Clarity / style / motion / composition / labels (0–4) | Kept | Dropped |
|---|---|---|---|
| Aha! lessons, schematic (`main`) | ≈ 3.5 / 3.5 / 3.5 / 3.0 / 3.0, narration fit 3.5 | narration core, pedagogy prompt, beat timing, schematic biology | free-form scene generation without host checks |
| Manim Explanation Studio | 3.6 / 3.5 / 3.2 / 3.3 / 3.3 | slate-navy look, colour-linked geometry ↔ equations, layout zones, insets | Manim runtime, local TTS models |
| Director films (`film-pipeline`) | 2.5 / 1.8 / 2.6 / 1.9 / 1.6 | typed plan, gated author tools, assertions, critic, resume, renders | pure-black look, labels-only, box-based legibility, sharing one clock between plan and picture |
| Multiscale molecular cinema | ≈ 1.5–2.5 | `molecularStage` as an opt-in kit | as the default for biology (crowds hide mechanisms and labels; 10–48 M tokens per lesson) |
| WEHI reconstruction (hand-made) | 2.7 / 3.0 / 3.2 / 2.8 / 1.2 | reference for mechanism and concurrency | labels over bright atoms |

### Design decisions (planning partners: gpt-6.3-astra and gemini-4-neon, converged)

- **Beats are the clock.** The planner writes narration beats and anchors everything visual on them; the host
  turns anchors into seconds after narration exists, so the author never reconciles two clocks and an anchor
  error is caught before any audio is paid for. Timing after narration never fails: out-of-range anchors are
  clamped and short labels extended, each reported (`timing-adjusted`).
- **The editor is the spending boundary.** Script problems are cheapest before narration and animation.
- **Schematic by default, molecular by choice.** Schematic biology read far clearer than atomistic scenes.
- **Deterministic label checks, judged sync.** Glyph height, margins, overlaps and overprinting are measured by
  the host; text over geometry, sync and teaching are the critic's (it sees the spoken words per frame).
- **No overlapping transitions.** Dip fades sit inside each scene's silent lead-in and tail, so the audio track,
  the subtitles and the video share one integer-frame edit list.
- Cut for now: reference-image routing, supersampling, dual-aspect checks, other TTS providers, interactive export.

### Code review round (Astra 6.3) and what changed

Every finding was reproduced against the code before it was fixed (commit `070defc7`, tests in
`director/test/gates.test.ts`):

| Finding | Fix |
|---|---|
| Editorial gate failed open (editor error or a third "revise" still proceeded; resume skipped it) | Fails closed: ≤ 3 revisions, then the run stops before narration; `editorial/approval.json` binds the request and the plan hash, re-checked on resume |
| A different request in the same `--out` reused the old plan | Refused with a clear error |
| Checks ran at 1280×720 while films deliver 1080p | The workbench measures at the delivery size; size is part of the evaluation contract |
| Run-local narration never reused | `audio/<scene>.json` + WAV reused while script and voice are unchanged |
| `end.end`, `b2-1` accepted by one parser and not the other | One anchor grammar for plans and the in-scene prelude; beat ids cannot be `start`/`end` or contain `-` |
| Beat start included the provider's leading silence | A beat starts at its first word |
| Captions split `3.14` and `1,000` | Number separators stay inside the token |
| Predecessor identity hashed the source without its narration | Hashes the source as evaluated |
| A best-effort scene that missed its review was reused forever | Retried |
| Burned captions could cover labels | Captions mode: `safeArea` keeps labels above the bottom 18% |
| `FILM_DEBUG` printed raw provider errors | Redacted (keys, tokens, e-mail, query strings) |
| Look check matched source text (comments) | Reads the compiled scene's declared look |
| Infeasible lengths accepted | 480 s narrated / 600 s silent |

The critic was too lenient on framing (pivots cropped, half the frame empty, still scored 4). It now receives the
host's composition samples as binding evidence: camera 4 is rejected over measured framing problems, and
persistent ones need a finding (commit `0173929a`).

### Second round: Neon and Opus code reviews, Neon full-playback review

Neon and Opus confirmed most of the round above independently. What they added, and what changed:

- **Narration cut by a short scene** (both): the compile tolerance let a narrated scene end up to 5% early, and
  the clip length came from the video, so the last words were dropped. A narrated scene now fails compile if it
  ends before its narration; the clip is never shorter than its audio (last frame held); cues past a clip's end
  are dropped.
- **`__narration.word` with curly apostrophes, numbers; `at('constructor')`** — fixed in the prelude.
- **ElevenLabs `normalized_alignment`** was preferred over `alignment` (the original text), so subtitles showed
  "two hundred five" for "205". `alignment` first; beat cache version 2.
- **Exemplars failed the host checks at 1080p** (ribosome label overlap, math readout too small and outside the
  margin): fixed, and `test/exemplars.test.ts` keeps them passing.
- Subtitles published only after the encode succeeds; superseded subtitles tracked; title card sized to fit and
  without a question that points at a picture; a skipped title no longer forces a fade; `fileURLToPath`; damaged
  cache entries are re-synthesised; prompts state the real sampling rates and `legible` samples transitions.
- **Playback review** (scores 2–4; correctness 4/4 in all three films): captions band raised to 18% and no cue of
  one or two stranded words; planner, author, editor and critic rules for same-stage cuts (no dip), referenced
  parts ≥ ~45 px at 1080p (illustrative enlargement when true scale is too small), containers with drawn openings,
  coloured terms only while their referent is on screen, moving parts never sweeping through labels.

### Third round: what the proof runs showed

- The editorial gate diverged on two voice films (major notes 3 → 1 → 3 → 5): most notes were the editor
  estimating speech speed against guessed offsets ("b3+2.65 is before *two* is spoken"), and each planner
  rewrite disturbed accepted scenes. Now: **word anchors** (`b3@two`, resolved from the recorded words, the same
  in the plan and in `__narration.at`), the editor re-checks its own previous notes first, and the planner
  changes only what the notes ask.
- A silent provider stream stalled a film for 36 min: model sessions with no activity for 10 min are abandoned
  and retried. Critic and editor sessions that end without a verdict are asked once more.
- `0.37\%` reached the screen: plain-text labels with TeX escapes are a compile warning.

### Fourth round: full playback review of six films, then three code reviews

Neon watched all six v3 films (captions and voice, math / physics / biology) at 2 fps with the audio. Voice beat
captions on every topic (voice physics: 4/4 on almost every axis; captioned physics: composition 2). What it found
and what changed:

- **`0.37\%` on screen was an engine bug**, not an author's: MathJax 3 text mode (no textmacros) treats only `\\`,
  `\{`, `\}` and `\# Topic → film pipeline

## Unified pipeline (2026-12, branch `unified-pipeline`)

One pipeline replaces the three ways films were made before: the Aha! narrated lessons (`main`: script →
ElevenLabs → scene generation, 3Blue1Brown-schematic), the director's labels-only films (`film-pipeline`: typed
plan → gated author → critic, WEHI-style) and the Manim Explanation Studio (archived as `archive/explanation-studio`).
The README describes the stages; this section records why the pieces were chosen.

### What the visual review found (Neon, frames and full playback)

| Source | Clarity / style / motion / composition / labels (0–4) | Kept | Dropped |
|---|---|---|---|
| Aha! lessons, schematic (`main`) | ≈ 3.5 / 3.5 / 3.5 / 3.0 / 3.0, narration fit 3.5 | narration core, pedagogy prompt, beat timing, schematic biology | free-form scene generation without host checks |
| Manim Explanation Studio | 3.6 / 3.5 / 3.2 / 3.3 / 3.3 | slate-navy look, colour-linked geometry ↔ equations, layout zones, insets | Manim runtime, local TTS models |
| Director films (`film-pipeline`) | 2.5 / 1.8 / 2.6 / 1.9 / 1.6 | typed plan, gated author tools, assertions, critic, resume, renders | pure-black look, labels-only, box-based legibility, sharing one clock between plan and picture |
| Multiscale molecular cinema | ≈ 1.5–2.5 | `molecularStage` as an opt-in kit | as the default for biology (crowds hide mechanisms and labels; 10–48 M tokens per lesson) |
| WEHI reconstruction (hand-made) | 2.7 / 3.0 / 3.2 / 2.8 / 1.2 | reference for mechanism and concurrency | labels over bright atoms |

### Design decisions (planning partners: gpt-6.3-astra and gemini-4-neon, converged)

- **Beats are the clock.** The planner writes narration beats and anchors everything visual on them; the host
  turns anchors into seconds after narration exists, so the author never reconciles two clocks and an anchor
  error is caught before any audio is paid for. Timing after narration never fails: out-of-range anchors are
  clamped and short labels extended, each reported (`timing-adjusted`).
- **The editor is the spending boundary.** Script problems are cheapest before narration and animation.
- **Schematic by default, molecular by choice.** Schematic biology read far clearer than atomistic scenes.
- **Deterministic label checks, judged sync.** Glyph height, margins, overlaps and overprinting are measured by
  the host; text over geometry, sync and teaching are the critic's (it sees the spoken words per frame).
- **No overlapping transitions.** Dip fades sit inside each scene's silent lead-in and tail, so the audio track,
  the subtitles and the video share one integer-frame edit list.
- Cut for now: reference-image routing, supersampling, dual-aspect checks, other TTS providers, interactive export.

### Code review round (Astra 6.3) and what changed

Every finding was reproduced against the code before it was fixed (commit `070defc7`, tests in
`director/test/gates.test.ts`):

| Finding | Fix |
|---|---|
| Editorial gate failed open (editor error or a third "revise" still proceeded; resume skipped it) | Fails closed: ≤ 3 revisions, then the run stops before narration; `editorial/approval.json` binds the request and the plan hash, re-checked on resume |
| A different request in the same `--out` reused the old plan | Refused with a clear error |
| Checks ran at 1280×720 while films deliver 1080p | The workbench measures at the delivery size; size is part of the evaluation contract |
| Run-local narration never reused | `audio/<scene>.json` + WAV reused while script and voice are unchanged |
| `end.end`, `b2-1` accepted by one parser and not the other | One anchor grammar for plans and the in-scene prelude; beat ids cannot be `start`/`end` or contain `-` |
| Beat start included the provider's leading silence | A beat starts at its first word |
| Captions split `3.14` and `1,000` | Number separators stay inside the token |
| Predecessor identity hashed the source without its narration | Hashes the source as evaluated |
| A best-effort scene that missed its review was reused forever | Retried |
| Burned captions could cover labels | Captions mode: `safeArea` keeps labels above the bottom 18% |
| `FILM_DEBUG` printed raw provider errors | Redacted (keys, tokens, e-mail, query strings) |
| Look check matched source text (comments) | Reads the compiled scene's declared look |
| Infeasible lengths accepted | 480 s narrated / 600 s silent |

The critic was too lenient on framing (pivots cropped, half the frame empty, still scored 4). It now receives the
host's composition samples as binding evidence: camera 4 is rejected over measured framing problems, and
persistent ones need a finding (commit `0173929a`).

### Second round: Neon and Opus code reviews, Neon full-playback review

Neon and Opus confirmed most of the round above independently. What they added, and what changed:

- **Narration cut by a short scene** (both): the compile tolerance let a narrated scene end up to 5% early, and
  the clip length came from the video, so the last words were dropped. A narrated scene now fails compile if it
  ends before its narration; the clip is never shorter than its audio (last frame held); cues past a clip's end
  are dropped.
- **`__narration.word` with curly apostrophes, numbers; `at('constructor')`** — fixed in the prelude.
- **ElevenLabs `normalized_alignment`** was preferred over `alignment` (the original text), so subtitles showed
  "two hundred five" for "205". `alignment` first; beat cache version 2.
- **Exemplars failed the host checks at 1080p** (ribosome label overlap, math readout too small and outside the
  margin): fixed, and `test/exemplars.test.ts` keeps them passing.
- Subtitles published only after the encode succeeds; superseded subtitles tracked; title card sized to fit and
  without a question that points at a picture; a skipped title no longer forces a fade; `fileURLToPath`; damaged
  cache entries are re-synthesised; prompts state the real sampling rates and `legible` samples transitions.
- **Playback review** (scores 2–4; correctness 4/4 in all three films): captions band raised to 18% and no cue of
  one or two stranded words; planner, author, editor and critic rules for same-stage cuts (no dip), referenced
  parts ≥ ~45 px at 1080p (illustrative enlargement when true scale is too small), containers with drawn openings,
  coloured terms only while their referent is on screen, moving parts never sweeping through labels.

### Third round: what the proof runs showed

- The editorial gate diverged on two voice films (major notes 3 → 1 → 3 → 5): most notes were the editor
  estimating speech speed against guessed offsets ("b3+2.65 is before *two* is spoken"), and each planner
  rewrite disturbed accepted scenes. Now: **word anchors** (`b3@two`, resolved from the recorded words, the same
  in the plan and in `__narration.at`), the editor re-checks its own previous notes first, and the planner
  changes only what the notes ask.
- A silent provider stream stalled a film for 36 min: model sessions with no activity for 10 min are abandoned
  and retried. Critic and editor sessions that end without a verdict are asked once more.
- `0.37\%` reached the screen: plain-text labels with TeX escapes are a compile warning.

 as escapes, so `textTex` escaping `%` printed the backslash. Now only those four are escaped,
  and Greek letters, super/subscript digits, fractions and accented letters (no text glyph) are drawn as inline math.
- **Pronunciation**: the voice said "co-zeen" and read the base "A" as "uh". The voice now reads a respelled copy
  (`narration/pronunciation.ts`: "co-sign"; "Ay" for a symbol A — mid-sentence, joined to another letter, or among
  base letters), one word for one word, so captions, word timings and anchors keep the script.
- **Breaths and clicks** the voice adds after a sentence: each beat is cut where the signal stays below −50 dBFS for
  150 ms after its last spoken character, and faded over 10 ms at both ends.
- **Loudness** was −23 LUFS: the track is measured as dual mono and lifted by one constant gain to −16 LUFS with a
  limiter on 4× oversampled audio (true peak ≤ −1.5 dBTP). loudnorm's dynamic mode drifted ~4 dB across silences.
- **Dead air**: 3–4 s silent holds between scenes came from the tail adding to the last beat's pause; the closing
  hold now overlaps it (at least 1.2 s in all). A title card without a question is 1 s shorter.
- **Captions**: cues and the lines inside them break at sentence ends, then commas, never after "the / of / to /
  and"; a question stays up through its thinking pause; a new plan may not split a sentence across beats ("It
  brings" | "phenylalanine." was a 0.5 s flash cue) and is pointed to a word anchor instead. Voiced films keep labels
  above the same 18% band, since players draw the soft subtitle track there.
- **Prompts**: a long strand or track runs straight off the frame instead of curling to stay inside; one label per
  thing; numbers carry units or a stated scale; the critic counts crowding, TeX escapes and unitless numbers as major.

Astra 6.3, Neon and Opus then reviewed the change. Their findings, all fixed with tests: the first "A" rule misread
"A point P moves"; the sentence rule blocked resuming approved films (it now applies to new plans only); the fixed
0.25 s trim could clip a spoken "%" or a trailing consonant; a failed loudness pass left partial files; plain text
still could not draw θ, which the author prompt recommended.

### Proof films

| Run | Film | Length | Scenes | Editor | Notes (Neon playback scores, 1–4) |
|---|---|---|---|---|---|
| v3 captions | bio-translation | 74.2 s | 3/3 accepted | approved after 2 revisions | correctness 4; curled mRNA tail |
| v3 captions | math-sin-derivative | 76.7 s | 3/3 | approved after 2 | 3–4 throughout |
| v3 captions | physics-pendulum | 89.1 s | 3/3 | approved after 2 | composition 2: `0.37\%`, crowding |
| v3 voice | bio-translation | 88.1 s | 3/3 | approved after 2 | sync 4; "uh pairs with U" |
| v3 voice | math-sin-derivative | 86.5 s | 3/3 | approved after 1 | motion 4; "co-zeen" |
| v3 voice | physics-pendulum | 88.3 s | 3/3 | approved after 1 | 4 on five of six axes |
| v4 voice | bio-translation | 87.6 s | 3/3 | approved after 1 | 4 on every visual axis; audio 2: "alanine", "guanine", "adenine" misread |
| v4 voice | math-sin-derivative | 79.2 s | 3/3 | approved first time | 4 on every visual axis; "cosine" now right; audio 3 |
| v4 voice | physics-pendulum | 76.0 s | 3/3 | approved after 1 | 4 on every visual axis; audio 3: inhales before two sentences |

The v4 films were rendered before the review round on the fourth-round fixes; their audio was then brought to
−16 LUFS (dual mono) with the final loudness stage (the earlier stage had made them −13.5 LUFS). Neon's listening check of v4 found the remaining audio defects
above; they led to respellings for the three base/amino-acid names, silencing inhales before a beat's first word,
and caption lines that no longer end on "how" or "between". A test sentence with the real voice confirmed the respellings
(GWAH-neen, AD-uh-neen, AL-uh-neen) and clean sentence boundaries.

Films are written to `films/` in the main checkout (not in git).

## History: the labels-only film pipeline (2026-10, branch `film-pipeline`)

Status 2026-10-23. Generation model then: `openai-codex/gpt-6-astra` through pi-coding-agent
(existing Pi login), labels-only output, CLI + TypeScript SDK.

### Architecture (then)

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

### Library additions (shared/animlib)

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
  range to the experimental strand for display (centreline warps gain per-node `seat` and `vacate`). Display only:
  the deposited residues show the footprint's nucleotides and the nucleotide next to each end is hidden (two per
  footprint); the strand's own material — the measurement ledger — keeps every nucleotide. Requires
  `dynamic.step: 1`; the hand-off is permanent for the shot (no release).

### Measurements

Per-frame sandbox update (median, 960×540, 45 frames from t=6 s; Astra-reproduced): shot 05 11.6 → 3.5 ms (3.3×),
09 25.6 → 1.7 ms (15×), 16 567 → 19 ms (30×). Native vs sandbox solver: max centreline difference 4.7×10⁻¹⁰ Å
over all film shots at the sampled times (tolerance 10⁻⁶). Single-lane scenes evaluate bit-identically before and
after the scheduler changes (snapshot fingerprints, max diff 0).

Binding (RPA chains A/B/C on 60 nt ssDNA, deposited chain K, 4GNX): plain dock floats (+0.8 nm, no contact);
binding without hand-off overlaps −0.33 to −0.37 nm with 7–48 atom pairs closer than 1 Å; with hand-off the
docked state measures −0.10 to −0.20 nm depending on staging (the deposited complex itself: −0.10 nm), with
junction links ≤ 0.86 nm. (An earlier figure of −0.13 to +0.01 nm came from a staging whose holds were farther
apart than the strand's contour, so it is not comparable.)
The contact assertion's default clash floor is therefore −0.15 nm. Docked, each carried nucleotide's own laid
position lies within 0.39 nm of its deposited residue (mean 0.09–0.18 nm; material is laid at the deposited
strand's mean spacing, which drifts against its uneven residue spacing).

### What the evidence layer certifies

- `contact`: exact closest-atom surface gap over all present atoms (10 Hz samples), bounded below by `minGap`
  (default −0.15 nm). A DNA selection includes deposited residues only for hand-offs the host verifies from the
  frame: carrier visible with exactly one residue per carried nucleotide, every carried nucleotide present in the
  strand's own material on the declared strand, each residue within 0.45 nm of its nucleotide. Metadata alone
  never adds atoms.
- `ropeIntegrity` with a selection: every selected nucleotide present in the strand's own material (a hand-off
  cannot stand in for it) and consecutive centroids within 0.9 nm, plus the visible junctions of verified
  hand-offs. This is a geometric proxy for continuity, not a covalent-bond or sequence-conservation proof.
- `ropeIntegrity` without a selection: axis strain against rest length; stretch toward a bound contour is exempt
  only for structurally confirmed hand-offs and never beyond ssDNA's 0.7 nm per nucleotide.
- `cutHolds`: no instantaneous write or birth/removal at the cut; typed state (pose, scale, opacity, progress,
  centreline, path points, mesh vertices, instances, seat/vacate) steps across the cut no more than 3× its
  neighbouring steps on either side; a listed entity missing at the cut is unknown, never skipped.
- `legible`: smaller side of each label's screen box at 8 Hz — a box, not glyph height: a rotated tiny label can
  pass and a narrow digit can fail (Astra r5); occlusion by geometry is not measured.
- World-atom measurements omit shader-level per-atom wiggle; no check samples every delivered frame.

### Review history (Astra, gpt-6-astra)

1. Design critique → phase order: thin end-to-end slice first; systems contract; one scheduler; typed evidence.
2. Design review → rejected general call replay; chose a native rope kernel; found scheduler and gate holes (fixed).
3. Film + code review → FAIL for "Phase 1 + 2–3 complete": gate/resume/scheduler/resource holes (fixed in
   0819cbb, 8fc8e33), biology contact evidence (added: contact, ropeIntegrity), verified cuts (added: cutHolds).
4. Verification review → FAIL, 12 findings: contact ignored interpenetration (r3-bio clashes −0.39 nm), rope host
   and follow-camera edge cases, evidence/publication coherence; biology mechanism. Addressed in 9ca781a, b86e805
   and by binding mode (93e79c1 … cd88927).
5. Final verification review → FAIL. Re-verified r4 findings: 7 closed, 5 partially (cutHolds, ropeIntegrity,
   asset hashing, failed publication, legibility). New: hand-off metadata could manufacture material evidence,
   endpoint clamping relabelled 214 visible residues as 220 nucleotides, wrong-strand binding went undetected;
   run-d biology fails mechanism and continuity. Fixed after the review (not re-reviewed — the round limit was
   reached): ledger-based material checks and host-verified hand-offs, wrong-strand binding rejected, cutHolds
   geometry/two-sided motion/missing targets, per-run content hashing, revision-based publication with failure
   records. Still open: legibility measures boxes, biology mechanism (below).

### Generated films so far

All generated end to end by `gpt-6-astra` (plan, author, review, repair, render), no manual edits.

| Run | Topic | Outcome |
|---|---|---|
| **r2-math** | why a shear preserves area (40 s, 2 shots) | **accepted** under the corrected gate — 4/4/4/3/3/4 |
| **r3-physics** | weakly coupled pendulums trade energy (40 s, 2 shots) | **accepted** — 3/4/4/3/3/4 |
| r4-bio (run d) | resection + RPA, binding mode (40 s) | **draft** — RPA contacts pass at the experimental gap; still failing (re-measured with the corrected evidence layer, 20/25 checks pass): EXO1 positioned independently of the strand (−0.37 nm), retained-strand clash −0.39 nm, one RPA swoops across the strand (23 units/s), a 1.16 nm break during the last dock, a planner integrity claim on the resected strand; labels visibly occluded. Exported candidate's review 2/3/1/2/1/2 (last attempted review 2/3/1/2/2/2) |
| r4-bio-b, -c | same | drafts; each exposed a binding-mode defect (footprint selections empty after hand-off; footprints too close / overshoot), fixed in 149fce2, cd88927 |
| r4-bio-a | same | interrupted at export (ffmpeg not configured) — no film, report or manifest; exposed overlapping footprints (fixed in d63775d) |
| r3-bio | resection exposes ssDNA that RPA coats (40 s, 2 shots) | accepted by the gate of the time (3/3/3/3/3/3), but Astra r4 measured clashes to −0.39 nm that contact then ignored — superseded |
| r2-physics | coupled pendulums | draft — the plan's formulas contradicted its event timing (fixed in the planner) |
| r2-bio | resection + RPA | draft — plan split the duplex into strand entities, author hand-built fakes (fixed in the planner) |
| q-math-fourier | square wave from circles (90 s) | draft — camera / labels at 2 |
| q-physics-kepler | Kepler's second law (90 s) | draft — causal / labels at 2 |
| q-bio-kinesin | kinesin walking (90 s) | draft — causal / camera / labels at 2 |
| pilot-* | first pilots (earlier, permissive gate) | superseded by the reruns above |

### The library as an agent-operable package (2026-10-24)

`shared/animlib` is installable on its own (`npm pack`, verified by installing the tarball into an empty directory
and running every command there). Agents drive it through the `animlib` CLI: `doctor`, `docs`, `recipes`, `new`,
`compile`, `check`, `look`, `render`, `target list|show|check` — one JSON envelope per command, typed exit codes, an
explicit `shot.json`. Shot targets for the whole WEHI reference (17) live in `targets/wehi-hr`, each with the
capabilities it depends on (available / partial / missing); recipes in `recipes/`. Design reviewed with Astra (one
round); `verify` and `workbench` moved out of the director, which now imports them.

Subagent trials, each in an empty directory with only the packed package (and prepared structures where needed):

| Trial | Target | Machine checks | What it changed in the package |
|---|---|---|---|
| Claude (Sonnet) | 06 nucleotide close-up, from the recipe | 6/8 | events by `s.mark`, recipe bindings and asset discovery in `new`, `shot.json` guide, passage excerpts in `docs` |
| Astra (gpt-6-astra) | 06, from the recipe | 7/8 | `--help`, three motion strips, documented dock / rope limits; target 06 also checks Exo1 jumps; recipe now 8/9 |
| Claude (Sonnet) | 03 chromatin columns, no recipe | pass (needs review) | per-command help, ranked passages, label / solenoid docs; target 03 redesigned (it forbade its own dolly) |

What still blocks full targets is mechanism, not tooling: transient strand strain while a second RPA binds (slack
budget), enzyme register overlap (~0.4 nm), binding release and per-region stiffness (07, 08), continuous invasion
and D-loop material (10–14).

### Known limits

- Planners prefer one continuous scene per film; multi-scene handoffs beyond camera cuts are not yet exercised.
- Camera framing and label legibility are the most frequent reasons scenes stay drafts.
- Molecular authors can still hand-build strands; contact and ropeIntegrity are measured on the material itself,
  so hand-built geometry fails or stays unknown — within the limits listed under "What the evidence layer
  certifies".
- Biology films stay drafts: binding mode makes a docked protein's footprint experimentally faithful, but moving
  enzymes (a nuclease riding a resection front) have no deposited-register mechanism yet, docking approaches can
  pass around the strand, and strand-integrity checks of 0.9 nm can flag free single strands on tight bends.
- The material model is not a conservation ledger in the chemical sense (no bonds or sequence identity across a
  hand-off), and binding hand-offs cannot be released within a shot.
- No human-audience evaluation yet; the critic is the same model family as the author.
