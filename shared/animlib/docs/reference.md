# animlib reference

animlib renders code-authored, seekable 2D/3D animations on a canvas (WebGPU,
with automatic WebGL2 fallback). A scene is a JavaScript module whose builder
runs once to **describe** a finite timeline; the player evaluates that timeline
at any requested time, so playback, pause and seek show identical frames.

Units: distances in scene units, angles in radians, durations in seconds,
colors as palette tokens. Code blocks tagged `js scene` are complete scenes
(compiled by the test suite); `js` blocks are fragments inside a builder (`s` is
the scene context); `ts` blocks are host code.

## 1. Scene source

```js scene
export default scene({ mode: '2d', end: 'hold' }, s => {
  const title = s.text('title', { text: 'Scaling a circle', space: 'screen', fontSize: 28 });
  s.pin(title, 'upLeft');
  const scale = s.slider('scale', { label: 'Scale', default: 1, min: 0.5, max: 3, step: 0.1 });
  const dot = s.circle('main-shape', { position: [-2, 0], radius: scale / 2, fill: Color.BLUE });
  s.play([title.fadeIn(), dot.fadeIn()], { duration: 0.5 });
  s.play(dot.moveTo([2, 0]), { duration: 1 });
  s.wait(0.5);
  s.play(dot.morphTo({ kind: 'rectangle', width: scale, height: scale }), { duration: 1 });
  s.wait(1);
  s.keep(dot);
});
```

- Exactly one `export default scene(options, builder)`; no imports or other
  exports. Builders are synchronous (returning a promise is an error). Ordinary
  variables, loops, conditionals and helper functions declared in the source are
  fine; there are no timers, sleeps, DOM, network or per-frame loops.
- Globals: `scene`, `Color`, `palette`, `math`/`Math`. `math` is the frozen
  standard `Math` (not a symbolic or matrix library); `Math.random` is seeded and
  repeatable. `Date` and `Promise` are undefined. Sandbox: QuickJS, no host
  bindings; constructing a `Function` does not escape it.
- `scene` options: `mode: '2d' | '3d'` (default `'2d'`), `end: 'hold' | 'advance'`
  (default `'hold'`), `audio` (registered audio asset ID), `orbit` (default `true`
  in 3D, set `false` explicitly when unwanted), `background` (opaque palette token,
  default the palette background `BLACK`), `look: 'cinematic' | 'schematic' | { ... }`
  (`'schematic'` gives a flat slate-navy `#0D1117` background with exact palette colors
  and no AO/fog/DOF for 2D or 3D explanatory diagrams; `'cinematic'` enables the deep
  navy `#050b16` molecular post stack, §14.9), `lighting` (§11.2).
- `end: 'advance'` moves on when forward playback reaches the end (the last
  scene always holds). Duration is the final cursor, or the audio length if
  longer. The application may impose stricter rules on controls/orbit.

## 2. Timing

The cursor starts at 0. `s.play(actions, { duration, ease? })` runs all its
actions together over `duration` and advances the cursor; `s.wait(seconds)`
advances without changes. Plays in sequence run one after another; for processes
that overlap in time use lanes (below).

```js
s.play(dot.fadeIn(), { duration: 0.5 });                          // 0–0.5
s.play([dot.moveTo([1, 0]), label.fadeOut()], { duration: 1 });   // 0.5–1.5
s.wait(0.5);                                                      // hold 1.5–2
```

- `ease` (default `'smooth'` = smoothstep): `'linear'`, `'in'`/`'out'`
  (quadratic), `'smoother'` (smootherstep; gentle glides), `'rushInto'` (eases in,
  arrives at full speed), `'rushFrom'` (leaves at full speed, eases out),
  `'overshoot'` (passes ~10% beyond, settles back). Every ease ends exactly on
  target. Overshoot affects only position, rotation, scale (never below 0) and
  `viewportOffset`; colors, opacity, strokes, morphs, counters and cameras settle.
- Concurrent processes: `s.parallel(laneA, laneB, …)` runs each lane function from
  the current time with its own cursor (`play`/`wait` inside a lane advance only
  that lane); afterwards the cursor is at the latest lane end. `s.at(when, fn)` runs
  `fn` with the cursor at an absolute time, a mark name, or `{ mark, offset }`, and
  leaves the outer cursor unchanged. `s.mark(name)` names the current time (define
  before use). `s.stagger(actions, { each, duration, ease })` starts actions `each`
  seconds apart. `s.now()` reads the cursor. Every animation starts from the state
  the timeline has at its start time, whatever order it was written in; two
  animations of the same property of one element may not overlap in time (an
  error names both), different properties may. The scene lasts until the latest
  authored time. `molecularStage` (`st.play`, `st.wait`, labels, holds, routes)
  shares this cursor, so stage motions work inside lanes too.

```js
const front = s.circle('front', {}), helper = s.circle('helper', { position: [-2, 2] });
const dots = [0, 1, 2].map(i => s.circle(`dot-${i}`, { position: [i, -1], radius: 0.1 }));
s.parallel(
  () => s.play(front.moveTo([4, 0]), { duration: 6, ease: 'linear' }),     // the long process
  () => { s.wait(1.5); s.play(helper.moveTo([1, 1]), { duration: 1 }); },   // an arrival during it
  () => s.stagger(dots.map(d => d.fadeIn()), { each: 0.4, duration: 0.5 }),  // successive events
);
```
- Durations/waits must be finite and ≥ 0; zero-duration plays are instant cuts.
  Two writes to the same property of the same object in one `play` are an error;
  different properties of one object may animate in parallel.
- Elements are created at the current cursor. If a new element's **first**
  opacity animation is `fadeIn()`, it is hidden from creation until that fade
  (groups hide their children too); no `opacity: 0` is needed. Otherwise it
  appears at its authored opacity (default 1). Each `fadeIn()` animates 0→1;
  other animations start from the evaluated state at their start time.
- Max scene duration 24 h; max 10,000 animation tracks.

## 3. Colors

All fills, strokes, animation targets and backgrounds use palette tokens.
`Color.BLUE` is the string `'BLUE'` (string literals work too); `Color.NONE` is
`'none'`. A `ColorValue` is a token or `{ color: token, opacity: 0–1 }`. Hex,
`rgb()`, HSL and CSS names are rejected even if they match a swatch; unknown
`Color.X` members throw. `palette.colors.BLUE` also returns `'BLUE'`.

Tokens (default Manim palette, black background, white foreground):
`BLUE TEAL GREEN YELLOW GOLD RED MAROON PURPLE GREY` (medians), each with
`_A`(lightest)…`_E`(darkest) variants such as `BLUE_E` or `GREY_B`; plus `WHITE BLACK
GREY_BROWN DARK_BROWN LIGHT_BROWN PINK LIGHT_PINK ORANGE GREEN_SCREEN PURE_RED
PURE_GREEN PURE_BLUE`. `BLUE` is Manim blue; `PURE_BLUE` is `#0000FF`.

```js
const dot = s.circle('dot', { fill: Color.BLUE, stroke: Color.NONE });
s.line('axis', { points: [[-3, 0], [3, 0]], stroke: { color: Color.GREY_B, opacity: 0.4 } });
s.play(dot.animate({ fill: Color.RED }), { duration: 1 });
```

Color changes blend in OKLab; endpoints are exact tokens. Fades to/from
`Color.NONE` keep the color and change opacity. Lighting, blending,
antialiasing, textures and emission still produce intermediate pixel colors. A
host may supply a custom palette with fewer slots; a token missing from it is
rejected.

## 4. Elements and coordinates

Every creation method takes a stable ID first and returns a handle.

| Method | Geometry props (defaults) |
| --- | --- |
| `s.circle` / `s.sphere` | `radius` (0.5) |
| `s.rectangle` | `width`, `height` (1, 1) |
| `s.line` / `s.arrow` | `points` (≥2; default `[[0,0],[1,0]]`) |
| `s.path` | `points` + `curve: 'linear'\|'smooth'` + `closed`, or SVG `d` (§4.2) |
| `s.text` | `text`; `fontSize` 0.4 (screen 16 px) |
| `s.latex` | `tex`, `anchor`, `numbers`, `numberFormat`; `fontSize` 0.6 (screen 24 px) (§6) |
| `s.mesh` | `vertices`, `triangles`, `shading`, `normals`, `texture`, `material`, `scalarColors` (§11.1) |
| `s.group(id, children, { isolated?, castShadow? })` | parent transform for children |
| `s.line3D` / `s.arrow3D` | round lit tube strokes (§11.4) |
| `s.surface`, `s.parametricSurface`, `s.box`, `s.cylinder`, `s.cone`, `s.torus`, `s.tube` | sampled meshes (§11.5–11.6) |
| `s.image`, `s.model`, `s.modelInfo` | host-prepared assets (§13) |
| `s.plane`, `s.graph`, `s.dijkstra`, `s.collection`, `s.compactQueue`, `s.sampledState`, `s.validateGroup` | domain helpers (§12) |

Common style/transform props: `position` (`[x,y]` or `[x,y,z]`, z defaults 0),
`rotation` (number = about Z, or `[x,y,z]` Euler), `scale` (uniform, ≥ 0),
`opacity` (0–1), `fill`, `stroke`, `strokeWidth` (default 0.04; 1 px in screen
space), `space: 'world' | 'screen'`, `billboard`, `billboardOffset`,
`viewportOffset`, `strokeProfile: 'flat' | 'round'`, `castShadow`. Defaults:
lines/arrows have a foreground stroke and no fill; everything else has a
foreground fill and no stroke.

Paths, lines and arrows also accept `strokeStart`/`strokeEnd` (0–1 fraction of
local arc length; start ≥ end hides the stroke, not the fill), `dashArray`
(1–32 positive lengths, alternating painted/unpainted) and `dashOffset`.
Animating `strokeEnd` from 0 to 1 draws a curve on.

### 4.1 Coordinates and IDs

- The 2D plane is XY with **positive Y up**. 2D scenes use the same world as 3D
  with a front orthographic camera; `z` defaults to 0.
- The default camera shows 8 world units of height at its target (`height: 8`),
  so a 16:9 canvas spans about x ∈ [−7.1, 7.1], y ∈ [−4, 4]. Canvas resizing does
  not change coordinates. Player overlays reserve the top and bottom 12%.
- `space: 'screen'`: CSS pixels from the canvas (or view) center, positive Y up,
  fixed regardless of camera.
- `viewportOffset: [x, y]`: camera-independent displacement in fractions of the
  viewport width/height (animatable on elements and groups); `[-1.5, 0]` slides
  content offscreen left on any aspect ratio.
- `billboard: true` turns circles/text to face the camera (including viewer
  orbit); `billboardOffset: [x,y,z]` displaces along camera right/up/toward-viewer.
- IDs: nonempty, ≤ 256 characters, no leading `@`, unique within the scene; at
  most 2,000 element IDs per scene. Persistent IDs must not collide with carried
  objects. Groups operate on their children together; children belong to one
  group and one view.

### 4.2 Curved paths

`s.path` takes either `points` or SVG path data `d`, never both.

- `points` paths: `curve: 'linear'` (default) or `'smooth'` (Catmull–Rom through
  the points, can overshoot); `closed: true` closes. At least 2 points open, 3 for
  a closed smooth path.
- `d`: absolute/relative `M L H V C S Q T A Z`, starting with `M`/`m` plus at
  least one segment; local XY with positive Y up (pixels for screen elements).
  Do not combine `d` with `points`, `curve` or `closed`; close subpaths with `Z`.
  `d` carries no colors, transforms or viewBox.
- Closed contours fill and stroke; open contours stroke only. Compound paths use
  an even-odd rule (disjoint shapes and holes); contours must not
  self-intersect or cross each other.
- Limits: `d` ≤ 20,000 characters and ≤ 20,000 normalized control points;
  coordinates ≤ 1,000,000 in magnitude (after making relative commands absolute);
  tessellation ≤ 12 subdivision levels, ~20,000 points per path. Control points
  count toward the scene geometry budget.

```js
const leaf = s.path('leaf', {
  d: 'M0 0 C0.5 0.6 1.3 0.7 2 0 C1.3 -0.5 0.5 -0.4 0 0 Z',
  fill: Color.GREEN, stroke: Color.GREEN_A, strokeWidth: 0.03,
});
s.path('root', { points: [[0, 0], [0.1, -0.5], [-0.3, -1]], curve: 'smooth', stroke: Color.GREEN_B, fill: Color.NONE });
s.play(leaf.morphTo({ kind: 'path', d: 'M0 0 C0.5 0.8 1.3 1.0 2 0.3 C1.3 -0.2 0.5 -0.3 0 0 Z' }), { duration: 1 });
```

## 5. Animating elements

Handle methods return actions for `s.play`:

- `animate({...})`: `position`, `rotation`, `scale`, `opacity`, `fill`, `stroke`,
  `strokeWidth`, `viewportOffset`, `strokeStart`, `strokeEnd`, `dashOffset`, and
  `progress` (named generator controls of `s.atoms`, merged per key).
- `moveTo(position)`, `rotateTo(angle, { shortest? })`, `scaleTo(s)`, `fadeIn()`,
  `fadeOut()`, `morphTo(geometry, { map? })`, `countTo(values)` (§6.3).
- `rotateTo(a, { shortest: true })` turns each Euler component by its equivalent
  change within [−π, π] (0.2 → 2π−0.2 turns 0.4 backwards); without it the literal
  difference animates, so full spins are possible.
- Construction parameters (radius, points, segment counts, callbacks…) are not
  `animate` properties: use `morphTo`, `s.deform`, reactive `s.bind`, or rebuild
  through an ordinary control.
- `s.remove(handle)` removes it (and descendants) at the cursor; a fade only
  hides. Removing a child detaches it from its group.

### 5.1 Thermal jitter

`thermal: { amplitude, rotation, frequency, seed }` (world units, radians ≤ π/4,
Hz ≤ 60, integer seed) adds a smooth, deterministic wobble computed from absolute
scene time on top of the animated pose: seeking shows the same jitter, it never
accumulates, and bounds/layout include its amplitude. Use small values (molecules
drifting in solution), not as a substitute for meaningful motion. Not animatable;
world space only. On instanced `s.atoms` every instance jitters independently.

### 5.2 Morphs

```js
s.play(shape.morphTo({ kind: 'rectangle', width: 2, height: 1 }), { duration: 1 });
```

- Circles, rectangles and single-contour closed paths morph into one another;
  open paths, lines and arrows morph into compatible open outlines (arrowheads
  are kept). Point matching aligns winding and starts; matching vertex counts
  keep corners; unchanged outlines stay exact.
- `d` paths with matching normalized segment structures interpolate control
  points; smooth-point paths with matching counts and closure interpolate their
  curves. Keep contour order, closure, segment types/counts, winding and start
  points consistent (quadratics and arcs become cubics, so equal SVG command
  counts are not enough). Incompatible compound paths crossfade.
- Meshes with equal vertex counts interpolate corresponding vertices; supply
  matching order/topology. Without authored normals lighting is recomputed;
  if either endpoint has normals they interpolate.
- Unchanged text keeps full opacity with interpolated font size; other
  incompatible pairs crossfade. Morph targets describe geometry only: animate
  position/scale/rotation/color with separate actions in the same `play`.
- Groups cannot morph (morph children individually); models and asset
  references cannot morph. A morph and a `countTo` cannot target the same
  element in one `play`. Generic line morphs may reverse endpoints; use
  `s.connect` when endpoints belong to objects.

## 6. LaTeX and text

`s.latex` uses bundled MathJax SVG glyphs with packages `base`, `ams`,
`newcommand` and `html` only. Fractions, scripts, Greek, matrices, `\mathbf`,
`\vec`, `\mathrm`, `\text` work; `\ce`, `\cancel`, `\si` and color commands do
not (write `\mathrm{H_2O}`; color with `fill` or named parts). `tex` ≤ 20,000
characters. `s.text` uses bundled vector glyphs: one line, no font choice, no
emoji; unsupported characters are rejected. Default world sizes: text 0.4,
LaTeX 0.6.

`glow: true | { color?, opacity?, radius? }` on text/LaTeX draws a soft feathered
halo (default `BLACK`, opacity 0.55, radius 0.6 font sizes) just behind the
glyphs, keeping white captions legible over busy or bright 3D imagery. The halo
does not count toward bounds, layout or overlap checks.

### 6.1 Named parts and morphs

