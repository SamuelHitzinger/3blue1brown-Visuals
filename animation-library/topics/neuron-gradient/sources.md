# Scientific basis

Primary author source: Ian Goodfellow, Yoshua Bengio, Aaron Courville, *Deep Learning*, chapter 6, https://www.deeplearningbook.org/contents/mlp.html (accessed 2026-10-10). Sections 6.3 and 6.5 describe rectified linear units and chain-rule backpropagation. Author slides: https://www.deeplearningbook.org/slides/06_mlp.pdf.

Scene arithmetic is derived directly: x=2, b=-1, w=1; z=wx+b=1; a=max(0,z)=1; target t=3; L=(a-t)^2/2=2. For z>0, dL/da=a-t=-2, da/dz=1, dz/dw=x=2; dL/dw=-4. With eta=0.1, w_new=w-eta*dL/dw=1.4; z_new=a_new=1.8; residual=-1.2; L_new=0.72. This finite step is distinct from the derivative's infinitesimal local slope. It does not claim ReLU differentiability at zero.
