# Independent pre-render audit: PCA v5 and heat transfer example

Source-only review. No v5 film certification; actual motion, narration and clause alignment remain to be inspected after rendering. Reviewer has edited timing helpers, but has not authored or edited either film's script or scene.

Confirmed PCA source: **1,038 narration words, 29 beats**, including `small_turn`, `square_change`, `sideways_sum`, and `turn_comparison`. Heat source: **1,371 words, 19 beats**.

## PCA: fixes before an expensive render

### P1 — Area build copies the exact increment into an approximate increment

`examples/pca/scene.py:504–506` uses `TransformFromCopy(rail_gain, gain_copy)`. `rail_gain` represents `aδ−a = a cosδ+b sinδ−a`; `gain_copy` represents `δb`. These are deliberately different quantities in the preceding comparison. The narration says “Copy those same lengths,” so the transformation asserts a false correspondence.

For the actual tracked point, `a=3.170179658`, `b=1.404945534`, and initial `δ=0.16`: the exact gain is **0.183341596**, whereas the strip's source length should be **0.224791285**. That is a 22.6% difference relative to the exact gain, before considering the explicitly different magnifications.

**Correction:** Create a visible approximate-gain segment ending at the green `δb` marker and copy that segment. Keep the exact yellow gain distinct. This is a correctness correction, not polish.

### P1 — Actual first-order conclusion still needs the approximation-error bridge

The script now clearly says the area diagram squares a coordinate approximation, not an exact finite rotation. That prevents a false equality. But “the approximation improves as the turn shrinks” is weaker than the fact needed to infer the *exact* variance's first-order change. An error tending to zero can still dominate a first-order term.

**Correction:** Define `δ` as an angle in radians, then show or explain that the exact-versus-linear coordinate gap is second order. With fixed `a,b`, the error magnitudes here are approximately **0.041450, 0.010259, 0.002551** at `δ=0.16,0.08,0.04`; each halving reduces error by about four while `δb` halves. Keep the exact comparison visible during a shrinking-turn demonstration, or state the equivalent tangent/cosine justification. This closes the bridge from the approximate square to the actual derivative without requiring a calculus lecture.

### P1 — “Advice disappears” is spoken before the scene reaches the optimum

`turn_comparison` ends with a 14° turn from the 8° reference, i.e. global **22°**. The optimum is **28°**. Its displayed covariance arrow/component is fixed at the reference throughout the comparison. Nevertheless, this beat says, “At the maximum, that sideways advice disappears.” Actual disappearance happens only in the following `eigenvector` beat.

**Correction:** Move that sentence to the following beat, or finish the comparison at the optimum using a live covariance component for the final advance. Preserve the fixed baseline arrow during the plus/minus experiment, but label it as baseline advice.

### P2 — Two visually unequal lengths carry the same scalar claim

`sideways_sum` draws its accumulated mean with scale **3.5**, then draws the equal `Cu` projection with scale **1.8** (`scene.py:557–568`). The scalar identity is mathematically correct; the two visible lengths cannot be compared directly and have no scale disclosure.

**Correction:** Use a common scale and comparable baselines for the matching step, or visibly rescale with a labeled magnification before asserting correspondence. The weighted example's separate scale can be legitimate if its role is clear.

### P1 — Current cue contract cannot align the important internal actions

Each central beat currently supplies only its opening phrase as a cue. `beat()` still uses fixed action weights and never consumes `cue.time` or `cue.end_time`. Phoneme-aligned opening timestamps therefore do not align “Halve delta,” “Halve it again,” negative contributions, all 36 contributions, or the opposite-turn comparisons.

**Correction:** Add distinct phrase cues for these operations and make the relevant action boundaries consume matched times. For unmatched phrases, keep explicit estimated status and inspect manually. Do not call the scene phrase-aligned merely because its timeline contains phoneme timestamps.

At audit time `output/pca/timeline.json` was still the older **28-beat** narration, lacking `turn_comparison` and containing the old central text. The root already plans regeneration. Rendering v5 against this file is invalid even if total duration could somehow be made to match.

