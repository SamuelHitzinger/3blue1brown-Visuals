# PCA explanation-completeness audit

2026-10-06. Independent PCA review; no production edits, GPU rendering, or audio assessment.

## Decision

The current argument is substantially more complete than the earlier drafts. The tiny-turn → square-change → signed average → improving-turn chain is now explicitly constructed and given about 130 seconds. I would not repeat the blanket diagnosis that the hard central proof is rushed.

Two bounded repairs remain warranted: define the optimization family before claiming “least error,” and explicitly connect the original variance definition to `u·Cu` before using eigenvalues as scores. Neither is a contradiction in the implemented numerical PCA. They are missing explanatory links for the declared viewer, who knows vectors and dot products but is new to covariance and eigenvectors. The first occurs at the opening; the most consequential algebraic omission occurs around 339 seconds.

## Evidence and scope

Read all 29 current narration beats, their concept/dependency declarations and limitations, the scene's objective/covariance/proof/eigen/spatial passages, the master timeline and relevant captions. Current narration strings are identical to the frozen master contract. Also read the central-proof redesign, previous full-master review, source and visual bookend reviews including the v2 closure, eigen-focus closure, project design/prerequisite requirements, and reference studies. No separate PCA notes file exists.

Current reviewed source hashes:

- `examples/pca/film.json`: `aa0093d891b8ee3041efac5add4992726a1bba56e2b04c6fa1aced9eb10a8323`.
- `examples/pca/scene.py`: `0a44cc2fab616fd34630e4c265ddff4c73ad5cc1276dcb3435dbdb056c297410`.
- Master captions: `4d3e02cb4ea42023e085648746034c94352783d0b64206e05777d94c496c9ba5`.

Newly decoded and inspected native master-v1 frames at 32, 76, 291, 340.8, 389 and 404 seconds. Files: `.runtime/visual-quality/completeness/`. These confirm the relevant rendered explanatory states, not continuous playback or all-frame quality. The latest bookend and split-b source changes were reviewed with their existing separate actual-frame closure evidence; they are not represented as already present in master v1. Their mathematical claims and narration are unchanged, so they do not close the two omissions below.

## 1. State the restricted problem before presenting its optimum

**Earliest scope gap: question/ruler/centering, 0–40.351 seconds.** `film.json:215` asks which one number yields least reconstruction error. At line 247 the film chooses a straight ruler, and at line 274 it chooses the mean, but neither passage clearly says these are the reconstruction family being optimized. The explicit “linear, squared-distance goal” does not arrive until the limits beat, 480.244 seconds (`film.json:1143`; `scene.py:396`). The new opening makes losing a vertical coordinate observable, which is useful, but does not supply that scope.

