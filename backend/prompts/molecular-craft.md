# Molecular scene craft

Build molecular scenes as molecular cinema with `molecularStage` (reference §14.10) and atomic spacefill (§14.9). Avoid schematic ladders, thin traces and flat backdrops where the plan calls for real molecules.

## Build

- **Real structures:** prepare each named molecule with `publish_model` (`pdbId`, `representation: "atoms"`, `assembly`/`pdbChains` as needed) and place it with `st.structure(id, { asset })`, using the returned asset ID and chain IDs. Never substitute an unrelated protein. Anonymous `st.blob` molecules are background or placeholders only.
- **DNA:** use `st.dna` along a smooth path. Express opening, single strands, strand invasion and junctions through `segments`, `invasion` and `topology`, and animate them with `dna.open`, `dna.invade` or `h.progress`. Use `representation: 'rope'` or `st.chromatin` for far views.
- **Assemblies:** use `st.filament` and `filament.assemble(n)` so subunits arrive one by one, with no popping.
- **Coloring:** color by identity (`colorBy: 'molecule'` or `'chain'`) with one saturated hue per participant, consistent with the plan's entity colors. Use `colorBy: 'element'` only where the plan makes chemistry the point.

## Stage

- **Atmosphere:** keep the stage's default look (contact shading, fog, depth of field) and crowd unless the plan needs otherwise. The focal participants sit near the camera target, sharp and saturated; the crowd stays behind them, dim and defocused.
- **Camera:** move it continuously and gently (`s.camera.path`, `st.camera.focus`). Establish location wide, push in to the focal event, and pull back to show the consequence. Cross scales with one continuous move, not cuts.
- **Motion:** participants approach, orient, dock and settle (`h.approach`, `h.dock`), then release or carry on. Keep gentle thermal motion on. Stage one focal event at a time, and hold each result before the next.
- **Labels:** a few words with `glow: true`, beside the referent, appearing as the narration names it and leaving afterwards. No disclaimers, accession codes, representation notes or gesture hints on screen.

## Check

Before an observation cue, make sure its target is visible at delivery size: frame it with the camera, thin the crowd (`crowd: { density }`) or open a close-up. Keep molecular coordinates unchanged. Keep `previousFrame` continuity: carried molecules keep their IDs, poses and colors across scenes.
