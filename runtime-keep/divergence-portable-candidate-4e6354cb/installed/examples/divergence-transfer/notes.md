# Why local divergence becomes boundary flux

Original silent lesson derived from the mathematical content of MIT OCW 18.02 V10 notes. The source PDF, source wording, and source artwork are not included in this authored example. The official source and explicit page coverage are recorded in `note-coverage.md` and `film.json`.

## Scope

The central lesson explains outward orientation, signed normal flux, opposite-face differences, the local derivative limit, shared-face cancellation, volume sums, the boundary area-vector limit, and one exact radial-sphere example. It assumes vectors, dot products, partial derivatives, integrals as weighted limits, and known sphere area and volume. The final smooth-boundary argument is a geometric proof outline, not a full analytic convergence proof. The two further applications and the formal simple-domain proof in the notes remain declared follow-ups.

The lesson is authored for 406 seconds at 60 fps, with no generated or attached audio. Its timeline has provisional visual cue times; these are not forced-aligned narration measurements. Script text is editorial content for the silent lesson and would require separate audio production and timing validation if narrated later.

## Source organization

- `model.py`: renderer-independent exact field, oriented faces, cells, partitions, and analytic sphere patch weights.
- `scene.py`: reusable shared-interface, exterior-accounting, and lower-corner refinement mechanism. `DivergenceMechanism` also exposes this as a bounded focus.
- `prelude.py`: opening geometry and the actual shrinking/restored cell.
- `lesson_parts.py`: original tangent-staircase and sphere geometry with analytic checks.
- `lesson.py`: area-vector boundary bridge, theorem, sphere calculation, and assumptions recap. `BoundaryFocus` renders this bounded passage.
- `full_scene.py`: `DivergenceLesson` assembles all passages; `OpeningFocus` includes the opening and its actual shared-interface handoff.
- `film.json`: concept prerequisites, original editorial script, visual operations and authored durations.
- `build_timeline.py`: portable timeline creation with an explicit output directory.
- `check.py`: numerical and contract checks; stdout by default, optional explicit output file.

The local authoring aide `author_contract.py` regenerates editorial files in place and is not needed to install, render or validate the example. It should not be distributed as a read-only-install command.

## Mathematical conventions

The first worked field is normalized `F=(1+x²,y,z)`, with divergence `2x+2`. A fixed cell based at `(1,0,0)` has side `h`. The x-only flux divided by volume is exactly `2+h`; its limit is 2. The total divergence at that corner is 4. Shrinking or restoring this box changes the measuring region; it is not a physical particle animation.

The complete cube `[0,2]³` has exact outward flux 32. Every shared face uses one physical field and opposite outward normals. Its two signed integral entries cancel; no physical vectors annihilate. Lower-corner volume samples give 24, 28 and 30 for subdivisions 2, 4 and 8. Midpoint samples would be accidentally exact for this field and are deliberately not used.

The boundary bridge adds positive face areas times signed unit normals. A finite staircase does not equal the tilted patch; its area-vector discrepancy remains visible. The tangent approximation is recomputed on a smaller domain so curvature departure decreases quadratically. Local flux uses an explicitly approximate locally constant field before the limiting theorem, under a continuously differentiable field and closed piecewise-smooth boundary.

For the sphere example, `F=r`, `r=a n`, and `F·n=a`. Uniform height bands and equal longitude intervals give 128 analytic curved areas `πa²/32`, grouped into eight bands of 16. These weights are not measured from rendered mesh triangles. Their flux sums to `a·4πa²`. Independently, divergence is 3 and the sphere volume is `4πa³/3`, giving the same `4πa³`.

Velocity divergence has inverse-time units and measures instantaneous fractional material-volume expansion. It alone does not assert mass creation; density and storage require a mass-balance model.

## Validation status

The shared-face/refinement focus has passed independent mathematical and sampled native visual review. The opening and late boundary/sphere passages, and their full assembly, have separate source and encoded review records outside this authored source directory. Do not treat a numerical pass or a focused review as acceptance of the whole film. The current source remains a study until the full native or genuine supersampled silent delivery and whole-file review are recorded.
