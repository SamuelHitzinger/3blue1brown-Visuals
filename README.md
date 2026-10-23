# Molecular film

Cinematic molecular animation in the style of Drew Berry's WEHI films, authored as scene scripts with the
animlib engine and rendered offline to video. The current target is a shot-for-shot reconstruction of
[DNA Break Repair by Homologous Recombination](https://www.youtube.com/watch?v=Xe-83tBcxhs) (WEHI, 2024),
judged first on visuals and mechanics (systems moving together), then on cosmetics.

## Pipeline

1. **Structures:** `npm run structure -- <PDB id> --out film/assets/<name>.aatm [--chains A,B] [--assembly 1]`
   downloads an RCSB mmCIF and writes an AATM atoms asset (every heavy atom; `structures/`).
2. **Shots:** each shot is a scene script (`export default scene(...)`) using `molecularStage` — structures,
   dynamic DNA ropes, filaments, crowds, labels, camera ([API](shared/animlib/docs/reference.md) §14.9–14.10).
3. **Render:** `node shared/animlib/tools/render-film.mjs shot.js --out shot.mp4 --assets film/assets [--size 1920x1080] [--sheet sheet.png]`
   renders through the production renderer on native WebGPU and streams frames into ffmpeg
   (`--ffmpeg path` or `$FFMPEG`).
4. **Check:** `node shared/animlib/tools/check-rope.mjs shot.js --assets film/assets` reports, per dynamic rope and
   every frame, the largest one-frame jump, local stretch, contour and seek determinism.
5. **Film:** `bun film/fetch-structures.ts` (once), then `node film/render-film.mjs [--size 1920x1080] [--reuse]`
   renders every shot in `film/film.json` and joins them with crossfades into `film/out/film.mp4`.

## Motion model

- **Dynamic DNA** (`st.dna(id, { …, dynamic: {…} })`): atoms are built once along a straight rest axis; every
  frame a seekable rope solve (target shape + standing-mode writhe → holds/routes, contour length, bend limit,
  exclusion) produces a centreline and the engine bends every atom with its material frame. Proteins hold DNA
  (`dna.hold(bp, handle)`), ride it (`dock` with a `{ basePair }` site, `carry` along a resection/synthesis front),
  lay it along surfaces (`dna.route`) and let go (`dna.free`); filaments can ride it (`st.filament(id, { on: dna, from, to })`).
- **Proteins:** real structures as atom spacefill, thermal jitter, choreographed approach/dock/release.
- **Background:** instanced crowds that stay behind the action (`crowd: { behind }`), fog, AO and depth of field.

## Repository

| Path | Contents |
|---|---|
| `shared/animlib` | Engine: sandboxed scene compiler, timeline, WebGPU/WebGL2 atom impostor renderer, molecular stage, ropes |
| `structures` | wwPDB download and AATM preparation |
| `film` | Shot scripts (`shots/`), shot order (`film.json`), structure manifest, film assembly |
| `docs` | Reference analysis, research notes, development goals |

```sh
npm ci
npm run build       # build animlib (tools import dist/)
npm run check       # build, typecheck, tests
```
