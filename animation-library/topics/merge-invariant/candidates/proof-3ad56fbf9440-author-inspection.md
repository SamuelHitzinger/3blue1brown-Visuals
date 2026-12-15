# Author inspection — predecessor requires repair

Inspected exact source `3ad56fbf9440eb25e0697606b12f0520ef1fc205c43f463e192ad59192aa2469` using all six images in `../../production-captures/merge-invariant/proof-3ad56fbf9440/capture-manifest.json`. Images actually viewed with view_image; evidence is native direct-URL-seek stills with visible controls, not playback.

Viewed canonical 1280×720 `t0.500-1280x720.jpg`, `t2.300-1280x720.jpg`, `t3.400-1280x720.jpg`, `t4.325-1280x720.jpg`, `t7.200-1280x720.jpg`; also tall viewport 1530×1039 `t7.200-1530x1039.jpg`. Full paths are recorded in the accompanying JSON and capture manifest.

At 0.5s the two rings identify heads 2/p1 and 1/p4, with correctly rendered 2>1. At 2.3s moving p1 remains separate from p2, and 1/p4 stays in the output. At 3.4s both fives retain distinct marks and origin colors, and the equal/left-first annotation is readable. At 4.325s left 5/p2 moves while right 5/p5 stays. At 7.2s the prefix is 1/p4,2/p1,5/p2,5/p5, with p2-before-p5 and remaining 8/p3,7/p6. Tall framing preserves the whole world and controls. No sampled control overlap or external label collision was visible.

Repair found: original-position marks nearly touch/cross the lower token boundary in every still, especially evident at the tall endpoint. Follow-up native contour inspection found maximum badge radius 33.3847px inside a nominal 33px circle. This was missed by the earlier sweep that excluded the glyph's own token enclosure. Move badge centers 5px upward, preserve font size, and add own-token glyph containment validation. New maximum radial reach is 28.6838px, leaving over 3px before the inner stroke edge.

Disposition: predecessor `revise`; replacement must receive fresh source-bound images. No visual verdict transfers to the repair. Playback, uninterrupted motion, pacing, seek behavior, and fullscreen remain unverified by author. Independent parent proof gate still required. No full expansion.