```js scene
export default scene({ mode: '2d' }, s => {
  const eq = s.latex('equation', {
    tex: String.raw`\animpart{lhs}{x^2}\animpart{eq}{=}\animpart{rhs}{4}`, fontSize: 0.7,
  });
  s.play(eq.fadeIn(), { duration: 0.5 });
  s.wait(0.5);
  s.play(eq.morphTo({
    kind: 'latex', tex: String.raw`\animpart{lhs}{x}\animpart{eq}{=}\animpart{rhs}{\pm 2}`, fontSize: 0.7,
  }, { map: { lhs: 'lhs', eq: 'eq', rhs: 'rhs' } }), { duration: 1.5 });
  s.wait(1);
});
```

- `\animpart{name}{TeX}` names a part without changing layout. Names start with
  a letter, then letters/digits/`_`/`-`; unique per formula; no nesting.
- LaTeX morphs **require** `map` (one-to-one source→destination names, even for
  identical names). `map: {}` fades the whole formula. Unmapped source parts fade
  out, unmapped destination parts fade in; repeated symbols are never guessed.
  Mapped parts interpolate contours when compatible, otherwise move and
  crossfade. Split/merge mappings are unsupported; invalid TeX, unknown names or
  duplicate destinations reject the source.

### 6.2 Anchors

`anchor: 'v'` puts that part's center at the element origin (otherwise the
formula is centered). Use the same anchor in the morph target to keep that
symbol fixed while the rest changes.

### 6.3 Counting numbers

```js
const eq = s.latex('equation', {
  tex: String.raw`\animpart{v}{v} = \begin{bmatrix}\animnum{x}\\1\end{bmatrix}`,
  anchor: 'v', numbers: { x: 1.5 }, numberFormat: { decimals: 2, digits: 1 },
  position: [-2.3, 2], fontSize: 0.36,
});
s.play(eq.countTo({ x: 2.25 }), { duration: 2 });
```

`\animnum{name}` (name ≤ 32 chars) renders `numbers[name]` in a fixed-width slot
(sign column + `digits` integer digits (1–6, default 1) + `decimals` (0–4,
default 2)); values must fit. `countTo` interpolates with the play's ease and
seeks exactly. ≤ 100 slots per formula.

## 7. Layout and relationships

Choose the representation from meaning and later use; coincident coordinates do
not create attachment.

| Need | Use |
| --- | --- |
| Independent geometry (axis, mark) | `s.line`, `s.arrow`, `s.path`, `line3D`/`arrow3D` |
| Segment joining two objects (bond, edge) | line/arrow + `s.connect(segment, from, to)`: endpoints follow every frame; length may change |
| Label following an object's center | `s.attach(label, obj, { offset })`: position only (put it in the object's group to inherit rotation/scale) |
| Label beside an object; title in a safe corner | `s.nextTo(label, obj, 'up')`, `s.pin(title, 'upLeft')` |
| Rigid assembly | `s.group` + group `moveTo`/`rotateTo` (`scaleTo` changes distances) |
| Chain bending with fixed link lengths | nested groups with origins at joints; `rotateTo` joints (§8.1) |
| Change of shape | `morphTo` (no length/rigidity constraints) |
| Viewer dragging / spring return | `s.behavior` (§10) |
| Draggable handle that drives a parameter | drag `control` + `along` with reactive `s.bind` (§9.4) |

Prefer `connect` for semantic connections even when sources start still, and
animate the sources rather than the segment. Interpolating two endpoints does not
preserve length: rotate fixed-length vectors about their tail and chains about
joints. There is no fixed-distance solver or per-frame callback API.

### 7.1 Placement bindings

```js scene
export default scene({}, s => {
  const square = s.rectangle('square', { width: 2, height: 2, fill: Color.BLUE_E });
  const side = s.latex('side', { tex: 'a', fontSize: 0.5 });
  const area = s.latex('area', { tex: 'a^2', fontSize: 0.5 });
  s.nextTo(side, square, 'down');                 // below, centered, 0.25 apart
  s.nextTo(area, square, 'right', { buffer: 0.4 });
  const title = s.text('title', { text: 'Area of a square', space: 'screen', fontSize: 28 });
  s.pin(title, 'upLeft');
  s.play(square.scaleTo(1.5), { duration: 2 });   // labels keep their gaps
  s.keep(square);                                 // carried into the §8 example
});
```

- `s.nextTo(target, source, side = 'right', { buffer, offset })` = `s.attach(target,
  source, { side, buffer, offset })`: keeps the target's bounding box beside the
  source's box, centered on the other axis (Manim `next_to`), measured from painted
  bounds every frame (moves, morphs, scales, fades). Sides: `up down left right
  upLeft upRight downLeft downRight` (diagonals clear both edges). `buffer`
  default 0.25 world units (12 px for screen elements), ≥ 0. Boxes are measured in
  the XY plane including descendants and invisible elements; for 3D objects seen
  at an angle prefer `attach` with an offset.
- `s.pin(target, anchor, { margin })`: `space: 'screen'` elements in the main
  canvas only (not views). Anchors: the eight sides plus `center`. Aligns the box
  inside the safe area (middle 76% of height, clear of the 12% overlay bands) with
  `margin` px (default 24), on any aspect ratio.
- `s.attach(target, source, { offset, anchor })`: target position = source origin
  (or `anchor: 'midpoint'` of a line/arrow source) + world `offset` (pixels for
  screen elements). `side` cannot combine with `anchor`.
- `s.connect(line, from, to, { endpoints, offset })`: line/arrow targets only.
  Default: text/LaTeX endpoints use their visual box centers and trim the segment
  to the boxes with a small gap (tracking glyphs, anchors, numbers, morphs);
  other sources use origins. `'bounds'` selects that explicitly, `'center'` joins
  origins, `'surface'` clips at sphere/circle radii (scale/radius morphs
  included). Signed `offset` makes parallel strands. If there is no room for a
  readable segment (or arrowhead + shaft), or surfaces overlap, it hides until
  there is.
- Binding rules: the binding owns the target's position (pin also owns
  `viewportOffset`; connect owns the points), so do not also animate, drag or
  re-bind it. One binding per target; a bound target cannot have behaviors.
  Source and target must share view and coordinate space; cycles (including via
  parent transforms) are rejected; a missing source hides its dependents.
  Bindings apply for the target's whole lifetime in the scene regardless of where
  they are declared (declare them before the first `play`/`wait`). Headless
  evaluation resolves them.

### 7.2 Fading a composed object

`s.group(id, children, { isolated: true })` composites children into one layer,
then applies the group opacity once, so overlapping parts do not show through
each other while fading. Animate the group's opacity (fading children separately
is independent translucency). Isolation is static; nesting ≤ 16; an isolated
group uses one view and one space; it costs offscreen render work.

```js
const object = s.group('object', [shape, outline, label], { isolated: true });
s.play(object.fadeOut(), { duration: 1 });
```

## 8. Persistence and scene handoffs

Each scene has its own clock (position = `{ scene, time }`) but may inherit
state. `s.keep(handle)` makes an object (and descendants) durable: identity,
geometry, style and final authored transform carry into later scenes until
removed. In the incoming scene:

- `s.previous.get(id)` returns a carried object, attached at time 0 in its final
  state. Missing IDs are errors.
- `s.previous.exiting()` returns a temporary group of the previous scene's
  non-kept survivors, for exit animations. Without it they vanish at the
  boundary. It is valid even when empty or in the first scene; its members have
  a separate namespace (IDs may be reused) and expire at the next boundary.

<!-- example: continues -->
```js
export default scene({ mode: '2d', end: 'hold' }, s => {
  const leftovers = s.previous.exiting();          // the labels and title of §7.1
  const square = s.previous.get('square');         // kept with s.keep(square)
  s.play(leftovers.animate({ viewportOffset: [-1.5, 0] }), { duration: 0.5 });
  s.remove(leftovers);
  s.play(square.moveTo([-2, 0]), { duration: 0.8 });
  const caption = s.text('caption', { text: 'The same object, in another scene', position: [0, -2], fontSize: 0.35 });
  s.play(caption.fadeIn(), { duration: 0.4 });
  s.wait(1);
});
```

- The incoming scene owns all boundary animation; scenes never crossfade. Clear
  unrelated content before a new subject; keep an object only when its identity
  matters next.
- Keeping a group keeps its descendants. Keeping only a child bakes its departing
  ancestors' transforms into it; siblings are not kept.
- A morph keeps the object's ID. `castShadow: false` on a departing ancestor is
  inherited.
- Behaviors and bindings do not cross boundaries: re-declare `connect`, `attach`
  and behaviors on carried IDs (matching parameters avoid a snap at time 0).
- Opening a scene directly reconstructs its incoming state by evaluating earlier
  scenes with current controls (silently). An upstream edit that removes an
  object a later scene expects is reported as an error.
- Viewer orbit/pan is never baked into the outgoing state. Omitted `lighting`
  inherits the previous scene's lighting.

### 8.1 Example: a chain that folds in a later scene

Build the joint hierarchy at introduction: `residue-c` is offset from `joint-b`,
whose origin is placed at `residue-b`.

```js scene
export default scene({ mode: '2d', end: 'advance' }, s => {
  const length = 1.5;
  const a = s.circle('residue-a', { radius: 0.15 });
  const b = s.circle('residue-b', { radius: 0.15, position: [length, 0] });
  const c = s.circle('residue-c', { radius: 0.15, position: [length, 0] });
  const joint = s.group('joint-b', [c]);
  const ab = s.line('bond-ab', { strokeWidth: 0.04 });
  const bc = s.line('bond-bc', { strokeWidth: 0.04 });
  const chain = s.group('chain', [a, b, joint, ab, bc]);
  s.connect(ab, a, b, { endpoints: 'surface' });
  s.connect(bc, b, c, { endpoints: 'surface' });
  s.play(joint.moveTo([length, 0]), { duration: 0 }); // c is now at [2 * length, 0]
  s.keep(chain);
  s.wait(1);
});
```

The next scene reuses the objects, re-binds and rotates joints; both
center-to-center distances stay 1.5 throughout.

<!-- example: continues -->
```js
export default scene({ mode: '2d', end: 'hold' }, s => {
  const chain = s.previous.get('chain'), joint = s.previous.get('joint-b');
  const [a, b, c] = ['residue-a', 'residue-b', 'residue-c'].map(id => s.previous.get(id));
  s.connect(s.previous.get('bond-ab'), a, b, { endpoints: 'surface' });
  s.connect(s.previous.get('bond-bc'), b, c, { endpoints: 'surface' });
  s.play([chain.rotateTo(-Math.PI / 6), joint.rotateTo(Math.PI / 2)], { duration: 2 });
  s.keep(chain);
});
```

For longer chains nest downstream joints with fixed offsets and keep the joint
groups (keeping only residues loses the parents needed later). In 3D use
`line3D` bonds; projection can change apparent length. This is prescribed
motion, not collision or molecular dynamics.

## 9. Controls and reactive bindings

### 9.1 Ordinary controls

```js
const factor = s.slider('factor', { label: 'Stretch', default: 1, min: 0.5, max: 3, step: 0.1 });
const showGrid = s.toggle('grid', { label: 'Show grid', default: true });
const order = s.select('order', { label: 'Order', default: 'ascending', options: ['ascending', 'descending'] });
```

These return plain values during compilation. Changing a control re-runs the
builder and redraws the current scene at its current local time (also while
paused; time clamps if the scene got shorter). `label` defaults to the ID; slider
`step` defaults to 0.01. ≤ 100 controls per scene, ≤ 100 select options. Control
IDs are scene-scoped; edits keep values of surviving controls (sliders clamp to
new bounds, invalid selects fall back to the default). Use ordinary controls when
a value changes text, LaTeX numbers, path topology, counts, camera, animation
targets or timing.

Placement: every control accepts `position: [x, y]` (top-left corner in
fractions of the whole canvas, also inside views) and `width` (CSS px, default
220). Omitted position uses the automatic top-right panel. Leave room for the
widgets and the host's playback bar.

### 9.2 Reactive sliders and `s.bind`

```js
const size = s.slider('size', { reactive: true, default: 1, min: 0.5, max: 2 });
const ball = s.sphere('ball', { radius: 0.45 });
s.bind(ball, [size], value => ({ radius: 0.45 * value }));
```

- `reactive: true` returns a handle (using it as a number throws). `s.bind(target,
  dependencies, callback)` receives dependency values in order and returns
  absolute properties: `position`, `rotation`, `scale`, `opacity`, `fill`,
  `radius`, `points`, `strokeStart`, `strokeEnd`, `dashOffset`, `vertices`,
  `normals`, `material`, `texture`, `scalarColors`. It must return the same keys
  every time.
- Callbacks are pure and synchronous: use only arguments and immutable captured
  data; no counters, integration from the previous frame, random values or
  builder calls (scene-building APIs throw inside bindings; pure helpers such as
  `s.articulatedChainPose`, `s.peptidePose`, `s.molecularBackboneGeometry`,
  `s.dijkstra` and the nucleic helpers are allowed). Seeks can request any time.
- Several bindings may target one element if their properties are disjoint; a
  binding and a timeline animation cannot own the same property. ≤ 100
  dependencies per binding, ≤ 2,000 bindings. Each update has a fresh execution
  deadline. Ordinary and reactive styles may coexist; do not simplify an
  explanation to fit the reactive path.

### 9.3 Scene time and fixed-topology deformation

`s.time` is a dependency giving scene-local seconds clamped to `[0, duration]`
(readable only through a binding; works inside views). Use it for anything that
must be computed per frame:

```js
const amplitude = s.slider('amplitude', { reactive: true, default: 0.6, min: 0, max: 1.2 });
const wave = s.surface('wave', { fn: () => 0, xSegments: 24, ySegments: 24, fill: Color.TEAL });
s.deform(wave, [s.time, amplitude], ([x, y], index, t, a) =>
  [x, y, a * Math.sin(2 * x - t) * Math.cos(2 * y - t / 2)]);
s.wait(10);
```

- `s.deform(mesh, deps, (restPoint, index, ...values) => Vec3)` captures local rest
  vertices at declaration; returns must be finite, within ±1,000,000. Works on
  meshes, surfaces, solids and tubes (not asset references).
- `s.bind` returning `vertices` (and optional `normals`, or `null` to recompute)
  must keep the vertex count; triangle indices, order and winding never change.
  Vertex updates discard old normals unless the same patch supplies new ones;
  vertices own normals, so a separate binding cannot. Geometry bindings cannot
  coexist with a morph of the target. New holes, counts or connectivity need an
  ordinary control rebuild; nonfinite updates are rejected.
- `material`/`texture` returns are whole replacements (`null` removes); they are
  not `animate` properties.
- Slow callbacks lower frame rate. A failed time sample stops playback and
  reports a blocked player.

### 9.4 Dragging a handle to drive a slider

```js scene
export default scene({}, s => {
  const split = s.slider('split', { label: 'Split', reactive: true, default: 0.4, min: 0, max: 1, step: 0.01 });
  const left = s.line('left', { points: [[-3, 0], [0, 0]], stroke: Color.BLUE, strokeWidth: 0.08 });
  const right = s.line('right', { points: [[0, 0], [3, 0]], stroke: Color.YELLOW, strokeWidth: 0.08 });
  const handle = s.circle('handle', { radius: 0.18, fill: Color.WHITE });
  const label = s.latex('ratio', { tex: '\\tfrac{a}{a+b}', fontSize: 0.45 });
  s.attach(label, handle, { offset: [0, 0.6, 0] });
  s.behavior(handle, { type: 'drag', control: split, along: { from: [-3, 0], to: [3, 0] } });
  s.bind(left, [split], p => ({ points: [[-3, 0], [-3 + 6 * p, 0]] }));
  s.bind(right, [split], p => ({ points: [[-3 + 6 * p, 0], [3, 0]] }));
  s.wait(6);
});
```

