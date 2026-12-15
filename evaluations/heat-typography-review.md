# Independent heat typography check — 2026-10-06

Inspected actual 1920×1080 PNGs from the before/after gallery, `HeatMechanism` final frame, and `HeatBalanceType` final frame under `.runtime/heat-type-study/`. Read the revised `equation()` implementation in `examples/heat/scene.py`. No scene edits or full film render by this reviewer.

The common mathematical font scale improves malformed relative proportions: the equals sign and kappa no longer dwarf nearby fraction numerators. Both actual scene endpoints keep the bottom formula band separate from the plotted geometry. The longest limit formula is readable and has visible bottom margin; no clipping or geometric intrusion was observed. This is a layout pass for those sampled endpoints, not a pacing or whole-film pass.

One material mathematical-layout ambiguity remains in the mechanism endpoint: the separate substitution `δ=nh/R` directly precedes `2(cosδ−1)/h² → −n²/R²` without punctuation or a relationship separator. The resulting row can be read as one multiplied equality chain. Add an explicit semicolon/comma, or place the substitution as a separate small statement. A broad redesign is unnecessary for this finding.

No audio assessed. PCA spatial integration remains the primary next review.

## Separator follow-up — independently closed

Inspected the fresh 1920×1080 endpoint at `.runtime/heat-type-study/separator-fixed/images/scene/HeatMechanism_ManimCE_v0.21.0.png`. The visible gold semicolon now separates `δ=nh/R` from the white limiting expression. It removes the multiplied-equality-chain ambiguity without introducing clipping, crowding, or intrusion into the graph. The common font scale and bottom margin remain intact. The narrow typography finding is resolved in this actual rendered endpoint. This does not certify the full heat film, its timing, or animation continuity; audio is excluded at the user's direction.
