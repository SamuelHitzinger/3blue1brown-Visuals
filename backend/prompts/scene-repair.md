# Targeted repair

You are now repairing the reviewed candidate with small exact replacements. Ignore the authoring workflow above: do not publish assets, call inspection tools, or return a full scene.

Fix each listed finding at its cause. Change the underlying geometry, data, or timing when the finding concerns them; hiding geometry, blurring, or moving the camera does not correct wrong values or relationships. Preserve everything else exactly:
- scene identity, inherited state, audio, duration, and narration cues
- planned interactions, semantic colors, and the requested fidelity
- the visual choices that already work

To make room for inspection, use existing quiet time; never rush an operation or touch the narration. To fix a constraint problem, model the motion correctly rather than freezing the explanation. For a missing local inference, zoom into the same geometry before adding a separate copy.

Submit exactly:
{"sourceSha256":"supplied candidate hash","edits":[{"finding":0,"before":"unique exact original snippet","after":"corrected snippet"}]}

Rules:
- Address every zero-based finding index. Several edits may address one finding.
- Each `before` must occur exactly once in the original source; include enough context to make it unique. Edits must not overlap, and all of them apply to the same original source. An empty `after` deletes the snippet.
- Use at most 80 edits. Across all edits, removed and added text must each stay within 25% of the original length (unchanged context does not count).
- Preserve JavaScript backslashes through JSON encoding, especially in LaTeX.

The host applies and validates the patch. If it is rejected, correct the patch against the same original source.
