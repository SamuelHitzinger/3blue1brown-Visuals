# animlib

animlib is the animation engine behind Aha!: a framework-free TypeScript library
for 3Blue1Brown-style explanatory animations, rendered in realtime to a canvas with
WebGPU or WebGL2. Scenes are plain JavaScript (usually written by an LLM), compiled
in a QuickJS sandbox into validated, serializable data, then evaluated per frame.
Seeking and playing always produce the same frame.

## API in brief

```js
export default scene({ mode: '2d' }, s => {
  const dot = s.circle('dot', { radius: 0.3, fill: Color.BLUE });
  const label = s.latex('label', { tex: 'x^2' });
  s.nextTo(label, dot, 'up');
  s.play(dot.moveTo([2, 0]), { duration: 1, ease: 'smoother' });
  s.wait(0.5);
});
```

- **Elements:** circles, rectangles, paths, lines/arrows (`line3D`/`arrow3D`),
  text, LaTeX with named parts and counting numbers, meshes, surfaces, solids,
  tubes, groups, prepared models/images and molecular helpers.
- **Timeline:** sequential `play`/`wait`; `animate`, `moveTo`, `rotateTo`,
  `scaleTo`, `fadeIn`/`fadeOut`, `morphTo`, `countTo`, camera moves and views.
- **Relations and layout:** `attach`, `connect`, `nextTo`, safe-area `pin`.
- **Interaction:** sliders/toggles/selects, retained reactive bindings
  (`s.bind`, `s.deform`, `s.time`), and drag/spring behaviors, including drag
  handles that drive a reactive slider.
- **Scenes:** each scene has its own clock; `s.keep` and `s.previous` carry
  objects across scene handoffs.
- **Host:** `createPlayer({ canvas })` plays a sequence of sources;
  `compileSource`, `evaluateScene`, `SceneSequence`, bounds and overlap checks
  run headless from `animlib/core`.

The complete, authoritative contract (also the source of the LLM authoring
prompt) is [docs/reference.md](docs/reference.md).

## Layout

- `src/runtime.ts`: the scene builder, installed into QuickJS by source;
  builder modules must be self-contained.
- `src/compiler.ts`: sandboxing, limits and validation of everything crossing
  the VM boundary.
- `src/timeline.ts`: pure frame evaluation; `src/bindings.ts`,
  `src/behaviors.ts`: live relations and interaction.
- `src/player.ts`, `src/renderer.ts`, `src/webgl.ts`: playback and drawing.

## Build and test

```sh
npm ci                          # at the repository root
npm run build -w animlib        # emit dist/ (used by the backend via animlib/core)
npm run typecheck -w animlib
npm test -w animlib             # unit tests, including the generated-scene corpus
npm run demo:build -w animlib   # bundle the demo pages
npm run dev -w animlib          # demo at http://localhost:5173
npm run test:gpu -w animlib     # optional native WebGPU checks
```

`test/corpus` holds real generated lessons; their frame digests must stay
identical unless a behavior change is deliberate (`npx vitest run -u`).
