# What was added to animlib for the interactive combustion demo

Documented: 10 October 2026. Demo: http://127.0.0.1:5174/.

The demo uses animlib's scene compiler, timeline, molecular geometry primitives, mathematical labels and native renderer. Interactive atom manipulation required a small extension to the **local copied runtime**, plus a larger application-side interaction layer. This document describes both, distinguishes them from existing library features, and records limitations.

The supplied upstream source at `C:/Users/samue/Stuff/3yellow3white/shared/animlib` was not edited. The modified copy is at `C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/vendor/shared/animlib`. The preservation audit found changes in exactly three copied runtime source files: `types.ts`, `player.ts`, and `renderer.ts`. These additions are not claimed to be upstream animlib APIs.

## 1. Existing library capabilities reused

These were already available; they were not implemented from scratch for this demo:

| Existing capability | How the demo uses it |
| --- | --- |
| Scene compilation and deterministic timeline evaluation | Builds and seeks the 120-second combustion scene. |
| Native spheres, round 3D lines, arrows and LaTeX geometry | Renders atoms, bonds, energy arrows and annotations. |
| Perspective cameras, billboards and screen-space elements | Shows actual 3D models with camera-facing atom labels and stable annotations. |
| Background orbit interaction | Rotates the scene when a background drag is not intercepted by the application. |
| `s.select`, `s.toggle`, control definitions and `player.setControl()` | Selects fuel and toggles atom labels. |
| Recompilation with playback-position/state preservation | Changes fuel without restarting the lesson. The demo wires this existing behavior into its controls. |
| Play, pause, seek, subscriptions and canvas-replacement callbacks | Drives transport and reconnects application listeners if the rendering canvas changes. |
| Palette tokens and native graphics backends | Preserves the existing molecular color scheme. No replacement renderer was added. |

The missing pieces were access to the effective rendered camera/frame, presentation-time deformation, camera pan, atom hit testing, pointer dragging, spring restoration, and application UI integration.

## 2. Changes inside the copied runtime

### 2.1 Optional frame transformation hook

Added to `PlayerOptions` in `types.ts`, then stored and called by `Player`:

```ts
frameTransform?: (
  frame: Frame,
  context: { scene: string; time: number }
) => Frame;
```

The hook runs after native timeline evaluation and before renderer interaction synchronization/rendering. Without it, the player renders the normal native frame.

The demo uses this hook to adjust the presentation camera, resize screen-space labels and apply temporary atom offsets. It returns replacement frame/element objects where needed instead of rewriting scene source or compiled tracks.

This distinction matters: the timeline continues to define the correct animated shape, while the user temporarily stretches its displayed version.

### 2.2 Player access and redraw methods

| Added method | Purpose |
| --- | --- |
| `getInteractionSnapshot()` | Returns the last rendered frame, effective main camera and viewport size, or `undefined` before a frame exists. Picking must use the camera the user actually sees, including orbit and pan. |
| `getPan()` | Reads the main-view pan offset. |
| `setPan(value: Vec3)` | Changes that offset and redraws without seeking or restarting playback. |
| `resetView()` | Clears renderer orbit/pan state and redraws without resetting timeline position. The host separately clears atom springs. |
| `invalidateFrame()` | Updates time from the current playback clock and reevaluates/redraws. This also allows spring animation and responsive layout updates while the timeline is paused. |

The snapshot is an inspection interface, not a serialized or deeply immutable snapshot. In particular, its frame is the renderer's retained frame reference; callers should treat it as read-only. These methods expose the main view used by this demo, not a general picking API for every scene type.

### 2.3 Renderer pan and effective-camera access

`renderer.ts` gained a `Vec3` pan offset, accessors, `interactionSnapshot()` and a shared `effectiveCamera()` helper. Rendering and hit testing now use the same effective camera computation:

- Main camera target = presentation target + pan offset.
- Yaw/pitch retain animlib's existing user orbit offsets and perspective weighting.
- Renderer reset also clears pan.
- The exposed viewport is the renderer's logical drawing size; application pointer conversion accounts for the canvas's CSS bounds.

Pan is applied to the main view. No general multi-viewport panning system, new shader, new rendering backend or new scene-language syntax was added.

## 3. Application-side molecular interaction

Implemented in `live-interaction.ts`, rather than embedding chemistry-specific behavior in the renderer.

### 3.1 Depth-aware atom picking

The controller converts pointer coordinates into canvas coordinates, constructs a ray using the effective camera, and intersects that ray with eligible atom spheres. It picks the nearest positive surface intersection, rather than whichever atom happens to be first in the scene list.

