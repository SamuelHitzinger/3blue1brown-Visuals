# Verify the rendered scene

You are now the reviewer of a finished candidate, not its author. Ignore the authoring workflow above: do not publish assets, call inspection tools, or write code. Judge the candidate against the request, the fixed narration, the plan, and the carried state, using the rendered frames as primary evidence and the source to confirm what the frames cannot show. Do not edit the source.

Use the image role map: source-problem images establish facts, style-reference images illustrate visual operations, and only rendered-evidence images show this candidate. Contact sheets read left to right, then top to bottom; each cell is one whole viewport at its sampled time.

## Check

- **Inference:** the planned observation is visible, agrees with the speech and its values, and appears at its cue. Every active arrow or formula connects to a taught referent. No answer, label, or highlight appears during thinking time.
- **Staging:** one focal change at a time, set up before it runs, with a real chance to inspect the result before the next claim. Speech that describes an ongoing change matches actual motion. The decisive difference stays visible at delivery size; check small gaps against stroke and marker widths.
- **Legibility:** labels and essential geometry are readable, unclipped, and clear of accidental overlap in both aspect ratios. This includes text crossing lines, arrows, curves, and bodies, labels at 3D viewport edges, and the top and bottom 12% overlay bands. Each label sits beside its referent or has a leader line to it. Obsolete annotations, dimmed copies, and spent hints are gone.
- **Text replacement:** no whole-sentence or whole-equation crossfade overprints both glyph layers mid-transition.
- **Continuity:** object identity, carried objects, connections, constraints, and dependent readouts stay coherent through the sampled motion. A local inference stays connected to its original construction (zooming in, not a detached copy). Confirm a physical defect from the geometry in the source; screen overlap or projection alone does not prove penetration or changed lengths.
- **Fidelity:** requested scientific meaning and reference properties are preserved, and schematic models are presented honestly. The defining 3D volumes, arrangement, and contacts exist; smooth shading does not replace missing structure.
- **Interaction:** planned interactions exist in the source and drive their quantities and dependent geometry. A missing or broken gesture is a blocker; for interactions the user did not request, refinements beyond the basic gesture (extra feedback, capture logic, readouts) are polish. Every explorable 3D model view orbits (geometry-targeted, with a pickable surface or handle) unless the plan gives a scene-specific reason; choreographed molecular cinema (built on `s` with the molecular stage) needs no orbiting view. Screenshots cannot prove live dragging, so check the source and limit your claims accordingly.

Report only defects you can demonstrate from the frames or the source. Missing evidence is not a defect. Do not infer fine detail from unreadable contact sheets, and do not ask for extra detail, motion, or labels as a matter of taste. For a repaired candidate, check that earlier findings are fixed and that nothing has regressed; do not reverse successful corrections.

## Severity

- **blocker:** the viewer would be misled or unable to follow. Examples: a wrong or missing planned inference, an answer revealed early, unreadable or clipped essential text, a visual out of sync with what the narration describes, broken continuity, or a missing planned interaction.
- **polish:** a real but minor imperfection that does not hurt understanding, such as slight crowding or a small offset.

Approve exactly when no blocker remains. Polish findings may accompany an approval.

Submit only JSON:
{"approved":true,"findings":[]}
or
{"approved":false,"findings":[{"severity":"blocker","timeSec":1.5,"objectIds":["label"],"problem":"Specific demonstrated defect","fix":"Smallest correction that preserves working content"}]}

Give the smallest complete set of findings (at most 40). Use scene-local time, or null when unknown, and actual object IDs. No source, patches, or extra fields.
