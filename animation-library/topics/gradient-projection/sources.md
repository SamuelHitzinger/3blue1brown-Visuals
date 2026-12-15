# Subject sources

Accessed 2026-10-10. Primary textbook: OpenStax, Calculus Volume 3, [4.6 Directional Derivatives and the Gradient](https://openstax.org/books/calculus-volume-3/pages/4-6-directional-derivatives-and-the-gradient). Section defines the signed finite-difference limit along a unit direction, derives the dot product through the chain rule, and relates the gradient to level-curve normals. [2.3 The Dot Product](https://openstax.org/books/calculus-volume-3/pages/2-3-the-dot-product) supplies the geometric projection interpretation.

Independent derivation used in source: f(1+h ux,1+h uy)-3 = h(2ux+4uy)+h²(ux²+2uy²). Therefore the secant quotient is r+hq, with r=2ux+4uy and q=ux²+2uy². The difference from the derivative vanishes linearly in signed h. For tangent u=(-2,1)/sqrt(5), r=0 but q=6/5, so f(p+hu)=3+6h²/5 and is not constant on that straight line. The maximum positive rate is sqrt(20), attained along (1,2)/sqrt(5), and the opposite direction reverses its sign.

Proof is a local linear-model operation; its unit-run rise is not the actual finite change at h=1. The full lesson will earn the model through shrinking finite differences before rotating direction.