Dragging projects the pointer onto `along.from → along.to`, maps it linearly to
the slider's `[min, max]` (clamped, snapped to `step`) and sets the slider, which
reruns its bindings. Two-way: the handle always sits at the slider value (overlay
slider, `setControl`, default). `control` is a reactive slider handle or ID
declared earlier; `along` (nonzero length, handle's coordinate space) is
required; no `plane`, `axis`, `bounds`, `path` or `spring`. The handle must be a
top-level element whose position is not animated or bound. Use a grabbable
hit-testable shape; arrow keys step a focused handle; works while paused.

## 10. Behaviors

Behaviors are serializable declarations applying for the target's lifetime in
the scene; live interaction never changes the authored timeline or handoffs.
Seek, reset, recompilation or scene change clears live state.

```js
s.behavior(atom, { type: 'drag', plane: 'screen' });
s.behavior(atom, { type: 'spring', stiffness: 65, damping: 9 });
s.behavior(handle, { type: 'drag', plane: 'xy', bounds: { min: [-3, -2, 0], max: [3, 2, 0] } });
s.behavior(plow, { type: 'drag', plane: 'xy',
  path: { points: [[-8, -8, 0], [8, -8, 0], [8, 8, 0], [-8, 8, 0]], closed: true } });
```

- `drag`: `plane: 'screen'` (default, camera-facing) | `'xy'` | `'xz'` | `'yz'`, or
  `axis: 'x' | 'y' | 'z'` (not both). Keeps the grab point; afterwards the object
  keeps its local offset from the authored timeline.
- `bounds: { min, max }` clamps the target **origin** (inset by the footprint
  yourself); needs a fixed world plane or an axis; min ≤ max per coordinate.
  `path: { points, closed? }`: fixed world plane, no axis, 2–256 points on that
  plane (≥ 3 closed; closing is implicit, omit a repeated endpoint), distinct
  adjacent points. Choose bounds **or** path. During a gesture only the current
  segment and its neighbor at a reached endpoint are eligible, so jumps cannot
  switch to a distant road; crossings follow segment order. Constraints apply
  only while held. Start the target on its plane/rail.
- `spring`: returns toward the authored position when not held; `stiffness`
  (65) and `damping` (9) in (0, 1000]. Runs while paused, stops when settled.
- `{ type: 'custom', name, options }` uses a host-registered implementation;
  unknown names reject the source. Options are JSON ≤ 16 KB.
- One behavior of each kind/name per target; parents run before children; later
  writes win.
- Hit testing: spheres, planar circles/rectangles, triangle meshes and models
  (nested transforms, billboards). A group behavior uses its descendants. Text,
  rods and path strokes are not pickable; elements below 0.01 opacity are
  ignored.

## 11. 3D

### 11.1 Meshes and shading

```js
s.mesh('facet', { vertices: [[-1, 0, 0], [1, 0, 0], [0, 1, 0.7]], triangles: [[0, 1, 2]],
  shading: 'flat', fill: Color.BLUE, stroke: Color.NONE });
```

`vertices` (local positions), `triangles` (zero-based index triples), `shading`:
omitted/`'unlit'`, `'flat'` (per-triangle normals) or `'smooth'` (area-weighted at
shared indices; duplicate positions with different indices keep hard edges).
`normals`: one finite nonzero local `Vec3` per vertex for smooth shading (ignored
by flat). Use consistent winding. Limits per mesh: 20,000 vertices/points and
20,000 triangles. Opaque bodies are safest where surfaces intersect: transparent
triangles are depth-sorted per triangle but intersections can still render
wrongly. A nonzero `stroke` on a mesh draws every triangle edge (wireframe).

### 11.2 Lighting and planar shadows

```js scene
export default scene({
  mode: '3d',
  lighting: {
    ambient: 1,
    directional: { direction: [-0.7, 1, 0.5], space: 'world', intensity: 1,
      shadow: { softness: 0.08, quality: 'medium', bias: 0.002, opacity: 0.75 } },
    receiver: { position: [0, -1, 0], size: [9, 7], fill: 'GREY_C' },
  },
}, s => {
  s.play(s.camera.to3D({ yaw: 0.5, pitch: -0.55 }), { duration: 0 });
  s.sphere('ball', { radius: 1, fill: 'GOLD', material: { metalness: 0.6 } });
  s.box('noncaster', { position: [2, 0, 0], castShadow: false, fill: 'BLUE' });
  s.wait(1);
});
```

- Omitted lighting in a first scene (or `{}`) is the default studio look; across
  a handoff omitted lighting inherits; `'studio'` resets and removes the receiver.
  A supplied object replaces the whole configuration. Lighting is constant within
  a scene (not animatable or bindable; rebuild with an ordinary control).
- `ambient`, `directional.intensity`: 0–4, default 1. Shading ≈ `0.32·ambient +
  0.68·intensity·max(n·l, 0)`; emission is independent.
- `directional.direction`: nonzero vector **toward** the light, default
  `[-0.4, 0.65, 1]`; `space: 'camera'` (default; right, up, toward viewer) or
  `'world'`.
- `receiver`: finite opaque horizontal XZ plane; `position` default `[0,-1,0]`;
  `size: [widthX, depthZ]` each in (0, 10000]; `fill` opaque token (default
  `GREY_D`). Decorative: not pickable, not transformable.
- `directional.shadow` (needs a receiver): `softness` 0–0.25 rad (default 0.04);
  `quality` `'low'|'medium'|'high'` = 1/7/13 samples (default medium; softness 0
  uses 1); `bias` 0–0.05 world units (default 0.002; too much detaches contacts);
  `opacity` 0–1 (default 0.35).
- Casters: opaque world-space mesh, sphere and model fills (including generated
  solids, morphed/deformed triangles). Not: strokes, text, billboards, screen
  objects, viewport-offset geometry, translucent fills, alpha-masked model parts,
  members of translucent isolated groups, anything fading below alpha 1.
  `castShadow: false` on an element or group disables casting.
- Planar projected shadows only: no self-shadowing, object-to-object shadows,
  arbitrary receivers, point/spot lights or environment maps. Light at or below
  the receiver horizon casts nothing. Shadows cost up to 13 projections per view;
  use medium quality and modest caster counts. An oversized frame reports a
  recoverable error: reduce mesh density, shadow quality or views.

### 11.3 Procedural textures and materials

Spheres and meshes (all surface/solid/tube helpers) accept `texture` and
`material`, evaluated per fragment (no UVs or images needed).

```js scene
export default scene({ mode: '3d', orbit: true }, s => {
  const roughness = s.slider('roughness', { label: 'Roughness', default: 0.25, min: 0.05, max: 1 });
  s.sphere('gold', { radius: 1, position: [-1.6, 0, 0], fill: Color.GOLD, material: { metalness: 1, roughness } });
  s.box('marble', {
    position: [1.6, 0, 0], fill: Color.BLUE_A,
    texture: { pattern: 'marble', color: Color.BLUE_E, scale: [2, 3, 2], offset: [0.25, 0.25, 0.25], seed: 17, bumpStrength: 0.08 },
    material: { roughness, specular: 0.6 },
  });
  s.wait(1);
});
```

`texture` (`ProceduralTexture`):

| Field | Meaning |
| --- | --- |
| `pattern` (required) | `'checker'` (3D cells), `'stripes'` (across local X), `'noise'` (3-scale value noise), `'marble'` (noisy X bands), `'wood'` (rings around local Y) |
| `color` (required) | secondary `ColorValue`; `fill` is the primary |
| `scale` | positive number or Vec3, each ≤ 1000, default 1; cells/bands are `1/scale` wide |
| `offset` | Vec3 within ±1,000,000, default `[0,0,0]`; pattern coords = `localPosition * scale + offset` (use a fractional offset to avoid a boundary on a flat face) |
| `seed` | integer 0–65535, default 0 (noise/marble/wood only) |
| `bumpStrength` | −1–1 local units, default 0; lighting-only relief (start 0.02–0.15); needs lit shading |

`material` (`Material`); omitted keeps simple shading, `{}` enables defaults:

| Field | Range, default |
| --- | --- |
| `metalness` | 0–1, 0 (use 1 with `GOLD`, a brown, or `GREY_A`) |
| `roughness` | 0.05–1, 0.45 |
| `specular` | 0–1, 0.5 (nonmetals) |
| `emissive` | `ColorValue`, none (adds color; no halo, lights nothing else) |
| `emissiveIntensity` | 0–4, 1 |

Patterns follow element/group transforms (local XYZ, not UVs). Raw meshes need
`shading: 'flat'|'smooth'` for material lighting; unlit meshes still show texture
and emission. Translucent texture colors switch the whole mesh to sorted
transparency. Textures/materials affect fills only. Mesh/sphere morphs switch
settings at the start (no interpolation). No environment maps, image normal
maps, displacement, video textures or bloom.

### 11.4 Round strokes, `line3D`, `arrow3D`

`line3D`/`arrow3D` draw lit cylinders with capped ends and cone arrowheads that
stay visible while orbiting; `strokeWidth` is the diameter in world units.
`strokeProfile: 'round'` gives the same on world-space lines, arrows and paths
(static; world space only; sharp bends can self-overlap).

```js
s.line3D('bond', { points: [[0, 0, 0], [1.4, 0.5, 0.8]], stroke: Color.WHITE, strokeWidth: 0.08 });
s.arrow3D('axis-z', { points: [[0, 0, -2], [0, 0, 2]], stroke: Color.RED, strokeWidth: 0.035 });
```

### 11.5 Function and parametric surfaces

- `s.surface(id, { fn: (x, y) => z, xRange, yRange, xSegments, ySegments, shading,
  scalar, ...style })`: graph z = f(x, y) in local XYZ; ranges default `[-2, 2]`,
  segments 32.
- `s.parametricSurface(id, { fn: (u, v) => [x, y, z], uRange, vRange, uSegments,
  vSegments, closedU, closedV, shading, scalar, ...style })`: ranges default
  `[0, 1]`, segments 32, closure `false`. A closed axis joins the seam (no caps,
  no duplicate endpoint); set it only for periodic maps.
- Both default to smooth shading and no stroke (a stroke draws every triangle
  edge, which is costly on dense grids). Callbacks run at compile time,
  synchronous and deterministic. `NaN`/`Infinity` omits the sample and adjacent
  cells (a hole); wrong types or throws are errors. Holes/poles change topology,
  so sampled surfaces are not automatically morph-compatible.
- Limits: ranges strictly increasing within ±1,000,000; segments integers 1–20,000
  (≥ 3 on a closed axis); ≤ 20,000 vertices and 20,000 triangles per surface,
  checked before sampling (open grid = `(u+1)(v+1)` vertices, `2uv` triangles;
  default 1,089 / 2,048). An ordinary slider resamples on change; use `s.deform`
  for per-frame shape change.

```js
const flower = s.parametricSurface('flower', {
  uRange: [0, 2 * Math.PI], vRange: [0.08, 1], uSegments: 64, vSegments: 24, closedU: true,
  fn: (u, v) => { const r = v * (1 + 0.28 * Math.cos(5 * u)); return [r * Math.cos(u), 0.7 * v * v, r * Math.sin(u)]; },
  fill: Color.PURPLE,
});
const stem = s.tube('stem', { points: [[0, -1.6, 0], [0.12, -0.8, 0], [0, 0, 0]], radius: 0.06, fill: Color.GREEN });
s.group('plant', [flower, stem]);
```

### 11.6 Solids and tubes

All accept style/transform props and `shading` (default smooth, `box` flat),
default no stroke, centered at the local origin:

| Helper | Props (defaults) |
| --- | --- |
| `s.box` | `width`, `height`, `depth` (1) along X/Y/Z; hard edges |
| `s.cylinder` | `radius` 1, `height` 2, `radialSegments` 32, `capped` true; axis Y |
| `s.cone` | same; base at −height/2, tip at +height/2; `capped` closes the base |
| `s.torus` | `radius` 1 (to tube center), `tubeRadius` 0.25 (< radius), `radialSegments` 32, `tubularSegments` 12; ring in XZ |
| `s.tube` | `points` (required Vec3 centerline), `radius` 0.1, `radialSegments` 12, `capped` true, `closed` false |

Tubes sweep constant-radius rings along the polyline (no spline: sample smooth
centerlines yourself), removing consecutive duplicates (1e-10); ≥ 2 points
open, ≥ 3 closed; U-turns are rejected; no self-intersection repair. Limits:
dimensions in (0, 1,000,000]; coordinates within ±1,000,000; segment counts
3–20,000; ≤ 20,000 tube points; 20,000 vertices/triangles per mesh including caps
(open tube: `n·r` vertices, `2(n−1)r` triangles, caps `2(r+1)` / `2r`).

### 11.7 Sections, outlines, scalar colors, label depth

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  s.surface('height', { fn: (x, y) => Math.sin(x) * Math.cos(y), xSegments: 16, ySegments: 16,
    fill: Color.WHITE, scalar: { fn: (x, y, z) => z, domain: [-1, 1], colors: [Color.BLUE, Color.WHITE, Color.RED] },
    clipPlanes: [{ normal: [1, 0, 0], offset: 0.8, section: { color: Color.YELLOW, width: 0.03 } }] });
  s.box('cutaway', { position: [3, 0, 0], fill: 'BLUE',
    clipPlanes: [{ normal: [1, 0, 0], offset: 0.2, section: { color: 'YELLOW', width: 0.03, cap: 'GOLD' } }],
    outline: { color: 'WHITE', width: 0.025, creaseAngle: Math.PI / 6, silhouette: true } });
  s.text('cut-label', { text: 'Section', position: [0.8, 0, 1.1], billboard: true, labelOcclusion: 'overlay', fontSize: 0.28, fill: Color.YELLOW });
  s.play(s.camera.to3D({ yaw: 0.35, pitch: 0.65, height: 7 }), { duration: 1 });
  s.wait(1);
});
```

- `clipPlanes` (meshes, surfaces, solids, spheres; ≤ 4): `{ normal, offset,
  section? }` keeps **dot(normal, localPosition) ≤ offset** in object-local space
  (moves with the object; `[2,0,0]`, offset 1 keeps x ≤ 0.5). `section: { color,
  width (default 0.025, > 0), cap? }` draws the actual intersection as round
  unlit strokes; `cap` (palette color) fills closed, nonbranching loops of closed
  manifold meshes (open surfaces get no guaranteed cap). Planes apply in order;
  requested caps take part in later cuts. In mesh/sphere morphs, equal-length
  plane lists with identical normals interpolate offsets; otherwise the target
  switches in. Move a cut while paused with an ordinary slider.
- `outline` (meshes, spheres): boundary edges, creases above `creaseAngle`
  (0–π, default π/6; π disables) and silhouettes (`silhouette`, default true);
  `width` default 0.025. Depth-tested round strokes that scale with the object;
  needs consistent winding. Ordinary `stroke` is the wireframe.
- `scalarColors: { values, domain, colors }` (raw meshes): one finite value
  (|v| ≤ 1e6) per vertex, increasing `domain`, 2–16 opaque named tokens (no
  `none`/alpha). Surfaces use `scalar: { fn(x, y, z), domain, colors }` on sampled
  local positions. Values clamp, map linearly between evenly spaced stops and
  interpolate across triangles (no interior bands: refine where the field
  changes fast). Replaces fill RGB, keeps alpha/lighting. No automatic legend.
- `labelOcclusion` (text/LaTeX): omitted renders on top of 3D geometry without
  depth testing when `camera.perspective > 0` (and depth-tested in 2D); `'depth'`
  opts into per-glyph 3D depth testing, `'overlay'` projects over world geometry
  with viewport-fit shifting, `'hide'` hides when the anchor is behind an opaque
  fill in the same view, `'fade'` dims occluded labels to 20%. Screen-space
  labels ignore it. There is no automatic label collision avoidance.

### 11.8 Camera, orbit and 2D↔3D

```js scene
export default scene({ mode: '3d', orbit: true }, s => {
  const point = s.sphere('point', { radius: 0.2, fill: Color.YELLOW });
  s.play([point.moveTo([1, 0, 1.5]), s.camera.to3D({ yaw: 0.7, pitch: 0.4, distance: 12, height: 8 })], { duration: 1.5 });
  s.wait(2);
  s.play(s.camera.to2D(), { duration: 1 });
});
```

- Camera properties: `yaw`, `pitch`, `target` (Vec3), `height` (> 0, visible
  world height), `distance` (> 0), `perspective` (0 orthographic … 1),
  `focus`. Defaults: 2D yaw 0, pitch 0, perspective 0; 3D yaw 0.55, pitch 0.35,
  perspective 1; both target `[0,0,0]`, height 8, distance 12.
- `s.camera.to3D(props?)` = perspective 1, yaw 0.55, pitch 0.35 plus `props`;
  `s.camera.to2D(props?)` = perspective 0, yaw 0, pitch 0; `s.camera.animate(props)`
  for arbitrary moves. The first scene's `mode` sets the initial camera; later
  scenes inherit the previous camera (declaring `'3d'` does not snap it). Changing
  the camera never extrudes 2D drawings or invents depth.
- `focus: { distance (0.01–1e6, along camera forward), aperture (0–1000; 0 =
  pinhole), samples 8|16|32 (default 16, fixed during an animation) }`. Animate
  complete focus values; WebGL needs a float-color extension.
- Orbit (`orbit: true`, 3D cameras only): drag rotates around world-up and tilts
  (stops short of the poles). Disabled while an authored camera animation plays;
  viewer rotation stays as an offset and blends into authored yaw/pitch moves so
  the authored pose is reached exactly. Never rely on viewer orbit to show the
  essential operation. Scrolling does not zoom.
- `s.camera.path(keys, { fromCurrent? })` returns one camera action through a
  smooth spline: each key may set `target`, `yaw`, `pitch`, `distance`, `height`,
  `perspective` (omitted fields repeat the previous key) and an optional time
  fraction `at`. It starts from the current camera unless `fromCurrent: false`,
  ends exactly on the last key, follows `play`'s ease and interpolates `distance`
  and `height` in log space, so zooms across scales feel constant-speed:
  `s.play(s.camera.path([{ yaw: 1.2, distance: 5 }, { yaw: 2, distance: 60, target: [0, 3, 0] }]), { duration: 8 });`
- `s.camera.follow(handles, { margin = 0.15, aspect = 16/9 })` returns a main-camera
  action that blends (over its play) into auto-framing: every frame the camera
  target and height fit the union of those elements' world bounds plus `margin`
  (fraction per side) at `aspect`, from the current yaw/pitch, so moving and
  bound elements stay framed. It lasts until the next main-camera action, which
  blends out of the live fit; play it alongside the motion it frames:
  `s.play([s.camera.follow([mass, spring]), mass.moveTo([4, 0])], { duration: 3 });`
  (Molecular stages frame with `st.camera.focus`.)
- Rendering has depth testing and 4× MSAA. Circles and text are planar unless
  billboarded.

### 11.9 Independent view regions

```js scene
export default scene({}, s => {
  let leftCamera, rightCamera;
  s.view('left', { rect: [0, 0.15, 0.5, 0.7] }, v => {
    v.sphere('left-ball', { position: [1, 0, 0], fill: Color.BLUE });
    leftCamera = v.camera;
  });
  s.view('right', { rect: [0.5, 0.15, 0.5, 0.7], camera: { yaw: -0.5, height: 5 } }, v => {
    v.sphere('right-ball', { position: [1, 0, 0], fill: Color.RED });
    rightCamera = v.camera;
  });
  s.wait(1);
  s.play([leftCamera.animate({ yaw: 1.2 }), rightCamera.animate({ yaw: -1.2 })], { duration: 2 });
  s.wait(1);
});
```

- `s.view(id, { rect, camera?, orbit?, orbitHitTest? }, builder)`: `rect` is
  `[left, top, width, height]` in canvas fractions and must fit. Default camera is
  3D (yaw 0.55, pitch 0.35), `orbit` default true. ≤ 32 views; no nesting;
  synchronous builders.
- Views share the scene clock, controls and ID namespace. `v.play` advances the
  same cursor; create all views before scheduling simultaneous camera moves.
  Objects made with `v` (even later) belong to that view; objects made with `s`
  stay in the main scene. Groups and bindings cannot span views; keep labels in
  the same view (`v.attach`, `v.nextTo`).
- Regions clip their geometry, have their own depth buffer, render transparently
  over the scene in declaration order (last gets input), no border. Screen space
  inside a view is centered on the region; main-scene screen labels draw above
  all regions.
- `orbitHitTest: 'geometry'` (with orbit) starts rotation only on pickable
  geometry (models use primitive boxes); keep explanatory text outside model
  views. Kept objects keep their view; redeclaring a view ID may change its rect,
  camera and orbit.

## 12. Domain helpers

These `s` methods build ordinary elements with stable IDs (prefixed by the
helper ID); they choose no layout or schedule for you.

| API | Contract |
| --- | --- |
| `s.plane(id, { xRange, yRange, origin?, scale?, step?, grid?, axes?, ticks? })` | Coordinate plane; `origin` world position of data (0,0) (default `[0,0]`), `scale` number or Vec2 (default 1), grid `step` 1, ≤ 512 grid lines; `grid`/`axes`/`ticks` take `false` or `{fill, stroke, strokeWidth, opacity}` |
| plane members | `toWorld(p)`, `path(id, points, style & {closed})`, `vector(id, end, style)`, `components(id, end, {x, y})` (x from origin, y from its end), `curve(id, t => [x, y], range, samples?, style)`, `label(id, tex, point, offset?, style & {fontSize})` (upright), `map(deps, (point, ...values) => Vec2)` once, from original coordinates; `grid`/`axes`/`ticks` handle arrays |
| `s.graph(id, data, options?)` | `data = { directed?, nodes: [{id, position, label?}], edges: [{id, from, to, weight}] }`; options `radius` (0.25), `nodeStyle`, `edgeStyle`, `fontSize` (0.24), `weightOffset`, `costOffset`, `costFormat {decimals 0–4, digits 1–6}`; returns `nodes`, `edges`, `labels`, `weights`, `costs` maps, `states`, `state(node, state, style?)` (records a semantic state, returns the style animation; no automatic palette; `states` is authored, not the displayed frame) |
| `s.dijkstra(data, source)` | Immutable `{ distances, predecessors, events }`; events `pop`/`relax` (`accepted`)/`stale`/`frontier` with frontier snapshots. Nonnegative weights; ≤ 256 nodes, 2,048 edges; no self-loops or parallel/opposite overlapping edges |
| `s.collection(id, items, options?)` | Items `{id, value, handle?}` (≤ 256); options `origin`, `width` 1, `height` 1, `gap` 0.2, `orientation`, `style`, `fontSize` 0.3; `swap(a, b, {start, duration, clearance?})`, `reorder(fullOrder, {...})` on absolute times through separated lanes; `items`, `slots` (final arrangement) |
| `s.compactQueue(id, items, options?)` | Fixed pool (≤ 256 records/transitions), default vertical, `width` 1.2, `height` 0.65, `gap` 0.14, `initialOrder`; `insert(id, index, t)`, `remove(id, t)`, `transition(order, t)` with `t = {start, duration, entryOffset?, exitOffset?}`; survivors keep relative order; no sorting |
| `s.validateGroup(children, newIds?)` | Read-only preflight of distinct unparented same-view handles and planned IDs/budget; reserves nothing |
| `s.sampledState({ times, values, projection })` | Copied samples; `at(t)` → `{values, position}` or null outside the domain or across a `null` gap; `prefix(segment, t)` fixed-count trail; `segments` runs. 1–64 components, ≤ 20,000 samples and component slots; 3×N projection |
| `s.simulate({ initial, derivative, duration, dt? })` | Physics without a closed form: integrates dy/dt = `derivative(t, y)` with fixed-step RK4 from t = 0 at build time (dt default min(1/240, duration/100)); returns `{ at(t) → state, value(t, i), duration, dt, steps }`, cubic-Hermite interpolated and seekable — sample it inside `s.bind`. 1–256 components, ≤ 300,000 stored values, finite values only. Derive every dependent visual (bodies, springs, vectors, traces, energy readouts) from the same trajectory |

```js
// Planet on a Kepler orbit (GM = 1): position, velocity arrow and trail all read one baked trajectory.
const orbit = s.simulate({ initial: [2, 0, 0, 0.8], duration: 12,
  derivative: (t, [x, y, vx, vy]) => { const r3 = Math.hypot(x, y) ** 3; return [vx, vy, -x / r3, -y / r3]; } });
