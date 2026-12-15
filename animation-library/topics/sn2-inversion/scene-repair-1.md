# Full-scene correction 1 — TeX escaping

Parent source preflight found single backslashes in two newly inserted annotations. Compiled payload inspection confirmed character codes `[9,101,120,116,123]`: tab + `ext{`, rather than the intended TeX command. This was a technical escape failure; compilation and glyph-bound validity had not established semantic payload correctness.

Corrected both literals in `build-full.mjs` and regenerated `scene.js`. Native payload assertions now require exact intended strings and leading character 92; every LaTeX payload is checked for accidental control-character escapes. Native geometry, domain and glyph-bound checks pass again. A reverse-repair hash assertion confirms no geometry, camera, timing or other source edits.

Rejected source, preserved by parent: `c85536e04c901b3f9bcb72696ef6b590e2abd6e3adca096f57e161a0b3737c90`.

Corrected source: `4d8783a1408e3b71d5b119ce1688a1d3d70c8910ab809df554eac84837b268d4`, 68 seconds.

Recheck actual label rendering at 6–20 s and 36–42 s during the independent full gate. No author visual pass claimed.
