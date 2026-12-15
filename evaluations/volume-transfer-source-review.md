# Volume transfer: independent source review

Date: 2026-10-06. Scope: mathematics, geometry implementation, and representational honesty of `examples/volume-transfer`. **Source-only; no renderer was instantiated and no frames were inspected by this review.**

## Findings

No material mathematical or implementation defect found in the reviewed source. No production edits were made. Encoded timing, legibility, occlusion and clarity of the trial resets remain pending visual review.

## Checked reasoning

- The declared velocity is `v(x,y,z) = (0.8x, -0.5y, 0.3z)`, with constant diagonal coefficients. The exact flow `exp(tA)` scales coordinates by `[exp(.8t), exp(-.5t), exp(.3t)]`. Differentiating this trajectory yields the stated velocity at the current point.
- The same 27 marker IDs and native mesh objects are retained. Deformation starts from saved original point arrays and multiplies by the same three factors each update, avoiding accumulated numerical stretching. Surface normal-sample points are transformed with the geometry. Tracer spheres become material ellipsoids; the notes correctly distinguish them from rigid balls.
- The initial cube has side 1.7 and volume 4.913. Its lengths remain coordinate-aligned under this particular diagonal field. Their product therefore equals the Jacobian determinant: `V(t)/V0 = exp((.8-.5+.3)t) = exp(.6t)`. At t=.8 the volume ratio is 1.6160744022, with x/z expansion and y contraction. No volume conservation is claimed.
- Each face-center arrow uses the current point `p` and endpoint `p + .75 * rate_axis * p`. This is a common scaling of the current velocity, not a finite-step displacement. The source's slowed playback is accompanied by mathematical elapsed-time labels; playback seconds are not represented as physical time.
- The finite relative change `(V(h)/V0 - 1)/h` is kept distinct from the instantaneous fractional rate `V'(t)/V(t) = .6`. Fresh trial intervals are .4, .1 and .02, giving .6781228758, .6183654655 and .6036144433 respectively. The limit arrow and final derivative do not assert equality of a finite quotient with .6.
- During each trial, the material group fades out, is reset to its original coordinates at t=0, fades in and moves forward to its new positive endpoint. The title explicitly says to restart the same box and shorten the interval. The quotient is hidden during the reset/forward motion and revealed only at the endpoint. This avoids depicting a continuous backwards flow as the original field's dynamics.
- The field formula and “LINEAR FIELD” label remain visible. The closing scope states that the same rate holds everywhere for this field. The notes explicitly disclaim a general nonlinear-field proof and do not use camera zoom as a small-volume limit.

## Independent numerical evidence

The four pure flow/rate functions were extracted from the source AST and checked without importing Manim or constructing a renderer. For t=.02, .1, .4 and .8, all 27 positions equal an independently assembled diagonal exponential map exactly at floating-point precision. The volume computed from the point-cloud extents agrees with `exp(.6t)` within `1e-12`; all finite rates agree with `expm1(.6h)/h` within `1e-12`. The film contract validator passes.

Results and hashes are in `.runtime/visual-quality/volume-source-independent.json`. Reviewed scene SHA-256: `22f52ef9d523e7fcba3416e39d1d16fce8fdd01a00e3d534a376103f8c6ab56b`.

The author's separate `output/volume-transfer-study/numerics-and-api.json` reports successful construction of 63 depth-tested surfaces, persistent marker transport, valid labels and finite-difference velocity errors below `7e-11`. Those API checks were read as supporting evidence; this independent review did not rerun the author script or treat those checks as rendered visual evidence. Its t=0 `fractional_secant` value is the function's continuous limit extension; the scene never displays the undefined raw quotient at h=0.

## Remaining visual checks

Verify the small .02 deformation is perceptible against the initial boundary; the finite-rate numbers remain readable through their endpoint holds; the reset fade cannot be mistaken for physical reverse flow; and native mesh occlusion, axis labels, titles and equations are clean from both camera angles. The requested 32-second structure is consistent at the intended 60 fps, but actual encoded duration and frame count still require a render.