const planet = s.circle('planet', { radius: 0.12, fill: Color.BLUE });
const velocity = s.arrow('velocity', { points: [[2, 0], [2, 0.8]], stroke: Color.YELLOW });
const trail = s.path('trail', { points: Array.from({ length: 60 }, () => [2, 0]), stroke: { color: Color.BLUE, opacity: 0.5 } });
s.bind(planet, [s.time], t => { const [x, y] = orbit.at(t); return { position: [x, y, 0] }; });
s.bind(velocity, [s.time], t => { const [x, y, vx, vy] = orbit.at(t); return { points: [[x, y], [x + vx, y + vy]] }; });
s.bind(trail, [s.time], t => ({ points: Array.from({ length: 60 }, (_, i) => orbit.at(Math.max(0, t - 3 + 3 * i / 59)).slice(0, 2)) }));
s.wait(12);
```

Helper schedules (`swap`, `reorder`, queue operations) use absolute times and do
not advance the cursor: cover their end with `s.wait`/plays. The helpers own
wrapper positions/opacity (do not also animate or bind them); animate custom
child content for emphasis. Custom `handle` content must be unparented, from the
same scene/view, authored around its local origin and fit `width`/`height`.

```js scene
export default scene({}, s => {
  const p = s.plane('p', { xRange: [-3, 3], yRange: [-2, 2] });
  p.vector('v', [1, 1], { stroke: Color.YELLOW });
  p.map([s.time], (point, t) => [point[0] + Math.min(t / 2, 1) * point[1], point[1]]);
  s.wait(3);
});
```

`toWorld` converts original data coordinates (it ignores a later `map`); use
plane members when they must follow the map. Sample nonlinear-map paths densely:
a two-point line stays straight. `p.curve` needs finite points; split at
discontinuities.

### 12.1 Recipes

Start from the operation the viewer must understand. Keep the same objects,
origins and color roles while it unfolds: visible setup, meaningful
intermediate states, then a reading hold.

<!-- family: analytical-canvas spatial-geometry -->
#### Coordinate maps, basis vectors, and algebra

For "show what this matrix does": a quiet unchanged plane for comparison, basis
arrows, a test vector and a shape whose invariant matters, all mapped together.

```js scene
export default scene({ mode: '2d', end: 'hold' }, s => {
  const opts = { xRange: [-2, 4], yRange: [-2, 2], origin: [-1, 0], ticks: false };
  const rest = s.plane('rest', { ...opts, grid: { stroke: Color.GREY, opacity: .18 } });
  rest.path('square', [[0, 0], [1, 0], [1, 1], [0, 1]], { closed: true, stroke: Color.GREY, opacity: .5 });
  rest.vector('v', [2, 1], { stroke: Color.GREY, opacity: .4 });
  const p = s.plane('mapped', { ...opts, axes: false, grid: { stroke: Color.BLUE, opacity: .2 } });
  p.path('square', [[0, 0], [1, 0], [1, 1], [0, 1]], { closed: true, fill: { color: Color.BLUE, opacity: .12 }, stroke: Color.BLUE });
  p.vector('e1', [1, 0], { stroke: Color.TEAL });
  p.vector('e2', [0, 1], { stroke: Color.YELLOW });
  p.vector('v', [2, 1], { stroke: Color.WHITE });
  p.components('v-parts', [2, 1], { x: { stroke: Color.TEAL }, y: { stroke: Color.YELLOW } });
  p.label('e1-label', 'e_1', [1, 0], [0, -.3], { fill: Color.TEAL });
  p.label('e2-label', 'e_2', [0, 1], [-.3, .2], { fill: Color.YELLOW });
  p.map([s.time], ([x, y], t) => { const u = Math.max(0, Math.min(1, (t - .7) / 2)); return [x + u * u * (3 - 2 * u) * y, y]; });
  s.wait(3.7);
});
```

For matrix multiplication, stage column copies before row arithmetic (scale one
copy, move the other tip-to-tail, reveal the sum) and rearrange named
`\animpart` parts with an explicit map; the engine infers no algebra. Use
`\animnum` only for genuinely varying numbers, and one font scale throughout.
<!-- /family -->

<!-- family: analytical-canvas -->
#### Function plots and a visible residual

For "show how a parameter changes a prediction": quiet plane, sampled curve,
one observation and a segment measuring the difference, all driven by one
function of time.

```js scene
export default scene({ end: 'hold' }, s => {
  const p = s.plane('plot', { xRange: [0, 4], yRange: [0, 1.2], origin: [-4, -2], scale: [2, 3], ticks: false,
    grid: { stroke: Color.GREY, opacity: .16 } });
  const weight = t => .6 + .8 * Math.max(0, Math.min(1, (t - 1) / 2));
  const predict = (x, t) => 1 / (1 + Math.exp(-(weight(t) * x - 2)));
  const points = t => Array.from({ length: 65 }, (_, i) => p.toWorld([4 * i / 64, predict(4 * i / 64, t)]));
  p.curve('initial', x => [x, predict(x, 0)], [0, 4], 65, { stroke: Color.GREY, opacity: .3 });
  const curve = s.path('prediction-curve', { points: points(0), stroke: Color.BLUE });
  s.bind(curve, [s.time], t => ({ points: points(t) }));
  s.circle('observed', { position: p.toWorld([2, 1]), radius: .07, fill: Color.TEAL });
  const marker = s.circle('predicted', { radius: .07, fill: Color.YELLOW });
  const residual = s.line('residual', { points: [p.toWorld([2, predict(2, 0)]), p.toWorld([2, 1])], stroke: Color.WHITE });
  s.bind(marker, [s.time], t => ({ position: p.toWorld([2, predict(2, t)]) }));
  s.bind(residual, [s.time], t => ({ points: [p.toWorld([2, predict(2, t)]), p.toWorld([2, 1])] }));
  p.label('observed-label', 'y=1', [2, 1], [.4, .2], { fill: Color.TEAL });
  const label = s.latex('weight', { tex: 'w=\\animnum{w}', numbers: { w: .6 }, numberFormat: { digits: 1, decimals: 1 },
    position: [-2, 2], fill: Color.YELLOW });
  s.wait(1);
  s.play(label.countTo({ w: 1.4 }), { duration: 2, ease: 'linear' });
  s.wait(1);
});
```

Do not interpolate a derived quantity (e.g. squared error) independently of the
parameter; compute it from the same function or reveal it at the hold. Keep
retained point counts fixed. Call an authored sweep an illustration unless real
optimization steps were supplied.
<!-- /family -->

<!-- family: discrete-computation -->
#### Graph traversal and compact frontiers

For "explain Dijkstra's next choice": authored positions plus a queue of
candidate routes. Trace order is algorithm time; your plays set presentation
time.

```js scene
export default scene({ end: 'hold' }, s => {
  const data = { directed: true, nodes: [{ id: 'A', position: [-2, 1] }, { id: 'B', position: [0, 1] }, { id: 'C', position: [0, -1] }],
    edges: [{ id: 'AB', from: 'A', to: 'B', weight: 1 }, { id: 'AC', from: 'A', to: 'C', weight: 5 }, { id: 'BC', from: 'B', to: 'C', weight: 1 }] };
  const trace = s.dijkstra(data, 'A');
  const graph = s.graph('search', data, { costFormat: { digits: 1, decimals: 0 } });
  const queue = s.compactQueue('frontier', [{ id: 'via-A-B', value: 'B: 1' }, { id: 'direct-C', value: 'C: 5' },
    { id: 'via-B-C', value: 'C: ' + trace.distances.C }], { origin: [3, 1.5], initialOrder: ['via-A-B', 'direct-C'], width: 1.7 });
  s.play(graph.state('A', 'settled', { fill: Color.TEAL }), { duration: .4 });
  s.play(graph.state('B', 'active', { fill: Color.YELLOW }), { duration: .4 });
  queue.remove('via-A-B', { start: .8, duration: .6 });
  s.wait(.6);
  const accepted = trace.events.find(e => e.type === 'relax' && e.edge === 'BC' && e.accepted);
  s.play(graph.edges.get('BC').animate({ stroke: Color.YELLOW }), { duration: .4 });
  s.play([graph.costs.get('C').fadeIn(), graph.costs.get('C').countTo({ cost: accepted.cost })], { duration: 0 });
  queue.insert('via-B-C', 0, { start: 1.8, duration: .6 });
  s.wait(.6);
  s.play(graph.state('C', 'frontier', { fill: Color.BLUE }), { duration: .4 });
  s.wait(1);
});
```

Keep one stable record ID per candidate route (`direct-C` and `via-B-C` are
different identities); later pop the cheaper one and discard the obsolete entry
as `stale`. Read decisions from `pop`/`relax`/`stale`/`frontier` events, not from
colors. Set costs with zero-duration `countTo` at decision boundaries (a smooth
count shows values the algorithm never held). Edge weights are immutable; for
arbitrary permutations use a collection.
<!-- /family -->

<!-- family: discrete-computation statistical-ensembles -->
#### Stable identity in collections

For sorting, row operations or repeated equal values, separate identity from
value: expose the chosen items, separate their lanes, move, settle, hold.

```js scene
export default scene({ end: 'hold' }, s => {
  const left = s.group('red-content', [s.circle('red-dot', { radius: .18, fill: Color.RED }),
    s.text('red-value', { text: '7', position: [.45, 0], fontSize: .3 })]);
  const right = s.group('blue-content', [s.circle('blue-dot', { radius: .18, fill: Color.BLUE }),
    s.text('blue-value', { text: '7', position: [.45, 0], fontSize: .3 })]);
  const row = s.collection('row', [{ id: 'first-seven', value: 7, handle: left }, { id: 'second-seven', value: 7, handle: right }],
    { origin: [-1, 0], width: 1.3, height: .6, gap: .7 });
  row.swap('first-seven', 'second-seven', { start: .7, duration: 1.6, clearance: .3 });
  s.wait(3.3);
});
```

`reorder` must list every existing ID exactly once (it is not insertion).
<!-- /family -->

<!-- family: statistical-ensembles spatial-geometry -->
#### Scientific traces and projected state

For "turn measurements into a state trajectory": aligned traces, a shared time
cursor, an explicit 3×N projection, and consistent component colors.

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  const data = s.sampledState({ times: [0, 1, 2, 3, 4], values: [[0, 0], [1, .4], null, [1, 1], [2, .5]],
    projection: [[1, 0], [0, 1], [.4, -.3]] });
  data.segments.forEach((run, i) => {
    const trail = s.path('run-' + i, { points: data.prefix(i, 0), stroke: Color.BLUE, strokeWidth: .03 });
    s.bind(trail, [s.time], t => ({ points: data.prefix(i, t), opacity: t >= run.start ? 1 : 0 }));
  });
  const marker = s.sphere('state', { radius: .09, fill: Color.YELLOW });
  s.bind(marker, [s.time], t => { const value = data.at(t); return { position: value ? value.position : [0, 0, 0], opacity: value ? 1 : 0 }; });
  s.play(s.camera.to3D({ yaw: .35, pitch: .3, target: [1, .5, 0], height: 4 }), { duration: .5 });
  s.wait(3.5);
});
```

