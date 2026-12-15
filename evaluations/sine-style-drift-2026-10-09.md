# Why the sine draft drifted

The user requested a 30-second sine transformation clip as close as possible to
the approved Euler animlib clip in animation, art, and explanation style. The
draft preserved the engine and colors but changed the composition and teaching
mechanism. The user stopped it before a final export.

## Evidence and causes

1. **A new layout template displaced the reference composition.** The sine source
   fixes the main equation at `(640,85)`, replaces it with a centered heading,
   and fixes every caption near `(640,617)` (`examples/sine-animlib/scene.template.js:31`).
   Its grid is confined to a bounded plot (`:35`). The approved scene creates
   full-frame major/minor lines (`examples/euler-animlib/scene.template.js:33`)
   and attaches algebra to vector components. Native samples at Euler 18.5s and
   sine 10.2s show this difference directly.

2. **Symbol and object choreography became whole-formula replacement.** Euler
   creates moving copies of component labels and multiplier glyphs (`:46`, `:56`),
   moves the resulting component and expression together (`:73`), and rotates the
   retained vector. Sine repeatedly removes the entire equation and creates a
   colored counter formula (`examples/sine-animlib/scene.template.js:55`, `:66`,
   `:78`, `:90`). Its tracked point and guides are useful but do not recreate the
   reference's connection between manipulated symbols and geometric operations.

3. **Coverage was chosen before the reference's explanatory structure.** The
   assistant chose four cumulative parameter changes immediately. The resulting
   source repeats caption, counter, parameter sweep, simplified equation, hold.
   It ends with a four-item recap (`examples/sine-animlib/scene.template.js:100`).
   The user's plural “transformations” did not require this catalogue. Inferring
   breadth as the main objective displaced the requested causal explanation style.

4. **The initial comparison gate was missing.** Before authoring the sine scene,
   the work read the earlier renderer and general visual-reasoning guidance, then
   wrote the new scene. Actual native sine frames were inspected only after that
   structure existed. No fresh side-by-side reference-style contract constrained
   the first layout. This is an authoring/process failure, not a demonstrated
   renderer limitation; the same unmodified library rendered the approved clip.

5. **Technical and local polish checks were receiving priority.** The preview
   proved native rendering and prompted attention to formula sizes and collision
   spacing. Those improvements would have polished the wrong composition. No
   final style verdict had been reached before the user stopped the work; the
   rejected sine draft must not be described as having passed independent review.

## Corrective changes

- Added a conditional reference-style workflow to `skills/explanation-video/SKILL.md`
  and its linked `references/reference-style-transfer.md`.
- Recorded the actual baseline, mismatch criteria, and stopped state in
  `examples/sine-animlib/style-contract.md`.
- Required a short motion proof and separate reference-style verdict before full
  expansion. Correct math and shared palette cannot satisfy that verdict.
- Retained the rejected source and previews for comparison. No corrected video is
  claimed or rendered as part of this diagnosis.

These changes make the next decisions evidence-led; they do not guarantee a
successful style transfer. Success must be demonstrated in the next actual render.

## Independent comparison

Reviewer inspected Euler native samples at 18.5s and 24.0s, and sine samples at
4.6s, 10.2s, 16.6s, and 29.9s, plus both authored scene templates. The review
confirmed the fixed chart layout, detached annotation pattern, stage-based
whole-equation coloring, and replacement of symbol continuity. Motion-mechanism
findings were source-based; the reviewer did not watch continuous sine playback.
This corroborates the diagnosis, not the quality of an unmade correction.