## PCA relationships that are now sound in source

- Exact coordinate uses `a cosδ+b sinδ` in a frozen orthonormal frame.
- Area construction explicitly selects positive `a,b`; it does not pretend unsigned areas handle negative contributions.
- The two strips halve and corner quarters with `δ`, and numeric areas come from the actual fixed values.
- Signed weighted components use `aᵢbᵢ`; all 36 points enter the true mean. Numerical equality with `v₀·Cu₀` is asserted.
- Equal positive/negative test turns are recomputed from one baseline and the scene verifies their variance ordering for this example.
- The 3D special-case preservation is disclosed, and the high-dimensional calculation explicitly introduces a new candidate direction.

These are source findings, not evidence that a novice can perceive the rendered relationships.

## Heat: scope and unearned steps

The supplied finite-profile solution is mathematically consistent: mean 20 is conserved, frequency `n` has rate `κn²/R²`, cosine and sine modes share the rate, and at `τ=1/8` retained factors are about 0.8825 and 0.1353. The script explicitly excludes Fourier completeness and coefficient recovery; those exclusions are appropriate and do not break the promised finite-example solution.

**Remaining targeted gaps:**

1. **Shifted-sine identity is still asserted at its hardest geometric step.** `sine_geometry()` draws symmetric vectors, chord midpoint, average arrow, and three separate height rails. It never labels or constructs why the average vector has length `cosδ` along the original direction, nor visibly adds the two heights. For an audience without trigonometric addition formulas, this is the step that earns `sin(a−δ)+sin(a+δ)=2 sin(a)cosδ`. Add the symmetric right-triangle/projection relation, label the `cosδ` factor, and combine the matching vertical components.
2. **Narrated slope experiment is missing.** `slope-tool` says to move a little ruler along a graph and shrink it. The source only reveals three fixed points, two fixed segments, and fixed-spacing rulers. `name-equation` says spacing shrinks but changes temperatures instead of `h`. Either implement the promised move/refinement on a fixed underlying temperature profile or change the narration; manipulating sample temperatures is not a spatial-resolution limit.
3. **Periodic seam counterexample is missing.** `seam-test` mentions whole-number versus one-and-a-half cycles and smooth slope matching. The scene only highlights equal endpoint values of the original mixed profile. Show the noninteger wave and its derivative mismatch, or narrow the spoken claim. Sine with 1.5 cycles can have matching endpoint values while failing slope matching, so the derivative evidence matters.
4. **Superposition's operator evidence is absent.** `sum-law` shows two curves, their sum, and one tracked position, but no three-point stencil outputs `Df`, `Dg`, or `D(f+g)`. The distributive argument in narration is correct; the claimed visual mechanism is not present. Show the same local stencil on all three rows, with color-matched terms/outputs that add.
5. **Name the operator precisely.** `name-mode` narration says “spatial heat operator,” while its formula displays the angular curvature multiplier `−n²`. Clarify whether the named operator is `∂²/∂θ²` (eigenvalue `−n²`) or the full heat generator `(κ/R²)∂²/∂θ²` (eigenvalue `−κn²/R²`). Also label the `square-bridge` numeric plot's implicit `R=1` if retaining general `R` in the formula.

The heat author's audit currently describes some of these visual requirements as “Covered” or “Central gap repaired.” Those labels should remain provisional until the missing operations are rendered and inspected. Its `plan_only_no_speech_no_render` metadata is also stale relative to existing heat artifacts; provenance should distinguish planning status from actual render/review status.

## Next actual-film review

Inspect the corrected PCA central passage at natural playback speed with its new narration, then the restored-cloud transition. Sample exact/approximate gains, area half/quarter scaling, negative contributions, equal aggregate coordinates, and disappearance at the optimum. Check every new clause cue against its actual action. For heat, inspect the identity/limit/superposition mechanisms before accepting complete explanatory coverage. Voice realism remains pending unless the reviewer can actually hear it.