Preserve missing intervals in trace and marker. For event-to-rate explanations
declare kernel, bandwidth and units; show each kernel, then the sum, then sample
rates into the state vector. Numeric entries: `countTo` with `ease: 'linear'` at
the sample knots (bindings cannot update `\animnum`). A projection is not a
recovered manifold; select/resample large data on the host.
<!-- /family -->

<!-- family: spatial-geometry -->
#### Surfaces, fields, and informative views

Choose whether height, scalar color or arrows carry the quantity; supply domain,
resolution, units and scalar range. Vector fields are bounded grids of `arrow3D`
from explicit samples (no integrator); normalize lengths only if a legend says so.
Show the shape before moving the camera; move only enough to answer a depth or
occlusion question, then hold. A second view is another representation to
synchronize, not a mirror. `s.deform` moves vertices but does not recompute a
scalar field. Use world-space light when orientation relative to the light
matters. A focus pull must reveal a depth relation, never hide the construction.
Do not claim physical evolution without supplied equations or samples.
<!-- /family -->

#### Persistent objects, controls, and timing discipline

Keep only what the next step uses (`s.keep` → `s.previous.get`). Ordinary
controls for topology, labels, branching, sampling or asset choice; reactive
sliders + `s.bind` for supported properties; `s.deform` only with fixed topology;
transforms for rigid parts.

```js scene
export default scene({ end: 'hold' }, s => {
  const height = s.slider('height', { reactive: true, default: 1, min: .3, max: 2 });
  const dot = s.circle('moving-point', { radius: .09, fill: Color.YELLOW });
  const guide = s.line('guide', { points: [[-2, 0], [2, 0]], stroke: Color.GREY });
  s.bind(dot, [s.time, height], (t, h) => ({ position: [-2 + 4 * Math.min(t / 2, 1), h] }));
  s.bind(guide, [height], h => ({ points: [[-2, h], [2, h]] }));
  s.keep(dot);
  s.wait(3);
});
```

Express callbacks as functions of absolute time and inputs. Let one mechanism
own a property per interval. Build the timeline from meaningful stages and
holds; never compress it to meet a render budget.


## 13. Assets: images and models

Scene code cannot download or decode files; it references host-registered
assets by ID. Prefer editable procedural geometry; use assets for substantial
immutable geometry/pixels, keep them quieter than the explanatory object, and
use only asset IDs, bounds and part IDs supplied to you.

- `s.image(id, { asset, width?, height?, alphaMode?, filter?, wrap?, tint?, ...style })`:
  unlit image card; one dimension preserves aspect ratio; untinted source colors
  unless `tint` (palette multiply). `alphaMode` `'opaque'|'blend'`, `filter`
  `'nearest'|'linear'`, `wrap` `'clamp'|'repeat'`. Needs host
  `colorPolicy: 'source'`. Never use a reference film frame as a background.
- `s.model(id, { asset, source?, ... })` returns a `ModelHandle` with ordinary
  animations plus `part(key)` and `tintTo(color)`. Unique IDs resolve
  automatically; an ID present in both inventories needs `source: 'prepared'` or
  `'glb'`.
  - Prepared models: style props (`fill`, `stroke`, `shading`, `material`,
    `texture`, `clipPlanes`, `outline`…; `tint` is rejected), parts by descriptor
    ID with child IDs `${id}.${partId}`; `tintTo` sets mesh fill.
    `s.modelInfo(asset)` returns bounds, counts and parts. To style parts
    separately use `s.mesh(id, { asset: { id, hash, part }, ...style })`.
  - GLB models: only `position`, `rotation`, `scale`, `opacity`, `castShadow`,
    `tint`. `part()` takes a stable `node-N` ID or unique name; children are
    `${id}/node-N` and `${id}/primitive-N` (retrievable later with
    `s.previous.get`). `tintTo` multiplies imported colors; `WHITE` restores them.
    Part rotations use model axes around the imported pivot; `moveTo` is relative
    to the parent; use the published bounds and initial positions.
- No skinning, morphs, deformation or animation clips for assets. ≤ 500,000
  imported GLB triangles per scene; model roots/parts/primitives use the
  element-ID budget; repeated prepared instances count toward the 100,000-point
  budget. GLB materials keep imported colors (base color, normal,
  metallic/roughness, occlusion, emissive maps, unlit, vertex colors,
  OPAQUE/MASK/BLEND, double-sided, TEXCOORD_0/1, KHR_texture_transform); not an
  exact PBR renderer.

```js
const assembly = s.model('assembly', { asset: 'published-model-id', scale: 2 });
s.play(assembly.fadeIn(), { duration: 0.5 });
const panel = assembly.part('Panel');
s.play(panel.moveTo([1, 0, 0]), { duration: 1 });
s.play(panel.tintTo(Color.BLUE), { duration: 0.5 });
s.keep(assembly);
```

To open an assembly: hold it intact, move one part relative to its parent, hold
the exposed mechanism, restore from recorded positions.

**Model assets:** a model is a prepared package (manifest + immutable bytes, with
source, license and attribution) listed in the scene's assets (`shot.json` →
`assets` for the CLI); its id and part inventory are what `s.model` uses. Up to 16 published models per lesson; downloading
does not grant reuse rights, so supply the license and attribution. Accepted
GLBs: static triangle glTF 2.0 with embedded buffers/images (PNG/JPEG); no
skins, morph targets, animations or external URIs; ≤ 32 MB, 200,000
vertices/triangles, 256 nodes/primitives, 64 images (each ≤ 4096², 16 MP total).

<!-- family: molecular-mechanisms -->
## 14. Molecular and biological scenes

Start from the operation: identify a chain, expose a pocket, bend a backbone,
match a codon, cut and rejoin an edge. Use persistent identities, restrained
semantic colors, visible intermediate steps, local labels and reading holds;
borrow approach/dock/transfer timing from references, not surface-heavy art or
arbitrary axes. Coordinates/geometry in scene source are literals or outputs
of these helpers; PDB import, envelopes and asset decoding run on the host.

| Question | API | Scope |
| --- | --- | --- |
| Where are many sites? | `s.molecule(id, props)` | Packed XYZ, one radius; batched beads, no per-site handles or bonds |
| Which atoms connect? | `s.molecularBackbone(id, {representation: 'sticks'})` | Explicit IDs and bond pairs; single cylinders, no bond order |
| How does a chain bend? | `representation: 'backbone'` + `s.articulatedChainPose` | Uninterrupted segments; fixed-length serial links |
| Deposited multichain arrangement | host `importPDBStructure` → beads/sticks/backbone or prepared models | Legacy PDB, explicit gaps, no inferred assembly |
| Overall shape | host `createMolecularEnvelope(Parts)` → `s.mesh` / `s.model` | Schematic Gaussian contour, static |
| Peptide torsions | `s.peptidePose(spec, phi, psi)` | Supplied templates; no folding prediction |
| DNA opening / transcription | `s.nucleicDuplex`, `s.nucleicTranscript`, `s.nucleicTranscriptionCycle` | Explicit complementary IDs, authored schedules |
| Splice / pore transport | `s.nucleicSplice`, `s.nucleicThread` | Explicit graph edits / polyline transport |
| Translation | `s.nucleicTranslationCycle(props, time)` | AUG, standard-code sense codons, one stop |

`s.molecule` and `s.molecularBackbone` create elements; `s.molecularBackboneGeometry`,
`s.articulatedChainPose`, `s.peptidePose` and the nucleic helpers return data
(meshes/anchors) that you turn into elements and drive with `s.bind`. Never
infer bonds from proximity or connect a tube across an unresolved gap.

### 14.1 Beads: `s.molecule`

```js
const protein = s.molecule('protein', {
  positions: [0, 0, 0, 3.8, 0.2, 0], radius: 1.5, origin: [0, 0, 0], detail: 1,
  scale: 0.2, fill: Color.GOLD, material: { roughness: 0.7, specular: 0.2 },
});
s.play(protein.rotateTo([0, 0.8, 0]), { duration: 2 });
s.keep(protein);
```

Returns one group (children `${id}/batch-N`). `positions`: packed XYZ, 1–10,000
sites; `radius` > 0; `origin` (default `[0,0,0]`) is subtracted before the
group transform; `detail` 0–3 = 8/32/128/512 faces per site (default 0);
`material` and style/transforms except billboards. ≤ 500,000 total
vertices/triangles per call; coordinates within ±1,000,000. Use one origin and
scale for every part of a structure; separate calls give separate colors/radii
or independent motion. To highlight one site, overlay a marker or split it into
its own batch; `s.attach` to a batch follows the group origin.

### 14.2 `s.molecularBackbone` / `s.molecularBackboneGeometry`

Props: `segments: [{ id, chainId, residues: [{ id, position, value }] }]` (each
segment is ordered adjacency; nothing joins segments), `bonds: [[idA, idB]]` (only
these are drawn in sticks mode), `representation: 'sticks' | 'beads' | 'backbone'`,
`radius`, `provenance: { kind: 'schematic' | 'scientific', source, units }`,
optional `origin`, `radialSegments` (3–64), `samplesPerLink` (1–32), `beadDetail`
(0–3, default 1), `initialNormal` (frame seed; keep it away from bond/tangent
directions throughout motion), `colors` (2–16 tokens; `value` in [0,1] picks the
ramp), `maxMeshes` (1–128), `material`, style. ≤ 10,000 anchors, 20,000 bonds,
500,000 vertices/triangles. The geometry form returns `{ meshes, anchors,
segments, bonds, vertexResidueIds, provenance }`; `vertexResidueIds` maps
residue values to vertices.

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  const atoms = [{ id: 'center', position: [0, 0, 0], value: 0 }, { id: 'left', position: [-1.2, .8, 0], value: 1 },
    { id: 'right', position: [1.2, .8, 0], value: 1 }];
  const bonds = s.molecularBackbone('bonds', {
    segments: atoms.map(a => ({ id: 'site-' + a.id, chainId: 'M', residues: [a] })),
    bonds: [['center', 'left'], ['center', 'right']], representation: 'sticks', radius: .055,
    initialNormal: [0, 0, 1], colors: ['WHITE', 'WHITE'], provenance: { kind: 'schematic', source: 'Original diagram', units: 'world' },
  });
  const center = s.molecule('center-bead', { positions: atoms[0].position, radius: .24, detail: 2, fill: 'YELLOW' });
  const ends = s.molecule('end-beads', { positions: atoms.slice(1).flatMap(a => a.position), radius: .17, detail: 2, fill: 'BLUE' });
  const molecule = s.group('molecule', [bonds, center, ends]);
  s.play(s.camera.to3D({ height: 4, distance: 15, yaw: 0, pitch: 0 }), { duration: 0 });
  s.wait(1);
  s.play(molecule.rotateTo([.2, .65, 0]), { duration: 2 });
  s.wait(1);
});
```

### 14.3 Folding with fixed link lengths

`s.articulatedChainPose({ lengths, from, to, start, duration, origin?, direction?,
normal? }, time)` returns `lengths.length + 1` anchors (1–9,999 links); `from`/`to`
hold one `[bend, twist]` per link (radians); time clamps to the window. Link
lengths are preserved; no collision, energy or packing model.

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  const spec = { lengths: [1, 1, 1, 1, 1], from: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    to: [[0, 0], [.8, 0], [.8, .35], [.8, .35], [.8, .35]], start: 1, duration: 3,
    origin: [-2.5, 0, 0], direction: [1, 0, 0], normal: [0, 1, 0] };
  const geometry = t => s.molecularBackboneGeometry({
    segments: [{ id: 'continuous', chainId: 'A', residues: s.articulatedChainPose(spec, t).map((position, i) => ({ id: 'r' + i, position, value: i / 5 })) }],
    bonds: [], representation: 'backbone', radius: .08, initialNormal: [0, 0, 1], radialSegments: 6, samplesPerLink: 3,
    colors: ['BLUE', 'TEAL'], provenance: { kind: 'schematic', source: 'Authored serial-chain bend', units: 'world' },
  });
  geometry(0).meshes.forEach((mesh, i) => {
    const h = s.mesh('backbone-' + i, { ...mesh });
    s.bind(h, [s.time], t => { const g = geometry(t).meshes[i]; return { vertices: g.vertices, normals: g.normals }; });
  });
  s.play(s.camera.to3D({ height: 7, distance: 20, yaw: 0, pitch: .1 }), { duration: 0 });
  s.wait(5);
});
```

Stage folding locally: extended chain → one local coil → hold → next region →
packing motion → hold the compact result → only then change representation.

### 14.4 Atomic peptide poses

`s.peptidePose(spec, phi, psi)`: `spec = { residues: [{id, component}],
components: { X: { atoms: [{name, position}], bonds: [[a, b]] } }, peptideLength,
angleCA_C_N, angleC_N_CA }` (angles in radians); each template needs N/CA/C/O,
backbone bonds and connected side-chain atoms. `phi`/`psi` are dense absolute
arrays (one per residue); omega is trans. Limits: 2–96 residues, 1–8 component
types, 24 atoms/32 bonds per component, 1,536 atoms/2,048 edges total; cyclic
backbones are rejected. Returns `atoms` (`{id, residueId, name, position, value}`), `anchors`, `bonds`, `center`; draw
them as sticks via `s.molecularBackboneGeometry` like §14.3.

### 14.5 Nucleic acids

- `s.nucleicDuplex(props, opening ∈ [0,1])`: `template`/`coding` `[{id, base}]`,
  one-to-one `pairs`, `templateDirection`/`codingDirection` (antiparallel
  `'3to5'`/`'5to3'`), `axis` (one point per pair; 2–128), `initialNormal`,
  `radius`, `backboneRadius`, `twistPerBase` (rad), `window: { start, end,
  separation }`, optional `radialSegments`, `samplesPerLink`, `baseColors`.
  Returns `parts` (`{id, role, geometry, opacity}`), `anchors` (`{id, base,
  strand, shape, backbone, tip, tangent, normal}`), `pairs`, `linkLengths`;
  backbone link lengths are preserved.
- `s.nucleicTranscript(props, time)`: RNA growing on a fully open duplex: `id`,
  `bases: [{id, base, templateId}]` (1–32, complementary), `duplex` (a
  `nucleicDuplex` result), `start`, `secondsPerBase`, `approachFraction`,
  `radius`, optional `incomingOffset`, `incomingRotation: {axis, angle}`,
  `emergence: {direction, distance, delay, duration}` (validated over the whole
  schedule, even at time 0; adjust it if rejected). Bonds appear only after
  incorporation.
- `s.nucleicTranscriptionCycle(props, time)`: `template`, `coding`, `pairs`,
  contiguous complementary `transcript: [{id, base, templateId}]`, directions,
  `axis: {origin, direction, normal}`, `radius`, `pitch`, `twistPerBase`,
  `baseReach`, `window: {halfWidth, separation, lockOrientation?}`
  (`lockOrientation` rotates the whole DNA phase), `start`, `cycleDuration`,
  `dockFraction`, optional `opening: {start, duration}`, `exitDirection`,
  `exitFrame: 'active' | 'axis'`, `exitBend` (axis frame, total ≤ π/2),
  `rnaLinkLength`, `incomingOffset`, `incomingAngle`; ≤ 128 pairs. Site i
  arrives at `start + i·cycleDuration` and incorporates at `start + (i +
  dockFraction)·cycleDuration`. Drive markers from `activeSite.position`, draw
  bases from `rna.visibleIds`, edges from `rna.bonds`. No final closure or enzyme
  release.
