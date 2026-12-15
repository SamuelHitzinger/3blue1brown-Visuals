# Pre-publication native bounds repair

This note records a factual pre-publication finding, not a rendered-image finding or a published corrective cycle. Author discovered it while running `verify-scene.mjs` before the full scene was frozen or captured.

The native glyph-bound assertion reported: `control overlap evaluated-score -0.0432579999999998,-3.13406,4.647608,-2.54594`. The evaluated-score equation was centered at world y−2.84 with font size0.29. Its lower native glyph bound extended below the authoring safe limit y−3.1 into the reserved transport vicinity. No screenshot of this initial arrangement was inspected.

Before publication the author moved evaluated-score to position[2.9,−2.77] and signed-score-name to[−1.9,−2.77], a shared mathematical-evaluation row. The native verifier then completed4501 states without label/stroke intersections, glyph overlaps or control-safe-region assertions. The frozen scene source is SHA2567bcd0bb2fed763d0c14b4d47b3f04e08512c618a94ce27eb0526f6b66b8fe0a8.

Limitation: the initial full-scene source bytes and failing intermediate report were not saved as separate files. The exact failure output was available in the author tool transcript, but there is no preserved historical source path/hash for that initial arrangement. This note does not reconstruct or claim a historical candidate. The accepted proof and its receipt were never modified. No parent image-review cue preceded this native finding. Current frozen full source remains unchanged.
