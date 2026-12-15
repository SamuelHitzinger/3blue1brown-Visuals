# Local-query portable candidate review

Candidate: `.runtime/local-query-portable-candidate`. Prepared independently from the accepted `output/divergence-local-query/native-v4/source` snapshot. No production example was edited or promoted by this task.

## Explicit contents and preserved sources

The seven-file allowlist is `scene.py`, `model.py`, `film.json`, `build_timeline.py`, `check.py`, `README.md`, and `PLAN.md`. Generated timelines, media, local runner scripts, bytecode, caches and nested helper packages are excluded. The installed package supplies `studio`; Manim resolves the adjacent `model.py` in its isolated scene import.

| File | Final SHA-256 |
|---|---|
| scene.py | b0b9eb4e2ce70bcc0adfa8c07a23d03f7cf461880dd68420a126d2f329a51f4f |
| model.py | ef99a043e2ee47c08677a5029a46c57d31dc03aa0a0bcabff92b3456c524c66f |
| film.json | 3cd836027dac7575004f375a3f17422cede0a969afcf34fd45ea2030967431af |
| build_timeline.py | 1805995e4b16074d13197df429bb77b3dc563ad6eb5aa0dc865bedcbc97918db |
| check.py | aa30561feed929ff3f30676ac49139b607fa0df4473db6e73d59b82f26d84a63 |
| README.md | 657747307ebcb32a27bd3360c720a4fa3b1d9a86399cf80c7a326093abc8206f |
| PLAN.md | e312a76df1c6323fc9bb76b255070e00b713a4311ed9684a4b35d9ddf9b0c95c |

The scene, model and film are byte-identical to the reviewed frozen files. The source note is rewritten as portable explanation/scope documentation, removing dependency on a machine-specific frozen helper path. The README contains executable silent commands and accepted-delivery evidence. Root independently reviewed the wrapper design and reported no material finding.

## Wrapper checks

`build_timeline.py --output DIR` reads only adjacent `film.json`, validates the contract and derives each authored beat/cue time. It adds the top-level duration 26 required by `studio render`; all eight beat records and cue clocks compare equal to the reviewed frozen timeline. It rejects nonpositive, nonfinite and boolean durations and implicit extra pauses. The scene supports the full 26-second sequence, so the wrapper deliberately has no arbitrary clip-window interface.

`check.py` validates and derives timing in memory, checks the numerical model and expected 1,560 frames, and prints JSON by default. Only `--output FILE` writes evidence. It does not depend on a packaged generated timeline. Both wrappers suppress imported bytecode; the documented render environment uses `PYTHONDONTWRITEBYTECODE=1` for the renderer subprocess too.

The isolated test ran both CLI help paths, the stdout checker, explicit-output checker, `studio validate`, timeline generation, rejection cases, and Manim's actual `get_module` under OpenGL. The module probe verified that the imported model belongs to the candidate directory. Generated outputs and caches were directed to `.runtime/local-query-portable-evidence`. Candidate inventory and byte hashes were unchanged after these commands. Final checks were repeated after the README evidence update.

Reproduction: `.runtime/check_local_query_portable.py`. Evidence: `.runtime/local-query-portable-evidence/portable-check.json` and `explicit-check.json`.

## Actual portable CLI render

At root's request, the actual native render replaced the originally proposed additional CPU-only candidate construction probe. It executes the complete candidate scene through the shipped CLI:

```text
python -m studio render <candidate>/scene.py LocalQuery --output <workspace-output> --quality h --renderer opengl --silent
```

The subprocess used the verified extracted package helpers, with generated timeline and caches outside the candidate. It exited zero. The full seven-file candidate inventory remained byte-identical through rendering; no candidate timeline or bytecode appeared. The subsequent README-only evidence update was intentional and followed by another complete wrapper/source-inventory check.

The resulting movie `.runtime/local-query-portable-evidence/render/film.mp4` has SHA-256 `1bc131cfdfa82c939db1e9f89b3453b8ed32c8947c0c27c5b08273a13cbd305a`, exactly the same as the accepted native-v4 movie. Independent full decode confirms 1,560 frames, 1920×1080, 60 Hz, exact regular presentation times and no audio. All 24 frame indices selected in the independent native-v4 visual review compare pixel-identically; maximum channel difference is zero. Whole-file byte identity provides additional evidence that the portable entry produces the same native proof.

Reproduction: `.runtime/run_local_query_portable.py` and `.runtime/decode_local_query_portable.py`. Evidence: `.runtime/local-query-portable-evidence/render-decode-comparison.json`, `render/render-report.json`, and `studio-render.log`. GPU ownership was released immediately after the render; decode/comparison used the CPU.

## Accepted delivery and limits

The separately rendered 4K-derived delivery is accepted within silent sampled review scope: SHA-256 `a96b9be5b6b340f8fbd9c007ebc4eb5c9f707581b257e19106364e9d84c537f5`. The 4K master and 1080p delivery each fully decode to 1,560 regular frames without audio. The visual critic inspected 14 delivery samples and two native details; the reviewer JSON binds the same scene hash. See `evaluations/divergence-local-query-visual-review.md` and `output/divergence-local-query/delivery-v1/visual-review.json`.

This portable test establishes source preservation, installed-layout import behavior, writable-output separation and actual CLI reproduction. It does not broaden the visual review into continuous playback, creator-level similarity or integration acceptance for the longer divergence film. Those limits remain explicit in the candidate documentation. Promotion and package rebuilding remain root's next steps.
