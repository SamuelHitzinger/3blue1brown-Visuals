# Uniform tick spacing — author-detected full-source repair

Prior source `283efa5fb0cd3a453129414ddf7569b8e1591b512c803cc10fcf9545b7c44e38` and its 12-image receipt are preserved as `scene-author-inspection-r0.md/json` and the immutable candidate. Author independently flagged conspicuous density differences in the 52.2 s and final PNGs before any edit. Parent later clarified that it had also noticed the density but initially treated it as schematic; the author's independent inspection escalated the consistency concern. Parent held its earlier ready assessment and agreed to this narrow repair. This is an author-detected pre-submission repair, not a finalized parent-gate rejection.

New DNA ticks use one fixed 20 px spatial lattice shared by A, B and L. Growth intervals split only when an active end crosses a lattice site, and a fixed tick is revealed at that crossing. Tick and pairing-line IDs belong to their strand and site. Authoring chunk size no longer controls DNA density.

The repair preserves all non-tick object positions, opacity, polyline geometry and duration. `verify-spacing-repair.mjs` directly evaluates both frozen r0 and the repaired source at 7,621 times: 595,399 equivalence comparisons and 186,450 tick ownership/spacing checks pass, tolerance 1e-6 canonical px. The complete subject/text/bounds verifier also reruns. Duration remains 63.5 seconds.

Affected passages: every DNA addition (starting 9.2 s), especially the leading growth around 24/34.4 s, B growth at 52.2 s and final result. The fixed-template/new-RNA causal passage at 43/45 s should be included as current-source context in recapture. Repaired source is not visually inspected until new native images are received.
