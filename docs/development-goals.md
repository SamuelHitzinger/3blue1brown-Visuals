# Development goals (mechanics first)

Derived from Astra's round-1 comparison of baseline renders (unmodified library) against the reference
(see [reference-analysis.md](reference-analysis.md)). Acceptance criteria are validation targets, not measured
physical constants. Status is updated as shots are rebuilt and re-reviewed.

| # | Goal | Acceptance criterion | Status |
|---|---|---|---|
| 1 | One time-dependent molecular frame shared by geometry and attachments | Moving two protein anchors updates DNA, docking sites, fronts and all LODs together; anchor error < one backbone-bead radius (~6 Å); no one-frame lag; sequential and shuffled seeks identical | **Met in gate test** (`check-rope`: hold error ≤ 5.3 Å, shuffled-seek Δ = 0). Rendering (`axis`/`centerline` warp, all LODs), `site`, `dock`, `front`, `carry` all read the solved rope |
| 2 | Length-controlled DNA deformation with stable material identity | Free spans: transverse excursions 3–8 % of span over 2–6 s; contour of ordinary spans varies < 2 %; nucleotides keep order, no sliding when knots move; no frame flips | Partly: nodes are fixed material coordinates; contour 0.994–1.074 (taut moments exceed 2 %); writhe 5 % of wavelength, 5 s period, scaled by span slack |
| 3 | Contact-driven homology-search rig (B4) | Hanging loop → upper arch → folded lobes; local displacement ≥ one filament thickness; ≥ 2 contact regions change independently; no passage through protein cores; verified with locked camera | Open (`route`, `avoid` exist; shot not rebuilt) |
| 4 | Resection coupled to exposure, binding and release (B2) | One front drives strand removal, Exo1 position **and** orientation, nucleotide release, RPA eligibility; ≥ 3 RPAs bind successively behind it; ssDNA wraps each; products visible 0.5–2 s | Partly: `carry` on a rope follows front position and material orientation; release particles and wrapping open |
| 5 | RAD51/RPA exchange on a shared strand coordinate (B3) | Each protomer occupies an explicit nucleotide interval; local RPA release accompanies replacement; wrapped slack becomes filament-bound contour; ≥ 2 concurrent arrivals | Partly: filaments ride a rope (`on`, `from`, `to`); filament `color` fixed |
| 6 | Cut, recoil and bridge as one connected event (B1) | Continuous linker first; cut creates two persistent ends separating over 0.5–1.5 s while neighbouring chromatin responds; bridge stays connected | Design: two ropes joined end-to-end by a `{ dna, basePair }` hold, released at the cut |
| 7 | State-dependent protein and flexible-part motion | Free proteins turn and change approach before binding; bound proteins keep smaller motion without opening contacts; 0.05–0.2 diameters over 0.2–1 s; stiff hinged arms vs soft tails | Open |
| 8 | Full-reference coverage and a reproducible film gate | Base testing/pairing (1:53–2:07), synthesis with moving loop (2:11–2:29), shrinking dHJ (3:12–3:22); each review has normal-speed playback, overview frames, dense bursts; runnable render command | Partly: `render-film.mjs`, `check-rope.mjs` |

Cosmetic gaps (lower priority): crowd depth hierarchy (prominent foreground copies vs hazed backdrop — `crowd.behind` added),
finer atomic surface appearance, stronger local shading, label placement, exact hues/fonts.
