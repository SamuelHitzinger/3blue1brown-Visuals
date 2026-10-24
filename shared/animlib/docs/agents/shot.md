# shot.json

Everything a scene is evaluated with, passed as `--config shot.json` to `compile`, `check`, `look`, `render` and
`target check`. Paths resolve relative to the shot.json file.

```json
{
  "schemaVersion": "animlib.shot/1",
  "assets": ["structures/rpa.aatm", "structures/exo1.aatm"],
  "input": { "seed": 1, "controls": {} },
  "viewport": [1280, 720],
  "fps": 30,
  "target": "wehi-hr/06-nucleotide-closeup",
  "roles": { "rpa-a": "rpa0", "rpa-a-footprint": "dna@strand1:128-152" },
  "events": { "resection": ["mark:resection-start", "mark:resection-end"], "rpa-a-bound": ["mark:rpa-a-docked", "end"] }
}
```

## assets

Prepared structures (`.aatm`, the asset id is the file name: `rpa.aatm` → `st.structure(id, { asset: 'rpa' })`) and
model package manifests. A scene that uses an asset not listed here fails with exit 4 and names the file to add.
`animlib new` looks for a recipe's assets in `./structures`, the new directory and its parent, and rewrites the paths.

## input

`seed` (integer) makes randomness reproducible — `Math.random` is seeded inside the sandbox; `controls` sets control
values. Every command evaluates the same input.

## roles

Target role → what plays it in your scene: an element id (`"rpa0"`) or an atom selection of one
(`"dna@strand1:128-152"`, `"dna@bp:40-70"`, `"rpa0@chain:A"`; base pairs are 0-based and inclusive). `animlib
target show <id>` lists the roles with descriptions. Placeholders written by `animlib new` start with `TODO:` and fail
the check until replaced.

## events

Target event → `[start, end]` in the scene: seconds, `"end"` (the scene's end) or `"mark:<name>"`, optionally offset
(`"mark:rpa-a-docked+0.5"`). Record marks in the scene with `s.mark('rpa-a-docked')` right after the action they
name (inside an `s.parallel` lane the mark takes that lane's time). Marks keep events correct when you retime the
scene; numbers go stale. `compile` lists the scene's marks; an unknown mark is reported with the ones that exist.
Targets may require a minimum length (`minSeconds`) or an order (`after`).
