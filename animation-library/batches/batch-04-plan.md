# Batch 4 — released briefs under v3

These briefs extend the curriculum. All three batch-3 full lessons and the v3 fresh-reader checkpoint are complete; the parent released batch 4. Active version: ANI1 `e9e3170b707b5d38cc2bafe65af0ba0ba2449b34e7e5c700a17410bed198fd88`; ORCH1 `71f27a4d2e738e39ee7e83c0509b7d6c482998135135f64610cd6359df6c02dd`; review gate `b7496096ee7bdebd46a28194d513c7c8912ee8b2782fe045acda5dc5f8cd8f10`. Keep the existing native live-canvas, silent, original-scene delivery and source-bound author-render inspection before independent proof/full gates. Exact-version author setup is in `batch-04-author-handoff.md`.

## Deep learning — one query mixes values

Working ID: `attention-mixture`.

Use a concrete single-query attention example with three keys and three values. Show query–key compatibility as actual dot-product geometry, divide all scores by the same square-root key-dimension scale, then visibly turn the three exponentials into shares of their sum. Each normalized weight remains attached to its original key/value identity. Scale the corresponding value vectors and assemble the weighted output head-to-tail; retain the originals and show why the output changes when the query turns.

The full lesson is one causal chain, not four disconnected panels. Establish that queries/keys select the weights while values supply the content being mixed. Distinguish compatibility geometry from value-space geometry if they use different dimensions. Do not imply that learned attention always corresponds to a human linguistic relation or that an attention weight alone is a causal explanation of a model prediction. One head and one query are sufficient; multihead attention is outside this short lesson.

Hard proof: three already-derived positive weights sum to one; actual scaled value vectors move into a head-to-tail mixture with persistent identities and a continuous output. Full expansion must earn those weights from the score normalization. Research the original scaled dot-product attention paper and validate all intermediate normalization and mixture values in the native runtime.

## Statistical mechanics — many arrangements, one macrostate

Working ID: `multiplicity-count`.

Use a small explicit model of distinguishable particles occupying two equal compartments, with equal-probability microscopic assignments stated as a model assumption. Start with four persistent particle identities so all sixteen left/right assignments can be represented without an unreadable crowd. Group those assignments by left-compartment count, earning multiplicities 1,4,6,4,1 by counting actual distinct assignments. The middle count is more probable because more equally weighted microstates produce it, not because a particular configuration is intrinsically favored.

The full lesson may connect probability to multiplicity and S=k_B ln Ω only after the count is visible and the scope of the model is clear. Avoid implying entropy is simply visual messiness, that all physical microstates are universally equally likely, or that a tiny system deterministically moves to the most numerous macrostate. Time evolution and the second law require separate assumptions; do not add them as an unsupported finale.

Hard proof: preserve four particle identities while distinct assignments are classified into the same two-left/two-right macrostate, accumulating exactly six possibilities without duplicates. Native checks should verify all sixteen assignments and binomial class counts.

## Genetics — strand direction shapes replication

Working ID: `replication-direction`.

Use a single replication fork with unmistakable 5′ and 3′ endpoints on both antiparallel template strands. Establish the direction of new-strand extension by adding a nucleotide to the new strand's 3′ end. As the fork opens, keep template identities continuous and derive why one new strand can extend with the fork while the other is assembled in fragments initiated at different positions.

The explanation must distinguish template orientation, polymerase reading direction, new-strand growth direction and fork motion. Show primers as distinct starting material, and describe their later replacement/joining only if the actual geometry can explain those steps within the duration. Do not imply that ligase synthesizes all the missing nucleotides or that fragments grow 3′→5′. Research authoritative molecular-biology sources; choose one organism/model convention and avoid mixing bacterial and eukaryotic protein-specific claims.

Hard proof: show one stable template orientation, a visible 3′ growth end, and two lagging-strand fragments extending in the same chemical 5′→3′ direction despite overall fork progression. Persistent local end labels must remain clear of moving backbone strokes and nucleotide glyphs. Full lesson earns the leading/lagging distinction from these directions.

## Checkpoint

Every topic first supplies a 3–8-second native proof and eventually a complete 60–90-second lesson. Preserve source versions, domain checks, author inspection receipts, and independent review coverage. After all three full lessons, pause dispatch for evaluation and the next copied-skill revision; continue the broader collection afterward.
