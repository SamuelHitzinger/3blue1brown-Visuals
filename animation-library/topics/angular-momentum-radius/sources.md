# Sources and exact model

Direct full-page reads via web tool on2026-10-10:

- [OpenStax University Physics1 §11.2](https://openstax.org/books/university-physics-volume-1/pages/11-2-angular-momentum): particle angular momentum is r cross p; only perpendicular momentum contributes.
- [OpenStax University Physics1 §11.3](https://openstax.org/books/university-physics-volume-1/pages/11-3-conservation-of-angular-momentum): total angular momentum is fixed under zero external torque; inward work can increase rotational kinetic energy. Read full returned page, including the conservation statement and inward-work discussion; no search-snippet-only claim.

Original illustrative model: two identical1kg point masses, diametrically opposite on massless radial guides, fixed frictionless axis, no external torque about that axis. Symmetric radius actuation preserves the two equal contributions. Initial r=2m, omega=.22rad/s, each p_t=.44kg m/s; total L=1.76kg m²/s. Over physical time u in[0,4], r=2(1-u/8), p_t=.44/(1-u/8), omega=.22/(1-u/8)². Phase theta=-.20+1.76[(1-u/8)^(-1)-1]. This is the exact integral; final theta=1.56rad. Final r=1m, p_t=.88, omega=.88 (four times initial). Radial motion exists during contraction and is not represented by the orange vector, which is explicitly tangential component only. Prescribed linear r has endpoint radial-velocity changes; this short proof does not purport to resolve actuator force transients. Radial actuation supplies work; no total or rotational kinetic-energy invariant is asserted.

Geometric scale:102.5px per metre for radius and238.63636px per kg m/s for tangential momentum, so the product rectangle area is21525px² at every exact model state. This product area is not a physical planar area. Angular ticks show actual A bearings projected onto the initial-radius circle at equal1s physical intervals.

## Full-scene extension

The74s full lesson uses the same model with9s total physical time and explicit frozen holds. Physical0–4s: r=2m, omega=.22rad/s, theta=-1.08+.22t. Physical4–8s: the proof contraction law above uses u=t-4, so theta progresses from-.20 to1.56rad. Physical8–9s: r=1m, omega=.88rad/s, theta=1.56+.88(t-8), ending2.44rad. Authored native keyframes are30Hz for the full scene to remain within the unchanged compiler's execution budget; the verifier samples120Hz and reports geometric interpolation errors.

Finite-arc comparison is exact in the model: the initial first1s at fixed r0=2m has delta-theta=.22rad and length.44m; the final1s at fixed r=1m has delta-theta=.88rad and length.88m. Both use s=r delta-theta, not a tangent approximation. The white reference copy is rotated2.64rad to align its start with the final arc at1.56rad. The final arc midpoint at2.00rad makes two equal.44m pieces; each subtends.44rad on the smaller radius. This supplies the second radius factor after tangential speed has already doubled. Polygonal native arc approximation and intermediate copy-radius errors are bounded in scene-subject-verification.json.
