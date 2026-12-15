# Volume transfer — independent encoded visual review

Reviewed 2026-10-06. Production was read-only. Audio is excluded by user instruction.

## Verdict

**Revise before calling this a finished visual mechanism study.** The spatial deformation is real and readable, the reset trials are honest, and the finite rates visibly approach the stated limit. However, labels collide with the geometry in states the author endpoint checks missed. The product bridge is mathematically valid but visually underdeveloped compared with the stronger geometric passage. This is a useful transfer of several reference mechanisms, not evidence of reference-level overall craft or parity.

## Independent evidence and limits

Reviewed `output/volume-transfer-study/film.mp4`, SHA-256 `08b94fedbb6f04da706e962f60afb89ed563d378429f99e7ebcc34ff25e42ae2`. Independent PyAV decode: 1920 frames, 1920×1080, 60 fps, 32.000000 seconds, last PTS 31.983333 seconds; all 1919 frame intervals equal 1/60 second within numerical tolerance.

Independently extracted and inspected 64 timestamps spanning the whole film, with 0.1-second samples around each reset and 0.5-second samples through both camera turns. All eight contact sheets were viewed. Native 1080 frames were additionally inspected at 3.50, 10.00, 14.00, 16.50, 18.00, 20.90, 26.30, 27.00 and 31.90 seconds. Evidence and exact sample times: `.runtime/volume-critic/metadata.json`, PNGs and `sheet-00.jpg` through `sheet-07.jpg` in that directory.

This is source plus encoded still-sequence review, not continuous normal-speed playback. Full decoding establishes encoded continuity, not perceptual smoothness. No audio was assessed. The previous independent source audit was read separately; its numerical checks do not certify visual quality.

## Actionable findings

### 1. Reserve a clear band between the moving box and the length formulas

**16.50 seconds, with persistent crowding through the second-camera hold at 18–20 seconds.** The lowest front marker reaches the pink `Ly/Ly0` row. At 16.50 the marker meets the top of its slash, visually attaching the geometric corner to the equation. At 18.00 the box bottom sits immediately over the denominator area. This is an actual moving geometry/overlay collision, not a contact-sheet scaling artifact.

Evidence: native `.runtime/volume-critic/016.50.png` and `018.00.png`.

Fix: reserve a screen-space exclusion band above the formula row for the entire camera interpolation and maximum deformation. A slightly smaller camera scale presentation, an adjusted orbit elevation, or repositioned overlays can work, but inspect the maximum projected extent throughout 15–18 seconds. Do not validate only start/end frames, and do not shrink the math to solve it.

### 2. Axis labels need clearance across both deformation and reset states

**3.50–4.30 seconds:** the pink y label is largely hidden against the upper-left corner/edge of the initial cube. The contact sequence shows it becoming readable as deformation separates the corner from it. At 10.00–14.00 it remains inside a busy edge/ghost-line region.

**20.90 seconds, 26.30 seconds and the closing hold:** x sits directly against the selected white corner marker after the box resets to its initial size; its left stroke and the marker visually meet. The large deformed box at 18.00 has better separation, which is why an expanded endpoint check misses this. The closing film preserves this crowded small-box state until the end.

Evidence: native `.runtime/volume-critic/003.50.png`, `020.90.png`, `026.30.png`, `031.90.png`.

Fix: place axis labels outside the whole projected geometry envelope for every relevant camera angle and t in [0,.8], with short leaders if needed. Keep a stable axis association and visible pixel gap; do not make x look like the selected particle's name. Verify after every trial reset as well as the enlarged endpoint.

### 3. Use the 12.60–20.00-second product beat to expose the multiplication

At 12.60 the complete white equation `V(t)/V0 = exp(.8t) exp(-.5t) exp(.3t) = exp(.6t)` arrives at once. The three source multipliers remain in separate colored rows, but their colors and visual identities are dropped in the product. The following camera orbit changes the silhouette and helps depth, yet performs no new operation connecting the colored lengths to the volume quantity. The viewer supplies that connection from prior knowledge. This is valid for the declared prerequisite “volume is a product of lengths,” but it is the weakest explanatory bridge in the study and spends roughly seven seconds repeating the result.

