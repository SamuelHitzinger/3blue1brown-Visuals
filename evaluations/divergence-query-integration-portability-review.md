# Integrated divergence portable candidate

Candidate: `.runtime/divergence-query-portable-candidate`. Frozen input: `output/divergence-query-integration/full-v1/source`. No canonical example was edited and no GPU render was launched. The full 440-second export is still awaiting independent visual acceptance; this is source/portability evidence for root's separate review.

## Explicit portable inventory

Seventeen files: `scene.py`, `full_scene.py`, `prelude.py`, `lesson.py`, `lesson_parts.py`, `model.py`, `query_bridge.py`, `query_model.py`, `query_view.py`, `film.json`, `build_timeline.py`, `check.py`, `README.md`, `notes.md`, `note-coverage.md`, `symbol-ledger.md`, `INTEGRATION.md`.

Excluded: nested studio snapshot, requirements snapshots, generated timeline, editorial PLAN/generator, source PDF, reference media, cache files and render artifacts. Required spatial, mesh, math-label and contract helpers come from package-level studio; the checked current package helper bytes match the frozen render helpers. The frozen 32-file manifest was independently rehashed in full before validation.

Eight authored Python modules and film.json remain byte-identical to the frozen full render. build_timeline.py also remains byte-identical. The only authored-module difference is the standalone boundary-focus adapter described below. check.py adds the centered-query numerical check and explicit B/Q identities. Its report removes the query model's inherited standalone 26-second metadata and reports the actual assembly duration (440 seconds), integrated meaning-passage duration (52 seconds), and visit order 1→−2→−1→1. It hashes both models and the film and derives the timeline in memory. Default output is stdout; the optional report file and generated timeline have explicit writable destinations.

Documentation states B's lower-corner divergence 4 versus center/finite quotient 5, and distinct Q at c=1 with finite quotient 4. The ledger starts from the previously reconciled visible-notation ledger, avoiding stale claims about labeled axes, patch fills, face IDs, or every expression being model-generated. Added Q/p/readout entries distinguish exact identities from rounded readings and measurement from material motion. Coverage keeps all earlier omissions. Acceptance prose records the accepted native integration focus and pending complete-film review.

## Boundary adapter and full-render preservation

The inherited `BoundaryFocus.construct` hardcoded source start 276, while the integrated contract starts that passage at 310. The portable candidate replaces that single start operation with reading the `smooth-boundary` row's start from the explicit timeline. The remaining construct operations and every other AST node in lesson.py are identical. Diff: `.runtime/divergence-query-portable-evidence/boundary-adapter.diff`.

Frozen lesson SHA-256: `5901a6c3f60d05eec97143fea8612825e710b67a0b0fafd22c20456d105fb53d`. Portable lesson SHA-256: `b21e73424e048042de3e5db6b46a509a70eda5b8e3d605622829ebefcb26e3b2`.

Both `IntegratedLesson` and `DivergenceLesson` define their own construct methods. AST inspection finds no construct delegation in either; dispatch execution with the boundary-only construct replaced by a raising trap confirms both call the unchanged passage methods directly. Thus this adapter is not executed by the complete reviewed render path. This is an explicit byte exception, not a claim that all nine modules are identical.

## Verification

Reproduction: `.runtime/check_query_portable.py`; actual CPU lifecycle probe: `.runtime/query_portable_clocks.py`. Machine evidence and the full 17-file hash map are in `.runtime/divergence-query-portable-evidence/portable-check.json`. The `--reuse-unchanged-clocks` option only reuses a previously passing CPU clock report after confirming every Python file and film hash is unchanged; it was used after documentation-only reconciliation.

Passed: contract validation; numerical checker stdout and explicit-output equality; wrapper help; full generated timeline equality to the frozen timeline, including all beat/cue content; source-relative focus offsets; isolated Manim OpenGL get_module imports of all seven scene/helper entry modules; full-entrypoint override/dispatch checks; unchanged installed candidate inventory before and after commands. Each import runs in a fresh interpreter to avoid generic sibling module collisions. Bytecode and math/MPL caches were directed away from candidate source. No generated timeline or nested helper copy is available in the candidate to hide a packaging dependency.

Actual Manim animation setup, interpolation, finish and cleanup ran on CPU without a graphics context. The inherited integration harness preserves renderer skip-state semantics. Logical focus clocks passed:

| Focus | Source interval | Seconds | Frames at 60 Hz |
|---|---:|---:|---:|
| Integrated OpeningFocus | 128–238 | 110 | 6,600 |
| DivergenceMechanism | 206–310 | 104 | 6,240 |
| BoundaryFocus | 310–440 | 130 | 7,800 |

These are source/lifecycle clock checks, not freshly encoded frames or pixel acceptance. CPU checks do not establish continuous visual quality. The native focus already has separate sampled acceptance; the full film and root's independent portability review remain promotion gates.

Key hashes: query_bridge.py `cc5db4070f90da39c39fa48e784e06783fcf942a47b736550e90564667929086`; film.json `6ed8affc25ed2b45265e436be6bd675ad5cc8af45945f580276c69f6df6beac0`; full_scene.py `d4e72f22cbe49ca7eb9d4212c0a518e8a32fc6ffbf805012867a38c25f1714b1`; check.py `5710550a0039221d0a7b5d56406e10989dfc5f800d695382c077dcdd241b1f6d`; build_timeline.py `d431faaf77ef6588ca0d8e3ca55f663e9a31c2937de84ce74372ab2af4aade7e`.

## Independent root review

Root inspected the construct-only diff, checker, timeline builder, documentation and actual CPU lifecycle/dispatch probe. A separate run through `.runtime/review_query_portable.py` used helpers from the freshly verified distribution extraction rather than workspace imports. Those helper bytes match the frozen render dependencies. The numerical checker and full/focused timeline builders passed from a separate working directory; the complete 440-second timeline matches the frozen input exactly, and boundary source 310–440 correctly produces 130 seconds. The 17-file source inventory remained unchanged and no cache or timeline appeared beside installed code.

Independent AST comparison confirms all lesson.py nodes outside the boundary construct, and all subsequent operations inside that construct, remain unchanged. The inspected full-entrypoint dispatch tests replace the boundary-only construct with a raising trap and execute both full assemblies through their passage methods. Root's evidence is `.runtime/divergence-query-portable-root-review/review.json`. This closes source portability review for these bytes; complete-film pixel acceptance remains a separate promotion gate.


## Promotion after full-film acceptance

The complete 440-second film now has independent silent sampled acceptance: 124 timestamps and 20 native details across all 17 passages, with complete 26,400-frame decode and exact 60 Hz timestamps checked in both the genuine 4K master and 1080p delivery. Delivery SHA-256: f4e14641a8de185cfec71b9c888140e190794a7826d796df65017f6b74df4bf4. No material assembly finding remains. A nonblocking notation issue at 333.8 seconds reuses p without explicitly identifying the new boundary point; a later boundary revision should label a fresh q. Continuous playback, narration and creator-level similarity remain unverified; the observed craft verdict is not yet.

The 17-file candidate was promoted to examples/divergence-notes after both independent gates passed. Four documentation files received acceptance-only updates; all previously reviewed code and contract hashes remained unchanged. The prior 406-second example was copied to a verified workspace backup before replacement. The explicit boundary-focus adapter remains the sole authored-module exception. Frozen old and new render inputs and movies are preserved.
