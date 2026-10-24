# animlib

Explanatory animation from scene scripts: math, physics and molecular biology (real PDB structures as atoms,
flexible DNA, chromatin, binding, filaments, membranes, crowds) in one seekable, deterministic engine. A scene is
plain JavaScript, compiled in a QuickJS sandbox into validated data and evaluated per frame — every frame is a pure
function of time — then drawn with WebGPU (or WebGL2) live, or rendered offline to PNG and MP4.

```js
export default scene({ mode: '2d' }, s => {
  const dot = s.circle('dot', { radius: 0.3, fill: Color.BLUE });
  const label = s.latex('label', { tex: 'x^2' });
  s.nextTo(label, dot, 'up');
  s.play(dot.moveTo([2, 0]), { duration: 1, ease: 'smoother' });
  s.wait(0.5);
});
```

## Use it from an agent (or a shell)

The `animlib` CLI is the interface — see [AGENTS.md](AGENTS.md). Every command prints one JSON object.

```sh
animlib doctor --gpu --ffmpeg                        # what works here
animlib target show wehi-hr/06-nucleotide-closeup     # what to make and how it is checked
animlib new shot --recipe resection-rpa-binding       # a working starting point
animlib compile shot/scene.js --config shot/shot.json
animlib target check wehi-hr/06-nucleotide-closeup shot/scene.js --config shot/shot.json
animlib look shot/scene.js --config shot/shot.json --times 2,6,10 --strip 6
animlib render shot/scene.js --config shot/shot.json --out shot.mp4
animlib docs dock                                     # targeted API lookup
```

## Use it from code

| Entry point | What |
|---|---|
| `animlib` | browser player: `createPlayer({ canvas })`, controls |
| `animlib/core` | compile, evaluate, sample (`withOfflineScene`), bounds, overlaps, world atoms — no GPU |
| `animlib/verify` | typed assertions on a scene's sampled state (pass / fail / unknown with metric and witness) — no GPU |
| `animlib/workbench` | compile / check / layout / look / stills / render orchestration for authoring loops (Node) |
| `animlib/offline` | native WebGPU (Dawn) rendering to frames, contact sheets and MP4 (ffmpeg) |
| `animlib/assets` | load prepared structures (`.aatm`) and model packages |

The authoritative API contract is [docs/reference.md](docs/reference.md); agent guides are in
[docs/agents](docs/agents); runnable starting points in [recipes](recipes); shot targets in [targets](targets).

## Build and test

```sh
npm ci                          # at the repository root
npm run build -w animlib        # emit dist/
npm run typecheck -w animlib
npm test -w animlib             # unit tests, including the generated-scene corpus
npm run test:gpu -w animlib     # optional native WebGPU checks
npm run dev -w animlib          # demo pages at http://localhost:5173
```

`test/corpus` holds real generated scenes whose frame digests must stay identical unless a behaviour change is
deliberate (`npx vitest run -u`).
