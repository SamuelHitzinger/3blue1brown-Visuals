# Divergence full runner and portable candidate review

Scope: full-render wrappers, source imports, supersampling correspondence, clock gates and portable file boundary. This review did not render on the GPU, promote an example or change authored scene geometry.

## Supersampling

The full command requests actual 3840×2160 OpenGL frames at 60 fps, then explicitly downsamples with Lanczos to 1920×1080. The installed Manim quadratic-bezier stroke shader converts stroke width to world units with a constant 0.01 factor. Pixel resolution controls anti-alias width, not the underlying stroke geometry. Tube radii, text/SVG glyphs, labels and camera frame extents are also world geometry. At the same aspect ratio, native 4K followed by half-size downsampling therefore preserves nominal geometry and text/stroke sizes. Doubling these curve widths would incorrectly thicken them. EXPLANATION_RENDER_SCALE=2 affects the GridPlane helper, which this scene does not use. Actual thin-line contrast and downsampled text quality remain pixel-review questions.

## Wrapper findings and bounded fixes

The initial preparation script overwrote existing frozen source; the initial runner could reuse a stale fixed raw-movie path and wrote film.mp4 before validating it. These three findings were fixed only in prepare_full_v1.py and run_full_v1.py:

- Preparation explicitly refuses an existing full-v1 directory before copying anything.
- The runner refuses existing media and atomically reserves the fresh media directory, preventing old-movie reuse.
- Delivery is written inside a temporary directory, decoded and hashed there, and only then atomically replaces film.mp4. Failed encoding/decode leaves an existing final intact.

The runner now decodes every raw native frame at 3840×2160, checks the exact expected count and nearest intended frame index with a strict less-than-half-frame drift bound, and records raw SHA and dimensions. After optional bounded timestamp recovery, it independently decodes the native master to require exact 60 Hz PTS, again recording SHA, dimensions and count. Only then does it downsample. The staged delivery requires all 24,360 frames, 1920×1080, exact 60 Hz PTS from zero, one video stream and no audio. Renderer clock JSON must separately agree on frame count and source interval 0–406. Exact-rate metadata alone is not the native-master evidence.

The wrapper refuses reuse rather than deleting prior work. Native/raw files remain available. Frozen helper imports come from the verified extracted package snapshot; third-party runtime libraries still come from the configured environment. Parent bytecode writes into frozen source are suppressed.

Stable wrapper hashes: prepare_full_v1.py `70855176f01790ac580f8142887748c182702909ba96348fce432afdbaeda1f1`; run_full_v1.py `51151adfb4de66b8476eae8de0a8f57119f4a68f94ac52a21ea6a9bb6f5e14f5`.

Verification: `.runtime/check_full_wrapper_guards.py` first reproduced absent refusal, then passed existing-snapshot/media refusal. `.runtime/check_full_wrapper_delivery.py` exercised a complete mocked 24,360-frame flow without GPU work: native evidence precedes the encoder, wrong native dimensions block encoding, failed delivery count preserves the prior final, and successful output records native SHA/dimensions/count. Both wrappers pass py_compile. Root separately reviewed the wrapper diff.

## Portable file boundary

The candidate is `.runtime/divergence-portable-candidate-4e6354cb/installed/examples/divergence-transfer`. It contains exactly:

- scene.py
- full_scene.py
- prelude.py
- lesson.py
- lesson_parts.py
- model.py
- check.py
- build_timeline.py
- film.json
- notes.md
- note-coverage.md
- symbol-ledger.md

The package-level studio helpers supply the shared runtime; do not copy a nested studio directory into the example. Exclude author_contract.py, PLAN.md, generated timeline.json, raw PDF/page images, runners, reports, caches and rendered media. The package script includes every top-level Python/Markdown file in examples, so promotion must use this explicit allowlist rather than copying the entire working source folder. The notes still describe study status; update accepted-review references after full closure. The symbol ledger also has planning-specific visual phrases such as patch fills/axis labels that should be reconciled with the accepted lattice-based film before presenting it as an exact visual inventory.

Sibling modules use generic names such as model and scene. Actual Manim loading puts the selected entrypoint directory first and each render has its own Python process. A verification process that imports unrelated examples serially may accidentally reuse another example's cached model module. Use isolated subprocess imports per entrypoint; test full_scene.py as well as scene.py. No accepted geometry needs to change for that synthetic shared-import artifact.

