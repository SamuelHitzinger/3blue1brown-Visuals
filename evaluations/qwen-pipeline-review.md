# Independent Qwen pipeline audit — 2026-10-06

Scope: read-only review of `studio/narration.py`, `studio/alignment.py`, `studio/cli.py`, `studio/qwen_voice.py`, `scripts/qwen_worker.py`, `scripts/qwen_audition.py`, and `scripts/qwen_align.py`. No provider requests, downloads, synthesis, or product edits. Narration/cache reproductions use mocked two-second PCM; rendering reproduction runs actual local Manim CE 0.21 and FFmpeg. Reproducer: `.runtime/qwen-review-repro.py`.

Three material defects remain. Passing helper tests does not establish narration naturalness, pronunciation, completeness, or visual craft.

## 1. Unlisted Qwen timing sidecar bypasses cache binding — P1

`studio/narration.py` validates only sidecars listed in `.qwen-cache.json`, then independently loads any adjacent `.words.json` that exists. Thus a timing file not bound to the audio/text or aligner can become trusted cue evidence.

Reproduced: generate a no-aligner cache with only `.qwen.json` recorded in its manifest; add `.words.json` containing `projection: 0.7–1.2`; run the same cache again. It accepts that file, moves the cue from the one-second estimate to 0.7 seconds, assigns `supplied_word_boundaries`, and labels the film `local forced alignment`. The sidecar was never produced by the aligner and its hash never entered the manifest. This can occur from manually copied/stale sidecars, not only malicious modification.

Required fix: for Qwen, load only the verified manifest inventory; reject unexpected timing sidecars, and require both alignment evidence and word records when an aligner is configured. Verify those records correspond to the alignment report, preserving repair/usability fields. Test missing, extra, and corrupt sidecars separately. Existing corruption test covers modification of a listed file only.

## 2. Successful render with no movie silently publishes an old movie — P1

`studio/cli.py` searches the persistent Manim directory recursively and takes the newest candidate, without proving the current invocation produced it.

Reproduced with real Manim: pre-existing two-second `manim/videos/scene/480p15/Empty.mp4`; change the scene to an empty `construct()`; invoke the CLI renderer. Manim exits successfully and writes only a PNG (`Played 0 animations`). The old MP4 mtime remains unchanged, but the helper muxes and reports it as the resulting film. Current resolution/FPS checks pass because the old file has the requested format. An earlier Cairo movie can similarly be mislabeled with a newly requested renderer if no current movie is produced.

Required fix: use an invocation-specific render directory or otherwise prove the candidate was newly produced by this invocation. Prefer isolated staging, then validate and publish. Test actual successful/no-video execution with a prior MP4 present.

## 3. Narration duration is not checked before publication — P1

`studio/cli.py` compares the silent video's duration to `timeline.duration`, but never checks `narration.wav` or the final audio/video stream durations. The report records a mismatch without rejecting it.

Reproduced: two-second silent movie and timeline, five-second PCM narration. Rendering completes and publishes a five-second `film.mp4`; the report simultaneously says `media.duration: 5.0` and `expected_duration: 2`. This produces narration after the image stream ends. The stale-render reproduction above exercises this too; the duration defect is independent of movie freshness.

Required fix: validate measured narration duration against the timeline before muxing, validate final stream durations/format afterward, and publish a staged film only after those checks. The current direct FFmpeg write to `film.mp4` also leaves the previous final exposed to truncation on a late mux failure; transactional final publication addresses both concerns. Add regression tests for shorter/longer narration and failed mux preserving the previous final.

## Checks that held, and limits

- Ran `python -m unittest tests.test_qwen_voice tests.test_qwen_pipeline tests.test_alignment tests.test_render_environment -v`: 25 tests passed. Those tests do not cover the three reproduced defects.
- Model identity verifies pinned files and rejects untracked model files; changed contents, runtime versions, generation settings, and implementation hashes affect identity. I found no concrete model-cache collision in the reviewed supported path.
- Backend staging rejects failed workers, invalid PCM/hash/duration, runtime changes, and absent observed codec EOS before replacing existing audio. Existing failure-preservation tests pass. EOS indicates normal decoder termination, not proof every requested word was spoken; metadata correctly leaves spoken completeness unverified.
- The aligner records raw and repaired timestamps from the official repair call; cues spanning a repaired or zero-duration/unusable word remain explicitly estimated. Unknown and ambiguous phrases remain estimates. The 80 ms timestamp resolution is disclosed, with no claim of millisecond accuracy.
- Requested encoded width/height/FPS are checked against the actual video and the selected Manim preset. That useful gate needs freshness and audio checks above; format alone does not certify artifact identity.
- I did not hear the narration. The supported modality cannot accept audio input. No finding here certifies voice quality, reference similarity, or natural prosody.
