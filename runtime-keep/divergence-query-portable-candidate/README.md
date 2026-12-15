# Divergence from local query to outward boundary flux

This 440-second silent lesson connects signed normal flux, shrinking-volume divergence, a continuous measurement query through one fixed field, shared-face cancellation, volume refinement and a boundary area-vector limit. A radial-sphere example checks both sides of the divergence theorem. All geometry is three-dimensional; scene clocks and cues are authored for silent review.

Input: [MIT OCW 18.02 V10 notes](https://ocw.mit.edu/courses/18-02-multivariable-calculus-fall-2007/resources/divergance_thm/). Raw PDF, reference media and editorial generators are not distributed. The declared coverage and omissions are in note-coverage.md. This transfer author already knew the project; it is not a fresh-context test.

## Run

From the plugin root, with the plugin environment and root on PYTHONPATH:

```text
python examples/divergence-notes/check.py
python examples/divergence-notes/build_timeline.py --output output/divergence-query
python -m studio render examples/divergence-notes/full_scene.py DivergenceLesson --output output/divergence-query --quality h --renderer opengl --supersample 2 --silent
```

Use a writable workspace output directory when the plugin installation is read-only. The checker prints JSON by default; `--output FILE` writes only to that explicit path. The timeline builder requires an explicit `--output DIR`. Neither requires a generated timeline beside the installed source. Rendering uses package-level studio helpers and OpenGL. Narration text is explanatory editorial content, not synthesized or measured speech; `--silent` generates no audio.

For the integrated 110-second focus:

```text
python examples/divergence-notes/build_timeline.py --output output/divergence-query-focus --start 128 --end 238
python -m studio render examples/divergence-notes/full_scene.py OpeningFocus --output output/divergence-query-focus --quality h --renderer opengl --silent
```

Despite its retained class name, OpeningFocus covers source 128–238, including the local definition, Q inquiry and restored-B shared face. The complete entry point is DivergenceLesson. Additional bounded entry points are `scene.py:DivergenceMechanism` for source 206–310 and `lesson.py:BoundaryFocus` for source 310–440. Generate the matching interval with the builder before rendering one of these classes. The boundary adapter derives its start from the contract. The builder preserves source-relative beat/cue clocks; selecting an arbitrary interval does not trim a scene's implementation.

## Mathematical distinctions

F=(1+x²,y,z) uses normalized coordinates and values. Q has side 0.8 and center (c,0,0); its exact finite flux/volume is 2c+2 for this field. The query visits 1→−2→−1→1. Q is a measuring region, not a material parcel. B=[1,2]×[0,1]² has lower-corner divergence 4, center divergence 5 and finite quotient 5. The distinct Q at c=1 has quotient 4; B is restored before its shared-face account −2 cancels A's +2.

If a field is velocity, divergence has inverse-time units and describes instantaneous fractional material-volume expansion. Velocity divergence alone does not mean mass creation; density and storage enter mass balance. The film states this conditional interpretation without simulating a material parcel.

## Evidence and limits

The native integrated focus was independently accepted after full 6,600-frame decode and 41 sampled timestamps/seven native details. Its exact delivery SHA-256 is 13292624e0173d5940de4a49e0fb41eb2281fbb2501e17512d37c62a46a8910b. It closes the p-label/geometry overlap and explicit velocity-divergence caveat findings. The complete 440-second film now has independent silent sampled acceptance: 124 timestamps and 20 native details across all 17 passages, with complete 26,400-frame decode and exact 60 Hz timestamps checked in both the genuine 4K master and 1080p delivery. Delivery SHA-256: f4e14641a8de185cfec71b9c888140e190794a7826d796df65017f6b74df4bf4. No material assembly finding remains. A nonblocking notation issue at 333.8 seconds reuses p without explicitly identifying the new boundary point; a later boundary revision should label a fresh q. Continuous playback, narration and creator-level similarity remain unverified; the observed craft verdict is not yet.

Eight authored Python modules and film.json retain the frozen full-render input bytes. The sole authored-module exception is `lesson.py:BoundaryFocus.construct`: its standalone focus start is derived from the timeline instead of the old baseline constant. AST comparison verifies the rest of that module is unchanged; full-film classes override this construct and never call it. Portable wrappers and documentation are separately reviewed. See INTEGRATION.md, notes.md and symbol-ledger.md for provenance and scope. Numerical checks do not certify visual quality; sampled focus acceptance does not establish full-film integration, continuous playback, narration or creator-level similarity.
