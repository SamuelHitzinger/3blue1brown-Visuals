# Rebuilt package review

Date: 2026-10-06. Scope: portability and clean distribution of `dist/explanation-studio.zip`, not an artistic verdict or clean-machine installation claim.

## Result

The latest checkpoint archive passes this review: **92 files, 271,965 bytes**, SHA-256 `253ea87d707b830476f4e68cf198653223f5ffbffd7e32e3b25c9e1fd8dfc337`. All archive entries matched the current source bytes at the validation checkpoint, including CLI, spatial/math helpers, revised PCA example, frame-clock regression tests, requirements, reference study and plugin metadata. Later source edits require rebuilding the ZIP; this is a checkpoint rather than a promise of permanent source parity. The packaged status correctly marks the goal incomplete and full-production visual review pending while the master renders.

The preceding clean checkpoint also passed: 84 files, 242,864 bytes, SHA-256 `ee822a075980f46538cd35ecb075ca9f6806097c8488ab91eb9dee043578b90c`, with 77 tests. The current result supersedes that checkpoint.

## Defect found and repaired

The first reviewed archive had 172 files and 504,513 bytes. Recursive example collection included 85 generated text SVGs from `examples/heat/media-v2/` and `examples/heat/production-smoke/`, plus two FFmpeg partial-movie lists containing this workstation's absolute home paths. The root task changed packaging to include authored example root code/notes/contracts and explicitly authored assets. Its regression test covers generated media directories with different names. The independent reviewer made no production edits.

The corrected archive contains none of those generated trees, no absolute machine-home paths, no duplicate/traversal entries, and no included rendered video/audio, screenshots, downloaded model weights or Python/environment caches. Research includes source links and original analysis; copied reference media and downloaded transcripts are absent from the inventory. This is a content/inventory review, not a legal provenance certification of every text sentence.

## Fresh extraction checks

Initial extraction: `.runtime/package-review-e79c114f`. First corrected extraction: `.runtime/package-review-1201ecfc`. Latest independent extraction: `.runtime/package-review-2201c480`. Each run used the existing root `.venv/Scripts/python.exe`, with both working directory and `PYTHONPATH` set to the extraction. Import output confirms the loaded CLI and mesh helpers came from the extracted package, not the original source checkout. Explicit namespace imports of `examples.pca.scene` and `tests.test_pca_frame_clock` were also verified to resolve inside the latest extraction.

| Check on corrected extraction | Result |
| --- | --- |
| ZIP CRC, unique/safe entry names | Pass |
| Every archived file compared with current source bytes | All match |
| `python -m unittest discover -s tests -v` | 79 tests pass, 3.297 seconds |
| New frame-clock tests and `examples.pca.scene` namespace import | Both regression tests pass; import resolves inside extraction |
| `python -m studio validate examples/pca/film.json` | Structurally valid |
| `python -m studio validate examples/heat/film.json` | Structurally valid |
| `python -m studio --help` and `render --help` | Exit 0; supersample option present |
| Import all three example scene modules under OpenGL configuration | Pass |
| Import extracted CLI, spatial, mesh and math helpers | Pass |
| Eight direct core requirements compared with installed versions | All pinned versions match |
| Machine-home paths / generated-media and model inventory | None found |

The initial extraction also passed its 76-test suite and both validators; its failure was distribution cleanliness rather than a code import or contract failure. The corrected package includes the packaging regression test. The latest package additionally includes two frame-clock tests checking integer frame counts at 15/60 fps and skip/override behavior.

Detailed latest results, archive hash and command exit codes are in `.runtime/package-review-2201c480/archive-review-metadata.json`; `check-0.log` through `check-5.log` contain output. Prior checkpoint evidence remains in its extraction. Reproduction script: `.runtime/visual-quality/validate_package.py`.

## Limits

No new network install was performed. This establishes that the extracted package works with the existing tested Windows/CPython runtime and declared core dependency versions; it does not establish a fresh installation on another OS or automatic recognition by every plugin host. Optional local voice runtimes/model downloads remain separate and documented. No full-film render, continuous playback, narration or artistic-quality assessment is part of this package review.
