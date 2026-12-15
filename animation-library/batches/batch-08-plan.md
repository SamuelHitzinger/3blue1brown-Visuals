# Batch8 — released under copied skills v7

Released after all three batch7 full lessons passed and parent finalized v7 checkpoint. Exact copied skill hashes and author contract are in batch-08-author-handoff.md. Each proposed original 60–90-second silent native lesson requires its own representative proof and current-source author inspection.

## Algorithms: why breadth-first layers give a shortest path

Working ID: `bfs-frontier`.

Use one fixed unweighted undirected graph with vertices S,a,b,c,d,t and edges S-a,S-b,a-c,b-c,c-d,b-t,d-t. Preserve vertex/edge identities and one chosen discovery parent. Start from S; expose distance-one frontier {a,b}, then distance-two {c,t}. Both a and b can offer c, but c enters the new layer only once. The same t has a two-edge path S-b-t and a longer S-a-c-d-t path. Geometric edge length is irrelevant: distance means number of edges, not screen distance or pulse travel time.

Hard proof: expand the same current frontier by one edge, reject a duplicate discovery, then follow retained parent links to earn the two-edge route. Full lesson builds the layers from S and visibly establishes that all smaller edge counts were exhausted before t first appears. Explain fewest edges in this unweighted model, not weighted-cost optimality or uniqueness. No complexity claim required.

Directly read [MIT 6.006 Lecture13 PDF](https://www.ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/1208e162775f6f5cedfbb9f2b694ede0_MIT6_006F11_lec13.pdf), especially pages4–6: level construction, first-discovery parent and shortest-edge paths. Original graph/geometry above; author independently enumerates distances before code. Princeton page failed to open and is not relied upon.

## Deep learning: one rectified branch bends a decision boundary

Working ID: `relu-boundary`.

Use the explicit illustrative score f(x,y)=y−1/2−(1/2)max(0,x). It has a linear y path and one rectified x branch; do not imply an unexplained full network architecture. Track one selected x through the hinge: negative input contributes zero, positive input contributes x, then the fixed weight halves that contribution. Transfer the same contribution to the boundary ordinate y=1/2+(1/2)max(0,x), retaining baseline and input identity. The boundary is horizontal for x<0 and sloped for x>0, continuous at the kink.

Hard proof: cross the activation threshold with an identified input and actual weighted ordinate, earning the two boundary pieces. Full lesson establishes the score and tests points on either side through signed score, keeping feature space distinct from activation magnitude. No claim that a kink guarantees useful classification, learning or biological realism. At x=0 do not assign an ordinary unique derivative.

Directly read [Glorot, Bordes and Bengio, AISTATS2011](https://proceedings.mlr.press/v15/glorot11a/glorot11a.pdf), page315 definition of rectifier max(0,x). The chosen score/boundary and geometry are an original direct derivation, not an empirical performance claim. Deep Learning book page failed to open and is not relied upon.

## Acid–base chemistry: how a buffer absorbs added base

Working ID: `buffer-proton-transfer`.

Use a weak monoprotic acid/conjugate-base pair HA/A−. A concrete schematic proton transfer HA+OH−→A−+H2O preserves H/O/charge bookkeeping. Then connect the same one-to-one stoichiometry to a declared amount model: initially10mmol HA and10mmol A−, add1mmol OH−, obtain approximately9mmol HA and11mmol A− before small equilibrium adjustments. Distinguish molecular models from amount tokens; never imply ten drawn molecules constitute10mmol or synchronized microscopic reaction events.

Hard proof: actual H identity moves from acid to hydroxide, producing the same conjugate-base identity and water, with charge balanced. Full lesson connects the remaining conjugate pair to pH≈pKa+log10(11/9), a small increase≈0.087 under dilute-solution/activity and small-equilibrium-change assumptions. Earn the ratio from retained amounts and explain finite reserve; resist change does not mean exactly constant pH or unlimited capacity. No medical or blood-buffer tangent.

Directly read [OpenStax Chemistry2e14.6](https://openstax.org/books/chemistry-2e/pages/14-6-buffers): conjugate-pair action, limited capacity and Henderson–Hasselbalch assumptions. The amounts and molecular depiction here are original; author independently checks stoichiometry and approximation before code.

## Continuation

These are bounded causal briefs, not accepted designs or gates. Preserve native live/silent delivery and the three-full-lesson checkpoint. Source/numerical agreement does not certify local meaning, style or browser behavior.

