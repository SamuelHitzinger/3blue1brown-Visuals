# Molecular scene craft

Build molecular scenes as molecular cinema with `molecularStage` (reference §14.10) and atomic spacefill (§14.9). Where the plan calls for real molecules or cellular bodies, smooth schematic stand-ins (ladders, thin traces, plain spheres, tubes or surfaces) are wrong. Start from the §14.10 example's structure.

## Rules (each one prevents a common rejection)

1. `scene({ mode: '3d', orbit: false, audio, end }, s => …)` with everything built on `s`: no `s.view`, unless the plan asks the viewer to explore.
2. One stage clock: advance time only with `st.play` and `st.wait`, start each action at its narration word (`st.wait(__narration.start(id) - st.now())`), and finish with `st.wait(__narration.durationSec - st.now())`.
3. Keep the stage defaults: crowd, thermal motion and look. Populations are `st.crowd`, never hand-placed molecules.
4. All on-screen words are `st.label(text, { for: handle })`: one at a time, a few words each. No titles, sequence letters, rulers or diagram overlays.
5. Only planned interactions (usually none). Carried entities come from `s.previous.get(id)`; the host keeps and retires plan entities at the end.

## Build

- **Real structures:** prepare each named molecule with `publish_model` (`pdbId`, `representation: "atoms"`, `assembly`/`pdbChains` as needed) and place it with `st.structure(id, { asset })`, using the returned asset ID and chain IDs. Never substitute an unrelated protein. Anonymous `st.blob` molecules are background or placeholders only.
- **DNA:** use `st.dna` along a smooth path. Express opening, single strands, strand invasion and junctions through `segments`, `invasion` and `topology`, and animate them with `dna.open`, `dna.invade` or `h.progress`. Copying (polymerase) and trimming (resection) are shown with a segment `fill` or `trim` animated by `dna.fill` / `dna.trim`, with the enzyme riding the front (`dna.carry`, `dna.front`), never with letters or schematic strands. Use `representation: 'rope'` or `st.chromatin` for far views.
- **Assemblies:** use `st.filament` with `filament.assemble(n)` where growth is shown. For long static tracks (microtubules, actin, collagen), use `st.filament(id, { instanced: true, count, rise, twist, radius, subunit })`: thousands of subunits cost little. Use an asset subunit tinted per chain with `chainColors` (for example α/β), and put a short assembling filament beside it where growth matters.
- **Membranes and compartments:** `st.membrane` builds lipid bilayers as beads. Use `shape: 'sphere'` for vesicles and organelles (add `cutaway` to look inside) and `shape: 'sheet'` for patches of plasma membrane. Detail scales with size: a vesicle under about 1000 Å or a sheet patch up to about 1500 Å keeps lipid-scale beads. Pair a cell-scale membrane with a detailed patch where the camera gets close.
- **Domain motions:** hinge, lever and clamp motions (a kinesin neck swinging, an enzyme closing on its substrate) use `st.domains` + `h.hinge` with author residue numbers from the literature or the structure, never invented geometry.
- **Connections:** flexible linkers, stalks and tethers between moving molecules are `st.tether(id, { from, to })`, which follows both ends every frame. Never use a static line or tube for them.
- **Populations:** never loop out dozens of individual molecules. Use the stage crowd, or `st.crowd({ center, volume, density, species })` once per region (around the action, along a track, near a membrane). Crowds are instanced, so they stay cheap.
- **Coloring:** color by identity (`colorBy: 'molecule'` or `'chain'`) with one saturated hue per participant, consistent with the plan's entity colors. Use `colorBy: 'element'` only where the plan makes chemistry the point.

## Stage

- **Atmosphere:** keep the stage's default look (contact shading, camera-relative fog, depth of field) and crowd. Crowds fill a soft-edged volume, recede into the haze, and fade out of the camera's sightline automatically for any camera path, so molecules may surround the action, including in front of the camera at the frame edges.
- **Pushing things back:** to de-emphasize a molecule, animate `recede` (0–1). Atoms fade by dithering, so use `opacity` only to fade fully in or out; a held partial opacity is rejected.
- **Camera:** frame by distance (`st.camera.focus(h, { distance })`; the stage derives the visible height through one lens) or by `height`. With raw `s.camera.path` keys, set `height` with `distance` (height ≈ 0.36 × distance). Move continuously and gently: establish location wide, push in to the focal event, and pull back to show the consequence. Cross scales with one continuous move, not cuts. At every scale, put something real in view: a membrane, track or compartment wide; molecules close.
- **Motion:** participants approach, orient, dock and settle (`h.approach`, `h.dock`), then release or carry on. Keep the stage's gentle thermal motion on: tethers and domains follow it exactly. Stage one focal event at a time, and hold each result before the next.
- **Labels:** `st.label` as the narration names the referent (it fades out when the next label starts or after `hold`). No disclaimers, accession codes, representation notes or gesture hints on screen.

## Check

Before an observation cue, make sure its target is visible at delivery size: frame it with the camera, thin the crowd (`density`) or open a close-up. Keep molecular coordinates unchanged. Keep `previousFrame` continuity: carried molecules keep their IDs, poses and colors across scenes.