- `s.nucleicSplice(props, progress)`: `sites [{id, base, position}]` (2–128),
  inclusive interior `intron {start, end}` (each fragment ≥ 2 sites),
  `initialNormal`, `baseReach`, `joinDistance`, `departure {translation, axis,
  angle}`, optional `formation {start, end, angle, bendDirection}` and `phases`
  (default `{cut: .2, closeEnd: .7, departEnd: .95}`). Returns `anchors`, `bonds`,
  `retainedIds`/`removedIds` (identity sets, not deletions). Not a lariat or
  spliceosome model.
- `s.nucleicThread(props, progress)`: RNA `[{id, base, offset}]` (offsets from 0,
  strictly increasing, first leads), polyline `path` (2–512 points) crossing the
  slab once, `initialNormal`, `baseReach`, `aperture: {center, normal, radius,
  halfThickness, chainRadius}` (`chainRadius` encloses the base reach). Preserves
  arc offsets, not Euclidean links; straight bonds can cut corners, so tessellate
  links along the path and draw the aperture.

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  const props = { axis: Array.from({ length: 12 }, (_, i) => [(i - 5.5) * .65, 0, 0]),
    template: Array.from('ACGTACGTACGT', (base, i) => ({ id: 't' + i, base })),
    coding: Array.from('TGCATGCATGCA', (base, i) => ({ id: 'c' + i, base })),
    pairs: Array.from({ length: 12 }, (_, i) => ['t' + i, 'c' + i]),
    templateDirection: '3to5', codingDirection: '5to3', initialNormal: [0, 1, 0],
    radius: .85, backboneRadius: .07, twistPerBase: .6, window: { start: 2, end: 9, separation: 1.2 } };
  const pose = t => { const u = Math.max(0, Math.min(1, (t - 1) / 3)); return s.nucleicDuplex(props, u * u * (3 - 2 * u)); };
  pose(0).parts.forEach((part, i) => {
    const h = s.mesh('duplex-' + i, { ...part.geometry, fill: i % 2 ? 'TEAL' : 'BLUE' });
    s.bind(h, [s.time], t => { const next = pose(t).parts[i];
      return { vertices: next.geometry.vertices, opacity: next.opacity, ...(next.geometry.normals ? { normals: next.geometry.normals } : {}) }; });
  });
  s.play(s.camera.to3D({ height: 8, distance: 22, yaw: .1, pitch: .25 }), { duration: 0 });
  s.wait(5);
});
```

Changing bond topology (splicing) toggles a fixed pool of edge lines by opacity
rather than changing a mesh's triangle layout:

```js scene
export default scene({ mode: '3d', end: 'hold' }, s => {
  const props = { sites: Array.from({ length: 12 }, (_, i) => ({ id: 'r' + i, base: 'A', position: [(i - 5.5) * .5, 0, 0] })),
    intron: { start: 4, end: 7 }, initialNormal: [0, 0, 1], baseReach: .2, joinDistance: .5,
    departure: { translation: [0, 2, 0], axis: [0, 0, 1], angle: 1.2 },
    formation: { start: .03, end: .15, angle: Math.PI, bendDirection: [0, 1, 0] } };
  const pose = t => s.nucleicSplice(props, Math.max(0, Math.min(1, (t - 1) / 7)));
  for (let i = 0; i < 12; i++) {
    const h = s.sphere('site-' + i, { radius: .1, fill: i >= 4 && i <= 7 ? 'YELLOW' : 'BLUE' });
    s.bind(h, [s.time], t => ({ position: pose(t).anchors[i].backbone }));
  }
  const edges = Array.from({ length: 11 }, (_, i) => [i, i + 1]); edges.push([3, 8]);
  for (const [a, b] of edges) {
    const points = t => [pose(t).anchors[a].backbone, pose(t).anchors[b].backbone];
    const h = s.line('edge-' + a + '-' + b, { points: points(0), stroke: 'WHITE', strokeWidth: .035 });
    s.bind(h, [s.time], t => ({ points: points(t), opacity: pose(t).bonds.some(e => e[0] === 'r' + a && e[1] === 'r' + b) ? 1 : 0 }));
  }
  s.play(s.camera.to3D({ height: 7, distance: 20, yaw: 0, pitch: 0 }), { duration: 0 });
  s.wait(9);
});
```

### 14.6 Translation cycle

`s.nucleicTranslationCycle(props, time)`: RNA `sites` 5′→3′ in complete codons
(AUG, sense codons, exactly one terminal UAA/UAG/UGA; 6–192 bases; schedule
≤ 86,400 s), `direction: '5to3'`, `anticodonDirection: '3to5'`, one carrier per
sense codon `{id, anticodon (written 3′→5′), residueId, aminoAcid (three-letter)}`
(standard code validated; no wobble/alternative codes), `origin`, `axis`,
`normal`, `pitch`, `carrierHeight`, `peptideSpacing`, `arrivalOffset`,
`exitOffset`, `subunitSeparation`, `assembly: {start, duration}` (ends before
`start`), `start`, `cycleDuration`, `releaseDuration`, `disassemblyDuration`,
optional `productCoil: {radius, twist}` (requires `2·radius·sin(twist/2) <
peptideSpacing`).

Each sense cycle: arrival 0–25%, transfer 30–50%, A→P/P→E 50–70%, prior-carrier
exit 70–95%. Initial Met goes to P and incorporates at 25%; later carriers arrive
at A and receive the peptide at 50% (`product.transfer` names both carriers).
After N sense cycles the stop interval starts at `start + N·cycleDuration`,
`stopRecognized` at `+0.2·cycleDuration`, release at `start + (N + .25)·cycleDuration`,
then `releaseDuration` and `disassemblyDuration`. Result: `rna.{anchors,
bonds}`, `codons`, `sites.{A, P, E}`, `carriers[i].{position, anticodonPosition,
payloadPosition, phase, visible, loaded}`, `product.{residues[i].{position,
visible, incorporated}, bonds, attachedCarrierId, transfer, released}`,
`subunits[j].position`, `stopRecognized`, `complete`. Keep the same objects;
toggle visibility from the returned state. Formed product edges keep `peptideSpacing`; RNA bond lengths are
not fixed.

When many bindings read one pose, cache it by **exact** time
(`let last = -1, cached; const pose = t => t === last ? cached : (last = t, cached = s.nucleicTranslationCycle(props, t));`).
Show a close codon/anticodon hold, the repeated transfer, the stop, release and
subunit separation; elongation alone is not a complete translation.

### 14.7 Host-prepared structures and assets

- `importPDBStructure(text, { source, accession?, chains?, residueTemplates?,
  polymerLinks?: 'none' | 'standard-peptide' })` (host): legacy PDB, first model,
  residue-wide alternate selection; excludes HETATM, hydrogens and zero occupancy
  (ligands, water, many cofactors need separate input). Keeps author numbering,
  insertion codes, `breaks`, `diagnostics`, `bonds[].sources` (CONECT, template or
  checked peptide rule). `structureBackboneProps(structure, 'residues' | 'atoms',
  radius)` maps it to backbone props (residues → beads, `bonds: []`; atoms →
  singleton segments + explicit bonds, sticks). `importPDB(text, { source,
  selection?, chains? })` gives compact positions only (CA/P by default,
  `selection: 'heavy-atoms'`). Not mmCIF, not an assembly or secondary-structure
  tool.
- Workflow for a real complex: record source/accession, conformer, chains and
  whether it is an asymmetric unit; import once and inspect breaks; never
  renumber across gaps; use one shared origin (normally `structure.center`) and
  scale for all chains and representations; filter by chain while preserving
  segments; establish the whole complex quietly, then highlight; crossfade
  representations while stationary; measured distances state their sites and
  units; interpolating two conformers is a labeled illustration, not a pathway.
  For heavy complexes prefer prepared static parts plus a sparse dynamic region.
- `createMolecularEnvelope({ positions, origin, sigma, isoLevel, resolution,
  smoothingIterations, maxTriangles })` (host; 1–100,000 sites, resolution 4–64,
  0–20 smoothing, ≤ 20,000 vertices/triangles) returns a mesh centered on
  `origin` for `s.mesh`. `createMolecularEnvelopeParts` (≤ 128 parts, 160,000
  triangles, 100,000 vertices, 25 million density updates) returns geometries to
  package as `PreparedModelPart`s. These are display contours, not density or
  solvent surfaces.
- Bundled prepared models (task model catalog / `shared/animlib/fixtures`):
  `1crn-beads`, `1crn-sticks`, `1crn-surface`, `illustrative-peptide-surface`.
  Use only IDs and part IDs from the supplied catalog or `s.modelInfo`; in 1CRN,
  `residue-N` is the index in its `structure.json`, not the author residue
  number. Prepared assets are immutable: rigid motion, opacity, clipping and
  material styles only; a static surface cannot follow a moving chain.
- Cutaways: establish the mass, hold, then cut; `clipPlanes` are object-local.
  Partitioned envelope parts may have open sections at seams. Measured scalar
  data (confidence, charge…) goes on a raw mesh via `scalarColors` joined by
  verified IDs, with a fixed domain.
- Rigid domains/oligomers: group domains with local coordinates around the hinge
  pivot; docking = approach → orient → contact hold → optional closure →
  consequence, all from one time function. Motors: grouped heads, a visible
  track, staggered steps. No affinity, kinetics or steric checks are computed.

### 14.8 Molecular budgets and checks

| Boundary | Limit |
| --- | --- |
| Native mesh | 20,000 vertices and triangles (helpers batch) |
| Scene | 100,000 geometry points, 2,000 element IDs (asset instances count) |
| `s.molecule` / backbone | 10,000 sites/anchors; 500,000 vertices/triangles per call |
| Processing helpers | 2–128 sites; thread path 2–512 points |
| Translation | 6–192 bases, schedule ≤ 86,400 s |

| `s.atoms` | ≤ 4,000,000 prepared atoms, 20,000 instances, 24,000,000 coarsest-LOD atoms × instances per scene (also enforced per frame by coarser LODs); ≤ 400,000 atoms per generated structure (a filament is subunit atoms × count); inline fixture ≤ 2,000 atoms. Atoms do not count toward geometry points |

Keep mesh count, triangle indices and vertex ownership fixed in retained
deformation and supply new normals with changed vertices. Sample setup, interior,
event boundaries and the final hold, plus a backward seek; check stable IDs,
links and shared origins. Never fix compile failures by deleting inconvenient
residues.

### 14.9 Atomic spacefill and the cinematic look

For molecular-cinema shots (every heavy atom a sphere, crowded solution, depth
haze and focus) use `s.atoms` with a scene `look`. Atoms are ray-cast sphere
impostors: hundreds of thousands per frame stay real time.

```js scene
export default scene({ mode: '3d', look: 'cinematic' }, s => {
  const ring = Array.from({ length: 24 }, (_, i) => [Math.cos(i / 4) * 6, Math.sin(i / 4) * 6, (i % 4) * 1.5, i % 3, i >> 2]);
  const hero = s.atoms('hero', { source: { atoms: ring }, color: Color.BLUE_D, wiggle: { amplitude: 0.2 } });
  const crowd = [];
  for (let i = 0; i < 40; i++) crowd.push((i % 8 - 3.5) * 1.6, (Math.floor(i / 8) - 2) * 1.4, -4 - (i % 5), 0, 0, Math.sin(i), Math.cos(i), 0.8);
  s.atoms('crowd', { source: { atoms: ring }, color: Color.TEAL_E, instances: { transforms: crowd },
    thermal: { amplitude: 0.05, rotation: 0.05, frequency: 0.3, seed: 2 } });
  const label = s.text('label', { text: 'Ring complex', glow: true, position: [0, 1.2, 0], billboard: true });
  s.play(s.camera.path([{ yaw: 0.3, distance: 6 }, { yaw: 0.6, distance: 4 }]), { duration: 6 });
  s.play([hero.animate({ recede: 0.6 }), label.fadeOut()], { duration: 1 });
});
```

- `s.atoms(id, { source, scale?, colorBy?, color?, chainColors?, valueJitter?,
  wiggle?, instances?, progress?, position?, rotation?, opacity?, recede?,
  clearView?, thermal? })`.
  `source`: `{ asset: id, chains?: [...] }` (a prepared atoms asset from the
  task catalog; chain IDs as listed there), `{ generator: name, params? }` (a
  host-registered builder such as `dna`, `blob`, `crowd-species`,
  `helical-assembly`; use only names the task provides), or `{ atoms: [[x, y, z,
  element?, group?], …] }` (≤ 2,000 inline atoms in Å for tiny fixtures; element
  0 C, 1 N, 2 O, 3 S, 4 P, 5 other). Never paste real coordinates into source.
- Residue ranges: `{ asset, chains?, residues: [{ chain, from, to }, …] }` (≤ 64
  ranges, author residue numbers as in the PDB entry and the literature,
  inclusive; insertion codes ignored) keeps only those residues of the chains
  they name; with `chains`, listed chains without a range stay whole. Use it to
  split one structure into domains that share its frame (see `st.domains`).
  `s.atomsInfo(asset)` returns the asset's chains with their Å `bounds` and
  author `residueRange: [min, max]`; a chain without `residueRange` was
  published before residue numbers were recorded: republish the structure.
  A residue-filtered element's layout bounds are its chains' bounds
  (conservative).
- Units: coordinates are Å; `scale` = world units per Å (default 0.1, so 1 world
  unit = 1 nm). The element's own `scale` (animatable) multiplies it.
- Color: one saturated palette hue per molecule. `colorBy: 'molecule'` (default
  for generators/inline; `color`, default `BLUE`), `'chain'` (default for assets;
  `chainColors: { A: Color.RED }`, others cycle), `'element'` (`color` = carbon).
  `valueJitter` 0–0.3 (default 0.12) varies per-atom brightness. Generators keep
  their own colors unless you pass `color`/`chainColors`.
- `wiggle: { amplitude (Å, ≤ 5, default 0.3), frequency (per Å, default 0.12),
  speed (default 1) }`: constant, spatially correlated thermal motion of atoms.
- `instances: { transforms: [x, y, z, qx, qy, qz, qw, s, …], seeds? }` draws the
  same molecule many times (unit quaternions, positions in world units) — the
  way to fill a crowded background. Keep crowd elements static (few tracks).
- `progress: { name: value }` feeds named controls to a generator (e.g. an
  opening fraction); animate with `el.animate({ progress: { opening: 1 } })`.
- Fades (`opacity`) dither instead of blending; atoms are opaque, world space,
  never billboarded. Use `opacity` only to fade fully in or out: a held partial
  opacity shows a stipple pattern (and is rejected). To push a molecule back,
  animate `recede` (0–1): it hazes toward the fog or background color and
  desaturates, and still hides what is behind it.
- `clearView: true` (background crowds): instances in the camera's sightline to
  its target, or nearly touching the lens, fade away each frame, for any camera
  path. Peripheral foreground molecules stay.
- `look: 'cinematic' | 'schematic'` (or an object overriding `background` (token or
  `#rrggbb`, default `#050b16`), `ambientOcclusion: { radius (world, 0.5), strength (0.9) }`,
  `fog: { color, near, far, desaturate (0.7) }` (eye distances; defaults camera
  distance → 2.2×), `depthOfField: { focus, range, maxBlur }` (focus defaults to
  `camera.focus.distance` or camera distance, so camera focus animations rack
  focus; `maxBlur` 0–0.04 of view height, default 0.012), `exposure`,
  `toneMap: 'aces' | 'none'`; `false` disables an effect). `'schematic'` sets
  background `#0D1117`, disables AO, fog and DOF, keeps `exposure: 1` and
  `toneMap: 'none'` so flat palette colors stay exact (usable in both 2D and 3D
  scenes, via `scene({ mode: '2d', look: 'schematic' })` or `s.look('schematic')`).
  `'cinematic'` applies to atoms: contact shading, haze toward the background,
  defocus. Ordinary elements (labels, arrows) draw crisp on top, depth-tested
  against the atoms.
- Composition: one or two focused hero molecules near the camera target, a
  dense dim crowd behind (fog and blur do the dimming), continuous gentle camera
  motion (`s.camera.path`), labels with `glow`.

### 14.10 Molecular stage (recommended for molecular scenes)

`molecularStage(s, options)` builds molecular shots: cinematic look, crowded
surroundings, thermal motion, and choreographed approach, docking and assembly.