**Preferred minimal fix within the existing beat:** keep the three product factors gold/pink/green; reveal or transfer one factor at a time from its existing length expression, briefly emphasize the corresponding edge family, then combine the three exponents into .6. Keep a stable `V(t)/V0 =` anchor and avoid overlapping whole-equation crossfades. Retain the orbit only where it reveals the compressed y extent.

**Stronger optional fix:** during the same beat expose a base-area patch and its perpendicular height, mapping x×y to area and then ×z to volume, before the exponential product. This costs more composition work and is not required to repair the present study. Do not animate sequential axis deformation as though it were the actual simultaneous flow; if using staged factors, mark it as a factorization of the already-computed endpoint.

A small numeric endpoint ratio (about 1.616 at t=.8) could help answer “does overall volume grow?”, but is secondary to preserving the factor identities. More decorative motion or a larger orbit would not repair this bridge.

## What the actual samples support

- **0–4 seconds:** changing projected directions establish genuine three-dimensional depth. The 27-point arrangement is spatially coherent, and the selected larger white marker stays on the same corner. The frame is centered and unclipped. The y label issue is distinct from the otherwise useful opening orbit.
- **4.30–10.00 seconds:** the gold extent grows strongly, green height grows moderately, and pink extent contracts while the initial ghost remains subordinate. Velocity arrows point outward along x/z and inward along y. Fixed camera during deformation makes this comparison interpretable. The large arrow disparity reflects the field rather than fabricated equal-length arrows. Ten to twelve seconds gives a useful endpoint reading hold.
- **12–20 seconds:** both perspectives show the same deformed material. Geometry and markers stay tied together; no object replacement, flat faux-depth plane, or large mesh corruption appears in the samples. The second orbit makes the pink extent easier to inspect, although the product inference and formula clearance need the fixes above.
- **20.60–27.50 seconds:** short fades visibly reset the box, the h readout changes between trials, and each trial then advances forward. This does not look like a continuously reversing physical trajectory in the sampled sequences. Quotient values appear only at completed endpoints: .6781, .6184, .6036. The roughly one-second endpoint holds are short but the stable location and repeated template make the comparison feasible. Continuous playback is still needed to certify reading pace.
- **25.50–26.30 seconds:** the .02 deformation is honestly small. It is only a few pixels at some edges at native resolution and is not a strong standalone visual demonstration of volume change. The explicit h label and readable .6036 result carry the limit argument. Do not exaggerate it or pretend that camera zoom is the mathematical limit. A persistent small endpoint comparison/history could improve the inference if testing shows viewers cannot retain the three numbers, but the current three trials are already meaningfully distinct in the sample sequence.
- **28.60–32 seconds:** the final identity is legible, and its linear-field scope line is clear. The arrow to .6 in the prior trials avoids falsely equating finite secants with the instantaneous derivative. This closes the stated diagonal linear example; it does not prove a general nonlinear divergence theorem.

## Reference comparison

Comparison uses the previously viewed actual workshop evidence `research/frames/workshop-3341.jpg`, `3905.jpg`, `4605.jpg`, `4837.jpg`, the saved workshop analysis, and the accepted PCA spatial-proof-v4 sampled evidence. Those do not amount to new continuous reference playback.

The study successfully transfers a single coherent spatial world, stable equations, persistent current objects, subordinate initial-state geometry, and camera motion that reveals noncoplanar extents. The equation/geometry crowding violates the reference's separation of fixed explanatory text from the active world. The all-at-once white product also falls short of the semantic continuity used in the strongest reviewed PCA mechanism passages: it summarizes an inference that the animation could earn directly. Dark background, shaded markers and orbiting a box are insufficient by themselves to claim the requested standard.

After the two layout repairs, recheck native frames through the full orbit and all reset states. After a bridge revision, inspect its actual transitional glyphs and factor-to-edge correspondence. Continuous normal-speed visual playback remains an explicitly separate check; neither the 64 samples nor a clean decode closes it.


## V2 follow-up — 36-second revision

