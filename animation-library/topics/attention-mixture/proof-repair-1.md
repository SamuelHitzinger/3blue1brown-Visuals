# Author pre-submission repair

The r0 source `84d5129192df59d99b0f020a49741e4c8c907b104d2c625ceadacd23a720cdf7` and its nine native images were inspected before this edit. Findings and exact-image receipt are preserved in `proof-author-inspection-r0.md/json`. The material violet-label association weakness was author-originated, not an independent reviewer cue.

The repaired source adds a thin violet leader after the scaling action, with a small endpoint anchor on the current violet vector midpoint. The leader routes around the coefficient area and follows the moving vector; its horizontal detour contracts during translation. It ends 22px above the label center, clearing its own glyph bounds. No vector, original, label, camera or timing change was made. `verify-repair-preservation.mjs` checks that all original evaluated elements and camera deep-equal the frozen predecessor at 937 times.

`verify-proof.mjs` uses actual native `morphOutline` geometry in addition to compiler, timeline and LaTeX layout. It checks both leader endpoints' incidence, moving anchor incidence, every label against the leader, each vector's triangular arrowhead, and prior subject/label checks. Minimum measured glyph/stroke gap is 6.18px at 3.4416667s, between the teal coefficient and the leader. The original teal label remains unchanged: its isolated long vector makes the minor distance less ambiguous, while adding another leader risks needless clutter.

Fresh source-bound native witness images are requested for setup/context, scaling, leader introduction, closest interior passage, assembled chain, result, and tall result. The source is numerically checked but visually uninspected until those fresh images are viewed. No full expansion or playback claim.
