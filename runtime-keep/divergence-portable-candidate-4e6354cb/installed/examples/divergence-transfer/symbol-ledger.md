# Symbols, units and first visible definitions

The principal cell illustration uses normalized coordinates and field values. This is labelled visibly at the first numerical formula. No dimensional velocity is silently assigned to the polynomial `1+x²`.

| Symbol / object | Meaning and units | First visible definition / operation |
|---|---|---|
| D | Fixed enclosed spatial region | Opening boundary is drawn around its interior; label D attached. |
| S = ∂D | Complete enclosing boundary | Opening camera shows front/back closure; S labels the shell. |
| F | Stationary vector field; arrows are samples at positions, not paths | Opening visible caption distinguishes field arrows from particles. |
| x,y,z | Normalized spatial coordinates in the numerical cell illustration | Axis labels plus “normalized position and field values” before the polynomial appears. |
| M,N,P | Respectively x,y,z components of F, not independent fields | Decomposition label `F=(M,N,P)` with the selected component highlighted at the opposite-face calculation. |
| n | Unit outward normal to the selected region's boundary | Gold arrow perpendicular to patch; `outward; length 1`. For shared face, n_A = −n_B. |
| ΔA,dS | Positive scalar patch area | Patch fills; positive area label before multiplication. |
| F·n | Signed normal component | Normal projection of field arrow; outward/tangent/inward test vectors give positive/zero/negative. |
| Φ, ΔΦ | Signed flux / a patch's contribution | `(F·n)ΔA`; exact integral symbol follows refinement. If F has units U, flux has units U×length². |
| h, Δx,Δy,Δz | Positive cell side lengths | Actual drawn edges, before face-area/volume products. |
| ΔV,dV | Positive cell volume | Retained three edges build product before dividing local flux. Units length³. |
| ∂M/∂x | Local rate of change of x component in x direction | Explicit quotient shrinks to derivative; other coordinates held fixed. Units U/length. |
| div F, ∇·F | Scalar sum of three component slopes | Named only after all three face-pair contributions are present. It is a scalar, not an extra flow arrow. |
| A,B | Two adjacent measuring cells, not materials or particle groups | Cells retain distinct borders; common face ID shown before opposite normals. |
| j, D_j | Index of partition cell and that subregion | Every actual cell highlighted once as its term joins the total; eight cells labelled as eight. |
| ≈ and → | Finite sample approximation and limiting operation | Generic local formula uses ≈; equality reserved for exact face integrals or the limit. |
| ∬_S, ∭_D | Surface/volume accumulation | Actual patch/cell sums precede notation. Domain subscripts refer to already visible S/D. |
| r=(x,y,z), a | Position vector and sphere radius in exact radial example | Explicit new field `F=r`, sphere with centre, radius and boundary normal. Normalized example. |
| 4πa², 4πa³/3 | Sphere area and volume, assumed known geometric formulas | Surface-area and volume quantities labelled separately when used, not inferred from an arbitrary mesh count. |
| Velocity interpretation | If dimensional F is velocity: flux length³/time; div F inverse time | Local meaning beat states fractional material-volume rate and separates it from mass creation. No physical clock is shown. |

Body text and formulas must remain readable at native1080p. World-label glyphs face the camera; equations remain fixed in a reserved strip. The numerical model, not manually typed decorative values, supplies every displayed sample flux and error.
