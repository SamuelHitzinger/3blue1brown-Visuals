# Divergence note example: portable command review

Reviewed by root, 2026-10-06, after wrapper implementation by a separate agent. Scene, model, contract and visual quality are outside this command review.

Initial diff inspection found a real archive dependency defect: `check.py` read an adjacent generated `timeline.json`, while the packager includes only `film.json` among top-level example JSON files. The first wrapper probe copied that generated file and therefore masked the missing dependency. A revised probe using only the intended portable files reproduced `FileNotFoundError` before the fix.

The repaired checker builds the authored timeline in memory from the film contract using `build_timeline.build`. It prints evidence by default; `--output FILE` explicitly opts into a report. File hashes describe real model/contract inputs; a separately labeled canonical hash describes the generated timeline. The timeline builder takes a required writable `--output DIR`, with optional source-time `--start`/`--end` for a focus. It does not rewrite installed source or synthesize audio.

Root reread the implementation and independently ran `.runtime/check_divergence_cli.py` successfully. Its isolated input tree contains only `check.py`, `model.py`, `film.json` and `build_timeline.py`. Checks cover both help paths, stdout-only default behavior, explicit report output, full-timeline equivalence to the external reviewed snapshot, a 172–204-second focus retaining original beat/cue clocks, invalid-range rejection before directory creation, and unchanged input files with no bytecode cache added.

This tests absence of implicit source-tree writes; it does not claim an operating-system ACL-enforced read-only installation or actual host-plugin installation. Runtime imports used the existing verified helper environment. Final archive extraction verification remains separate after the scene is accepted and promoted. The editorial `author_contract.py` and generated `timeline.json` should remain outside the portable example.

The subsequent mechanism revision extends the authored lesson from 390 to 406 seconds. The wrapper owner reproduced the old hardcoded-duration failure using a temporary contract with that 16-second extension, then made checker duration/frame metadata derive from the contract. Root reread the change and reran the isolated portable-input probe against the revised contract and generated timeline: all checks passed. This removes a stale clock assumption; it does not verify the scene's actual encoded clock or explanatory pacing.
