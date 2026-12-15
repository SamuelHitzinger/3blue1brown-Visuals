# Parent-triggered full-scene repair

Rejected source: `12f599f800debe1536b21e0a16721b90db1bd122376f7b982b005c8e2da88b1b`.

Author viewed all 14 native stills and recorded the old-source receipt before changing source. The parent-triggered t=27 secant extent issue is confirmed: h=-0.400 lay outside the visible white segment's fixed left endpoint at h=-0.1.

Repair: the finite secant now spans min(-0.1,h) to max(1,h), with collinear keyframe heights. Its fixed origin is an explicit middle vertex. Model and rotation line descriptions retain that middle vertex, so the same object remains continuous. Timing remains 78 seconds.

New native checks assert that every nonzero-h sample lies within the rendered secant interval, verify distance to its rendered segments, and verify the exact fixed origin. Across 2,341 samples, interval error and origin error are zero; maximum sample-to-segment distance is 0.00005071 world units (0.00457 canonical pixels), attributable to native linear interpolation of quadratic field height between keyframes. At defining keyframes, construction is collinear to floating-point precision. Existing mathematics, exact TeX, glyph/stroke, glyph/glyph, and control checks pass.

New source SHA256: `36ce19748504a910f2cbb8a163570273c4c13c7b9568e62ee6ab6edb85a12a7a`. Native repair rendering remains uninspected. The old receipt does not confer visual acceptance on this repair.
