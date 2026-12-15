# Independent production-helper review 1

Scope: `studio/contract.py`, `studio/media.py`, `studio/narration.py`, current tests, `docs/design.md`, and `docs/plan.md`. No product code edited. Findings describe the snapshot reviewed; line numbers may move during parallel implementation. No narration API was contacted. Cache reproductions used mocked synthesis/conversion and real temporary PCM WAV files.

Existing test suite: **12 tests passed** using `.venv/Scripts/python.exe -m unittest discover -s tests -v`. Passing suite does not cover the failures below. No rendered-film or voice-quality conclusion is made here.

## Actionable findings

### P1 — Imported recordings poison the synthesized-audio cache and falsify provenance

Location: `studio/narration.py:67–81`, manifest fields at `93–95`.

`recordings` does not participate in the cache key or namespace. Importing `b1.wav` writes to exactly the same path that a later synthesized run will trust for the same text/settings. Switching from recordings to OpenAI therefore skips synthesis and labels the human recording as OpenAI AI-generated audio. The reverse sequence also replaces a valid synthesized cache entry with a recording.

**Executed reproduction:** Run `narrate(film, out, {"provider":"openai"}, recordings=rec)` with a 0.6-second WAV, then run identical call without recordings. Mock synthesis would generate a 1.0-second WAV. Observed synthesis call count **0**, second manifest provider **openai**, `ai_generated_voice=True`, speech duration **0.6**.

**Fix:** Separate recorded and synthesized cache identities. Resolve audio provenance before constructing key. Include imported source content hash for recorded identity, and serialize actual origin per clip. Add regression test covering both transition directions. A manifest must never infer provenance only from the current requested mode.

### P1 — Truncated PCM is accepted as complete audio, breaking measured synchronization

Location: `studio/media.py:29–31`, `34–49`; consumed by `studio/narration.py:82–88`.

`wav_duration` trusts the WAV header's declared frame count. `assemble_audio` reads that many frames but never checks how many bytes were returned. A interrupted/corrupt cached or imported WAV can report a long duration while contributing fewer samples to final narration. The resulting scene clock, cues, captions, and final audio disagree silently.

**Executed reproduction:** Create 1.0-second mono 24 kHz PCM16 WAV, truncate its data to 0.5 seconds without changing header. `wav_duration(source)` returned **1.0**; successful `assemble_audio([source],[0],out)` produced **0.5** seconds.

**Fix:** Validate header format and full payload length before accepting any clip or cache hit. Measure validated frame count. Reject short reads or regenerate corrupt generated caches. Add a truncated-WAV regression test and verify assembled duration equals timeline duration within sample-rounding tolerance.

### P2 — Effective ElevenLabs voice is missing from cache identity and provenance

Location: `studio/narration.py:37`, `59–68`, `93–96`.

When voice comes from `ELEVENLABS_VOICE_ID`, the cache hashes settings before resolving that environment default. Changing the environment voice leaves the cache identity unchanged. The manifest also omits the actual voice, preventing reproduction or license/provenance review. Hardcoded default model/voice changes in any provider have the same unresolved-default problem across code upgrades.

**Executed reproduction:** First run with settings `{"provider":"elevenlabs"}` and environment voice A. Change environment to B and repeat. Observed synthesis call count **1** across both calls, identical clip paths, and manifest `settings.voice=None`.

**Fix:** Normalize provider settings into effective model, voice, supported prosody controls, and synthesis/version identity before hashing and synthesis. Serialize that same effective configuration. Never include secret API keys in the cache identity or manifest. Regression test environment voice change and explicit versus default equivalent voice settings.

### P2 — Validator crashes on malformed JSON and accepts malformed semantic-object shape

Location: `studio/contract.py:16–19`, `33–79`.

The validator checks some top-level types but uses nested values before validating shapes. User/agent-authored contracts can produce exceptions rather than actionable validation errors; some wrong types pass.

**Executed reproductions:**

| Mutation to otherwise valid contract | Result |
|---|---|
| Root `null` | `TypeError: argument of type 'NoneType' is not iterable` |
| `concepts: ["projection"]` | `AttributeError: 'str' object has no attribute 'get'` |
| `beats: [null]` | `AttributeError: 'NoneType' object has no attribute 'get'` |
| `assumed: [{}]` | `TypeError: unhashable type: 'dict'` |
| Beat `cues: null` | `TypeError: 'NoneType' object is not iterable` |
| Beat `narration: 4` | `AttributeError: 'int' object has no attribute 'strip'` |
| `sources: [null]` | `AttributeError: 'NoneType' object has no attribute 'get'` |
| Beat `objects: "point"` | Returns `[]`, accepting malformed contract |

Other same-family risks include numeric IDs, dict/null `requires` and `teaches`, nonstring cue phrases, and `instructions=None` with nonempty delivery. Python `bool` is accepted as numeric fraction/pause by the current check.

