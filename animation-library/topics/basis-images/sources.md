# Mathematical sources and derivation

This scene uses elementary linear algebra, verified directly rather than relying on an external quotation.

- Standard basis: e1=(1,0), e2=(0,1).
- Matrix A has columns c1=(1,0), c2=(1,1).
- By the definition of matrix-vector multiplication, A(x,y)=x c1+y c2=(x+y,y).
- Thus Ae1=(1,0), Ae2=(1,1), and A(2,1)=(3,1).
- The interpolated displayed map is A_t(x,y)=(x+t y,y), 0<=t<=1. It preserves the first coordinate direction and moves every point horizontally in proportion to its y coordinate.
- A vector can be translated head-to-tail without changing its displacement. Orange Ae2 moves from [(0,0),(1,1)] to [(2,0),(3,1)] to demonstrate addition, not another matrix transformation.

Native API reference: output/methanol-astra/vendor/shared/animlib/docs/reference.md. This is the unmodified project snapshot of the user's requested 3yellow3white library. Rendering and glyph geometry are native animlib.
