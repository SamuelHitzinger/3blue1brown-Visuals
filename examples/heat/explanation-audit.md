# Heat-ring explanation audit

Status: scene implemented and silent 19-second geometry smoke rendered and sampled. Root generated measured narration and reports the user selected am_michael; the author has not listened to the complete film. The production-duration render and independent review remain pending. This is the author's reasoning audit, not an independent film verdict.

## Input and promise

The original lecture notes intentionally skip the reason for frequency-squared decay. The film promises to solve one supplied finite Fourier profile on a uniform insulated thin ring, for an audience familiar with functions and sine waves but unfamiliar with calculus, PDEs and eigenfunctions. It does not promise a Fourier completeness proof or a coefficient-finding algorithm.

The physical assumptions matter: uniform cross-section and material, constant diffusivity, no heat exchange with surroundings, and negligible temperature variation across the wire. Graph height encodes temperature; it is not displacement of the metal. The ring is a one-dimensional periodic domain. A planar ring and linked plot convey its geometry adequately.

## Gap repair

The missing implication is repaired across `slope-tool` through `exponential`, rather than narrated as an unexplained fact:

1. Temperature difference divided by physical distance measures slope. Downhill heat flux is proportional to this slope, under the model's constitutive assumption.
2. Incoming minus outgoing flux gives retained heat. Dividing by the piece's size gives temperature change. These two spatial divisions yield `[T(x-h)-2T(x)+T(x+h)]/h²`.
3. A peak cools, a valley warms, and a locally straight sloping profile has balanced flows. The last case prevents the misconception that slope alone determines local cooling.
4. A sine wave shifted by plus/minus a small phase has a neighbor sum of `2 sin(a) cos(delta)`. Symmetric unit-circle vectors make the identity visible.
5. Subtract the center twice. The remaining factor is `2(cos(delta)-1)`. A unit-circle chord has squared length `2(1-cos(delta))`; chord/arc tends to one. Hence this factor divided by `delta²` tends to minus one. This geometric limit is motivated, not presented as an epsilon-delta proof.
6. Moving physical distance `h` advances an n-cycle wave by `delta=n*h/R`. Divide by `h²` and take the limit: curvature is `-(n/R)²` times the original wave.
7. Heat balance therefore scales this shape toward its mean with amplitude rate `A'=-(kappa*n²/R²)A`. Equal fractional rate yields exponential decay. Refining short multiplicative steps motivates the continuous curve before naming its formula.

The derivation uses elementary unit-circle geometry and the rule for squared distances. These are introduced by the visual instrument; the script must not assume prior knowledge of trigonometric addition formulas. Rendering must keep the construction legible long enough to follow.

## Sources and attribution boundaries

- [MIT differential equations notes, section 29.1](https://math.mit.edu/~poonen/03/notes.pdf) grounds Fourier's law, local heat balance and curvature. Its example is a rod with fixed-end conditions; it is not cited as a ring solution.
- [Gilbert Strang, section 4.1, printed page 329](https://math.mit.edu/~gs/cse/websections/cse41.pdf) verifies sine-mode substitution, n-squared coefficient rate and exponential evolution. Its fixed-end example also differs from the ring.
- Periodic boundary conditions, `x=R*theta`, integer sine and cosine modes, and the exact finite ring example are derived in this plan. The source descriptions explicitly mark that extension.

No source narration or creator artwork is copied. The reference corpus informs continuity and proof-by-transformation; it does not certify this unrendered plan's similarity to any creator.

## Completeness ledger (plan coverage, not a film-quality verdict)

| Notes requirement | Film evidence | Status |
|---|---|---|
| Ring model and physical assumptions | `ring-question`, `limits` | Covered |
| Periodicity including seam behavior | `seam-test` matches value and direction of change; noninteger counterexample | Covered |
| Conservation of average | `mean-stays` pairs equal internal transfers | Covered |
| Why frequency is squared | `flux-tool` through `square-bridge` | Central gap repaired |
| Exponential time factor | `decay-law`, `exponential` | Motivated via refined multiplicative steps |
| Meaning of eigenfunction | `name-mode` names observed shape preservation after demonstration | Covered |
| Why components can be added | `sum-law` distributes linear local rule over two fields | Covered under constant diffusivity |
| Supplied finite Fourier profile | `fourier-recipe`, `solve-profile` | Exact finite example covered |
| Prediction at tau=1/8 and long time | `answer` | Covered; uniform state is asymptotic |
| Arbitrary-profile representation theorem | Explicitly excluded from scope | Deferred, not silently assumed |

## Numerical verification performed

One-off Python calculations used `R=2.3`, `kappa=0.7`, `theta=0.37`. Central spatial differences with `h=0.001` approximated the exact sine curvatures for n=1,2,4 with maximum absolute error `7.60e-7`. At physical times 0, 0.5 and 4, centered temporal/spatial differences for the proposed solution gave heat-equation residual below `8.24e-8`. A 4096-point periodic mean stayed 20 within `1e-10`; endpoint value discrepancy stayed below `4e-15`.

At tau=1/8, retained fractions are `0.8824969026` and `0.1353352832`; amplitudes are `5.2949814155` and `0.2706705665`. The initial finite profile, periodic derivative and radius scaling also follow directly from its formula. Numerical checks support implementation planning; the analytic argument supplies the mathematical justification.

## Pacing and implementation risks

The initial script contains roughly 1,400 words and 31.2 seconds of explicit trailing pauses. Its 10–14 minute target is provisional. At 130 words/minute it leaves limited additional time for the hardest visual constructions. Measure the real narration and expand holds or script where reconstruction fails; do not speed through the central proof to meet the target.

The ring, material marker, mean, temperature graph and mode coefficients must remain one computational world. Unit-circle and finite-difference instruments should emerge from the tracked sample, then return to the same sample. Scene labels are not a substitute for these operations. The scene now consumes matched Kokoro phoneme cue times to anchor its principal operation in each beat; other internal operations retain explicit relative timing. Actual spoken-referent alignment, motion continuity at production pace, natural voice quality and creator similarity remain unverified.


## Implemented visual repairs after independent source review

`scene.py` now supplies an actual moving/shrinking secant on a fixed quadratic profile; a shrinking three-point spacing on another fixed parabola; a 1.5-cycle seam counterexample with opposing endpoint slopes; a symmetric right triangle with unit hypotenuse and `cos(delta)` projection; copied neighbor heights stacked to exhibit their sum; signed stencil outputs for both modes and their sum; and the correctly scaled full heat operator. The frequency plot explicitly sets R=1. The radius experiment uses two differently sized rings evolving at one physical time.

The latest smoke rendered all 19 beats with 60 animation/wait operations. Sampled frames show the central geometry at useful scale without a fixed text panel. The final physical ring color equals its computed temperature color at tau=5. These checks establish executable mechanisms and some layout evidence; they do not establish novice comprehension, temporal clarity, complete audiovisual alignment, or creator-level similarity. See `render-check.md` for exact evidence and remaining limits.
