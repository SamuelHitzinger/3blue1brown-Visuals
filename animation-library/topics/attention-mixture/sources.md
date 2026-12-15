# Subject source and illustration assumptions

Primary source consulted 2026-10-10: Vaswani et al., *Attention Is All You Need*, §§3.2–3.2.1, equation (1): https://arxiv.org/html/1706.03762v7#S3.SS2.SSS1 ; original paper record https://arxiv.org/abs/1706.03762 .

The paper defines attention output as a weighted sum of values, with weights from query/key compatibility. Scaled dot-product attention divides each dot product by sqrt(dk), applies softmax, then mixes values. Queries and keys have dimension dk; values have dimension dv. The common scale counters growing dot-product magnitude. These are the claims used here.

Illustration choices, not paper data: three identities; two-dimensional keys and values; positive weights (1/2,1/4,1/4); value vectors v1=(4,0), v2=(1,3), v3=(-2,1). They give o=(1.75,1.00). The proof treats weights as already derived. A future full scene must earn them; e.g. q=(sqrt(2),0), k1=(ln 2,0), k2=(0,1), k3=(0,-1) yields scaled scores (ln 2,0,0), exponentials (2,1,1), and these exact weights. Turning q changes compatibility while values remain fixed. No claim that the example is learned language behavior.
