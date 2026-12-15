# Heat v2: focused proof timing revision

The independent full-film review (`evaluations/heat-film-review-1.md`) found one material pacing defect: the shifted-sine setup consumed almost 18 seconds, while the completed height sum survived only about a quarter second. Mathematical mechanisms and sampled endpoints elsewhere were consistent.

## Change

The narration is unchanged. Four exact sentence cues replace the single cue for `shifted-waves`. Existing audio is reused. Each construction has a bounded action duration; remaining time before the next sentence becomes an explicit reading hold.

| Event | Measured phrase start | Maximum action duration | Result available by (planned) |
|---|---:|---:|---:|
| Circle and original radius | 222.012 s | 1.6 s | Approximately 223.5 s; setup starts at beat boundary |
| Original sine-height rail | 233.187 s | 1.1 s | 234.287 s |
| Symmetric vectors, projection triangle and heights | 238.587 s | 2.3 s | 240.887 s |
| Neighbor sum beside two copies of average height | 243.012 s | 2.0 s | 245.012 s |

The beat ends at 252.534 s, leaving approximately 7.52 seconds of completed final comparison. Actual values are recorded by `renderer-proof.json` after production render; the table is the schedule, not a claim about already inspected playback.

The average-height source remains as a dim visual reference. Two copied average-height segments now form a white stack beside the colored neighbor-height stack, on the same baseline. The earlier “2 × average height” label is supported by these equal lengths rather than replacing the evidence. Its source label moves above the rail to avoid overlap with neighboring labels.

## Regression and scope

`check_scene_clock.py` passes global-to-local cue conversion, lazy shared-tracker targets, bounded-action holds and actual-renderer frame accounting. Its simulated final comparison hold is 7.533 seconds at 15 fps. Production scheduling now reads `renderer.time` after each action and fills to the cumulative target frame, avoiding drift from nested action quantization.

The revised 19-second geometry smoke renders successfully. Frames in `v2-stack-smoke.jpg` check construction and parallel stack layout, not production pacing. The average-height label was moved above its rail after that smoke to remove observed label overlap.

Other multi-stage sequences were inspected for the same finish-and-immediately-clear pattern. The full-film reviewer already verified useful result holds for frequency-squared curvature, exponential refinement and the final prediction; they remain unchanged. The sum-law display persists into the following Fourier-coefficient beat, so it is not immediately discarded at its boundary. No broad mathematical or narration rewrite was made.

Full production source and contract snapshots are in `output/heat-v2/scene-v2.py` and `output/heat-v2/film-contract-v2.json`. Independent inspection of the new actual endpoint sequence remains required; neither a timing schedule nor these regressions certifies explanation quality or natural narration.


## Actual production result

`output/heat-v2/film.mp4` rendered and assembled successfully, 854×480 with AAC narration. Encoded duration is 626.4 seconds versus measured 626.3365 seconds, a 0.0635-second difference (under one 15-fps frame).

The renderer's actual anchored-action evidence records:

- Circle/radius finishes at 223.467 s, then holds 9.733 s.
- Original sine height finishes at 234.267 s, then holds 4.333 s.
- Symmetric projection proof finishes at 240.867 s, then holds 2.133 s.
- Matched stacks finish at 245.000 s, then hold 7.533 s through 252.533 s.

Author inspected encoded frames at 224, 234.5, 241, 245.3, 248.5 and 252.2 seconds, retained in `v2-actual-proof.jpg`. The completed colored and doubled-average stacks persist across the final three frames. This is actual temporal-sample evidence, not continuous viewing or sound review. A minor dimmed-SVG-label background artifact is visible above the retained average rail after stacking; it was disclosed to the root for independent review. No creator-similarity certification is made.
