# PCA teaching additions — independent visual review

Reviewed 2026-10-06. Production read-only. Audio excluded. This report tests the missing operations identified in `cross-creator-craft-review.md`, plus the newly stated straight-line scope, shared-mean reconstruction and variance/covariance identity. Prior unrelated visual closures remain closed.

## Evidence scope

These are normal-clock native 1920×1080, 60 fps focus windows. The wrapper executes preceding scene state while skipping its encoding. Thus these clips are stronger than isolated endpoint mocks, but do not certify a newly assembled full film or its joins. All clocks below are **local to the named clip** unless explicitly marked global. Global frame clocks are the authoritative encoded offsets; timeline decimals differ slightly due to per-beat frame rounding.

Independent evidence is under `.runtime/pca-teaching-critic/`, with exact hash, decoded frame counts, interval checks, timestamps and images in each window's `metadata.json`. Complete decoding establishes integrity; ordered samples establish visual state changes. No continuous normal-speed viewing, audio assessment or blanket reference parity is claimed.

| Window/version | Independent SHA-256 | Frames / duration | Full-film start frame | Viewed samples |
|---|---|---:|---:|---:|
| Scope v1 | `9a19238c2a7184af1243d88a26c234ecd111cd219ac5a548a430ed8b18cff67a` | 2280 / 38.0 s | 748 | 22 |
| Variance v1 | `eede552141fd5cd65f22f3b5bc074e3aa8810560e00a9c47c881efc8edf3e3a4` | 1779 / 29.65 s | 4771 | 34 |
| Error mean v1 | `567a9d786a7b48e60f15b43043eb3a688ef6e0cf7373a588d233e9d2c7db2636` | 2178 / 36.3 s | 7465 | 34 |
| Variance v2, changed interval | `2dc9fe99b1ba079db4af4f916ef26f9c01971ca8c5a308d7e7ab462ca5c66b8a` | 1779 / 29.65 s | 4771 | 7 |

All listed files decoded fully with regular 1/60-second PTS intervals. All generated contact sheets were viewed. Additional native whole-frame inspections: scope 32.6; variance v1/v2 14.5; error mean 3.5 and 17.0. Exact files are under `output/pca-teaching-focus-v{1,2}/videos/focus-wrapper/1080p60/` with corresponding class names `PCAScopeFocus`, `PCAVarianceFocus`, `PCAErrorMeanFocus`.

## Scope and shared mean — supported, with stated limits

The ruler now explicitly represents one shared straight line through the mean, with average squared reconstruction distance as the objective. At 0–8 s this scope is a reading hold; 8–10.8 s reveals actual perpendicular feet and 14–17.5 s turns the same line. The cloud and selected gold point remain recognizable. This corrects the loose interpretation that an unconstrained arbitrary one-number encoding was being optimized.

At 20–21.4 s the mean `(0.62,0.40)` and centered-coordinate rule appear. At 25–28.2 s the cloud and ruler translate together without changing the cloud shape. At 31–32.5 s the reconstruction equation adds the shared mean to the retained coordinate times direction. Native 32.6 shows clean typography and separation. The line's lower endpoint approaches the lower formula but does not touch its hat in that native frame.

No material scope/centering layout defect was found. This passage states the add-back rule rather than animating a reconstructed point back to raw coordinates; I do not claim that extra operation was shown. For the current vector-literate audience the explicit rule and translated world adequately disclose the shared overhead. The initial eight-second scope hold is deliberate reading/orientation, not evidence of new geometric progress. It should not be described as a fully active 38-second mechanism.

## Variance — missing operation supplied; endpoint repair closed

The prior film jumped directly from coordinates to the finished variance gauge. The new passage now performs the relevant chain:

- 0–4.4 s: the actual selected positive/negative coordinates (`+3.092`, `−3.092`) become equal nonnegative squares (`9.562`). Original selected colors persist in the coordinate arrows, with explicit common-scale area labeling.
- 5.65–9.15 s: the view distinguishes the centered signed-coordinate population from **36 individual squared contributions**. It does not pretend two examples are the whole mean. Highlighted markers identify the two examples among the all-point columns.
- 10.10–13.90 s: contributions are copied into a combined horizontal mean bar; division by 36 and the presentation scale are stated. The result is 1.581. At 16.04 s the cloud/gauge returns at matching 1.58, then the existing score beat changes the ruler and the computed score.

This supports closure of the requested **signed coordinate → positive square → all 36 → mean** teaching gap for the focused sequence. It is materially closer to the reference operation-to-symbol correspondence than the earlier prose-plus-readout panel.

