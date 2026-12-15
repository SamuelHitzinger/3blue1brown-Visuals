# Live combustion interaction

Implementation details: [What was added to animlib](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/interactive/ANIMLIB-EXTENSIONS.md>).

Open http://127.0.0.1:5174/. The single silent 120-second native animlib scene starts playing automatically.

- Drag an atom to stretch its bonds; release it to spring back toward its current animated position. This is playful deformation, not molecular dynamics.
- Drag empty background to rotate. Choose **Drag background: Pan** to move the whole view. Shift-drag or right-drag also pans.
- Change **Fuel** while playing to compare methanol, ethanol and methane at the same elapsed stage. Correct balanced inventories and molecule identities are retained for each fuel.
- **Reset view** clears rotation, pan and atom offsets without changing playback position. Play/Pause and the seeker remain available throughout.

The canvas and geometry use the supplied animlib WebGPU renderer. `live-combustion.js` contains the native scene and native fuel/label controls. `live-interaction.ts` adds depth-aware sphere picking, drag planes, damped springs and bond surface attachment as a presentation transform.

The isolated copied runtime has a small opt-in extension in `src/types.ts`, `src/player.ts` and `src/renderer.ts`: frame transform, read-only effective-camera snapshot, pan, view reset and redraw. The upstream library directory, original three generated film scenes and the collection runtime on port 5175 are unchanged. Previous guided-film/explorer host and runtime sources are preserved at `output/methanol-interactive/preserved-explorer/`.

`verify-live.mjs` validates each fuel's atom inventory, molecule topology, valence and representative animated frames. Independent parent checks and native browser evidence live in `output/methanol-interactive-review/`. The original guided film and separate molecular explorer source remain available beside this scene.

Run the local server with `node examples/methanol-astra/serve.mjs`.

The presentation adapter smoothly widens the native camera from height 5.8 to 11.8 and target y=0.1 to 0.7 over18–26seconds. It keeps user orbit enabled while transitioning from one large molecule to the balanced inventory. Picking reads that same rendered camera.