```js scene
export default scene({ mode: '3d', orbit: false }, s => {
  // Stage: cinematic look, crowd and thermal motion are defaults; keep them.
  const st = molecularStage(s, { camera: { target: [0, 2, 0], distance: 60, yaw: 0.35, pitch: 0.15 } });
  // Real molecules: a prepared structure (structures/polymerase.aatm in shot.json assets → id 'polymerase').
  const pol = st.structure('polymerase', { asset: 'example-protein', color: Color.TEAL, position: [-14, 8, 0] });
  const dna = st.dna('dna', { basePairs: 60, segments: [{ from: 10, to: 50, state: 'single', fill: {} }] });
  st.label('DNA polymerase', { for: pol });              // one label at a time, beside its referent
  st.play([pol.moveTo(dna.front().position), st.camera.focus(dna.front().position, { distance: 30 })], { duration: 2 });
  st.play([dna.fill(1), dna.carry(pol, { offset: 18 })], { duration: 6, ease: 'linear' });
  st.wait(10 - st.now());                                // narrated scenes: st.wait(__narration.duration - st.now())
});
```

- Units: positions and the camera are world units (1 = 1 nm at `scale` 0.1);
  molecular sizes, paths and sites are Å.
- `molecularStage(s, { scale, look ('navy' default, or a look object), crowd
  ({ density 0.12, palette, seed, species, volume, recede 0.5, falloff 0.45 } |
  false), camera ({ target, distance | height, yaw, pitch }), thermal })`. The
  crowd is created automatically before time first advances (unless you call
  `st.crowd` first), fills a soft-edged ellipsoid around everything on stage
  while keeping clear of it, recedes into the haze, and fades out of the
  camera's sightline for any camera path. Fog and depth of field follow the
  live camera distance.
- Camera: the engine frames by `height` (visible height at the target); the
  stage sets height = 0.36 × distance, so distance zooms. Raw `s.camera.path`
  keys need both.
- Helpers (each returns a handle):
  - `st.structure(id, { asset, chains, colorBy, color, chainColors, position,
    rotation, sites: { name: { position, normal, up } } })` — a real structure
    prepared as an `.aatm` atoms file (listed in shot.json `assets`; the id is the
    file name) — use that id as `asset` and its chain IDs (`s.atomsInfo(id)`).
  - `st.dna(id, { path, basePairs | length, sequence, segments: [{ from, to,
    state: 'paired' | 'open' | 'single' }], invasion: { from, to, path },
    topology: 'duplex' | 'junction', junction, representation: 'atoms' | 'rope',
    colors, position, rotation })` — idealized atomic B-DNA along a curve with a
    strand graph (opening, single strands, strand invasion, 4-way junctions).
    `colors` keys: `strand1`, `strand2`, `invader`, `A`, `C`, `G`, `T`,
    `protein`.
  - Copying and trimming (duplex): on a `single` segment, `fill: { progress
    ('synthesis'), from }` rebuilds the strand `keep` removed nucleotide by
    nucleotide as progress goes 0 → 1; `trim: { progress ('resection'), from }`
    removes it. `from: 'start' | 'end'` (default: the changing strand's 5' end,
    so 5'→3'). `invasion: { …, fill: { basePairs, progress } }` extends the
    invader's 3' end (needs `flank3` 0). Keys start at 0.
  - `st.chromatin(id, { nucleosomes, linker, arrangement: 'string' | 'zigzag' |
    'solenoid', path, representation, colors, recede, dynamic })` — nucleosomes
    on linker DNA (`linker` in bp). The fibre is `nucleosomes × spacing` Å long
    — spacing 70 + 1.86·linker Å for `'string'`, 40 + 1.18·linker Å for
    `'zigzag'`, a fixed 18.3 Å for `'solenoid'` (a compact 30-nm-style fibre:
    ~8× the nucleosomes per length of a string, so it reaches the 400,000-atom
    budget quickly — use `representation: 'rope'` for long ones) — and follows `path` from its first point for that length
    (straight on past the path's end): to fill a path, choose `nucleosomes` ≈
    path length / spacing. `colors` as for `st.dna` plus `protein` (histone
    cores); `recede` 0–1 hazes it into the background; `dynamic: { writhe: {
    amplitude (Å), period (s) }, holds }` makes it a swaying rope (positions
    `at` are fractions 0–1 of the fibre).
  - `st.filament(id, { subunit: { asset, chains? } | { blob: { radius } }, count,
    rise, twist, radius, axis, assembled, palette, subunitRadius })` — a helical
    assembly; an `asset` subunit is a catalog atoms asset (give `subunitRadius`
    in Å for clearance and sites).
  - `st.filament(id, { instanced: true, count (≤ 20000), rise, twist, radius,
    axis, subunit, chainColors | color })` — a long static track (microtubule,
    actin, collagen): one centred subunit drawn at every helical pose (the same
    placement as the assembled filament), cheap at any length; no `assembled`
    or `palette`; `chainColors` tints an asset subunit per chain.
  - `st.membrane(id, { shape: 'sphere' | 'sheet', radius | size: [w, d],
    thickness, color, accentColor, accent, undulation, cutaway: { direction,
    angle }, position, rotation })` — a lipid bilayer of headgroup beads for
    vesicles, organelles and cell membranes (sheet normal +Y). Beads stay ~8.5 Å
    up to ~1000 Å spheres / ~1500 Å sheets, then coarsen: add a detailed sheet
    patch where the camera gets close. `cutaway` opens a cap.
  - `st.domains(id, { asset, chains, colorBy, chainColors, position, rotation,
    sites, parts: { name: { residues: [{ chain, from, to }], color } }, rest })`
    → `{ whole, parts }` — one structure split into rigid domains by author
    residue ranges, same pose and thermal motion. `rest: true` adds `whole`
    (the remaining atoms) as the core, else the first part is; other parts are
    attached to the core and can `hinge` relative to it. Ids `id-name`/`id-rest`.
  - Dynamic DNA: `st.dna(id, { …, dynamic: { flexibility: 'duplex' | 'single',
    step (bp per rope node), stiffness (0–1: max joint bend 150°→15°), iterations (≤ 256),
    writhe: { amplitude (Å), wavelength (Å), period (s), modes } | false,
    holds: [{ basePair | at, target, strength, tangent }], avoid: [handles] } })`
    (also `st.chromatin`, where positions `at` are fractions 0–1 of the fibre).
    The atoms are built once along a straight rest axis; each frame a seekable rope
    solve (target shape + standing-mode writhe → least-squares fit to holds →
    slack bulges → bend limit, contour length and capsule exclusion) produces a
    centreline, and every nucleotide (`warpRigid`) bends onto it. Sites, `dock`,
    `front`, `carry` and riders all use the same bent material frame.
    Motions (in `st.play`, continuous as they ramp): `dna.hold(bp, target)` —
    target a handle, `{ of, site, tangent }`, `{ dna, basePair | at }` or a world
    point; `dna.free(bp)`; `dna.slide(fromBp, toBp)` (material runs through the
    hold: branch migration, reeling); `dna.route(from, to, path)` — world points,
    `{ of: handle, path }`, `{ along: rope, from, to, radius, turns, phase }` (a
    lane around another rope or filament) or `{ wrap: handle, radius, arc }`
    (material is laid by arc length; it is never stretched to fill a lane);
    `dna.unroute(from)`; `dna.stretch(from, to, factor)` (RAD51-bound ssDNA 1.5).
    Queries: `dna.pointAt(position, t?)`, `dna.centerline(t?)`. Sites on a rope:
    `{ at, radius, angle }`. `dna.debris({ key, count, color, life, speed,
    incoming })` — removed nucleotides fly off a trim front (or, `incoming`,
    free nucleotides arrive at a synthesis front). `carry(…, { side })` keeps a
    large enzyme on one side of the strand (following the strand's bending,
    not the helical twist). `carry(enzyme, { key, register: { chains } })`
    places a structure as in its deposited protein–DNA complex while it rides
    the front: `chains` are the asset's deposited DNA chains (e.g. EXO1, PDB
    3QEB: `['A', 'B']`); their duplex lies on this DNA's duplex side of the
    front with the end nearest the protein body (the working end) at the front,
    the body toward `side` (default: where the enzyme is when the carry starts).
    Atoms can still overlap the generated duplex (~0.4 nm: its groove phase
    differs from the deposited one). Riders latch on over `settle` seconds
    (default 1). `invasion.loopDirection` arches the
    displaced strand into an open D-loop.
  - `st.filament(id, { on: dna, from, to, … })` rides a dynamic rope (helix axis
    on its rest axis; protomers bend rigidly). `st.junctionArms(id, { holder,
    basePairs, directions, dynamic })` → `{ arms, center }`: four dynamic arms
    held at a (moving) junction core. `crowd.behind` (Å) keeps the crowd behind
    the action plane. Check ropes with `tools/check-rope.mjs` (per-frame jump,
    contour, seek determinism).
  - `st.tether(id, { from, to, beads (24), radius (Å, 4), length (Å), color })` —
    a flexible linker/stalk/tether: a bead chain whose ends follow `from`/`to`
    (a handle, `{ of: handle, site }`, or a world point) every frame, sagging
    with its slack. Move connected handles with stage actions, not raw
    `animate({ position })`.
  - `st.label(text, { for: handle, side ('up' | 'down' | 'left' | 'right'), hold
    (s, 3), fontSize (world units; default ~3% of the frame height at the
    stage's camera), color })` — the labeling path for molecular scenes: a few glowing words beside
    the referent from now on; one label at a time (the previous one fades out
    first); `label.hide()` ends it early.
  - `st.crowd({ center, volume, density, species, recede, falloff })` — a crowd
    region (instanced); call once per region (around the action, along a track,
    near a membrane). Never loop out individual background molecules.
  - `st.blob(id, { radius | atoms, seed, color })` — anonymous placeholders
    only, never a named protein; unseeded blobs share a few shapes.
- Advance time only with `st.play([...], { duration, ease })` and `st.wait(sec)`
  (they also accept ordinary engine actions).
- Actions (one motion per element per `play`): `h.approach(target | [x, y, z],
  { gap })`, `h.moveTo(p)`, `h.dock(partner, { site, ownSite, attach, standoff (Å, where the final approach starts along the site normal), drift (Å, wobble on the way), overshoot (Å; binding docks default to 0), binding })`,
  `h.attachTo(p)`, `h.detach()`, `h.release({ distance, direction })`,
  `h.wander({ amplitude })`, `h.hinge({ pivot, axis, angle, overshoot, ease })`.
  Docked elements follow their partner.
- Binding mode (a structure whose asset contains its deposited DNA/RNA, e.g. RPA
  on ssDNA): `p.dock(dna, { site: { basePair }, binding: { chain, strand, show,
  seat, route, color } })` places the protein the way the experimental complex
  sits — the deposited chain `chain` (not shown) is centred on `basePair`,
  running 5′→3′ along `strand` (1 with increasing base pairs, 2 against). Its
  footprint is as many nucleotides as the deposited chain has (25 for RPA in
  4GNX) plus 4 lead-out nucleotides each side; footprints on one strand may not
  overlap and must leave 6 free nucleotides between them, so space neighbouring
  proteins at least footprint + 15 base pairs
  apart. Hand-off and seating act only where the strand is single-stranded at
  that time — dock behind a resection front, not ahead of it. By
  default (`route`) the strand's own material is laid along the deposited path
  through the protein, stretched to its contour (bound ssDNA is extended: RPA
  needs ~6 nm more strand than its footprint's rest length, so leave slack — a
  strand held taut at both ends overstretches), gripped over 75–95% of the dock,
  with lead-out nucleotides leaving along the deposited end directions turned
  away from the protein;
  `seat` draws those nucleotides onto the path instead of their helical radius.
  `show: 'deposited'` (default) hands the bound range over during the last 20%
  of the dock: the deposited strand (`<id>-bound`, experimental coordinates,
  riding the protein) fades in while the generated nucleotides it replaces
  shrink away, so the bound strand is the measured structure and does not clash
  (measurements: contact on a DNA selection includes the deposited residues once
  the host verifies the hand-off from the frame — one residue per nucleotide, each
  on its nucleotide's laid position; strand integrity is measured on the strand's
  own material, which keeps every nucleotide; the nucleotide beside each end is
  hidden in the display);
  `show: 'strand'` keeps the generated nucleotides (they approximate the bound
  path but overlap the protein by up to ~0.35 nm). The hand-off is permanent for
  the shot — to show release, use `show: 'strand'`. Give the strand
  `dynamic: { flexibility: 'single', step: 1 }` so the route and hand-off resolve
  single nucleotides, and holds with enough slack that the flanks clear the
  protein. `s.atomsInfo(asset).chains` lists each nucleic chain's `axis`
  (`center`, `direction`, `length` Å, residue-centroid `path`).
- `h.hinge`: rotates by `angle` degrees about local `axis` through `pivot` (local
  Å point or site); `ease: 'settle'` (default) overshoots by `overshoot` (0.08)
  then settles; `'smooth'`/`'linear'` do not. Attached domains hinge relative to
  their parent; `-angle` returns. Take residues, pivot and angle from the
  structural literature; never invent them.
- Sites: `'name'` | `{ position, normal }` | `{ basePair, groove: 'major' |
  'minor' }` | `{ subunit }`.
- Progress: `dna.open(1)`, `dna.close()`, `dna.invade(1)`, `dna.fill(value = 1,
  key = 'synthesis')`, `dna.trim(value = 1, key = 'resection')`,
  `filament.assemble(n)` (use `ease: 'linear'`), `h.progress({ key: v })`.
- `dna.carry(enzyme, { key ('synthesis'), offset (Å) })`: the enzyme's motion in
  a `play` that animates that key; it rides the front, `offset` Å out along the
  major-groove normal.
- Queries: `h.pose(t)`, `h.site(spec)`, `dna.anchor(bp)`, `dna.front(key =
  'synthesis', t?)` → `{ position, normal, tangent, basePair }` of the front
  (latest requested value, or at scene time `t`),
  `filament.subunit(i)`, `st.camera.focus(h, { distance, yaw, pitch })`.

- `recede`/`opacity` pass through every helper (`h.animate({ recede })`).
- Handles work wherever the engine expects an element (`s.group`, `s.keep`,
  `attach`, `pin`, behaviors …); pass the handle, never a string.
- All motion is deterministic and seekable.
<!-- /family -->

## 15. Audio

`scene({ audio: 'narration' }, …)` selects one host-registered track per scene,
starting at local time 0 (no cross-scene carry or mixing). Duration is the
longer of timeline and audio; with longer audio the last state holds while
`s.time` bindings keep sampling. Seeking is silent until Play.

## 16. Limits

| Resource | Limit |
| --- | --- |
| Source | 256,000 string units; one scene per source |
| VM | 1,000 ms execution, 32 MiB memory (host may change the time limit) |
| Compiled scene / reactive update | 8 MiB / 1 MiB JSON |
| Elements, controls, views, tracks | 2,000 IDs; 100 controls; 32 views; 10,000 tracks |
| Duration | 24 h per scene; 100 scenes per sequence |
| Point arrays | 20,000 entries; scene geometry 100,000 points (mesh vertices, path controls) |
| Mesh | 20,000 vertices, 20,000 triangles |
| Coordinates | finite, magnitude ≤ 1,000,000 |
| Bindings | 2,000 placement bindings; 2,000 reactive callbacks |

Limits are rejection ceilings, not performance targets. Keep segment counts,
shadow quality, isolated groups and per-frame callbacks modest.

Not supported: custom fonts/text shaping, multiline text, video or environment
textures, image normal maps on procedural shapes, displacement, bloom,
self-shadowing, path/text hit shapes, LaTeX split/merge maps, physics,
branching navigation, playback-rate control.

## 17. Inspection semantics

Hosts and scene tools measure evaluated frames. Screen bounds are full-canvas
CSS pixels (origin top-left) of tessellated paint including strokes, after
camera near/far and view clipping; they ignore occlusion and include empty space
between glyphs. Overlap checks report **only** glyph intersections between
distinct text/LaTeX elements (shapes are never reported); scene sampling ignores
text while it or its binding sources/ancestors are animating and reports
settled collisions. Sampling can miss brief defects.

<!-- host-only -->
## Host integration

### Player

```ts
import { createPlayer } from 'animlib';
const player = createPlayer({
  canvas,                      // required; player owns it until dispose()
  controlsRoot: overlayElement, // opt-in DOM controls; omit/false = canvas only
  assets: { 'intro-voice': { kind: 'audio', url: '/audio/intro.mp3' } },
  // palette, behaviors, modelAssets, onCanvasChange, seed, executionLimitMs
});
const result = await player.submit({ type: 'load', scenes: [{ id: 'intro', source: introSource }] });
if (!result.ok) showDiagnostics(result.diagnostics);
await player.play();
await player.seek({ scene: 'intro', time: 1.5 });
await player.submit({ type: 'replace', scene: 'intro', source: revised });
await player.submit({ type: 'insert', after: 'intro', scenes: [{ id: 'interlude', source }] });
```

