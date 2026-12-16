# Development goals (mechanics first)

Defined with Astra over five comparison rounds of rendered shots against the reference
(see [reference-analysis.md](reference-analysis.md)). Acceptance criteria are validation targets, not measured
physical constants. Gate every rope shot with `shared/animlib/tools/check-rope.mjs` (per-frame jump, local
stretch, contour, seek determinism) and review dense consecutive frames, not only contact sheets.

## Status after round 5 (2026-10-23)

Film: `film/out/film.mp4` (the `film/` reconstruction now lives on branch `archive/reference-film`) — 8 shots, 132 s at 720p, reconstructing reference 0:22–3:24 (titles/chromosomes
0:00–0:22 and the RPA close-up 0:56–1:05 not built). Astra verdict: **PROGRESS** each round; molecular transition
continuity still **FAIL** overall (route/hold pops fixed; remaining failures are loose contacts and gaps).

| # | Goal | Score (0–4) r1→r5 | Where it stands |
|---|---|---|---|
| 1 | One time-dependent molecular frame shared by geometry and attachments | 0→3 | Centreline warp + rope solve shared by rendering, sites, dock, front, carry, riders; shuffled seeks identical |
| 2 | Length-controlled DNA deformation with stable material identity | 0→2 | Order-free continuous fit; contour mostly ≤ 1.07; local stretch still up to 1.2–1.8× in places |
| 3 | Contact-driven homology search (09) | 0→2 | Hanging loop → arch → lobes; lobes not sustained to the end |
| 4 | Resection coupled to exposure, binding, release (05) | 0→3 | Front, Exo1, debris, successive RPA binding and wrapping |
| 5 | RAD51/RPA exchange on a shared strand (07) | 0→2 | 3 nt/protomer on 1.5× stretched ssDNA, RPAs pushed and released; filament sags, 58 Å surge |
| 6 | Cut, recoil and bridge as one connected event (04) | 0→2 | Bridge from frame 0, heads carry the ends after recoil; 85–143 Å grip error during the cut |
| 7 | State-dependent protein and flexible-part motion | 0→2 | Generic jitter/tethers; no stiff-arm vs soft-tail distinction |
| 8 | Full-reference coverage and reproducible film gate | 0→3 | 8 shots, film assembly, rope gate; 1× playback review not yet done |

**Total 19/32** (baseline library: effectively 0 on the mechanics goals).

## Roadmap (ranked)

1. **Backbone continuity in 11 and 13.** Invader backbone joins currently separate by 66–78 Å (11) and the
   incoming strand has a 137 Å gap (13). Accept: no unexplained gaps; matching bases reach and keep closed-pair
   geometry at "Sequence Match".
2. **Binding contacts in 04.** Accept: ≤ 2 Å binding-site error through grip, cut and recoil; no loose-end catch-up.
3. **Complete RPA→RAD51 conversion (07, plus the 0:56–1:05 close-up).** Accept: ≥ 3 visible replacements,
   concurrent arrivals, exclusive nucleotide footprints, a stiff (straight) bound lattice, no surges > 20 Å/frame.
   Needs per-region stiffness in the rope (bound filament stiff, free ssDNA floppy).
4. **Sustain the paired folds in 09.** Accept: two lobes and the central arch through the last 4 s; donor
   spacing ≤ 1.10×, contour ≤ 1.02×.
5. **Coupled synthesis (13).** Accept: visible growing-end contact, continuous incorporation, the displaced loop
   deforming in response (the D-loop should be a rope, not a fixed bubble).
6. **Junction strand exchange (15, 16).** Accept: traceable strand identities through the crossing in close and
   wide views; formation → migration → dissolution → separated products without topology resets.
7. **Gate the assembled film.** Accept: reaction state preserved across every cut (no jump from synthesis straight
   to an existing junction at film 96 s), dense event checks per shot, a full 1× playback review.

Cosmetic gaps (lower priority): crowd depth hierarchy, finer atomic surface shading, label placement, titles,
exact hues/fonts.
