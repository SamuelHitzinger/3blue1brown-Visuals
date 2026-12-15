# SN2 inversion — full candidate correction 1

Candidate: `scene.js`, SHA256 **4d8783a1408e3b71d5b119ce1688a1d3d70c8910ab809df554eac84837b268d4**. Duration **68 s**, one continuous silent scene, native 3D spheres/round bonds/camera, 43 objects, 3630 tracks. No MP4. Parent should publish an immutable snapshot and review the actual live player.

Correction 1 fixes a technical escape failure in two inserted annotations: the former source `c85536e04c901b3f9bcb72696ef6b590e2abd6e3adca096f57e161a0b3737c90` used one JavaScript backslash before `text`, which compiled to a tab followed by `ext`. Native compilation alone did not catch malformed intent, and earlier glyph-bound tests measured the unintended text. Corrected the generator and regenerated scene. Exact compiled payload assertions now require a literal backslash command (first character code 92); all label payloads are checked for accidental control escapes. Reversing only the two escape repairs reproduces the prior source hash, proving geometry/camera/timing unchanged. The parent retains the rejected immutable snapshot.

Consumed proof: `afbf6a0a4858912fe0f119d43ddba6c0781a79c47d15edf8ef9c6ea8ba04295d`, independently accepted in reasoning, readability, reference style and technical delivery. Skills: ani1 `314f6db06660330480f73eeea0846193ba0160dd082f6440d0070e7abd3c114e`; orch1 `9040ac36fadcea8cbccec5865722c5fe9df9bb25012f19cc03a10859e87427a2`. All three baseline images were viewed before proof design. Full candidate needs a new independent gate.

## Review passages

- **0–8:** generic tetrahedral carbon; H, methyl group, ethyl group and LG; Nu enters view. Verify group labels unambiguously represent whole substituent groups.
- **8–20:** Nu approaches on the side opposite LG while carbon and camera remain fixed. Verify the local approach labels and visible 3D axis earn “backside”. No atom-trajectory/electron-flow arrow is displayed.
- **20–26:** faint initial skeleton and group positions are retained, with a local reference label. They overlap the current initial geometry intentionally until transformation separates them.
- **26–36:** bond formation and cleavage change together; retained group identities move continuously toward their planar arrangement. Inspect native depth, bond ownership, label clearance and concurrent partial bonds.
- **36–42:** exact planar transition state. Both axial bonds are visibly partial. “No intermediate” stays fully readable, and **36.4–41.6** explicitly says “frozen instant for inspection.” This instructional freeze does not represent a metastable molecular intermediate or physical reaction time.
- **42–52:** continue the same event into the inverted tetrahedral product. Watch the full final annotation onset and moving ethyl label, especially **48–52**.
- **52–62:** retained groups are compared to the faint initial skeleton; the reference is gently emphasized at **56–60**. Verify this is useful comparison, not visual clutter.
- **62–68:** settled geometry, identities and inversion annotation hold. Verify end state and native controls; seek backward to **12**, **39**, **26** and forward to **52**, **68**.

Review at canonical **1280×720** with top navigation and transport visible. Important content is constrained to x30–1250/y55–620. The host contains the full stage at other aspects; source camera remains the accepted one. Do not infer actual browser fullscreen from a viewport-filling stage.

## Technical evidence, not a visual verdict

Run `node animation-library/topics/sn2-inversion/verify-full.mjs` from the workspace. It uses the unmodified `output/methanol-astra/vendor/shared/animlib/dist/core.js` compiler/evaluator at default compilation budget. Result: 1361 evaluated samples; maximum retained-bond length error 0.0000492045; both tetrahedral endpoints have all six pairwise bond-angle cosines −1/3; carbon/camera/identities fixed; signed orientation +12.7643484264 → 0 → −12.7643484264. Axial opacity proxies sum to one at every sample, so full five-bond carbon is never rendered. This proxy represents partial-bond illustration, not quantum bond order.

Native MathJax contour bounds transformed by renderer-equivalent billboard/project equations test 12991 visible label samples. No label bounding boxes overlap; minimum pair separation 7.7883 px; final ethyl-to-note horizontal gap ≥73.7497 px. Every visible label stays inside the canonical safe region. These numerical bounds do not establish perceptual quality, occlusion quality, playback or browser behavior.

Evidence: `scene-execution.json`, `scene-initial-executed.json`, `scene-endpoint-executed.json`, `timing.json`, `style-contract.md`, `sources.md`. `build-full.mjs` reproduces this source from the preserved proof; no engine or shared-host changes. Initial and final context use the same molecular geometry as the proof, with staged full-lesson visibility. No audio, external assets, imports in scene code, charge glyphs, electron arrows, R/S claims, kinetics claim or substrate/condition outcome prediction.

## Content sources

- [IUPAC Walden inversion](https://goldbook.iupac.org/terms/view/W06653): opposite relative configuration at a tetrahedral center; no universal R/S shortcut.
- [IUPAC nucleophilic substitution](https://goldbook.iupac.org/terms/view/08191/html): entering and leaving groups; one-step SN2 mechanism.
- [McMurry/OpenStax §11.2, The SN2 Reaction](https://openstax.org/books/organic-chemistry/pages/11-2-the-sn2-reaction): independent mechanism support for opposite approach, concerted partial bonding, planar retained bonds at the transition state, and inversion. Full source audit and access limits are recorded in `sources.md`.

Requested verdicts remain separate: reasoning, visual readability, reference style, technical delivery. Author has made no full-candidate visual pass claim.