This is not a demand to discuss pathological encodings or information theory. The film itself later presents a curved pattern that can need a different representation. A viewer should know at the start that the result is optimal within straight-line reconstruction with average squared distance, rather than the best conceivable one-number representation. Shlens explicitly identifies linearity as the restriction on the possible representations in section III.B: [author's PCA tutorial](https://www.cs.cmu.edu/~elaw/papers/pca.pdf).

The centering passage also teaches what subtracting the mean does, but not why it is legitimate for the opening reconstruction question. The native 32-second frame shows “same shape / new coordinates”; it does not show an offset-error comparison. Translation preserving shape alone does not explain why a reconstruction line should pass through that particular point. This is a scope/justification omission, not evidence that the chosen mean or implemented result is wrong.

**Bounded repair:** establish “best straight-line reconstruction, measured by average squared distance” before or during the ruler beat. At centering, clarify that the average is remembered once and added back to reconstruct original measurements. Either explicitly bound the search to lines through the mean, or briefly show why shifting a fixed-direction line away from the mean adds squared error. The latter can be taught by a short offset comparison; it does not need a new matrix proof. Do not claim that an arbitrary translation leaves the numerical projection errors unchanged.

Reviewer's mathematical check: for a fixed unit direction u, let Q remove the component along u. Then mean ||Q(p-c)||² = mean ||Q(p-mean(p))||² + ||Q(mean(p)-c)||². The cross term vanishes because the centered points average to zero. Thus a line through the mean minimizes offset error for any fixed direction. This derivation is audit reasoning; the film currently does not show it.

## 2. Derive the variance/covariance identity before the eigenvalue substitution

**Core missing bridge: eigenvalue, approximately 339.389–342.514 seconds.** At 69.395–85.431 seconds the film defines `V(u)=mean((x·u)²)` (`scene.py:273–275`; actual 76-second frame). At 172.540–189.625 seconds it defines `Cu=mean((x·u)x)`. Around 339.389 seconds, narration simply states that variance is u dotted with Cu (`film.json:834,859`). Source `scene.py:341–370` starts its equation sequence at `V(u)=u·Cu`; the actual 340.8-second frame confirms that starting equality. It then carefully stages `Cu=λu`, extracting λ and applying unit norm.

The latter substitutions are correct and well supported. The prior equality is also correct, but it is a new connection to the original score, not its definition in this film. Without it, a newcomer can follow why an eigenvector stretches yet still have to trust the crucial claim that its stretch factor measures retained variance. The numerical equality 1.8225 is a useful check, not a general explanation.

**Bounded repair:** reuse the already-earned “project the average = average the projections” mechanism from the sideways sum. Project each weighted arrow `a_i x_i` along u instead of v: its coordinate is `a_i(x_i·u)=a_i²`. Therefore

`mean(a_i²) = mean(u·(a_i x_i)) = u·mean(a_i x_i) = u·Cu`.

A parallel gold component and its mean can visually connect the original variance gauge to the covariance arrow, followed by the existing λ substitution. This uses only the viewer's stated dot-product knowledge and the film's own previous averaging lesson. It does not require introducing covariance entries, matrix multiplication, or an external theorem.

Allow a short construction and a readable completed identity. The current interval from the “Our variance…” anchor to the substitution anchor is only about 3.125 seconds; cramming a new four-expression derivation into that interval would recreate the user's complaint. If revising the timeline, reserve roughly 6–10 seconds for the bridge and reclaim repeated introductory score-sweeping time if necessary. This is an editorial proposal, not a measured human reading threshold or request to regenerate audio now.

## Reconstructed argument and what already earns its claims

| Argument stage | Current evidence | Assessment |
|---|---|---|
| Compression → projection → centered unit coordinate | Opening scalar-storage example; ruler feet/residuals; translation; unit circle; `a=x·u`, reconstruction `au` | Mechanism is present. Scope/mean role needs repair 1. |
| Squared coordinates → retained variance | Defined average square; centered mean coordinate zero; live actual score | Sufficient definition for this audience. The implementation does not build the three sample squares promised in the visual description, but that mismatch does not itself make the mathematical definition incomplete. |
| Retained variance ↔ least squared residual | One-point right triangle, then fixed all-point retained/error total, 99–129 seconds | Explicit geometric reason; not merely a declaration that spread equals information. |
| Signed weights → covariance map | Positive and small weights, negative reversal, equal six groups covering all 36 points, actual mean | Correctly constructs the operation before naming it. No covariance prerequisite is silently required. |
| Tiny turn → coordinate increment | Frozen a/b, unit-circle radian meaning, tangent approximation, dot-product step, exact versus approximate magnified coordinate rail | Approximation is labelled and tested by halving; exact finite rotation is not confused with its first-order term. |
| Coordinate increment → square change | Two strips plus second-order corner; halve/quarter comparison; positive-example scope | The difficult local step is actually shown. A full Taylor theorem is unnecessary for this explanatory scope. |
| Signed `ab` average → sideways covariance | Explicit signed examples, all 36 terms, aligned aggregate component, averaging identity | Actual 291-second frame visibly supplies the crucial equality. |
| Improving side → stationary alignment | Same-baseline ±δ scores, improve in the signed direction, then zero perpendicular component; nearby nonoptimal cases | Supports why a maximum must be an eigenvector. The minor-axis counterexample correctly prevents “every eigenvector is a maximum.” |
| Eigenvector → eigenvalue → best score | Parallel stretch, unit reference, three legal substitutions, minor/max comparison | Needs repair 2 before the substitutions; otherwise coherent. An eigensolver algorithm is outside this film's “why” question. |
| Second component and plane | Real constrained perpendicular search, varying remaining variance, true two-coordinate reconstruction and residual | Honest 3D extension. A full theorem that greedy eigenvector selection gives the globally best rank-k subspace is not proved; the narration demonstrates the construction rather than explicitly presenting that theorem. Do not add a claim that the film proves all rank-k optimality. |
| Ties and high dimensions | Separate equal-spread inset; true original residual; visible three-feature view; unit four-half candidate; hidden input changes exact full dot product | Does not imply this dataset has a tie or that the 3D view certifies the high-dimensional answer. |
| Units, limits, recap | Recomputed direction under feature scaling; explicitly separate curved example; recap operates the established comparisons | Correct qualifications. “Standardized” is named without a recipe, but choosing/implementing a scaling procedure is not the promised core lesson. Latest recap reinforces prior links; it cannot replace a previously omitted derivation. |

## Pacing budget: what the evidence supports

Measured visual timeline totals (not voice-quality judgments):

| Passage | Seconds |
|---|---:|
| Question through error tradeoff, first nine beats | 129.192 |
| Covariance question and signed construction | 60.433 |
| Small turn, square change, sideways sum, turn comparison | 129.614 |
| Eigenvector through maximum choice | 58.045 |
| 3D second axis, plane, thickness/ties | 49.085 |
| High-dimensional rules and hidden-feature counterexample | 37.871 |
| Scaling, limits, recap | 49.494 |

The core proof gets 45.085 seconds for small turns, 31.006 for the square, 31.691 for signed averaging and 21.833 for the turn comparison. It is not squeezed into one brief transition. There is no evidence-backed reason to broadly lengthen that passage again. The remaining mismatch is local: a key score identity receives an assertion and about three seconds, while basic projection/score ideas have several separate 13–16-second beats. Repair that link, rather than extending every beat or adding unrelated gloss.

## Limits and stop condition

No mathematical contradiction was found in the reviewed implementation. Formal proofs of compactness, the spectral theorem, full rank-k optimality, or a numerical eigensolver are not required to satisfy the current core question. A clear scope sentence and a visible parallel-coordinate averaging bridge would close the material omissions identified here. The mean's role must be made explicit to the extent the opening promises optimization over line offsets.

This audit is not a human comprehension test, continuous normal-speed viewing, an audio/voice judgment, or a reference-parity verdict. It should not be converted into those claims after the two repairs. Acceptance for these repairs is narrower: a dot-product-only viewer can state the allowed reconstruction family, explain why the stored centered coordinate can reconstruct an original point, and derive why the covariance stretch at an eigenvector equals the earlier average-square score.


## Requested implementation handoff: separate approximately 20-second silent beat

Recommended placement: immediately **after `average_map` and before `small_turn`**. This is preferable to placing it immediately before the eigenvalue: the weighted-arrow construction and all-point average are still fresh, and u is nonoptimal. The scene can establish what Cu's forward component means before explaining why its sideways component predicts improvement. It also avoids accidentally suggesting the score identity holds only at an eigenvector.

Suggested ID: `variance_covariance_bridge` (the author may choose a consistent identifier). Known dependencies: signed coordinate a=x·u, variance as average a², multiplication of a vector by a signed scalar, and covariance as the all-point weighted average. The new beat explicitly teaches projection commuting with averaging; it need not assume that rule as another undeclared prerequisite. `sideways_sum` can later reuse this rule in the perpendicular direction.

| Provisional local time | Required operation |
|---|---|
| 0–2 s | Recall the same nonoptimal u, weighted arrows and Cu. Hold data/direction fixed. |
| 2–7 s | Project one actual weighted arrow a_i x_i along u. Its signed coordinate is a_i(x_i·u)=a_i². Attach the gold scalar to the actual component; connect it to the square established in spread. |
| 7–12 s | Include all 36 squared-coordinate contributions, using the existing complete-data membership/grouping. Average them; do not substitute an illustrative subset. |
| 12–16 s | Project the actual averaged arrow Cu along u and compare its component with that scalar on a common visual scale. The equal lengths should be observable before the identity is named. |
| 16–20 s | Hold `V(u)=mean(a_i²)=u·mean(a_i x_i)=u·Cu`, with the stable original variance referent. Finish on a clean state that can enter the small-turn proof. |

Suggested future script, not synthesized or claimed aligned to existing audio: “Project a weighted arrow onto u. Its coordinate is a times a—the squared coordinate. Average over all thirty-six points. Projecting their average gives the same result. So u dotted with C u is exactly our retained variance.” The timing above is an authored silent proposal, not measured narration. The changed contract must explicitly invalidate the old audio/caption alignment for subsequent beats until a separate future audio pass. No audio work is requested by this review.

Suggested early scope wording: “We will keep one coordinate per object, all on one shared straight line. Choose the line with the least average squared distance to the original dots.” At centering: “Remember the average once for the whole cloud. Subtract it before projecting; add it back when reconstructing.” A fixed-direction offset comparison can establish why a best line passes through the mean. If that justification is deliberately deferred, instead state that the demonstrated search is among lines through the mean; do not leave the broader offset optimization implicit.

The independent visual critic has separately requested the missing visible square/mean construction in the existing spread beat. That is consistent with this audit's observation that source and actual 76-second pixels show a gauge rather than the promised sample squares. Strengthening that visual evidence makes the new bridge easier to follow. It is a distinct rendering/mechanism deficiency from the two logical scope/identity gaps, and should not be conflated with incorrect variance arithmetic.

Root and the scene author received these recommendations. This reviewer remains independent of PCA production; no implementation or new-timeline acceptance is claimed here.
