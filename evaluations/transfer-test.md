# Transfer test: Fourier heat modes on a ring

Date: 2026-10-06. Scope: fresh input, explanation audit and film plan only. No narration, renderer implementation or film critique requested at this stage.

## Procedure and result

Read `skills/explanation-video/SKILL.md` and its production, visual reasoning, narration and review references. Created an original incomplete note input at `examples/heat/notes.md`, then used the skill to author `examples/heat/film.json` and `examples/heat/explanation-audit.md`.

The plan transfers beyond PCA: its persistent world is a physical ring linked to a periodic temperature graph, its proof uses local heat exchange and a shrinking spatial stencil, and its prediction reconstructs a supplied two-mode temperature field. It does not reuse PCA's point-cloud/projection storyboard.

`python -m studio validate examples/heat/film.json` passes. The CLI explicitly reports structural validity rather than content quality. All declared prerequisites precede their use; all listed source-coverage concepts are taught; cue phrases are present in narration. Numeric checks of the proposed finite solution, mean conservation and frequency-squared spatial limit passed. Details and tolerances appear in the explanation audit.

## Compliance observed

| Skill requirement | Actual plan behavior | Assessment |
|---|---|---|
| Input/source inventory | Five original note sections, two accessed primary mathematical sources, explicit original ring extension | Met for plan |
| Repair omitted prerequisites | Spatial slope, local balance, second difference, shifted sine identity, geometric small-angle limit, fractional decay | Met in authored argument; teaching effectiveness untested |
| Coupled narration and visual mechanism | 19 beats specify state, operation, consequence, persistent objects and cues | Structurally met |
| Appropriate dimensionality | One-dimensional physical ring shown in plane; graph height explicitly temperature | Met; extra 3D would not earn a claim |
| Counterexample | Straight sloping temperature has no local net cooling; noninteger seam mismatch; constant-degree decrement contrasted with fractional loss | Met in plan |
| Explain instead of label | Eigenfunction and exponential named after shape preservation/step refinement | Met in plan |
| Coverage and scope honesty | Exact finite profile solved; general Fourier theorem/coefficient computation explicitly deferred | Met |
| Measured narration and audiovisual alignment | Neither generated; estimates labeled provisional | Correctly deferred |
| Independent film critic | This is the author's plan audit; no film exists | Not performed |
| Extreme similarity to reference creators | Not assessed; plan wording and palette cannot establish it | Not established |

## Gaps exposed by transfer

1. **Structural validation cannot verify a derivation.** The validator would accept a `frequency_squared` teaching label even if its narration skipped the inference. This attempt repaired it manually using primary sources and explicit geometry. A passing contract remains weak evidence of explanatory completeness.
2. **Authoring burden remains substantial.** The contract records operations but does not generate correct Manim geometry from prose. This test establishes planning transfer only. A topic-specific ring simulation, geometric limit construction and synchronization still need implementation and inspection.
3. **Prerequisite tracking is coarse.** Unit-circle geometry, squared distances, limits and exponential notation require actual teaching despite not appearing in the user's assumed knowledge. The revised beats now introduce their role, but an independent novice reconstruction test is still necessary. The skill has no automatic semantic detector for hidden assumptions.
4. **Cue fractions are provisional.** They validate syntax, not audiovisual causality. Real speech boundaries and adequate dwell times remain essential, especially the two spatial divisions and cancellation of `h²`.
5. **The 10–14 minute target could be optimistic.** Around 1,400 words plus a long central geometric argument may require more visual thinking time. Only measured speech and full-motion review can settle this.
6. **Reference-informed planning is not film comparison.** This test uses the already researched continuity/proof mechanisms. It does not add a newly watched heat-specific reference passage, nor any audio comparison. Creator-level quality remains unproven.

## Handoff criterion

Proceed to implementation only with the central derivation intact. The first useful rendered prototype is the continuous passage from two edge fluxes through the shrinking stencil to the frequency-squared factor. Ask an independent critic to reconstruct why frequency doubles twice before expanding the whole film. Do not mark the plugin's overall video-quality goal complete from this plan-level success.