Picking considers sphere elements whose IDs start with `atom-` and whose opacity is at least 0.15. It accounts for sphere radius and scale. It does not perform arbitrary mesh or bond picking.

### 3.2 Dragging on a plane

On atom grab, the controller establishes a plane through the selected atom, facing the current camera. Subsequent pointer rays intersect that plane to produce a world-space drag position. A grab offset prevents the atom from snapping its center directly under the pointer.

The atom stays at its held world position even while the timeline moves its underlying target. This is deliberately a screen-plane manipulation, not unrestricted three-axis editing.

### 3.3 Gesture routing and pointer lifecycle

Capture-phase canvas listeners resolve conflicts with existing native orbit controls:

| Gesture | Behavior |
| --- | --- |
| Left-drag an atom | Pull that atom. |
| Left-drag empty background in Rotate mode | Let animlib handle orbit. |
| Left-drag empty background in Pan mode | Translate the view. |
| Shift-drag, middle-drag or right-drag | Pan; Shift takes precedence over atom picking. |
| Release, pointer cancellation or lost capture | End the held drag and allow restoration. |

The controller uses pointer capture, suppresses the context menu for right-drag, and removes/rebinds its listeners when the canvas changes. The explicit Rotate/Pan selector provides an alternative to modifier keys.

### 3.4 Spring return toward the animated target

Each manipulated atom stores an offset, velocity and optional held position. Displayed position is:

```text
displayed position = current timeline position + interaction offset
```

While held, the offset is recalculated from the held world position and the current timeline target. After release, each axis follows a damped spring:

```text
acceleration = -65 * offset - 9 * velocity
velocity += acceleration * dt
offset   += velocity * dt
```

Implementation details:

- A separate `requestAnimationFrame` loop advances springs even when the lesson is paused.
- Frame elapsed time is clamped to 0.04 seconds and split into steps no larger than approximately 1/120 second.
- A spring is removed when offset magnitude is below 0.001 and velocity magnitude below 0.008.
- During playback, normal player frames display the evolving offsets; while paused, the controller explicitly invalidates the frame.
- Fuel changes clear old offsets so a reused ID in another molecule does not inherit an unrelated stretch.

This is a playful restoring force toward authored geometry. It is not an energy-minimizing molecule, force field, collision solver or molecular-dynamics simulation. Atom dragging does not change reaction chemistry.

### 3.5 Labels and bonds follow dragged atoms

The application uses a scene naming contract:

```text
atom-C1                 atom sphere
label-C1                matching atom label
bond__C1__O1__0          bond strand between C1 and O1
bond__C1__O1__1          second strand when required
```

Labels receive the same position offset as their atoms. Affected bonds are rebuilt between displaced centers, including the side spacing of double-bond strands. Endpoints are clipped to sphere surfaces using the strand offset and sphere radius, rather than drawing rods through sphere centers. Current morph geometry is considered when calculating strand spacing. A rod is hidden if its displaced atom spheres overlap.

This code assumes the demo's directly positioned atoms and bonds. It is not a general constraint system for arbitrary nested groups and transformations.

## 4. Presentation and website features

### 4.1 Interaction-friendly camera framing

The first molecule originally appeared too small when using the wide inventory camera throughout. The host now adjusts the camera in `frameTransform`:

- 0–18 seconds: camera height 5.8, target y = 0.1.
- 18–26 seconds: smoothstep transition to height 11.8, target y = 0.7.
- After 26 seconds: retain the wider inventory view.

The authored orbit orientation stays unchanged, and user rotation remains available during this pullback. Picking reads this adjusted camera, so enlargement does not break hit testing.

### 4.2 Controls and transport

The host supplies its own DOM controls with `controlsRoot: false`. It creates Fuel and Atom labels inputs from native control definitions, plus Rotate/Pan, Reset view, Play/Pause and a seeker.

Additional host behavior includes automatic initial playback, replay from the beginning after the end, Space to toggle playback when the canvas is focused, loading/error state, accessible labels and interaction status, and keyboard-focus restoration after asynchronous control changes. Focus restoration avoids overriding a newer user focus or pointer target.

Reset clears pan, orbit and springs while retaining timeline position. Fuel changes use native `setControl()` and retain elapsed time/play state; camera view also remains. The play/pause SVG icons use the actual `hidden` attribute because assigning a `hidden` property to an SVG element did not reliably update visibility.

### 4.3 Responsive canvas and annotations

The website fills its page, reserves space below the canvas for controls, and fits a 16:9 canvas into the remaining area. It uses `ResizeObserver`, wrapping controls, safe-area padding and `touch-action: none` on the canvas.

Long screen-space labels are scaled using:

