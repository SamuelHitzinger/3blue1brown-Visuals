# Bounded material attention study

Design recommendation only. No source edits or render acceptance. Baseline is accepted standalone native-v4, SHA256 `4504aeae7f9bc2e173e1b533dd6bde60c621efc2d12b333ff7f1a7f19bbe647d`, scene `5ecea9780a1b40dc97fa8ff369574b431cac8cbe0ef3db38c762e37379bdf000`. The separate 95-second lesson integration is not altered by this proposal.

## Hypothesis and fixed scope

Reduce competition from already-explained records so the material's separation and the reciprocal density change become the primary visual events. Keep the exact 40-second clock, model, camera, geometry, material IDs, field samples, captions, text positions, scales, copy paths and all v4 transfer fixes. Add no movement or additional hold. Change visibility/emphasis only at existing cue boundaries.

The actual reference states at 140/150 seconds let the field and selected local emphasis dominate; at 165, one expression takes foreground attention over retained dimmed context. This supports selective foregrounding. It does not show that this specific opacity schedule, parcel model or animation timing matches the reference. Reference pixels are approximately 873×491 browser viewport evidence, not native images or continuous playback.

## Exact proposed schedule

| Interval | Attention changes from native-v4 | What stays explicit |
|---|---|---|
|0–8 s|No changes. Establish the conditional interpretation, Q/D identities, conserved marks, a(0)=p and initial local rate.|All original introductory labels, units and captions.|
|8–18 s|Remove `header` for the remainder of the study. Set `field_title` opacity to 0.45. Remove `start_label` and `start_leader` temporarily. Set `mass_label` (“27 equal-mass marks”) to 0.45.|Q and D labels/leaders, actual fixed p marker, moving a label/leader, `mass_value` M=M₀ at full opacity, elapsed time, current causal caption and units. No geometry dimming.|
|18–24 s|Keep that reduced peripheral state. Do not restore the historical p/rate during measurement.|All accepted actual edge highlights, ratio callouts and transfers. Preserve v4 delayed × signs and cyan source-callout retirement; preserve clock omission 21–22.|
|24–26 s|Introduce `density_relation` and paired finite readouts at their existing full opacity and timing.|The two-second introduction remains fully readable; mass conservation stays explicit.|
|26–31 s|Set the now-learned `density_relation` opacity to 0.55. Keep paired live volume/mean-density readings at full opacity.|Same moving cohort, Q/D, a, M=M₀, elapsed time, current caption and units. The active changing readouts dominate their static derivation.|
|31–36 s|Restore the exact `start_label`/`start_leader` at full opacity and `field_title` at full opacity. Keep `header` removed and `mass_label` quiet.|Preserve existing local a ring, actual local field arrows and a-linked rate. Preserve existing 0.28 opacity for finite readouts/relation: historical p and current a are the comparison, not a finite-box rate.|
|36–40 s|Remove `start_label`/`start_leader` again after that comparison. Remove the completed finite `readouts` and `density_relation` from display. Keep the field definition at 0.45. Leave `header` removed and `mass_label` at 0.45.|Final Q/D distinction, stationary p marker, material geometry/marks, M=M₀, physical time, units and final caption. Existing a/ring removal and Q emphasis remain unchanged.|

Opacity values are concrete starting settings for this one bounded comparison, not universal rules. Quiet text is retained context, never the sole carrier of a new claim. The conditional velocity caption, unit convention, mass equation and mean-density qualifier are not removed. No textual shortening or rewording is included in this study.

## Implementation constraints from actual source

`event(t)` is the appropriate boundary for this schedule. `run` and `update_state` retain their model/clock behavior. The historical p text/leader are static after creation at 4 seconds, so remove/add the same objects at 8/31/36; do not regenerate the marker or move it. Header, field title, mass label and reciprocal formula are static glyph groups. No new updater is needed for their opacity. Existing dynamic readouts must retain `nominal_opacity=.28` after 31 so `change_text` cannot brighten them accidentally. Removing a readout at 36 must not delete or alter its underlying model value. The known same-color leader and typeset-subscript repairs remain intact.

Do not count simultaneous opacity changes as new explanatory motion. These occur at the existing semantic cue changes; no camera adjustment, geometry scaling, extra animation duration or looping is requested. A later integration can explicitly restore any relation it needs at its exit; this standalone test does not silently change the integration component.

## Comparison and acceptance

Compare actual encoded baseline/study frames at 9, 15, 27, 30.5, 31.1 and 36.1 seconds, with boundary neighbors at 7.9833/8/8.0167, 25.9833/26/26.0167, 30.9833/31/31.0167 and 35.9833/36/36.0167. Include full first-flow and second-flow sampled sequences rather than only clean endpoints. Carry over dense v4 transfer checks only with verified unchanged source/geometry, and inspect representative transfer frames for visible regressions.

The study should make the following more obvious than native-v4 without consulting a transcript: first, the same material changes its occupied space relative to fixed Q; next, increasing volume and decreasing mean density belong to that same conserved mass; finally, the restored historical p and current a have different local rates. Silent captions must still give enough context to read each operation. If the reduced display causes p's return to feel like a new point, makes the units or mass meaning ambiguous, or leaves the reciprocal relation unreadable when introduced, revise the relevant visibility change rather than add more motion.

Accept only if encoded comparison shows a meaningful improvement in attention hierarchy with no explanatory loss. “Fewer labels” is not sufficient by itself. An accepted study would close this bounded craft experiment, not certify full-film integration, creator-level similarity, audio or continuous playback.
