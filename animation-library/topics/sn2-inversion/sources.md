# Chemistry and implementation sources

Accessed 2026-10-10. Diagrams, coordinates and wording authored originally; no source images copied.

- IUPAC Gold Book, [Walden inversion](https://goldbook.iupac.org/terms/view/W06653), fifth edition (2025), DOI 10.1351/goldbook.W06653. Direct fetch returned 403; indexed official text was retrieved by web search. Supports the opposite relative configuration after replacement at a tetrahedral center. Does not warrant a universal R/S descriptor flip.
- IUPAC Gold Book, [nucleophilic substitution](https://goldbook.iupac.org/terms/view/08191/html), fifth edition (2025), DOI 10.1351/goldbook.08191. Direct base-page fetch returned 403; indexed official HTML text was retrieved. Supports leaving-group electron-pair ownership and one-step SN2 versus two-step SN1 distinction. No kinetics claim is made here.
- John McMurry, [OpenStax Organic Chemistry §11.2, The SN2 Reaction](https://openstax.org/books/organic-chemistry/pages/11-2-the-sn2-reaction), published 2023. Retrieved full official text. Independently substantiates opposite-side approach, single concerted step without an intermediate, simultaneous partial bond formation/breaking, and planar carbon/retained-group geometry at the transition state. We animate an idealized geometric pathway, not a computed potential-energy trajectory or universal outcome.

Implementation: output/methanol-astra/vendor/shared/animlib/docs/reference.md; native sphere, line3D, billboard labels, camera, default-export scene and compile/evaluate APIs. Reviewed examples/methanol-astra/runtime.js native 3D group/label/bond helpers and generated scene sources. No imports within scene; no renderer edits.
