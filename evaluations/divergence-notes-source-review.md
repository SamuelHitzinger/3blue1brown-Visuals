# Divergence notes transfer: independent source and mathematical review

Reviewer: rotation-transfer author; not the author of the divergence film. Scope is the authentic source, coverage, mathematics and explanatory dependencies. No scene edits, audio or GPU operations are performed by this reviewer. Native visual acceptance remains a separate critic's task.

## Source inspected

Independently viewed the four rendered pages from `research/lecture-inputs/divergence/mit-v10.pdf`: `page-2.png` through `page-5.png`. These are printed lecture pages 1–4, following the PDF front matter. Equations and their signs were read from the pixels, not inferred from potentially incomplete web text. Official source: [MIT OCW, V10 The Divergence Theorem](https://ocw.mit.edu/courses/18-02-multivariable-calculus-fall-2007/resources/divergance_thm/).

Printed page 1 defines a closed surface and its outward positive orientation, defines `div F = ∂M/∂x + ∂N/∂y + ∂P/∂z`, and states the equality between outward surface flux and the volume integral of divergence. It assumes a continuously differentiable field on a domain containing the region. Its physical source-rate language must be interpreted with care in any new visualization.

Printed page 2 uses a small rectangular box. The top normal is +k and the bottom normal is -k. Its point-sampled top/bottom fluxes are approximate; their difference is approximately `(∂P/∂z) Δx Δy Δz`. The analogous x and y pairs produce the divergence sum, and a shrinking-box limit gives the local flux-per-volume interpretation. Example 1 verifies the theorem for `F=(x,y,z)` on the sphere of radius a: unit normal `(x,y,z)/a`, dot product a, surface flux `4πa³`, and volume integral `3·(4πa³/3)`.

Printed page 3 gives two further applications: `F=(x³,y³,z³)` on a sphere, producing `12πa⁵/5`, and the paraboloid/disk closure for `F=(yz,xz,xy)`, whose divergence is zero. The bottom disk must point downwards as part of the closed boundary; its upward orientation as a separate surface reverses the sign. The page then starts a component-wise proof for a vertically simple region between z=g(x,y) and z=h(x,y).

Printed page 4 completes that proof using the oriented graph area element `±(-z_x,-z_y,1) dx dy`. The upper contribution is positive, the lower negative. It extends to the other components and then to subregions; new internal faces occur twice with opposite normals and cancel, leaving only the original outer boundary.

## Bounded acceptance criteria

The coherent film target is local divergence to global outward flux, with an exact worked example. It need not teach all three practice examples or compress the full graph-surface proof. The coverage ledger should explicitly identify adapted, omitted and deferred material rather than treating a partial lecture adaptation as full coverage.

The central mathematical distinctions to preserve are:

- An outward unit normal carries orientation; a scalar face area is nonnegative. Signs come from the dot product or the oriented area element.
- Generic point-sampled finite-face flux is an approximation. An exact linear-field example may use exact finite differences, but must not silently make the generic approximation exact.
- The field on a shared interface is one field. Adjacent cells have opposite outward normals, so their signed contributions cancel in the accounting; this does not mean two physical flows annihilate.
- Velocity has length/time units and its outward surface integral has volume/time units. Its divergence describes local expansion/net volumetric outflow density, not unqualified creation of matter. If F represents a conserved-quantity flux density, specify those units and any steady/no-storage assumption needed to identify divergence with a literal source rate. A purely mathematical net-flux-per-volume interpretation avoids that extra physical assumption.
- The global result concerns the closed outer boundary. A local box limit, finite cell sum and limiting volume integral must be identified accurately, without adding a full rigor requirement beyond the chosen scope.

## Current status

Source inspection is complete. The exact input PDF SHA256 is `1913cb4f3cb0259f7f815eb26204fee8a9f556354395646213142d5d0327de19`.

## Plan and coverage review

Read the staged `output/divergence-notes-transfer/source/PLAN.md`, `note-coverage.md` and `symbol-ledger.md`. The proposed 410-second silent lesson is a bounded geometric proof outline followed by the source's exact radial sphere example. It does not promise all lecture applications or the full graph-surface proof. The coverage inventory matches the four printed source pages and explicitly identifies the two omitted applications, omitted topology catalog and deferred analytic proof.

The plan and prerequisite chain are suitable for implementation. Outward unit normals, positive area, signed normal components and cell volume appear before the local quotient. Exact shared-face cancellation is distinguished from finite sampled approximations and the boundary limit. The normalized field `F=(1+x²,y,z)` allows a concrete inward contribution on a left face even though the field points in +x on both faces; this can teach the sign convention rather than confounding it with arrow reversal. Its coordinate-face normal components are constant over their respective faces, so the proposed face products are exact for that field. Generic face sampling remains explicitly approximate.

The plan correctly identifies field arrows as stationary samples rather than particle paths, distinguishes measuring cells from material volumes, and reserves the dimensional velocity interpretation for a separate qualified statement. Its sphere example is a verification after the derivation, not the proof of the theorem. No extra scope, arbitrary shorter runtime or new mechanism is requested by this review.

Two implementation details were flagged for the forthcoming model audit. First, `div F=2x+2` is linear, so midpoint divergence times cell volume is exactly the cell flux. If the intended finite approximation must display a nonzero error, the model should retain the plan's lower-corner sampling convention rather than accidentally choosing midpoint values. Second, exact equal-area sphere contributions require analytic curved-patch area weights; finite flat triangles must not be mislabeled as the exact sphere area. These are consistency checks on already promised operations.

**Plan verdict: suitable for implementation.** Mathematical model and film contract review remain pending; no claim about unseen render output is made.

## Contract and mathematical model audit

The final authored contract has 17 beats and 390 seconds. This replaces the provisional 410-second plan estimate; runtime was not used as an acceptance gate. The local cell remains based at (1,0,0), shrinks with h and explicitly restores h=1 before becoming right cell B. It is retained in the eight-cell partition of [0,2]³.

Three narrow contract findings were resolved before model acceptance: the stale eight-cell exterior total was corrected from 8 to 32; the generic small curved-patch product explicitly uses an approximation; and the shared-face explanation now says there is one field value at each point, rather than implying one constant vector over the entire face. The exact chosen x-face normal component M=2 is constant on x=1 even though N=y and P=z vary across that face. The 390-second plan documentation is aligned.

Read model.py and check.py in full and independently tested the model. For a rectangular cell with lower x coordinate x₀, width hₓ and volume V, the exact net flux is (2x₀+hₓ+2)V. Its lower-corner divergence approximation is (2x₀+2)V, so the error is hₓV. Forty randomly placed rectangular cells with unequal positive side lengths matched this independently derived formula; the largest absolute floating-point discrepancy was 7.11×10⁻¹⁵. All six corner windings produced cross products equal to outward normal times positive area, and every normal pointed away from the cell center.

For the retained local cube, the x-pair quotient is exactly 2+h and the total flux/volume is 4+h, tending to the corner divergence 4. A and B have exact fluxes 3 and 5; their one shared unit face contributes +2 and −2. For n subdivisions per axis of [0,2]³, independent checks confirmed 3n²(n−1) internal interfaces, 6n² exterior pieces, opposite normals and zero signed sum at every internal interface. The exterior flux and exact cell sum are 32. Lower-corner sums are 32−16/n, giving the promised 24, 28 and 30 for n=2,4,8. No midpoint substitution hides the finite approximation error.

The radial sphere model uses uniform μ=cosθ and φ intervals. Each positive curved area is a²ΔμΔφ; F·n=a everywhere, so each exact patch flux is a times its curved area. Independent 7×13 patch grids at three radii summed to 4πa² and 4πa³, independently of the author's 8×16 grid. The displayed normal sample is unit length and the sampled position lies at radius a. These are analytic curved-patch weights; finite rendered surface triangles are not being claimed to have exactly the same flat area.

The tilted-patch model has oriented area vector (−0.3,−0.5,1)h² and its coordinate components sum exactly to that vector. Dotting one locally frozen test vector with these components preserves the flux identity. This validates the local area-vector explanation; it does not, by itself, establish that a future rendered staircase matches those components or that a finite curved surface equals that staircase. Those correspondences remain scene and pixel review items.

The velocity interpretation is correctly conditional: flux has volume/time units and divergence inverse-time units. It describes infinitesimal fractional material-volume expansion rather than unqualified matter creation. The illustration's normalized mathematical field is separated from that dimensional interpretation. The exact radial sphere check matches printed source page 2, and the coverage ledger honestly omits the other applications and full graph-surface proof.

One implementation guard was sent to the author: the phrase “field points right” must stay attached to the highlighted positive x component M. A full vector at a generic x-face point also has nonzero y and z components. This is not a request to remove those actual components or redesign the scene.

Independent evidence is saved in `evaluations/divergence-notes-independent-numerics.json` with these reviewed hashes:

- model.py: `3ae693a626512f608468b117b083f35c3ec70d0e468d008b8f885a2e3f939293`
- film.json: `2d55b343b11637db2e868404e9a516c1fc461abbbc0c894e068ce210d60662e6`
- timeline.json: `124a5494c68a02f05d882351f0c7a2ea314bf787d770ccdf8363098cf8dbf0be`

**Contract/model verdict: accepted for scene implementation and focused rendering.** No unresolved mathematical finding blocks that next step. This is not source-to-geometry, encoded-film or artistic acceptance: no scene source was available in this audit, and no divergence film pixels were inspected. No study source was edited, no audio was generated and no GPU was used.

## Revised mechanism source audit (v2, 406-second contract)

Read the revised scene.py in full after the author's stable-source notice. This scene currently implements the three-beat mechanism focus, not the complete lesson. The contract increases volume-sum from 26 to 42 seconds, with its final limit cue at fraction 0.85. The full authored timeline is now 406 seconds (24,360 frames at 60 fps); the implemented focus remains source-relative from 172 to 276 seconds, lasting 104 seconds (6,240 target frames). Builder output still equals the authoritative source timeline. All nominal operation intervals finish before the next scheduled cue or beat end; renderer-frame equality remains the scene's assertion to verify during rendering.

The shared-face lattice references the actual x=1 interface and leaves the field arrow independent of the cancellation records. Before adding the other six cells, one common affine transformation maps retained geometry from the old world center/scale to the new center/scale. Independent point calculations confirmed its translation and scaling agree with the updated world() mapping. The world is reframed rather than mathematically changed.

The exterior calculation now constructs three pairs from the actual whole-cell faces. Independent direct model evaluation gives signed face fluxes [−4,20,0,8,0,8], corresponding to displayed products (−1)·4+5·4, 0·4+2·4, and 0·4+2·4. Their totals are 16,8,8 and then 32. The scene asserts each pair's total against those actual faces.

For coarse aggregation, each of the eight tags is created at its partition(2) cell center with its actual lower-corner divergence value and unit volume. Copies become the account records. Four terms 2·1 and four terms 4·1 give 24. For refinement, the geometric grids are persistent: the n=4 and n=8 added line sets are exactly the corresponding finer-grid sets minus the retained coarser-grid sets. The outer boundary is retained.

For each finer x layer, the source uses the actual layer extent, n² cells, common volume (2/n)³, and lower-corner divergence 2(2i/n)+2. Independent aggregation over model.partition(n) matched every displayed layer total. The n=4 terms are 4,6,8,10, totaling 28; the n=8 terms are 2,2.5,3,3.5,4,4.5,5,5.5, totaling 30. These records are derived from the actual partition's cell contributions. They are not arbitrary count labels. Their on-screen legibility and correspondence during animation remain the pixel critic's responsibility.

The reviewer owns only check.py and build_timeline.py implementation. The checker now derives total duration and frame metadata from the authored beat durations, constructs its timeline in memory from film.json, and has no dependency on a packaged timeline.json. Its report scope says encoded-film quality is outside this check. The package-only regression probe passes with only check.py, model.py, film.json and build_timeline.py copied as inputs. Parent independently reviews these wrapper edits; this review does not self-certify their portability acceptance.

Evidence: `evaluations/divergence-mechanism-v2-source-evidence.json`. Exact reviewed hashes:

- scene.py: `2ff9205dec9d2c37b3bba5c9e1a174d97fc980b1f2b2ef4654b70ce8b682582b`
- model.py: `3ae693a626512f608468b117b083f35c3ec70d0e468d008b8f885a2e3f939293`
- film.json: `c0e9fd90a7d04bfde9c02d081cac4b14469852217f4e4e075df8823127e3d56a`
- timeline.json: `754cbc26a891ed7186f4c0d3d92fff658bb929c11465b7519af4aa477965fef7`

**V2 source verdict: accepted for focused rendering.** No unresolved arithmetic, mathematical continuity or nominal cue-clock finding blocks the focus. This is neither actual rendered-frame acceptance nor a complete-lesson verdict. The local derivative and smooth-boundary mechanisms are still outside this implemented scene. No scene, model, film or timeline source was edited by this reviewer, and no audio or GPU work was performed.

## Late-lesson boundary and sphere source audit

Read the stable lesson.py and lesson_parts.py provided by the author. BoundaryFocus covers source seconds 276–406, or 130 seconds/7,800 target frames at 60 fps; it does not claim full-film integration. All nominal operations fit between their corresponding source cues and beat ends.

Independently captured every actual staircase quad's endpoints without invoking a renderer, then calculated its cross-product area. For n=2,4,8 and h=1,0.4, the signed family totals are exactly [−0.3(1−1/n),−0.5(1−1/n),1]h². The x/y families contain n(n−1) internal risers, with n² upward horizontal faces. They intentionally omit a finite boundary strip, so the cyan sum differs from the white tangent-patch target. The scene labels this finite mismatch and a limiting relation rather than claiming equality. The signed family arrows use area times a unit coordinate direction, at one shared display scale.

The curved graph is recomputed on the smaller domain: the departure from its origin tangent at the far corner is 0.4 for h=1 and 0.064 for h=0.4. Thus curvature departure decreases quadratically rather than by a uniform visual shrink. The fixed local arrow is proportional to F(0,0,1)=(1,0,1). The frozen local-field relation and the true varying field are framed as an approximation within a geometric proof outline. The analytic graph functions checked separately are not claimed as displayed calculations. The complete analytic convergence argument remains an explicitly named follow-up.

The sphere surface example draws patch grids from the same μ and φ ranges as the model records. Its 128 patches have analytic curved area πa²/32 each; each of eight uniform-height bands contains 16, hence area πa²/2. The collection gives 4πa², multiplied by the retained normal component a. The subsequent constant divergence 3 times known volume 4πa³/3 independently gives 4πa³. Mesh triangles do not supply those exact curved weights. Field arrows have one declared scale and represent normalized field values, not particle trajectories. The conclusion restores a complete boundary after illustrating the missing top face; it names the other lecture examples and graph-surface proof as follow-ups.

One concrete layout finding was sent before focus rendering: sphere_volume moves the retained surface result to y=2.75 while the persistent “Sphere radius a > 0” overlay remains at y=2.87. These share the same right-side row and should be separated or the title removed. The title was created without a stored handle. A narrow explanatory suggestion was also sent: define e_x,e_y,e_z as positive coordinate unit normals when those symbols first appear in the area-family terms.

Initial reviewed hashes: lesson.py `0352de91ee992769da4de589c97d407c76984bf5112e0d986c306d5249ecb615`; lesson_parts.py `d1bbc75cbcf35018f8ccf0d0ab5bd27b39de8972ab44d1911d8cb508dc670906`. Detailed numerical and clock evidence is in `evaluations/divergence-boundary-source-evidence.json`. Model/film/timeline hashes remain unchanged from the 406-second contract audit.

**Mathematical/nominal-clock verdict: accepted. Focus source-layout clearance remains pending the specific title/result overlap correction.** No rendered pixels were evaluated, no GPU/audio work was performed, and no lesson source was edited by this reviewer.

### Late-lesson findings closed before focus

Re-read the author's narrow correction at lesson.py SHA `60a8dbba42b0d6eb1db5ff1a1fbd924e92e34472ac987dbd84c16efd5bf63e1d`. The persistent radius/scale titles now have handles and are removed before the surface result moves. Coordinate unit vectors and positive family areas are defined in the first family-weight caption. The radial field and selected normal now share the explicitly labeled 0.45 vector display scale, so their displayed length ratio is a; the geometric radius remains a. The selected actual field vector is present. Matching area labels are copied into the band records, and the local-limit caption keeps its interval. Geometry helpers, model, film and timing are unchanged.

**Late-lesson source verdict: accepted for the 276–406-second focus render.** The earlier title collision and shared-scale comparison concern are closed at source level. No encoded pixels or full-film joins have been accepted by this review.

## Prelude and retained-cell handoff audit

Reviewed prelude.py initially at `094e531098ed779bbc38202cb6bee329518dd4dfb7066d0a7b6211292c047b03`, then verified the narrow corrected source at `43dc0e93a5dd98512c72056f0a7b0d3604f5c4fce588869e5a988e4ce53fdfd7`. Its first 172 seconds use the unchanged 406-second contract. Independent numerical evidence is recorded in `evaluations/divergence-prelude-source-evidence.json`.

The local test patch is a positive-area 0.65×0.65 tangent square with outward unit normal (0,−1,0). The three displayed vectors have dot products +1,0,−1 with that normal; the green projection endpoints are the actual orthogonal projections of the displayed cyan vectors. The original undeclared test/projection scale 0.65 is now explicitly disclosed at that switch. The opening field and later x-component comparison retain their declared common scale 0.25. The patch caption now says “Select” rather than claiming an enlargement that does not occur.

The normalized field now introduces F=(M,N,P)=(1+x²,y,z) before N_y and P_z appear. The selected cell always has lower corner (1,0,0). At every h=1,0.8,0.4,0.2,0.1, its x-face areas are h², its volume is h³, its left/right outward normals are −e_x/+e_x, and exact signed x-face fluxes are −2h² and [1+(1+h)²]h². Their quotient is 2+h. The source explicitly distinguishes that x-pair quotient from the full divergence 4 at the selected corner; the finite total flux/volume is 4+h and is never claimed equal to 4 at finite h. Generic curved-patch flux uses an approximation; the chosen coordinate-face products are exact because the normal component is constant on each face.

The box restores h=1 before the y/z pair explanation. The restoration ends one encoded-frame slot before the first three-pairs cue, with remaining operations also fitting their nominal intervals. The units statement is conditional on velocity, with inverse-time divergence and infinitesimal fractional volume expansion, and separately qualifies mass creation. This preserves the distinction between the fixed measuring box and a moving material parcel.

At 172 seconds, only the actual B wire/name are retained. The new run_mechanism entry conditionally reuses those objects; the opening ends with the same cell bounds, camera direction, model center, offset and scale expected by the mechanism. Thus the source supports the intended B-to-shared-face handoff. OpeningFocus will include that actual join through source second 204; pixels and encoded timing remain unreviewed.

A separate full-integration finding was sent to the author: after the mechanism, boundary_bridge originally inherited its center (1,1,1), scale 1.85 and old offset, whereas standalone BoundaryFocus starts from center (0.5,0.5,1.4), scale 3.2 and its own camera-aligned offset. Object clearing does not reset this transform. Full assembly therefore needs the late-stage transform explicitly restored to match its native focus evidence. This does not change the prelude's mathematical acceptance.

**Prelude source verdict: accepted for the opening focus including the shared-face handoff.** Full late-stage composition equivalence remains pending the explicit transform reset and actual whole-film integration review.

### Full assembly transform finding closed at source level

Verified lesson.py SHA `e2fad740d0fb49f2e269c99e20bcaf87fbeb2f9e9fd3b3983ceb2335369e908c`: boundary_bridge now explicitly restores its camera-aligned offset, center (0.5,0.5,1.4) and scale 3.2. The mechanism's outgoing camera direction equals the standalone late focus direction, so this produces the same late composition at entry. Independently compared the extracted mechanism body against the actual accepted focus-v3/source/scene.py; the only body changes are conditional retained-B reuse and optional return after shared-face. Timing and mechanism mathematics are unchanged. Current scene.py SHA is `0043bbe2f1bdfca4da36930adc30318aefaaf9a22a733d6aeabade000fb93498`; full_scene.py is `b8b516c996096597202c8b4a67f999df55d9dc76c30c8c22421051fe755a16e3`. Source-level integration concern is closed; native joins and full encoded film still require independent pixel review.

## Opening v2 runtime-correspondence audit

Native review exposed failures that the earlier endpoint-only source audit did not detect. The revised opening is audited at prelude.py SHA `500d542e716574bd2affee7fad287ed4023123febbcba76115032ec4f2999961`; scene.py with the fixed-formula bounds guard is `4ae0bcb4d05a5fcecf267b43febbf5a15d0364b536225b37aea855e2a4e0345b`. The approved middle/late mathematical mechanisms were not reopened.

Executed the actual extracted reverse() and resize_cell() function bodies using native Manim ReplacementTransform begin/interpolate/finish on CPU geometry, without rendering. The normal's return now uses a newly constructed outward tube; after both transformations every vertex matches a fresh outward tube exactly. This avoids reusing a mutated prior source object as the return target.

For all four h transitions (1→0.8→0.4→0.2→0.1), sampled animation progress 0.1,0.5,0.9,1.0. The actual transformed box, normal and face-lattice vertices matched independently recomputed geometry at the same smooth-interpolated h to less than 1e−10. At each moving sample, the nonlinear field arrows and exact quotient readout were absent from the scene registry. After settling, the field-arrow meshes match the exact new M values and the quotient readout returns at 2+h. This verifies the explicitly authorized suppression approach, not a claim of continuously updated nonlinear field geometry. Evidence: `evaluations/divergence-opening-v2-correspondence.json`; reproducible CPU probe: `.runtime/audit_opening_interpolation.py`.

Source inspection also confirms stroke-only dimming with fill opacity zero for the spherical grid; a common world rescale after removing the tall y/z normals; restored actual field samples at the scalar interpretation; and split long formulas protected by a frame-bounds guard. The guard validates fixed-formula extents, not all labels or inter-object overlaps, which remain pixel review items.

One analogous correspondence finding remains: signed-flux test() displays the new exact dot-product label before its test vector and projection finish morphing to that value. The author was asked to suppress this numeric claim until settling, consistent with the chosen box-resize approach, or explicitly label it as a target. No new timing or mathematical mechanism is requested.

### Opening v2 correspondence findings closed

Re-audited prelude.py SHA `4e5f5e311798f31dc2bc0657b3b436d58e85a9e8bde04bacf9e5b54d04fcea53`. The signed-test function now removes its preceding exact readout, explicitly directs viewers to read after settling, then reveals the matching numeric value and endpoint caption. Executed all three actual signed-test function calls with native Manim transformations at intermediate progress points: the exact readout was absent throughout motion, and settled arrow geometry and labels matched +1,0,−1. Re-ran the normal-return and four box-resize probes successfully against this same source hash. The author preserved total action durations and the existing authored timeline.

**Corrected opening correspondence verdict: accepted for native review.** Runtime geometry/claim ordering is now verified beyond static endpoints; this remains a CPU/source result, not a rendered-pixel or artistic acceptance. Evidence retains the exact checked source hashes in `evaluations/divergence-opening-v2-correspondence.json`.
