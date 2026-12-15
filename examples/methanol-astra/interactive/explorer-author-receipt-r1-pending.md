# Explorer author receipt

- Candidate: explorer.js
- Frozen SHA-256: 6afc7d0d12a22f5f7cc2c85f35f65d37f746571e2de3bdaa3f9dd56635f8d8c9
- Predecessor snapshot: explorer-b1c9acb07ebd3a25.js, SHA-256 b1c9acb07ebd3a255fc1a45ffe11d5ccb8e7f1ed6d015906786290e54cd7a204; predecessor numerical report preserved alongside it.
- Viewport: responsive canvas above host's reserved bottom control panel; no top overlay. Canonical 1280×720, narrow 640×800 and tall 1530×1039 host dimensions; canvas dimensions reduce when the bottom panel consumes height.
- Native numerical verification: `node examples/methanol-astra/interactive/verify-explorer.mjs` passed 16 control states using output/methanol-interactive/vendor/shared/animlib/dist/core.js. Full measurements are in explorer-verification.json.
- Reference images actually viewed: approved-components.png, approved-derivative.png, rejected-chart-template.png from animation-library/skills/ani1/assets.
- Candidate rendered images viewed: pending centralized capture. No visual acceptance is claimed from source or native numerical checks.
- Requested source-bound capture states: default methanol ball-and-stick; turned methanol; oxygen and carbon dioxide double bonds; water; labels off; space-filling with schematic-radii note. Static local sample time 0.5 s; viewer yaw/pitch to be recorded by capture owner.
- Independent browser interaction and style gate: owned by the parent/root, distinct from this author receipt.

## Parent-cued narrow-viewport repair

- Parent discovered missing formula/model note in a settled 640×800 host. Author actually viewed output/methanol-interactive-review/narrow-label-crop.jpg: CO2 space-filling is centered, but both fixed screen-position annotations are outside the canvas. This is parent-cued repair, not author discovery.
- Repair: formula and model-note now use documented native viewportOffset [-0.5, 0.5] plus measured screen-pixel offsets. Native glyph contours at 34/17 px establish left inset 24 px, formula top at approximately 24 px and note top approximately 64 px.
- Numerical proof: all 16 states compile; all molecule elements, control definitions and camera tracks are exactly equal to the predecessor. Native glyph-contour bounds remain inside seven canvas cases including 640×695, 1280×616, 1530×935 and a short 640×360 canvas. Formula and note have more than 9 px vertical ink separation.
- Repaired-candidate rendered images: pending fresh centralized captures. Viewing the rejected crop does not accept the repaired candidate.
