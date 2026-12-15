# Assertions

Evidence measured on the scene's own sampled state (not pixels). Every result is pass | fail | unknown with a metric, units, the interval actually covered and a witness time; unknown is not pass. Times are scene seconds; ids are element ids; molecular world units are nm. Run them with `animlib check scene.js --assertions checks.json` (a JSON array), or through a target with `animlib target check`.

## exists

{"kind":"exists","ids":[...],"during":[t0,t1]} — every id is present (created, not removed) throughout.

## onScreen

{"kind":"onScreen","id","during","minFraction"?:0.6} — opacity ≥ 0.3 and ≥ minFraction of its screen box inside the frame.

## moves

{"kind":"moves","id","during","minDistance"} — its bounds centre travels at least minDistance in total.

## still

{"kind":"still","id","during","maxDistance"} — its bounds centre stays within maxDistance of where it started.

## near

{"kind":"near","a","b","during","maxGap"} — the gap between their world bounding boxes stays ≤ maxGap (0 = touching/overlapping).

## apart

{"kind":"apart","a","b","during","minGap"} — the gap stays ≥ minGap.

## smooth

{"kind":"smooth","ids","during","maxSpeed"} — no frame-to-frame jump faster than maxSpeed (units/s) at 30 fps.

## follows

{"kind":"follows","id","during","axis":"x"|"y"|"z","expr","tolerance"} — bounds-centre coordinate stays within tolerance of expr(t); expr uses t (scene seconds), + - * / ^, sin cos exp sqrt abs min max clamp, pi.

## areaRatio

{"kind":"areaRatio","id","during","expr","tolerance"} — area of a closed path (its points, local units) divided by its area at during[0] stays within tolerance (relative) of expr(t).

## textClear

{"kind":"textClear","during"} — no two visible (opacity > 0.05) text/LaTeX labels overlap on screen, including mid-fade during transitions.

## noOverprint

{"kind":"noOverprint","during","maxOverlap"?:0.3} — no visible (opacity > 0.05) text/LaTeX label overprints another label (> maxOverlap of the smaller label's screen box) or performs a visible unmapped whole-expression morph on one id; fade out completely before replacing or use named `\animpart` morphs.

## contact

{"kind":"contact","a","b","during","maxGap"} — molecular (atoms) elements: the closest atom surfaces of a and b stay within maxGap world units (molecular scenes: 1 unit = 1 nm, so 0.3 = 3 Å) — real contact, not bounding boxes; only atoms still present count. a / b may select atoms of an element: "dna@bp:40-70" (both strands), "dna@strand1:40-70", "dna@strand2:40-70", "rpa@chain:A", "x@group:a-b". "minGap" bounds interpenetration: atom surfaces may not overlap deeper than that (default -0.15: deposited complexes touch at about -0.1 with these radii; anything deeper is a clash). Sampled 10 times per second.

## ropeIntegrity

{"kind":"ropeIntegrity","id","during","maxStretch"?:1.2,"maxContour"?:1.08} — two checks in one kind. With a bare id (a dynamic DNA / flexible strand): axis strain — no segment stretched beyond maxStretch × its rest length and total contour within maxContour of rest. With a strand or base-pair selection ("dna@strand2:0-219"): material — every selected nucleotide is present in the strand's own material and consecutive nucleotide centroids stay within 0.9 nm (maxStretch / maxContour do not apply). Base pairs are 0-based.

## strandIntegrity

{"kind":"strandIntegrity","id":"dna@strand1:0-159","during","whole"?:false} — the selected strand material: every selected nucleotide present in the strand's own material and consecutive nucleotide centroids within 0.9 nm (a hand-off display never stands in for material); requires a strand or base-pair selection; with whole: true the selection must cover the entire molecule.

## cutHolds

{"kind":"cutHolds","ids","during":[c,c]} — at a camera cut at time c: no instantaneous write, birth or removal of these entities, and their typed state (pose, scale, opacity, progress, centreline, points, vertices, instances) steps across the cut no more than 3× its neighbouring steps; a listed entity missing at the cut is unknown.

## legible

{"kind":"legible","during","minHeight"?:0.028,"ids"?:[...]} — every visible label's projected glyph (em) height is at least minHeight of the frame height (~30 px at 1080p; base font size scale, not the multiline/fraction box; host adds this for the whole scene); with ids, those labels must also be present, text and visible throughout (a missing title fails).

## safeArea

{"kind":"safeArea","during","margin"?:0.04,"ids"?:[...]} — every visible (opacity > 0.05) text/LaTeX label's screen box lies inside the frame inset by margin on every side (host adds this for the whole scene).