The builder can express source-relative clip metadata, while the actual scene entrypoints implement fixed supported windows: DivergenceLesson 0–406, OpeningFocus 0–204, DivergenceMechanism 172–276, BoundaryFocus 276–406. Documentation must pair the class with its corresponding builder start/end options. Arbitrary start/end cropping is not implemented by those classes; choosing a different interval would fail the render/timeline check.

## Candidate verification and limits

`portable-check.json` beside the candidate records exact hashes for all 12 files and the helper checkpoint `.runtime/package-review-80e70af5`. From a separate writable workspace, the check script passed without adjacent timeline.json; explicit report output stayed in that workspace; the generated full timeline matched the authoritative 406-second snapshot; all three focus offsets matched their scene windows; and separate OpenGL-configured Manim imports passed for full_scene.py, scene.py and lesson.py. The candidate source inventory and every byte remained unchanged, with no implicit generated files in the install tree.

No example promotion occurred. The candidate still must match the exact independently accepted full-film snapshot at promotion time. Source import, numerical and wrapper verification do not substitute for full native integration/pixel review.

## Bounded promotion and validator review (not executed)

Read-only reviewed `.runtime/promote_divergence.py`, SHA256 `845449c9b5ddb6a5b2e595489a82dee0f03561df53ae51d536e1c4c342789739`, and the isolated-entrypoint change in `.runtime/visual-quality/validate_package.py`, SHA256 `4a57c008d6b8c4c63592c6cd668b7bc5df4758606b10347cca1fc8185e3b88cf`. Neither promotion nor package rebuilding was executed as part of this review. The complete-film independent acceptance gate still controls whether promotion may run.

Recomputed every byte hash for all 12 allowlisted files in the actual portable candidate and the current full-v1 frozen source. All match one another, the frozen source manifest and the recorded portable-check hashes. This is a comparison of the tested candidate and actual frozen render inputs, not merely matching filenames. It does not itself certify the completed movie or its visual quality.

The initial promoter had three findings: the revised ledger was only checked for existence; the render report's source identity was not explicitly compared with the frozen entrypoint; and documentation generation could fail after creating a partial production example. Those findings are resolved:

- The reconciled ledger is pinned to SHA256 `cf2172a700c74dfd2b8ad79eeb0b6a5f30377cf6910df8c134c7c3d4f5bbed66` before copying.
- Accepted-review and render-report delivery hashes must equal the actual movie hash. The report's full_scene.py identity must equal the frozen manifest; all allowlisted frozen files must match both their manifest and the tested candidate's recorded hashes. Native and delivery frame-count/grid/dimension gates remain explicit, and the delivery must have no audio.
- Required review fields and documentation content are evaluated before production mutation. The complete allowlist and documentation substitutions are built in a workspace-constrained staging directory, then the eight Python files and film contract are checked byte-for-byte against the frozen manifest before a directory rename. Existing production examples are refused. The reviewed changes are limited to adding README.md, updating the notes validation paragraph and replacing the symbol ledger; renderer/module/contract bytes are preserved.

One additional format-dependent issue was caught during re-review: the installed PyAV exposes average_rate as AVRational and serializes it as `60/1`, verified against accepted native focus files. The promoter now checks `Fraction(report['delivery_decode']['average_rate']) == 60`, preserving exact 60 Hz semantics without requiring a particular string spelling.

The package validator now imports each example scene.py and full_scene.py in a separate OpenGL-configured Manim subprocess. This matches the actual entrypoint-loading model and prevents generic sibling modules such as model/scene leaking from one unrelated example into another. Full-scene imports traverse the adjacent prelude/lesson helpers. The explicit example file allowlist excludes editorial generation, raw reference inputs, generated timelines, caches and nested helper copies; the package-level studio runtime remains the dependency.

**Bounded review verdict: findings closed; no remaining concrete promotion/validator blocker identified.** This records source and gate review only. It does not say promotion occurred, that the archive was rebuilt, or that full-film independent acceptance has been granted. The candidate/frozen match must remain true when the guarded operation eventually runs.