**Fix:** Validate root mapping, nested mappings, arrays, IDs, text, optional fields, and finite nonboolean numbers before semantic dependency checks. Return path-specific diagnostics consistently. Add parameterized malformed-shape tests; do not fix only the exact examples above.

### P2 — Delivery instructions are silently ignored by two speech providers

Location: `studio/narration.py:19–23`, `40–43`, `64–67`.

Narration merges per-beat `delivery` into `instructions` and hashes it, implying a meaningful prosody choice. OpenAI receives those instructions; Edge and ElevenLabs never receive them or an equivalent supported control. Changing “pause before conclusion” or “slower here” can invalidate cache and incur another generation while producing no requested provider-side change. Only Edge consumes `rate`; OpenAI and ElevenLabs silently ignore it. This directly undermines the user's concern about explanation pace and robotic delivery.

**Evidence:** Direct request-construction inspection. No acoustic equivalence claim is made because no external synthesis was tested.

**Fix:** Expose a provider capability map. Reject or clearly report unsupported controls before synthesis. Pass documented supported settings where available; unsupported freeform direction must appear in manifest as unfulfilled/manual review, not as effective synthesis instructions. Test request payloads for each provider with mocked clients.

### P2 — Invalid assembly overwrites previous valid output before validation completes

Location: `studio/media.py:40–49`.

`assemble_audio` opens destination with `wb` before validating pauses and all PCM formats. An invalid later input destroys an existing successful narration file and leaves a partial WAV. A subsequent process can accidentally pair stale timeline/captions with this partial output.

**Executed reproduction:** Assemble valid output; call same destination with pause `-1`. Function raises expected `ValueError`, but original output is replaced by a **44-byte empty WAV**.

**Fix:** Preflight every input and pause, then write to a sibling temporary file and atomically replace destination only after successful assembly and duration verification. Reject destination aliasing an input. Add test asserting previous output remains byte-identical after an invalid input or simulated write failure.

## Claims and limitations requiring continued honesty

- Current design correctly says contracts validate structure, not explanation quality. Preserve that distinction: strings in `objects`, source `coverage`, or a beat labeled `3d` do not establish actual persistent geometry, completeness, or useful 3D reasoning.
- Fraction-based cues are explicitly labeled estimated; this is good. They are not forced alignment, word boundaries, or verified narration/animation synchronization. Full-film review still required.
- Current `voice_review: pending` is honest. A neural provider choice or successful WAV generation cannot change it to “natural” or “approved” without listening evidence.
- ElevenLabs error message requires a “licensed stock” voice but code merely accepts an ID. Treat licensed-stock use as user/operator assertion requiring provenance, not a property proven by validation.
- Whole-beat SRT entries can become paragraph-sized, especially during dense exposition. Successful SRT serialization is not readable caption quality. Add phrase-level caption review or segmentation before publishing a full film.
- “Content-addressed caches” presently means text/settings-derived names, not verification of cached bytes. Cache file integrity and effective settings must be addressed before treating reuse as trustworthy.

## Test additions with highest value

1. Recorded ↔ synthesized transition preserves true provenance and does not cross-hit caches.
2. Effective environment/default voice changes invalidate generated cache.
3. Truncated/corrupt PCM cannot enter a successful timeline.
4. Malformed nested contract values return useful errors without incidental exceptions.
5. Provider-specific unsupported controls are rejected/reported; supported controls reach request payload.
6. Failed output assembly preserves prior artifacts atomically.

No product edits made. Independent film critique remains pending; this review does not approve explanatory quality or reference similarity.

## Authorized repair follow-up

After the review, root explicitly assigned repairs in the three reviewed helpers. Added `tests/test_regressions.py` before product changes and ran it against the reviewed implementation: 10 test methods produced 24 failing assertions/subtests and one aliasing-input error, reproducing the findings. Then repaired the six finding families:

- Nested shape preflight returns diagnostics before string/set operations; boolean pauses and fractions are rejected.
- PCM reads verify the full declared payload. Cache corruption fails locally before replacing assembled narration.
- Assembly preflights formats, payloads, pauses, and output/input aliases; staged output is verified and atomically replaced. Failed validation or replace preserves existing output.
- Effective provider defaults, including environment voice ID, are resolved before hashing and saved in provenance.
- Imported recordings and synthesized audio have separate identities; recorded content hashes change identity when source changes. Every beat records origin, effective settings, and audio hash.
- Edge/ElevenLabs freeform direction and unsupported rate/model controls are disclosed through `unsupported_controls`; unapplied controls do not alter cache identity. OpenAI per-beat direction still enters effective instructions.

Verification: `.venv/Scripts/python.exe -m unittest discover -s tests -v` ran **26 tests, all passing**, including root's newly added alignment tests. `.venv/Scripts/python.exe -m studio validate examples/pca/film.json` succeeded. No CLI changes, external provider requests, or film/script edits made. Existing film quality and licensing limitations remain unchanged. Edge word-boundary integration was not taken; root handles it separately.