Reviewed 2026-10-06. **The two required layout repairs and the product-bridge revision are supported by the new encoded samples. No remaining blocking visual finding was found in this follow-up.** This closes those specific findings for the linear-field study, not continuous playback quality or broad reference parity.

### Independent media evidence

`output/volume-transfer-study/v2/film.mp4`, SHA-256 `e2f93947c1150b16ace15e4410f4b44c8fcf56c20d463175702432a807c287bf`. Independent complete decode: 2160 frames, 1920×1080, 60 fps, exactly 36.0 seconds; all adjacent PTS intervals equal 1/60 second within numerical tolerance. The extra four seconds are in the product passage; fresh trials now occupy 24–32 seconds and the conclusion 32–36.

Independently extracted and viewed **93 timestamps**: the whole film, quarter-second samples from 12 to 24 seconds, and 0.1-second samples around the three resets. All eleven resulting contact sheets were inspected. Native whole-frame checks additionally covered 3.50, 13.75, 16.50, 19.25, 21.25, 24.90 and 30.50 seconds. Exact timestamps/hash/decode metadata and images: `.runtime/volume-critic/v2/metadata.json` and the files beside it. The author's separate 122-sample evidence was not substituted for these independent extractions. Source was read to corroborate timing and object semantics only.

### Prior findings closed in sampled pixels

1. **Equation band:** the box remains visibly above the length row throughout the sampled deformation and the second orbit at 17.5–20.5 seconds. Native 19.25 shows a clear gap under the front-bottom corner. The former marker/slash collision is gone. The slightly smaller projected world still has readable depth, extents, interior markers and initial-state scaffold; it has not been reduced to an unusable thumbnail.
2. **Axis labels:** y is outside the initial cube at 3.50, rather than buried at its corner. Both x and y remain separated during the second orbit and every reset. Native 24.90 and 30.50 show the smaller reset box with x above/right and a clear gap from the selected white corner. z remains below the fixed field equation. No label/box or label/formula collision appears in the sampled envelope.
3. **Product bridge:** the bottom volume anchor appears first; the gold, pink and green exponential factors are copied from their respective length equations while the matching edge family is emphasized. A viewer can now follow which geometric dimension contributes each multiplier. The world holds its already-deformed endpoint during the factorization, so this does not pretend the physical flow happens along one axis at a time. All three colored factors remain visible during the later orbit. The product then becomes the summed exponent and finally .6t at a stable left anchor. Sequential disappearance/appearance avoids the previous whole-expression overlap problem.

### Transition and pacing observations

The transfer at 13.75 briefly places the moving gold e over the anchor's equals sign before it reaches its destination at 14.00. This is a short path crossing, not a malformed held equation or unrelated-glyph morph. It is **optional polish**, not a reopened blocker: a shallow arc that approaches from above/right could keep the moving term off the equals sign. The pink/green sampled transfers remain identifiable, and the completed equations are clean.

At 20.75–21.00 the old factors are removed before the summed exponent appears; at 21.75–22.25 the sum yields to the simplified exponent. Native 21.25 confirms complete readable `(0.8-0.5+0.3)t` typesetting. The simplified result has a useful approximately 1.8-second hold. The additional four seconds are spent on actual factor-to-geometry correspondence and readable algebra, rather than simply extending the former static product.

The three forward trials still reset explicitly, with h changes at their faded boundaries and result numbers appearing at the endpoints. The numeric sequence .6781 → .6184 → .6036 remains readable and correctly distinct from .6. The .02 trial remains a very small honest deformation; this revision does not make it more visually conspicuous. That previously stated limitation remains, with the labeled numeric comparison carrying the limit argument. The closing identity and scope are unchanged in meaning and clean in the samples.

### Remaining evidence boundary

This follow-up supports the requested local repairs and a stronger transfer of the reference mechanism: semantic color survives from geometry to factors, and the product is built rather than merely announced. It does not supply continuous normal-speed viewing, user comprehension testing, a general nonlinear-field proof, or reference-level overall parity. No audio work was performed. No further production revision is required by these sampled findings; the optional gold-factor path improvement should not be represented as necessary mathematical repair.