**V 1 required layout defect, closed in v2:** at 13.3–15.9 s the upper 36 of the sum touches the mean bar and the lower i=1 is clipped beyond the frame. Native 14.5 confirms both. The v2 compact `V(u)=mean(a_i²)=1.581` uses the same body scale, preserves the already-visible division instruction, clears the bar and remains entirely inside the frame. Seven independent v2 samples 12.8–16.2 and native 14.5 close this finding. No further variance rerender is required by these checks.

Two lower-priority craft notes remain optional. The 1.9–3.6 s arrow-to-square morph contains trapezoidal/folded intermediates and a tiny arrowhead inside the growing square; constructing a square from a copied side would more directly express squaring. The final dimensions are honest, so this is not a wrong area claim. Around 11.3–11.8 s moving contribution pieces cross the division caption; it is readable before and after. Neither is elevated to a new completion gate. Do not hide the substantive causal improvement behind an endless polish cycle.

## One-point error → whole-cloud means — mechanism supplied; caption repair closed in v3

The new one-point bar remains at total 12.024 while its gold/pink shares trade during 0–8.8 s. The existing numeric readouts explicitly remain scoped to the gold point. At 10.5 s the scene switches to an all 36 heading and paired retained/error columns. The two color families are divided and collected during approximately 12.3–15.0 s. At 16–20.4 s the resulting whole-cloud means vary with a direction probe while their shared total remains 2.064. Native 17.0 shows readable 1.823 and .241, the two-part bar, and their explicit mean identity. The source corroborates these are actual dataset values; no numerical correctness is inferred from appearance alone.

This is a genuine aggregate handoff, not merely a renamed panel. The roughly 4.5-second final hold 20.4–25 s lets the completed identity be read. The return at 25 s removes the aggregate panel cleanly and restores the same cloud/mean-score context. This supports the teaching requirement in the sampled sequence.

**Required narrow layout repair:** local 3.5–4.9 s, the tilted ruler runs through the lower one-point scope caption near “fixed total square 12.024.” Native 3.5 proves an actual overlap; around 7 s the moving ruler crosses farther left in the same line. This caption establishes which total is being held fixed, so give it a clear location outside the entire angle envelope or an opaque backing. Preserve the actual geometry and values. This finding was subsequently closed by the v3 caption revision documented below. Evidence: `.runtime/pca-teaching-critic/v1/PCAErrorMeanFocus/003.50.png`.

The moving divided pieces also pass through the explanatory caption around 13.3–13.8 s, analogous to variance. That transient is optional polish because the instruction is readable before and after. The held scope-caption collision above is the required fix.

## Forward projection of covariance — supported in bridge v2

Reviewed `output/pca-teaching-focus-v2/videos/focus-wrapper/1080p60/PCACovarianceBridgeFocus.mp4`, independent SHA-256 `92c79e87362d6f99652214d6b41bbf798f9c916b6a32304cd87ce46dfc028e1c`. Complete decode: 3905 frames / 65.083333 s, 1920×1080 at 60 fps, all intervals regular. Its full-film start frame is 12591 (209.85 encoded seconds); timeline start is 209.8565. The first 20 s is the new bridge, followed by the existing 45.08 s small-turn proof. Independently inspected 52 samples through all bridge phases, the 20 s handoff, copied-b transfer and dense rail reveal. All six sheets viewed; native 17.1 and 46.5 additionally inspected. Evidence: `.runtime/pca-teaching-critic/v2/PCACovarianceBridgeFocus/`.

At 0–1.6 s the weighted arrow reappears in a clearly labeled ruler-aligned view. At 2–4.4 s its actual forward projection is drawn and the arithmetic links `u·(a_i x_i)` to `a_i²`; the readout 3.170 → 10.050 makes the quantity concrete. At 7–10.4 s the established all 36 column/mean construction returns. At 12–14 s the mean bar stays while the actual Cu arrow and its forward projection are drawn above it on the same scalar scale. A shared endpoint guide makes equality visible. Cu still has a nonzero sideways component, so the film does not falsely restrict `V(u)=u·Cu` to eigenvectors. The final identity appears at 16–17 s and holds to 20 s, with all pieces readable at native 17.1. The established horizontal mean becomes the forward component rather than being replaced by an unrelated result.

The new bridge **closes the visual dependency between the previously defined score and covariance's forward projection** in the focused sequence. The final equality has a useful approximately 3-second reading hold after its operations. The pointwise identity has approximately 2.5 seconds after projection completion before averaging begins. These sampled timings support readable stages; they are not a claim of continuous perceived pacing.

At 20 s the bridge clears into the familiar fixed-ruler/gold-point setup. No mean bars or prior formulas remain in the sampled handoff. At 42.0–43.2 s the b-to-b transfer remains recognizable and completes cleanly. At 46.1–46.9 s the rail annotation fades into its intended position without an unrelated-glyph morph. Native 46.5 shows clean partially faded text; the endpoint is clear. **The previously observed rail clump near 216 s in the old master is closed for this new-clock focus.** Full new-master integration remains to be checked.

