# Original divergence transfer study

This is a 36-second silent visual mechanism study, not a complete divergence lesson or a narrated finished film. User direction overrides the skill's narration sequence. No narration is synthesized, listened to, or evaluated. The reviewed 32-second v1 film remains at `output/volume-transfer-study/film.mp4`; revised renders and evidence are versioned under `output/volume-transfer-study/v2/`.

## Intended inference and scope

Question: how can a box expand overall when one direction contracts? Assumed knowledge: coordinates, volume as a product of three lengths, exponentials, derivatives, and the coordinate definition of divergence. The film establishes the geometric meaning for one constant diagonal linear field, not arbitrary nonlinear velocity fields.

Original example: A=diag(.8,-.5,.3), v(x)=Ax. Exact flow Phi_t(x)=exp(tA)x. The Jacobian is diag(exp(.8t), exp(-.5t), exp(.3t)); its determinant is exp(.6t). Thus V(t)=V0 exp(.6t) and V'(t)/V(t)=.6. The finite quotient (V(h)/V0-1)/h is only approximately .6; it tends to .6 as h tends to zero. The final equation uses the exact derivative, never equality of the finite quotient and .6.

The initial cube has side 1.7 world units and 27 named markers on a 3-by-3-by-3 lattice. Because this field is linear everywhere, its size is arbitrary; the same fractional rate holds for every smaller neighborhood. Camera zoom is not a mathematical small-volume limit. No spatial-limit proof is claimed.

## Earned bridges

- 0–4s: moving viewpoint reveals three noncoplanar extents; coordinate labels face camera.
- 4–12s: the SAME cube deforms under one state variable; face-center arrows are proportional to actual v at those moving points. x/z expand, y contracts. Initial cube remains as a subordinate reference.
- 12–24s: transfer each exponential from its existing length expression to the stable volume-ratio anchor, preserving gold/pink/green identity and emphasizing the corresponding four-edge family. This stages the factorization of one fixed endpoint, not sequential deformation. A second camera angle makes the contracting dimension available for inspection while the complete colored product holds. Then the three exponents combine and simplify at the same right-hand anchor.
- 24–32s: three fresh trials start at the same original cube and run forward for .4, .1, and .02. A brief fade separates trials; header explicitly says restart. Quotient is shown only at completed endpoints. This is parameter comparison, not backwards physical time.
- 32–36s: the limit is named as divergence, with linear-field scope visible.

## Representational ledger

The material boundary is an open mesh, explicitly labelled, allowing inside/back markers to remain visible. Its 24 surface strips, 12 edge tubes and 27 marker surfaces use native OpenGLSurface and depth testing. There is no fabricated 2D projection or translucent skin. Markers retain identity through every state and trial. The selected white front-lower corner marker retains color. Sphere meshes themselves deform with the flow; they are material marks, not rigid balls.

The face arrows represent velocity, with displayed length .75 times the world velocity magnitude. They are not finite displacements. The whole flow is slowed for inspection; elapsed t and trial h are mathematical time, not playback seconds. No conservation of volume is asserted; particle identity/count is conserved, while volume increases and material density would decrease. Density is outside scope.

## Source and reference evidence

MIT Teaching and Learning Laboratory, *Divergence Instructor Guide*, page 7, describes material-boundary motion and the connection between volume change and divergence: https://ocw.mit.edu/courses/res-tll-004-stem-concept-videos-fall-2013/a70a54d5fecaa8b36a414ace76a9c257_MITRES_TLL-004F13_Div_IG.pdf . Read as text on 2026-10-06; not watched as video. Our diagonal example and calculations are original.

Read the packaged reference-analysis, animation-source-study, visual-reasoning and animation-workshop materials. Transfer mechanisms are persistent semantic objects, real depth, subordinate initial-state history, shared-state geometry and stable typography. The packaged workshop's camera-depth reference is 33:52–35:34; fixed equations 45:35–45:44 and label depth treatment 47:41–48:16. This author did not newly watch those clips. No creator footage, source code, narration or assets are copied into this study.

## Checks and pending review

Run `.venv/Scripts/python.exe examples/volume-transfer/check.py` for exact flow differential checks, determinant/side-volume agreement, trace and secant-limit checks, persistent marker-center transport, native mesh construction/depth flags, MathText construction/width limits and contract validation. It does not instantiate a renderer or render any frames.

The independent v1 encoded-frame review found corner/formula contact during the orbit, an obscured y label, and x/corner crowding after trial resets. V2 uses camera scale .93 (previously .82), leaves math size unchanged, and extends the world-axis endpoints to [4.4, 3.2, 1.95]. These are presentation changes; analytic positions, rates and physical time remain unchanged. Subdued surface-frame strips leave the colored edge directions unambiguous. During factor transfer, nonselected edge families dim; no geometry changes or false sequential physical stretching are introduced.

Set `VOLUME_OUTPUT=output/volume-transfer-study/v2` for checks, rendering and inspection. `inspect_video.py` decodes the actual encoded file, requires 1920x1080 at 60fps and exactly 2160 frames/36s, checks every presentation timestamp interval, copies it to that version's `film.mp4`, saves timestamped PNG evidence and writes `encoded-video-report.json`. This study deliberately has no audio stream. Numerical/API construction and actual pixel review are separate gates. Independent v2 critique remains pending until the new encoded film is reviewed; neither source checks nor sampled stills certify continuous normal-speed playback or reference parity.

V2 author verification completed: 2160 decoded frames, 36.000 seconds, exact 60 fps presentation intervals, no audio; numerical/API checks pass. Sampled actual-frame layout and transition evidence is recorded in `output/volume-transfer-study/v2/revision-notes.md`. This is not independent acceptance or continuous playback review.
