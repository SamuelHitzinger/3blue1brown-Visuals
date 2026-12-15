# Full continuous attention lesson

Accepted proof: abab3d8c4f1993529d92702122d1a4ec316e68f126524971bcaa4d6b157093af; independent gate `attention-proof-v3-r2-accepted.json`. Same native engine, canonical stage, silent delivery and v3 reference contract apply.

Illustrative compatibility space uses q=(sqrt(2),0), k1=(ln2,0), k2=(0,1), k3=(0,-1), dk=2. Key/value identities retain teal/orange/violet. A projected key component and the query norm visibly multiply into the first raw dot product; perpendicular keys have zero projection. Raw scores then pass through the same sqrt(2) divisor. Their exponentials produce lengths 2,1,1, which are moved into one contiguous total. Dividing each by that actual shared total earns the weights 1/2,1/4,1/4.

The compatibility construction and calculation are compressed coherently into the upper part of the same canvas; their objects remain. The original value vectors and accepted scaling/head-to-tail mechanism occupy the main world. Query/key space and value space are explicitly named separately. After constructing the output, q turns through45deg at fixed norm; keys, original values and their identities remain fixed. Raw dot products, scaled scores, exponentials, total, weights, weighted arrows and output all update from the same q. There is no cosine-only or causal model-importance claim.

Schedule target75s: establish0–4; projection/norm dot product4–10; perpendicular zero products10–18; common dimension scale18–26; exponentials26–32; actual shared sum32–37; normalization37–43; coherent reframe43–46; values46–50; scale50–53; hold53–55; head-to-tail55–58; output58–59; hold59–63; query turn63–69; result hold69–75.

Stable IDs: query; key-1..3; raw-1..3; scaled-1..3; exp-1..3; weight-1..3; exp-bar-1..3; normalizer; value-1..3; weighted-1..3; weighted-label-1..3; output. Native text and bounds cover every phase including reframe, row consolidation, assembly and query turn. The explanatory connectors are short local operations or actual shared-sum lengths. No long competing label leaders are allowed.