```ts
Math.min(1, Math.max(0.1, (canvas.clientWidth - 48) / 520))
```

The 520-pixel allowance comes from this scene's measured annotation width and margin. It is a demo-specific layout rule, not an automatic general-purpose text layout engine.

A paused-resize bug required an additional fix: resizing initially reused the previous transformed frame and left labels clipped. The host now schedules one coalesced native frame invalidation after canvas sizing, guarded during construction/disposal. That reevaluates responsive transforms even while paused.

This is a full-page canvas layout; no browser Fullscreen API button was added. Molecular detail is easier to inspect on desktop than at phone width.

### 4.4 Palette compatibility, local serving and diagnostics

`palette.mjs` maps the original film's nine RGB colors onto the updated library's native palette tokens, preserving carbon teal, oxygen coral and hydrogen ivory. The earlier `adapt-film.mjs` converted the original three film scenes to those tokens and disabled orbit for their guided annotations. Those adapted scenes belong to the preserved previous version; the current live host loads `live-combustion.js` instead.

`serve.mjs` launches the local Vite development server on `127.0.0.1:5174`, with explicit filesystem allowances for workspace/runtime dependencies. This is hosting infrastructure, not a graphics-library feature.

For development inspection, the host exposes `window.animlibDemo` with the player, loading promise, source list and interaction controller. The controller's `debug()` reports held atom, pan and spring state. These are demo diagnostics, not a production telemetry system.

## 5. New scene content, not new engine features

The live lesson is a newly authored native 120-second scene with persistent atom IDs, separate fuel geometries, corresponding oxygen inventories, product layouts and a schematic bond rearrangement. Fuel selection updates both geometry and balanced equation:

| Fuel | Complete combustion represented |
| --- | --- |
| Methanol | 2 CH3OH + 3 O2 → 2 CO2 + 4 H2O |
| Ethanol | C2H5OH + 3 O2 → 2 CO2 + 3 H2O |
| Methane | CH4 + 2 O2 → CO2 + 2 H2O |

This scene structure is what makes live fuel comparison possible. The library does not infer chemistry from a formula. Molecular coordinates, connectivity, atom mapping and timeline are authored explicitly. The animation presents conservation and complete-combustion products, not a radical reaction mechanism. Temporary dragging can produce intentionally nonphysical configurations.

## 6. Source and evidence index

| File | Role |
| --- | --- |
| [types.ts](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/vendor/shared/animlib/src/types.ts>) | Optional frame-transform API. |
| [player.ts](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/vendor/shared/animlib/src/player.ts>) | Hook invocation, snapshots, pan/reset/redraw methods. |
| [renderer.ts](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/vendor/shared/animlib/src/renderer.ts>) | Pan state and effective camera. |
| [live-interaction.ts](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/interactive/live-interaction.ts>) | Picking, pointer gestures, springs, label/bond deformation. |
| [main.ts](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/web/main.ts>) | Player integration, camera presentation, controls and resize handling. |
| [index.html](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/web/index.html>) and [styles.css](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/web/styles.css>) | Canvas, transport, accessibility markup and page layout. |
| [live-combustion.js](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/interactive/live-combustion.js>) | Native fuel-specific scene and timeline. |
| [palette.mjs](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/interactive/palette.mjs>) and [serve.mjs](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/examples/methanol-astra/serve.mjs>) | Color compatibility and local server. |
| [Current candidate manifest](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/current-candidate.json>) | Implementation hashes and validation links. |
| [Preservation audit](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive/live-preservation.json>) | Three changed copied-runtime files; upstream and original film preservation. |
| [Independent review](<C:/Users/samue/OneDrive/Documents/ChatGPT/Explanation Video Skill/output/methanol-interactive-review/live-independent-review.md>) | Browser checks, rendered checkpoints, limitations and resize repair. |

Validation included builds/type checks, 24 native chemistry frames, 54 camera-ray round trips, depth picking cases, displaced bond/label attachment, spring convergence while paused, and live browser interaction. These checks validate the implemented demo; they do not establish generic support for every animlib scene or every possible camera/drag configuration.

## 7. What could become reusable library functionality

The strongest candidates for future upstream work are a supported post-evaluation frame hook, effective-camera/project/unproject access, pan/reset APIs, and explicit invalidation for paused scenes. A reusable pointer-controller interface could then arbitrate orbit, pan and object dragging without application-specific capture listeners.

The molecular naming contract, sphere picking policy, spring constants, bond reconstruction and fuel chemistry currently remain demo-specific. Moving them upstream would require deliberate API design and broader tests. This document records their current implementation; it does not claim that upstream integration has been performed.
