# Batch 2 production methods — factual record

This record distinguishes author checks, production preflight, and independent browser review. It is not a claim that numerical bounds establish visual quality or that skill v1 improved generation.

## Author inspection before submission

All three authors reported viewing the three supplied baseline PNGs with `tools.view_image`. None viewed an actual rendering of their own initial proof before submission. None viewed a live browser or rendered image of their own full candidate before submission.

- **SN2:** Before initial proof, inspected source and native compiled/evaluated state. During proof repair, viewed the parent's `reviews/sn2-proof-v1-inversion.png`, which depicted the rejected original proof; did not view a new rendering after repair. Full checks used `compileSource`, `evaluateScene`, molecular geometry, bond bookkeeping, native MathJax contour bounds and renderer-equivalent projection. No own full-scene rendering was viewed.
- **Bayes:** Own candidates were checked through source inspection, native compilation/evaluation, arithmetic, identity conservation, deterministic states, and MathJax glyph/geometry bounds in `verify.mjs` and `verify-scene.mjs`. No own rendered candidate was viewed.
- **Wave:** Initial proof used source/native state/math only. During repair, viewed parent-produced `reviews/wave-proof-v1-r1-overlap.png` and `reviews/wave-proof-v1-r1-end.png`, both depicting the rejected original. Repaired proof and full candidate used native states, mathematical checks and conservative glyph-envelope bounds without viewing their actual renderings.

These disclosures were requested after submissions. Authors performed no new visual review to retroactively change their answers. The parent supplied the independent native browser proof and full gates.

## SN2 full-source escaping failure

Production orchestrator source preflight detected two single-backslash JavaScript literals in the first full candidate: `opposite-side-note` and `frozen-instant-note` used a backslash before `text` that JavaScript interpreted as `\t`. The compiled payload began with character codes `[9,101,120,116,123]` (tab followed by `ext{`) instead of a TeX backslash command. Rejected immutable source:

`c85536e04c901b3f9bcb72696ef6b590e2abd6e3adca096f57e161a0b3737c90`

Native compilation accepted the unintended string. Geometry and molecular checks did not inspect text semantics. Glyph-bound checks successfully measured the unintended text's occupied bounds, so they could pass despite the wrong label. No author-rendered full-scene review occurred. The production generic deterministic compile/seek check also did not assert exact TeX payloads.

The author repaired escaping in both `build-full.mjs` and generated `scene.js`. New assertions require the exact intended compiled strings, leading character92, and no accidental control-character escapes in LaTeX payloads. Reversing only these two repairs reproduces the rejected source hash, establishing unchanged geometry, camera and timing. Corrected candidate:

`4d8783a1408e3b71d5b119ce1688a1d3d70c8910ab809df554eac84837b268d4`

The rejected immutable source remains saved under the topic's `candidates/` directory. Detailed repair evidence is in `topics/sn2-inversion/scene-repair-1.md` and native execution report. The independent full browser gate remains separate from this source repair.

## Shared delivery repair

The parent observed ordinate cropping when a fixed-height scene camera was rendered at1530×1039 instead of the intended1280×720 aspect. The native player derives projection from its canvas bounds and exposes no public fixed-aspect hook. SN2 also uses screen-space labels, so changing only camera height would not preserve all associations.

The host now renders the native player and controls in a canonical1280×720 same-origin iframe, uniformly centered and fitted inside the viewport. Scene source and engine were unchanged. The parent independently checked fitted2D and3D scenes, play and seek at1280×720 and1530×1039. The browser's actual fullscreen API transition remains unverified; viewport containment and browser fullscreen are distinct claims. Host hashes and validation scope are saved in `viewer-manifest.json`.

## Wave full-lesson time qualification

The first full wave candidate, `b408ba3260fba768046e3523ec5d45792efdba2c6826741db5f053512220a430`, passed the parent's sampled style, readability and technical review. The reasoning gate requested one repair: physical-time holds during construction and cancellation were documented in `sources.md` but not visibly qualified in the lesson. At43–49s the displayed zero displacement remained stationary while the player clock advanced. The reviewer requested a restrained frozen-time label during14–33s and43–49s, removed when propagation resumes, without changing the construction or timing. Evidence: `reviews/wave-full-v1-cancellation.png`. This is distinct from the earlier proof's curve/label collision repair.

## Interpretation limits

The v1 preserved-failure exercise established that a fresh reader recognized three supplied defects. It did not test improved animation generation. Batch2 includes new subjects, author choices and proof/full repairs; it is not a controlled paired comparison against batch1. The independent parent owns the final evaluation and any next skill revision.
