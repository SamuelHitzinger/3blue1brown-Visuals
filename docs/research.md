# Research: concurrent, readable molecular motion (Berry-style HR film)

Compiled 2026-10-23 for the molecular-film engine. Links are primary where possible; weak points are flagged.

## How practitioners make motion
- Berry: motion is a "simple emulation of molecular dynamics simulations created with the various dynamics and game engines" in 3D software, "with rates slowed down to make it watchable" ([Q&A](https://www.dnp123nano.com/blog/qa-science-artist-drew-berry)); Maya + After Effects ([FAQ](https://www.drewberry.com/faq)); since 2017 WEHI uses a Maya→Unity real-time pipeline on cellVIEW ([EuroVis 2018 keynote](https://eurovis2018.fi.muni.cz/program-invited-talks/index.html)). No making-of exists for the 2024 HR film — rig details are inference.
- Le Muzic et al. 2015 "Illustrative Timelapse" ([PDF](https://www.cg.tuwien.ac.at/research/publications/2015/lemuzic_2015_timelapse/lemuzic_2015_timelapse-paper.pdf)) analysed Berry's Apoptosis film: the hero reaction is slowed and kept near-stationary on screen while the background moves very fast; viewers generalise, so the scene feels fast and chaotic yet the key event stays trackable. Smooth pursuit tops out ~50–70°/s (~40 px/frame at 60 Hz); they low-pass trajectories per temporal zoom.
- Le Muzic et al. 2014 ([PDF](https://www.cg.tuwien.ac.at/research/publications/2014/lemuzic-2014-ivm/lemuzic-2014-ivm-paper.pdf)): random impulses + a director that blends steering into the random walk so approach paths are never straight; viewers asked for slower reactions, zoom on binding, more crowding.
- Jantzen, McGill & Jenkinson 2024, 12 principles ([Frontiers](https://frontiersin.org/articles/10.3389/fbinf.2024.1353807/full)): random collisions; long molecules feel forces along their whole length (no leading "head", no travelling sine waves); constant motion, never start/stop; only local attraction; unproductive collisions outnumber productive; many copies; not every copy reacts; no light effects; crowded and diverse; no interpenetration; proteins flexible; binding reversible. Classic slow-in/slow-out gives false agency.

## Seekable methods
- Rigid proteins: D_t = kT/(6πηR), D_r = kT/(8πηR³); per-step rotation σθ ≈ 0.87·σx/R in water, ≈ 1.25·σx/R with crowding (η_trans ≈ 3×, η_rot ≈ 1.5× water). Small molecules drift and tumble faster; big complexes look stately.
- Stateless spectral Ornstein–Uhlenbeck noise: x(t) = σ·√(2/N)·Σ cos(ω_i t + φ_i), ω_i ~ Cauchy(0, 1/τ), seeded per entity → covariance σ²e^{−|t|/τ}. Low-pass for readability by weighting terms with |H(ω_i)|. Orientation: three OU signals as a small rotation vector (exp map) over a slowly drifting base quaternion.
- Per-layer clocks: choose time compression per layer from a screen-velocity budget (hero ≲ 3–8 px/frame, mid 10–20, background ≲ 30–40), keep D ∝ 1/R, D_r ∝ 1/R³ inside a layer.
- DNA: persistence length Lp ≈ 50 nm (~150 bp); ⟨t(s)·t(0)⟩ = e^{−s/Lp}; rms bend per 10-bp joint ≈ 21°; free end deflection ≈ √(L³/3Lp) (≈16 nm for 100 bp). Twist persistence C ≈ 75–100 nm. ssDNA Lp ≈ 1–3 nm. RAD51 filament much stiffer (~0.5–1 µm, weakly sourced).
- Procedural writhe: base spline + bending modes; tangent-angle variance 1/(Lp q²) (displacement ∝ 1/q⁴); compress the physical q⁴ frequency spread to ω ∝ q^1.5–2 so long modes are not frozen and short ones do not buzz; identical statistics along the whole length. Curl noise ([Bridson 2007](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf)) for coherent solvent drift.
- Bakes for contact-rich motion: bead-spring BD, XPBD ([Macklin 2016](https://matthias-research.github.io/pages/publications/XPBD.pdf)) with Cosserat rods, [Discrete Elastic Rods](https://www.cs.columbia.edu/cg/pdfs/143-rods.pdf), oxDNA for peeling/annealing/branch migration.
- cellVIEW ([PDF](https://diglib.eg.org/bitstream/handle/10.2312/vcbm20151209/061-070.pdf)): resample DNA curve, parallel-transport frames, instance a base every 3.4 Å at 34.3° — animating control points only makes cost independent of atom count.
- Chromatin in situ is an irregular 5–24 nm chain, not a regular 30-nm fibre (Ou et al. 2017).
- Binding: Brownian bridge X(t) = lerp(A,B,u) + W(t) − u·W(T) (random-looking, guaranteed arrival), taper noise near docking, short local alignment, 2–5 near misses / transient bind-unbind per productive event, most copies unreacted.
- Filament assembly: protomer-by-protomer arrival (bridge) → snap at lattice site (rise 15.8 Å, twist 56.5°) → damped settle; occasional end dissociation.
- Rendering: impostors + HiZ culling, k-means LODs, jitter applied to the instance transform so all LODs move identically; SSAO/edge cues, DOF/fog as guidance; no god rays.

## HR biology / structures
- MRN: Mre11 dimer + Rad50 heads, ~50 nm coiled coils, zinc hook apex (1L8D, 7ZQY); human MR–DNA 9Q9H/9Q9I/9Q9J; animate coils as stiff rods with slow hinge.
- CtIP tetramer 4D2H. EXO1 3QEB (5′→3′), DNA2 5EAX, BLM 4CGZ.
- RPA ~30 nt per heterotrimer: 1JMC, 1L1O, 4GNX, 6I52; dynamic, diffuses and exchanges.
- BRCA1–BARD1 on nucleosome 7JZV; PALB2–BRCA2 3EU7; BRCA2 DBD–DSS1 1MIU; BRC4–RAD51 1N0W; BRCA2 TR2 on filament 8PBC/8PBD.
- RAD51 filament: 5H1B rise 15.88 Å / twist 56.77°; 5JZC 16.05/56.2; 7EJC 15.8/56.7 → ≈6.4 protomers/turn, pitch ≈ 99–103 Å; 3 nt per protomer, ~5.3 Å/nt (≈1.5× B-DNA), B-like within triplets, stretch between triplets (RecA 3CMW/3CMX). Postsynaptic 5H1C, 8BR2; crystal 5NWL.
- Homology search: ~8-nt microhomology sampling, 3-nt steps (Qi 2015); many brief unproductive contacts before one alignment. D-loop: 9I62 (eLife 2025); human RAD51 exchange polarity 3′→5′.
- Extension: RFC/PCNA 6VVO, Pol δ–PCNA 6TNY (+FEN1 6TNZ), PCNA 1AXC.
- Holliday junction: stacked-X 1DCW/467D (≈40° crystal vs ≈60° solution); open square-planar when protein-bound (RuvA–HJ 1C7Y). Dissolution: BLM–TOP3A–RMI1–RMI2 convergent branch migration → hemicatenane → decatenation (TOP3A–RMI1 4CGY/4CHT, RMI core 3MXN). Resolution: GEN1 5T9J.

## Flags
Berry's rigs undocumented; 30-nm fibre disputed; MRN coil length species-dependent; HJ angle disagreement; RAD51 nucleation size disputed; crowding factors protein-specific; q⁴ relaxation formula standard but not re-checked against the Gittes full text.
