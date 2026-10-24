# Workflow

## Units

Molecular scenes (`molecularStage`) mix two units — the most common source of broken scenes:

| Quantity | Unit |
|---|---|
| element `position`, hold `target`s, `moveTo` points, camera `target` and `distance` | world units = nm (at the default stage scale) |
| DNA `path`, `site.position`, `sites`, filament `rise`/`radius`, writhe `amplitude`, `route` paths | Å |
| angles: `hinge.angle` | degrees; Euler `rotation` in radians |
| time | seconds; base pairs are 0-based |

A 160 bp DNA is 54 nm (540 Å) long. If a hold target is wildly far away the compiler says so and suggests the /10
value. Assertions report molecular distances in nm (`contact` maxGap 0.3 = 3 Å).

## Reading CLI output

Every command prints `{ schemaVersion, command, status, tool, input, result, diagnostics, artifacts }`.
- `status: "error"` → `diagnostics[0].kind` is `input` (fix the command/config), `scene` (fix the code — see
  `compile.line`, `compile.hint`), `dependency` (asset/GPU/ffmpeg), or `internal`.
- `compile` → `result.ok`, `duration`, `ids` (element ids seen at sampled times — not exhaustive),
  `diagnostic` { code, line, column, message, hint } and, for unknown API names, `suggestion`.
- `check` / `target check` → `checks[]` each with `status`, `metric { value, unit, limit }`, `witness.time`,
  `coverage`, `detail`, `limitations`. `target check` adds `machineVerdict`, `reviewVerdict: "pending"` and
  `acceptance` (`needs-review` at best — a machine pass is never acceptance).
- `look` → `artifacts[]` (PNG paths with `tiles[]`: the time of each cell) and `result.layout[]`: per time, each
  visible element's on-screen `box` [left, top, right, bottom] as fractions of the frame, its `region`
  (`top-left` … `center` … `bottom-right`), `onScreen` (fraction inside the frame; null when `extent` is
  `unbounded`), `size` and `opacity`, plus `offscreen` ids. Occlusion is not measured.

To see images you must open the PNG files (a path in JSON is not vision). Without vision, repair from `layout` and
the checks, and say that the visual questions are unreviewed.

## Pitfalls (each has caught real authors)
- `st.chromatin` length is `nucleosomes × spacing`, not the path's length: size `nucleosomes` to fill the path.
- A generated molecule may hold 400,000 atoms: far or long fibres use `representation: 'rope'`.
- `st.camera.focus(target, { distance, yaw, pitch })` moves the camera in molecular scenes; `s.camera.animate`
  is the engine camera.
- Binding-mode docks (`dock(dna, { site: { basePair }, binding: { chain, strand } })`): `basePair` is the
  footprint centre; bind only where the strand is already single-stranded; keep ≥ 6 (better ≥ 15) free
  nucleotides between neighbouring footprints; leave the strand slack (hold one end); use `dynamic.step: 1`.
- Every element should exist from frame zero and keep moving; create things up front and fade them, rather than
  spawning mid-shot (cuts and checks treat births as pops).
- `Math.random` is seeded inside the sandbox (shot.json `input.seed`), so scenes stay deterministic: every compile,
  check, look and render of the same scene and config is the same film.

## Recipes and targets

`animlib recipes` lists runnable starting points; each `recipe.json` lists what it shows, the assets it needs, the
targets it serves and its known issues. `animlib target list` lists targets with the capabilities that are partial
or missing — a target that needs a missing capability cannot fully pass; report that rather than faking it.
