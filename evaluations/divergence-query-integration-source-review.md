# Divergence query integration: independent source review

Reviewer: rotation_transfer. This is design and source evidence, not native visual or integrated-film acceptance. No authored scene edits or GPU work are performed by this review.

## Proposed design

Read `output/divergence-query-integration/PLAN.md` and checked the accepted frozen prelude and mechanism in `output/divergence-notes-transfer/full-v1/source`. No material design correction is needed.

The proposed replacement is 52 seconds in place of the previous 18-second meaning-and-units beat: all later actions shift by 34 seconds. The full source duration is therefore 440 seconds, or 26,400 frames at 60 Hz. The proposed focus covers source seconds 128–238, a 110-second/6,600-frame window. Three-pairs remains 128–154; the changed passage is 154–206; the complete shared-face beat becomes 206–238. These are consistent authored clocks, not encoded timing evidence.

The cell identities are correct and distinct. B=[1,2]×[0,1]² has divergence 4 at its selected lower corner p=(1,0,0), divergence 5 at its center, and finite outward flux/volume 5. The separate centered Q with side 0.8 and c=1 has bounds [0.6,1.4]×[−0.4,0.4]² and finite quotient 4. For this polynomial, Q's x pair is exactly 2c and the y/z pairs each contribute +1 at every center. At c=−1, zero is cancellation in a nonzero field. Restored B must retain its actual x=1 shared face with A and opposite fluxes +2/−2.

The accepted prelude's outgoing camera is theta −38°, phi 65°, model center (1,0.5,0.5), scale 2.45, and projected offset (−1.8,0.30), matching the plan's stated starting transform. The query uses a distinct, continuous common reframe. Removing old arrows before disclosing the new 0.4 scale avoids an unmarked comparison against the earlier 0.25 scale. The same marked mathematical point and both actual cells must be rebuilt from one interpolation parameter; source implementation will determine whether that intention is met.

The plan preserves the conditional velocity interpretation, inverse-time units, fractional expansion of a tiny material volume, and distinction from mass creation. Moving Q is explicitly a measuring operation. Returning to B is a change of region and view, not physical reversal of a fluid parcel. Starting the query at c=1 changes the isolated study's visit order, so fixed history slots and omission of a duplicate initial c=1 record are appropriate.

## Pending implementation checks

Once source is stable, review actual intermediate camera/world transforms, meshes and readouts, followed by exact B restoration, shared-face products, full shifted cue clocks, and focus skip/source-offset behavior. Spatially attached B/Q/p labels must follow their recalculated anchors during a reframe; stable screen-facing glyph orientation does not imply a fixed spatial anchor. Pure explanatory captions can stay fixed. The author received this implementation reminder.

The broad phase probe must cover simultaneous cell/corner labels, temporary formulas, attached readings, retained histories, legends, conditional-interpretation text and captions, including leader segments. Previous isolated-query bounds do not establish integration clearance. Native review must separately judge point identity, reading time and the actual encoded joins.

## Implementation findings and closure

Two concrete runtime findings were raised before the source freeze. First, installed Manim OpenGL's `handle_caching_play` resets `skip_animations` from `_original_skipping_status` on every play; toggling only the former did not reliably suppress setup encoding. The initial activation also occurred after the 0.5-second B restoration preceding the three-pairs beat. The author added a hook immediately after source time 128, before that restoration, with both skipping flags switched and the focus clock reset there. The actual source restoration is now part of the intended focus interval.

Second, calling `become` from a six-child heterogeneous transition group to a four-child group triggered OpenGL's family padding, pairing different mobject kinds and duplicating target children. The author now fades the Q children, removes that group and creates a fresh four-child transition before the reverse reframe. Each animated reframe preserves its own topology. Neither repair changes the mathematical region identities.

Final reviewed source hashes:

| File | SHA-256 |
|---|---|
| query_bridge.py | f9a032f2a214728bf44a9a19200d5b007728971f26a0f1b57d551b6a44660a77 |
| prelude.py | 51b4f45179070653fe01666abf5e2e8924948da3981b44ebc1074814931feb32 |
| query_view.py | 36095eb63367704ecc6b95d34ea0a910797578f73c0d1fbc2e245a8c1f86810a |
| query_model.py | ef99a043e2ee47c08677a5029a46c57d31dc03aa0a0bcabff92b3456c524c66f |
| model.py | 3ae693a626512f608468b117b083f35c3ec70d0e468d008b8f885a2e3f939293 |
| film.json | b1f043ab4c3488bef824529b9e05dd3e902152e0c8e991c5056ea521d8684b5f |
| timeline.json | a2fe761948c275698755d27cad5bef737acc7ba830cadcedf9ea74234503cad3 |
| full_scene.py | d4e72f22cbe49ca7eb9d4212c0a518e8a32fc6ffbf805012867a38c25f1714b1 |

The copied full entrypoint was initially stale during staging. Its final wrapper imports and inherits the integrated lesson/focus classes; an isolated import confirmed those relationships. This later packaging concern is closed on the full_scene hash above.

## Actual CPU construct, geometry and annotations

Reproduction: `.runtime/audit_query_integration.py`. Machine evidence: `evaluations/divergence-query-integration-source-evidence.json`, with top-level `passed: true` and a `hashes` mapping suitable for pre-freeze comparison. Source hashes were checked for changes across execution; the entrypoint redirect was subsequently imported and bound after confirming the existing source hashes still matched.