No required bridge layout or mechanism repair was found. The same optional moving-piece/caption crossing occurs during aggregation; the explanation is readable before and after and is not reopened as a blocker.

## Error caption v3 — narrow closure

Reviewed `output/pca-teaching-focus-v3/videos/focus-wrapper/1080p60/PCAErrorMeanFocus.mp4`, independent SHA-256 `4aec52aea845191a07674c26060fc2e8eb53cf7cf69dc7489b5dd875d16cf962`. Complete decode: 2178 frames / 36.3 s, 1920×1080 at 60 fps, all intervals regular; same start frame 7465. Independently inspected 21 timestamps covering the full first two turns, former 3.5–4.9/7.0 crossings, 10.5 s aggregate handoff and 25 s return. All three sheets viewed and native 3.5 inspected. Evidence: `.runtime/pca-teaching-critic/v3/PCAErrorMeanFocus/`.

The one-point total caption now occupies two clean lines in the lower-right panel. Native 3.5 shows a clear gap below the numeric loss readout and safe bottom margin; it remains outside the ruler's complete sampled path. Its words/numerical scope stay readable through both turns, then disappear at the all 36 handoff. The underlying bar and geometry have the same values and behavior. **The required held scope-caption collision is closed.** No further error-focus repair is required by this review.

## Final focused decision and remaining limits

The current accepted focus set is **scope v1, variance v4, error mean v3, covariance bridge v2**. Variance v4 supersedes v2 only for the bounded square-construction refinement documented below. Their actual encoded samples support the requested straight-line/shared-mean disclosure, signed-square/all 36 variance construction, one-point-to-whole-cloud error tradeoff, and forward covariance/variance identity. Both new required layout findings have fresh encoded closure evidence. The earlier rail-morph polish also has focused closure.

This is substantive explanatory improvement relative to the direct reference observations in `cross-creator-craft-review.md`: operands stay associated with their operations, aggregation is performed before naming the result, scope changes are explicit, and comparison uses a shared scale. It does not establish whole-creator parity, every-frame correctness or continuous normal-speed engagement. The optional caption-path notes and previously recommended editorial refinements are not new mandatory gates. The optional square morphology note is now closed in v4 below. No new production revision is requested by this focused review. A final assembled version must still identify its exact hash and check the changed windows/joins; the old master cannot inherit these pixel closures automatically.


## Variance v4 — literal side-to-square refinement closed

Reviewed `output/pca-teaching-focus-v4/videos/focus-wrapper/1080p60/PCAVarianceFocus.mp4`, independently computed SHA-256 `0c3f5e9680413db2444a64d006e99ed7ee28e9f64018e8e0c541dbb11aba912c`. Complete independent decode: 1779 frames / 29.65 s, 1920×1080 at 60 fps, every frame interval regular. The global frame range remains 4771–6550. Inspected 23 encoded timestamps, concentrated at 0.2-second intervals through the revised operation, plus the next handoff and preserved 14.5 s mean endpoint. All three contact sheets and native 2.9 s were viewed. Evidence and exact sample times: `.runtime/pca-teaching-critic/v4/PCAVarianceFocus/metadata.json`.

The original signed coordinate arrows remain fixed and recognizable. During 1.4–2.3 s a plain shaft copy travels to each square's bottom side, preserving its length; the negative arrow keeps its leftward direction above while the copied geometric length is positive. During 2.3–3.34 s equal-sided outlines are drawn around those bases. The area fill and equal `9.562` values appear only after the outlines are complete, during 3.34–4.4 s. The comparison is held through 5 s. This removes the earlier folded polygon and embedded arrowhead, and makes the relationship between coordinate magnitude and area more explicit. The motion now performs a relevant explanatory operation rather than merely transforming two unrelated silhouettes.

No sampled glyph collision, clipping, false side length or residual arrowhead appears in this revised sequence. The examples clear at the established handoff; 14.5 s retains the clear compact mean equation and bar. **The requested bounded refinement is closed for this encoded focus.** No additional variance change is requested. This is sampled temporal and native-frame evidence, not continuous playback or full new-master integration.

## Silent review page — narrow code-read note

Read the updated `scripts/review_page.py` branches: a silent visual draft omits the HTML caption track and skips conversion of an existing SRT, while retaining the current timeline transcript sidebar. This directly prevents the observed stale speech-timing subtitle path from being attached to a retimed silent review. No obvious error was found in these narrow branches. Root reported a stale-SRT probe confirming no `<track` and a present current transcript; that probe was not independently rerun by this reviewer. This code note is separate from the encoded visual findings above.