```ts
type SceneSource = { id: string; source: string;
  handoffFrom?: string | null; // default: previous scene; null: independent; ID: earlier scene's end
  audioId?: string };          // host audio binding overriding the source's ID
type Submission = { type: 'load'; scenes: SceneSource[] } | { type: 'replace'; scene: string; source: string }
  | { type: 'insert'; after: string | null; scenes: SceneSource[] };
type Diagnostic = { severity: 'error' | 'warning'; code: string; message: string; scene?: string; line?: number; column?: number; hint?: string };
type SubmitResult = { ok: true; revision: number; diagnostics: Diagnostic[] } | { ok: false; revision: number; diagnostics: Diagnostic[] };
type PlayerState = { revision: number; scene: string | null; time: number; duration: number;
  status: 'empty' | 'paused' | 'playing' | 'ended' | 'blocked'; scenes: { id: string; duration: number }[];
  controls: ControlDefinition[]; orbitEnabled: boolean; orbitAvailable?: boolean;
  views: { id: string; rect: [number, number, number, number]; orbitEnabled: boolean }[];
  error?: string; errorRecovery?: 'play' };
interface Player {
  submit(change: Submission): Promise<SubmitResult>; play(): Promise<void>; pause(): void;
  setSceneBarriers(ids: string[]): void; seek(p: { scene: string; time: number }): Promise<void>;
  next(): Promise<void>; previous(): Promise<void>;
  setControl(c: { scene: string; id: string; value: number | boolean | string }): Promise<void>;
  readonly canvas: HTMLCanvasElement; readonly backend: 'webgpu' | 'webgl2' | undefined;
  setMuted(muted: boolean): void; registerAssets(assets: Record<string, Asset>): void; unlockAudio(): Promise<void>;
  setDisplayPalette(palette: ColorPalette): void; resetView(): void; setNavigationMode(mode: 'orbit' | 'pan'): void;
  getPan(view?: string): Vec3; setPan(value: Vec3, view?: string): void;
  getInteractionSnapshot(view?: string): InteractionSnapshot | undefined;
  project(point: Vec3, view?: string): { x: number; y: number; depth: number; visible: boolean; scale: number } | undefined;
  ray(x: number, y: number, view?: string): Ray | undefined;
  getBounds(id: string, options?: PlayerBoundsOptions): Bounds2D | Bounds3D | undefined;
  invalidateFrame(): void; getState(): PlayerState; subscribe(l: (s: PlayerState) => void): () => void; dispose(): void;
}
```

Full types: `src/types.ts`. Behavior:

- `load` replaces the sequence (resetting controls) and opens paused at 0.
  `insert` with `after: null` prepends. Scene IDs are host-assigned and stable;
  sources do not repeat them.
- `submit` pipeline: parse → run each builder in an isolated QuickJS VM (a module
  worker in browsers) → validate plain data → reconstruct later scenes → prepare
  formulas, audio, models and renderer → commit atomically. Any failure (syntax,
  missing inherited object, LaTeX map, unknown audio, limits, GPU) returns
  diagnostics with the unchanged revision and keeps the previous sequence.
  Successful source submissions increment the revision; control changes do not.
  Submissions and control changes are serialized.
- After success: replacing the active scene, a preceding scene, or inserting
  before it restarts the active scene at 0 (controls and viewer rotation kept
  unless the restart crosses an authored rotation); later changes keep the
  position; an edit that breaks a downstream dependency is rejected.
- `seek`/`next`/`previous` are async, pause at the destination, clamp time; seeking
  to the end shows the final frame without advancing. `end: 'advance'` only
  triggers in forward playback.
- `setSceneBarriers(ids)` replaces the set of scene ends that must hold even with
  `end: 'advance'` (status `ended`, `play()` cannot restart; clearing does not
  resume).
- `player.canvas` may be replaced after GPU recovery (`onCanvasChange`);
  `backend` reports the active backend. `registerAssets` adds audio/model/atoms assets;
  `unlockAudio` during a user gesture. `setDisplayPalette` remaps existing slots
  (all original names required) without recompiling. `resetView` clears
  pan/orbit and behavior offsets.
- Audio uses the Web Audio clock; pause/resume keep offset; muting keeps sync;
  reconstruction never plays audio. Autoplay blocks or interrupted contexts set
  status `blocked`; Play retries.
- Requirements: WebGPU needs a secure context (HTTPS/localhost); WebGL2 is the
  fallback. Serve the worker and WebAssembly assets; allow them in any CSP.
  Worker startup has its own timeout; a failed worker is recreated on the next
  submission. Execution limits cover building only, not TeX/tessellation/GPU work.

### Controls UI and navigation

Without `controlsRoot`, read `state.controls` and call `setControl` yourself
(don't recreate widgets every frame). The built-in overlay has transparent
backgrounds, keyed native inputs that keep focus, a 20 px slider hit area, and
an accent from the `--animlib-control-accent` CSS variable. Widgets never start
canvas drags.

An unclaimed left drag orbits its view; Shift-, middle- or right-drag (or
`setNavigationMode('pan')`) pans; object drags take precedence over background
navigation, Shift over picking. `getInteractionSnapshot` returns detached
frame/camera copies, view size and rect; `project`/`ray` use the effective camera
(pan + orbit) in logical pixels from the view's top-left. `invalidateFrame()`
coalesces redraws (also while paused). The player sets `touch-action: none`,
makes the canvas focusable and restores both on release.

### Custom palettes

```ts
import { Color, createPlayer, type ColorPalette } from 'animlib';
const palette: ColorPalette = { colors: { BLACK: '#222222', WHITE: '#dddddd', BLUE: '#58c4dd' },
  background: Color.WHITE, foreground: Color.BLACK };
createPlayer({ canvas, palette }); // also new SceneSequence({ palette }), compileSource(src, { palette })
```

Palettes are immutable, need ≥ 1 slot with opaque CSS values, and background/
foreground tokens present in the palette. CSS is accepted only here. Compiled
scenes and handoffs keep tokens and resolve against the receiving palette at
draw time. Default: `THREE_BLUE_ONE_BROWN_PALETTE`.

### Custom behaviors

```ts
const player = createPlayer({ canvas, behaviors: {
  pulse: options => { let elapsed = 0; return {
    update(ctx) { elapsed += Math.min(ctx.dt, 0.04);
      ctx.element.scale = ctx.authored.scale * (1 + 0.08 * Math.sin(elapsed * 4)); return true; },
    dispose() {},
  }; },
} });
// scene: s.behavior(dot, { type: 'custom', name: 'pulse', options: null });
```

A factory returns `{ update?, input?, dispose? }`, instantiated per target and
scene. Context: `time`, wall-clock `dt`, `held`, `authored`, mutable `element`,
`frame`, `worldPosition()`, `authoredWorldPosition()`, `setWorldPosition()`
(keeps a local offset). `input` receives `start`/`move`/`end`/`cancel`/`key`
(pointer events carry a ray; `start` the camera-plane normal); return true from
`start` to capture, from `key` to consume. Keys go to the last selected target
on the focused canvas; Escape cancels. Return true from `update` only while
another frame is needed. Hosts own validity, bounded work and cleanup.

### Headless evaluation and offline sampling

`animlib/core` (no browser renderer) exports `compileSource`, `evaluateScene`,
`SceneSequence`, `withOfflineScene`, bounds/overlap APIs, `Color`,
`THREE_BLUE_ONE_BROWN_PALETTE`, the builder factories
(`createMolecularBackboneBuilders`, `createPeptideBuilders`,
`createNucleicBuilders`, `createNucleicProcessingBuilders`,
`createNucleicTranscriptionCycleBuilders`, `createNucleicTranslationBuilders`, …),
`importPDB`, `importPDBStructure`, `structureBackboneProps`,
`createMolecularEnvelope`, `createMolecularEnvelopeParts`, `createAssetRegistry`,
`decodeModelPackage`, `decodeImagePackage`, `parseModelGLB`, `createModelGLB`.
Build animlib before importing it from other workspaces.

- `compileSource(source, { palette, previous, controls, seed, assetCatalog,
  models }, { executionLimitMs, sampleTime: seconds | 'end' })`.
  `evaluateScene(compiled, time)` and `sequence.frame` never run callbacks; they
  use the binding outputs stored in the snapshot (time 0 by default).
  `await sequence.evaluate(index, time)` gives an exact frame; `await
  sequence.sample(index, time)` a serializable `CompiledScene` with
  `reactiveTime`.
- `withOfflineScene(source, input, async sampler => …, { modelAssets })` keeps
  retained callbacks and asset leases alive inside the callback: use
  `sampler.scene`, `sampler.assetGeometry`, `sampler.sample(time)` (finite times
  clamp; omitted = end; direct and reverse seeks). Consume frames inside the
  scope. `tools/render-frames.mjs` renders frames natively (needs a WebGPU
  adapter).

### Molecular atoms (host)

- Generators: `registerAtomGenerator(name, version, generator, validate)` from
  `animlib/core` (`generator(params, progress) => AtomBuffer`; `params.progress`
  is also set when progress exists). Generators must be pure, deterministic and
  registered in every realm that compiles or renders (import the module from the
  host entry; a compiler worker accepts host-declared versions via
  `CompileInput.atomGenerators`, which `SceneSequence` fills automatically).
  Unknown names or versions fail compilation; `validate(params)` runs at compile
  and preparation time. Outputs are validated (array lengths, radii) and cached by
  identity; progress is quantized to 1/32 and neighbouring states blend linearly.
- Assets: `createAssetRegistry([{ id, kind: 'atoms', version: 1, bytes }])` decodes
  an `AATM` v1 file (header JSON, f32 positions/radii, u16 chain, u8 element, u32
  residue), hashes it and publishes a descriptor `{ id, kind: 'atoms', hash,
  count, bounds, chains: [{ id, name, kind, atomCount, bounds }] }` to the VM.
  `decodeAtomsAsset(bytes)` is available directly. Node tools accept `.aatm` paths
  in `loadAssetRegistry` (ID = file name) — `tools/render-frames.mjs` therefore
  renders atoms assets passed in `modelAssets`.
- Preparation: `renderer.prepare(scenes)` (called by the player before playback
  and by offline review/export) generates, decodes, colors and budget-checks every
  atom source (≤ 4,000,000 prepared atoms, 20,000 instances, 24,000,000
  coarsest-LOD atoms × instances per scene) and compiles the impostor/post
  pipelines. Frames never fetch; a progress change runs a registered generator
  synchronously (CPU only). `prepareAtomSource(source, assets)` is the same cache.
- WebGL2 fallback: data textures for atoms and instances; without
  `EXT_color_buffer_float` the HDR buffer is 8-bit, and an incomplete post
  framebuffer disables the look (atoms still render). `node
  tools/benchmark-atoms.mjs [atoms] [instances] [w] [h] [out.png]` measures native
  WebGPU frame time with the test-only `fixture` generator
  (`registerAtomTestFixtures()`).

```ts
import { withOfflineScene } from 'animlib/core';
await withOfflineScene(source, {}, async sampler => {
  for (const time of [0, sampler.scene.duration / 2, sampler.scene.duration])
    console.log(time, sampler.sample(time).elements.length);
});
```

### Bounds and overlap APIs

`getLocalBounds`, `getWorldBounds`, `getCameraBounds` (→ `Bounds3D {min, max}`)
and `getScreenBounds(frame, id, { width, height, clip? })` (→ `Bounds2D {left,
top, right, bottom}`, full-canvas CSS px) take an element or group ID. Options:
`camera`, `palette`, `includeStroke` (true), `includeInvisible` (false),
`assetGeometry`, tessellation `width`/`height` (800×450). Local bounds exclude
own/ancestor transforms, billboards and viewport offsets; world/camera bounds
exclude viewport offsets and are unclipped (camera Z = depth from eye). Screen
bounds clip at near/far before projection, then to the view and canvas (`clip:
false` keeps offscreen extents). Missing, empty, invisible or collapsed paint →
`undefined`; screen objects have no world/camera bounds; mixed-space groups only
support screen bounds. `player.getBounds(id, { space: 'screen' | 'local' |
'world' | 'camera', includeInvisible, includeStroke, clip })` uses the displayed
frame and effective camera; screen results are **view-local** pixels.

`detectOverlaps(frame, { width, height, minOpacity = 0.01, ignorePairs, palette })`
and `detectSceneOverlaps(compiled, { ..., sampleRate = 10, times,
includeAnimating })` return `OverlapDiagnostic { elements (sorted pair), severity:
'unacceptable', kind: 'text-overlap', bounds, elementBounds, witness }` and
`{ time, overlaps }[]` (only samples with collisions; ≤ 100,000 samples; default
schedule includes endpoints, lifecycle events and track boundaries). Group IDs
in `ignorePairs` cover descendants. A track is active on `[start, start +
duration)`; zero-duration tracks never suppress checks; active camera tracks
exclude world text only in that view. The frame API does not filter animating
text.

### Prepared assets and model delivery

- Prepared packages: `createAssetRegistry` from validated inputs, or
  `decodeModelPackage`/`decodeImagePackage`; pass the registry as `modelAssets`
  to `createPlayer`/`SceneSequence`/`withOfflineScene`, and its descriptor-only
  `catalog` as `CompileInput.assetCatalog` (a catalog has no geometry). Node:
  `loadAssetRegistry(paths, { colorPolicy: 'source' })` from
  `tools/load-assets.mjs` (color policy required for images). Images are RGBA8,
  encoded sRGB, top-left, straight alpha, host opt-in `colorPolicy: 'source'`.
  Converter subset: glTF/GLB triangles + 8-bit PNG; no skins, morphs,
  animations, compression, JPEG, multiple UV sets or mipmaps. Decoded caps:
  256 MiB per registry, 32 MiB per model. Dispose players/sequences; shared
  registries keep memory while referenced.
- GLB models: `const { metadata } = await parseModelGLB(bytes)`, then register
  `{ kind: 'model', url, sha256, metadata }` in `assets`/`registerAssets`
  (headless: `compileSource(src, { models: { id: metadata } })`). `createModelGLB`
  exports generated named parts. SHA-256 is verified before decoding; identical
  hashes share downloads and GPU resources; assets load before a submission
  commits and stay cached for backward seeks until dispose. Without bytes, bounds
  and picking use primitive boxes. Player residency: 1,000,000 imported vertices,
  32 MP decoded images. Convert FBX/OBJ/Blender to the static GLB profile first.
- Published atoms: register `{ kind: 'atoms', url, sha256?, metadata }` (AATM
  v1, `metadata.byteLength`/`count` checked) in `assets`/`registerAssets`. The
  player downloads it at once (or via `atomsReader`), verifies SHA-256 when
  SubtleCrypto exists (else trusts the host digest), and compiles scenes after
  pending downloads settle; the atoms join `modelAssets` in the catalog and the
  scene lease. Resident cap: 256 MiB decoded atoms per player.
- Backend: `VideoScene.assets` reaches the client with source and audio.
  `POST /api/models` (raw GLB → `{ id, asset }`), `GET`/`HEAD
  /api/models/<sha256>.glb` (immutable, ETag). Storage `data/models` or
  `MODEL_ASSET_DIR`; models outlive videos.

### Development

From the repo root (Node ≥ 22.16): `npm install`, `npm run dev` (demo at
localhost:5173; `?interactive`, `?surfaces`), `npm run typecheck`, `npm test`,
`npm run build`, `npm --workspace animlib run test:gpu` (native Dawn/Vulkan
pixel checks; `ANIMLIB_GPU_ARTIFACTS=dir` saves frames). Main sources:
`runtime.ts` (builder in the VM), `compiler.ts` (parse, sandbox, validation),
`sequence.ts`/`timeline.ts` (reconstruction, evaluation), `renderer.ts`,
`player.ts`.

This file feeds scene-author prompts through
`backend/src/agents/authoring-reference.ts`. Whole-line markers outside code
fences control extraction: `<!-- host-only -->`…`<!-- /host-only -->` blocks are
omitted, `<!-- family: id … -->`…`<!-- /family -->` blocks are included only for
those visual families, and `<!-- example: continues|skip -->` before a scene
fence tells `test/reference-examples.test.ts` to compile it after the previous
example or skip it. Every other example containing `export default scene(` must
be a `js scene` fence that compiles standalone.
<!-- /host-only -->
