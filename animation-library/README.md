# Live animation library

An expanding collection of original explanations built with the actual updated `3yellow3white` animlib compiler and WebGPU player. No MP4 files are produced for this project.

Start from the workspace root:

```sh
node animation-library/serve.mjs
```

Open `http://127.0.0.1:5175/`. Each lesson has a viewport-filling viewer, play/pause, and a seeker. A canonical 1280×720 native canvas and its controls live in a same-origin iframe, uniformly fitted to the available viewport; quiet margins preserve composition at other aspect ratios. URLs accept `?topic=TOPIC&mode=proof&t=SECONDS` for precise live review. The outer page exposes `window.animationLibrary.player` and `.canvas` for inspecting the actual native player state and canvas. Browser fullscreen is a separate optional control whose transition depends on browser support.

`catalogue.json` is the current collection index. `curriculum.json` preserves planned breadth; batches are not an upper limit on the user's goal. `production-ledger.json` records production handoffs. Topic directories contain editable source, timing, subject references, archived candidates, and native execution evidence. `reviews/` belongs to the independent reviewer. Animation and orchestration skills are copied under `skills/`; originals in Downloads are not edited.

Production uses an orchestrator subagent and a separate author per scene. Each topic currently uses one continuous scene, so object identities remain on one timeline. Proofs require independent live review before full expansion. After each group of three lessons, production pauses dispatch while the independent reviewer evaluates all three and revises copied skills from observed results.

The engine is imported from `../output/methanol-astra/vendor/shared/animlib/dist`, an unmodified snapshot of the requested updated library. Its dependency junction is reused. Source provenance remains under `output/methanol-astra/vendor/source-manifest.json`. This collection depends on those local files and is not advertised as a self-contained portable bundle.

Native compile/state checks establish executable source and repeatable seeking. They do not establish visual style, readability, scientific pedagogy, or normal-speed temporal quality; independent live-browser evidence records those separately.
