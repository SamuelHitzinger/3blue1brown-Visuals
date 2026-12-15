# Why local divergence becomes boundary flux

Original silent lesson derived from the mathematical content of MIT OCW 18.02 V10 notes. The source PDF, source wording, and source artwork are not included in this authored example. The official source and explicit page coverage are recorded in `note-coverage.md` and `film.json`.

## Scope

The central lesson explains outward orientation, signed normal flux, opposite-face differences, the local derivative limit, shared-face cancellation, volume sums, the boundary area-vector limit, and one exact radial-sphere example. It assumes vectors, dot products, partial derivatives, integrals as weighted limits, and known sphere area and volume. The final smooth-boundary argument is a geometric proof outline, not a full analytic convergence proof. The two further applications and the formal simple-domain proof in the notes remain declared follow-ups.

This isolated integration candidate is authored for 440 seconds at 60 fps, with no generated or attached audio. Its timeline has explicit authored visual cue times; these are not forced-aligned narration measurements. Script text is editorial content for the silent lesson and would require separate audio production and timing validation if narrated later. The accepted 406-second baseline remains unchanged.

## Source organization

- `model.py`: renderer-independent exact field, oriented faces, cells, partitions, and analytic sphere patch weights.
- `scene.py`: reusable shared-interface, exterior-accounting, and lower-corner refinement mechanism. `DivergenceMechanism` also exposes this as a bounded focus.
- `prelude.py`: opening geometry and the actual shrinking/restored cell.
- `query_bridge.py`: continuous distinct-Q inquiry and exact original-B restoration; the source 128–238 focus covers both joins.
- `query_model.py`, `query_view.py`: accepted centered-query model and measured typography under collision-free module names.
- `lesson_parts.py`: original tangent-staircase and sphere geometry with analytic checks.
- `lesson.py`: area-vector boundary bridge, theorem, sphere calculation, and assumptions recap. `BoundaryFocus` renders this bounded passage.
- The portable `BoundaryFocus.construct` adapter derives its start from the timeline (310 seconds here). This is the only authored-module difference from the frozen full-render input; the full assembly overrides that construct and does not call it.
- `full_scene.py`: `DivergenceLesson` assembles all passages; `OpeningFocus` is the integrated source-128–238 focus, including the local definition and shared-interface handoff.
- `film.json`: concept prerequisites, original editorial script, visual operations and authored durations.
- `build_timeline.py`: portable timeline creation with an explicit output directory.
- `check.py`: numerical and contract checks; stdout by default, optional explicit output file.

The portable example reads its stable contract directly. Editorial generators, frozen helper copies, raw inputs and generated timelines are excluded.

## Mathematical conventions

The first worked field is normalized `F=(1+x²,y,z)`, with divergence `2x+2`. A fixed cell based at `(1,0,0)` has side `h`. The x-only flux divided by volume is exactly `2+h`; its limit is 2. The total divergence at that corner is 4. Shrinking or restoring this box changes the measuring region; it is not a physical particle animation.

The complete cube `[0,2]³` has exact outward flux 32. Every shared face uses one physical field and opposite outward normals. Its two signed integral entries cancel; no physical vectors annihilate. Lower-corner volume samples give 24, 28 and 30 for subdivisions 2, 4 and 8. Midpoint samples would be accidentally exact for this field and are deliberately not used.

The boundary bridge adds positive face areas times signed unit normals. A finite staircase does not equal the tilted patch; its area-vector discrepancy remains visible. The tangent approximation is recomputed on a smaller domain so curvature departure decreases quadratically. Local flux uses an explicitly approximate locally constant field before the limiting theorem, under a continuously differentiable field and closed piecewise-smooth boundary.

For the sphere example, `F=r`, `r=a n`, and `F·n=a`. Uniform height bands and equal longitude intervals give 128 analytic curved areas `πa²/32`, grouped into eight bands of 16. These weights are not measured from rendered mesh triangles. Their flux sums to `a·4πa²`. Independently, divergence is 3 and the sphere volume is `4πa³/3`, giving the same `4πa³`.

Velocity divergence has inverse-time units and measures instantaneous fractional material-volume expansion. It alone does not assert mass creation; density and storage require a mass-balance model.

The inserted query Q has side 0.8 and center (c,0,0), with exact finite quotient 2c+2 for this particular field. Its visit 1→−2→−1→1 retains three different scalar outcomes. Q never becomes a material parcel. At c=1, Q is distinct from original B=[1,2]×[0,1]²: divergence 4 belongs to B's lower corner; B's center and finite quotient are 5. The original B is restored before shared-face cancellation. The stationary qualification passage states, rather than visually simulates, material-volume expansion.

## Validation status

The baseline lesson, isolated query and integrated source-128–238 native focus have independent source and sampled encoded reviews. The integrated focus closed the tracked-point callout and velocity-divergence qualification findings. The complete 440-second film now has independent silent sampled acceptance: 124 timestamps and 20 native details across all 17 passages, with complete 26,400-frame decode and exact 60 Hz timestamps checked in both the genuine 4K master and 1080p delivery. Delivery SHA-256: f4e14641a8de185cfec71b9c888140e190794a7826d796df65017f6b74df4bf4. No material assembly finding remains. A nonblocking notation issue at 333.8 seconds reuses p without explicitly identifying the new boundary point; a later boundary revision should label a fresh q. Continuous playback, narration and creator-level similarity remain unverified; the observed craft verdict is not yet. See INTEGRATION.md for the exact evidence and boundaries.