The harness executes the actual `IntegrationFocus.construct`, original setup and animations on CPU with actual Manim glyphs and OpenGL meshes. Its play loop applies the installed renderer's original-skipping-status reset, runs animation setup/interpolation/cleanup, and counts logical durations. The result is 128 seconds of skipped setup followed by exactly 110 seconds/6,600 intended focus frames. This verifies source clock semantics; native frame count and presentation times still require actual encoding/decoding.

Forty-two actual reframe samples verify the expected interpolated Euler angles, model center, common scale and projected offset. The live transition meshes match their current mathematical construction; all B/p/Q label fixed-orientation anchors survive updates. Forward and reverse topology is exactly six and four children respectively. One hundred query samples verify current-c mesh/readout agreement and regenerated numeric glyph screen-space flags. The restored B enters the unchanged shared-face construction with exact signed products +2 and −2. Dense numerical checks at 1,001 centers preserve x:2c, y:+1, z:+1, with the B/Q distinctions recorded above.

The whole timeline is 440 seconds/26,400 frames. Every subsequent unchanged beat and cue is exactly 34 seconds later than the reviewed full-film baseline, while its duration is unchanged. Preceding beat and cue times are unchanged. The meaning passage runs 154–206 and the shared face 206–238.

The broad phase probe captures 246 simultaneous-annotation snapshots, including the preceding definition, initial Q/B/p relationship, both reframes, all three movements and holds, retained results, conditional interpretation, return to B and shared-face accounting. It recursively finds actual text/formula/number objects inside groups. Fixed-frame bounds are used directly; world-facing labels use their actual orientation anchor and current view matrix to calculate projected bounds. Grouped glyphs inside a single formula are not treated as competing labels. Near-transparent animation states are excluded from label visibility.

No unintended annotation-envelope overlap or clipping was found. Two positive near-gaps remain: the inherited M formula/y-pair row gap of 0.01595 and the accepted query header/field gap of 0.02552 units. These are recorded as proximity observations, not material source findings or new layout demands. This bridge has no callout leaders or optional history guide lines; spatial labels attach through their verified world anchors. These bounds do not certify exact rendered ink, occlusion, continuous reading quality or the visual smoothness of joins.

No material source/math finding remains on the bound hashes. The author may freeze this candidate for independent native focus review. Full-film visual acceptance remains separate.

## Post-render source and clock verification

The native focus was published with status `rendered_not_reviewed`. Independently recomputed all eight reviewed frozen source hashes: each matches the source audit, its frozen evidence copy, the freeze manifest and the renderer's recorded source mapping. No repeated math or layout audit was needed.

Movie SHA-256 is `4e3598bb0a10d702c4680f3a5fa7570f9570ad2686aee5ac3848d6a56d7e630b`. A fresh complete decode confirms exactly 6,600 frames at 1920×1080 and 60 Hz, with every presentation timestamp equal to the exact rational i/60, 110 seconds total duration and no audio stream. The actual renderer clock declares source 128–238, 6,600 expected/rendered frames and 60 Hz, matching the independent source audit. This closes the frozen-byte and encoded-clock checks; it makes no native visual acceptance claim.

Reproduction: `.runtime/check_query_integration_postrender.py`. Bounded evidence: `evaluations/divergence-query-integration-postrender-evidence.json`.

## Native-v2 callout and qualification repair

Native-v1 review found that the p coordinate label overlapped the actual B/Q wire geometry, a case outside the earlier text-versus-text envelope checks. It also requested an explicit velocity-divergence subject in the mass-creation qualification. These are bounded correspondence repairs; the earlier numerical, updater and clock findings remain closed.

The first proposed callout below both wire envelopes overlapped the initial caption by 0.13626 screen units, about 18 pixels at 1080p. The author replaced it with one consistent left-side placement through both reframes. The actual label right edge remains left of the projected wire envelope, and a horizontal view-space leader connects the actual marked world point to a point 0.08 units beyond the label boundary.

Reproduction: `.runtime/audit_query_integration_v2.py`. Evidence: `evaluations/divergence-query-integration-v2-source-evidence.json`, with `passed: true` and the eight-file `hashes` mapping used for freezing. The script samples 61 states of each actual reframe plus the initial and returned two-cell configurations: 124 states total. It measures actual OpenGL wire mesh bounds and shader-aware Text glyph bounds, checks frame/caption/header/B/Q/p co-presence, and samples each actual leader against the annotation bounds. Minimum p-label to wire clearance is 0.26214 units; minimum separating distance from other annotation envelopes is 1.09288 units. The leader starts at the actual projected p in every sample and preserves the 0.08-unit endpoint gap.

The restored caption reads “Velocity divergence alone does not mean mass creation.” Its second row explains density/storage and that Q is a measuring region, not a material parcel. The contract narration restores the same subject and distinction. The actual caption glyphs fit their assigned rows. All beat durations and cue fractions/times are unchanged: 440 seconds full duration and source 128–238 for the 110-second/6,600-frame focus. The unchanged five source files are byte-identical to native-v1, so the 1,001-case mathematical audit was not repeated.

The revised hashes are query_bridge.py `cc5db4070f90da39c39fa48e784e06783fcf942a47b736550e90564667929086`, film.json `6ed8affc25ed2b45265e436be6bd675ad5cc8af45945f580276c69f6df6beac0`, and timeline.json `fbf647ee084670be021d0f9dc41284b37e14406867206fbcfc1aa57dc223acdb`. The other five hashes retain the values in the table above. All eight were rechecked after the audit.

No material source finding remains on these bytes. This targeted sampled CPU audit establishes geometric and annotation-envelope correspondence, not rendered-ink quality or native visual acceptance. Independent native-v2 review follows.
