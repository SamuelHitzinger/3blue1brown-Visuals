# PCA bookends — independent native focus review

Date: 2026-10-06. Read-only production review; audio excluded.

## Verdict

The revised opening and recap both improve the explanatory mechanism over the static master-v1 bookends. The opening visibly preserves one coordinate and loses another; the recap makes the fixed-total tradeoff, vanishing sideways component and largest-eigenvalue choice happen to the same cloud. **Repair two label-placement problems before the final assembly.** No additional mathematical mechanism blocker was found in the sampled focus evidence. This is not continuous playback certification or reference parity.

## Evidence

Actual encoded clips:

- `output/pca-bookends-focus-v1/videos/focus-wrapper/1080p60/PCAOpeningFocus.mp4`: SHA-256 `ed91deef4669f1117155a4df81b61a80a3e4556f831b71c10fe54928154840e6`, independently decoded 748 frames, 1920×1080, 60 fps, 12.466667 seconds.
- `output/pca-bookends-focus-v1/videos/focus-wrapper/1080p60/PCARecapFocus.mp4`: SHA-256 `6a26ede2b098f912f934c12782fcc330b4c5945c06248cc769c6165e7f6fd759`, independently decoded 1061 frames, 1920×1080, 60 fps, 17.683333 seconds.

Every decoded adjacent frame interval is 1/60 second within numerical tolerance. The recap begins at encoded full-film frame 29763, or 496.05 seconds. Use that offset for the global times below; narration metadata rounds its start to 496.047.

Independent samples at half-second intervals throughout both clips, plus opening 5.8/11.8 seconds: 27 opening and 36 recap frames. Additional nine opening samples at 4.9–6.5 seconds and eighteen recap samples at 7.1–8.7 and 10.8–12.4 seconds. All ten contact sheets were inspected. Native whole frames were additionally inspected at opening 3.5/5.8/11.8 and recap 7.5/12.0/17.5 seconds. Files and base sample metadata: `.runtime/pca-bookends-critic/{opening,recap,dense}/`.

The source-only audit `evaluations/pca-bookends-source-review.md` was read separately. Its state and numerical checks complement, but do not replace, the encoded pixels. The focus wrapper executes preceding state while skipping its encoding. No final assembled film or continuous playback was reviewed here.

## Findings

### Opening, 3.0–6.3 seconds: measurement text intersects the cloud

At native 3.50 seconds, multiple cyan markers are embedded in `x2 = 2.23`: one at the x glyph and two around the decimal. Since label and points have the same color, the dots read as malformed mathematical punctuation. The x1 value also has a cyan marker immediately touching the upper part of its 3. This persists through the reading hold, so it is more significant than a one-frame crossing.

Evidence: `.runtime/pca-bookends-critic/opening/03.50.png` and `05.80.png`.

Fix: place the two measurements in clear space with short leaders or a clear bracket association. The empty region above the cloud is available for the vertical measurement. Another defensible approach is temporarily suppressing the non-selected cloud while teaching this selected point, restoring it afterward; do not move the underlying data or hide the gold identity. Keep the raw values 3.56 and 2.23 and preserve the explicit tie to the displayed origin. Verify both labels, not x2 alone.

### Recap, local 11.6–13.0 seconds (global 507.65–509.05): Cu label is crossed by the ruler/markers

At the second-eigenaxis hold, the C in the purple `Cu` name lies directly on the gold ruler and projection markers, adjacent to cyan data points. The covariance vector is now short, so placing the label just above its tip moves it into the densest part of the cloud. Native local 12.00 shows the conflict clearly. This damages the very comparison intended to show that both endpoint directions align with Cu, although the scores themselves remain clear.

The same updater also puts `Cu` close to the small pink sideways arrow at local 7.50 (global 503.55); that arrow can be seen at native resolution but has little separation from the label. Treat these as one placement-envelope issue.

Evidence: `.runtime/pca-bookends-critic/recap/12.00.png`, `07.50.png`; the dense recap sheets show the path into the held collision.

Fix: use a recap-specific stable callout in clear space, with a short leader to the covariance tip, or an offset selected to clear the entire angle interval from the optimum to its perpendicular. Check the short-vector endpoint and the sideways-arrow test, not just the long optimum vector. Keep the vector's true length and its origin; do not exaggerate the small eigenvalue to obtain room for the text.

### Optional polish: opening numeric-copy departure, 5.1–5.5 seconds

The copied 3.56 initially overlaps the retained source number while it pulls away. The dense sequence remains semantically a copy of the same number and settles clearly; this is not the earlier unrelated-glyph morph failure. However, a faster separation at the start or a path with a brief perpendicular lift would reduce the half-second double-printed look. This is lower priority than the held label collisions.

## Mechanism and pacing assessment

**Opening:** the same gold point supplies the displayed raw pair (3.56,2.23). A visible horizontal and vertical segment attach those measurements to the geometry. Only 3.56 travels into the storage box; the vertical measurement then disappears. At 9.5–11.8 seconds, hollow candidates along the same vertical line make non-uniqueness visible while the pink residual connects the original gold point to the reconstruction. The legend distinguishes these alternatives from actual observations. The final 1–2-second hold is earned by a completed comparison. This corrects the prior 12-second passive opening. It does not imply that the horizontal direction is the optimum; the panel explicitly says “One-number example.”

**Recap first tradeoff, local 0–6.3 seconds:** turning away from the optimum increases discarded square and decreases retained variance, then returning reverses the change. The fixed total and stable score locations make the relationship legible. No unrelated example replaces the cloud. Minor two-decimal rounding makes the displayed sums vary by .01 in some frames; the source's fixed total is 2.063840 and the panel reports 2.064, so this is display rounding, not a new conservation defect.

**Recap stationarity, local 6.5–10.2 seconds:** the neighboring turn opens a short pink component between the ruler projection of Cu and Cu itself. The component then vanishes as the ruler returns, before `v·Cu=0` appears. Native 7.5 confirms it is present rather than merely asserted; label crowding weakens its emphasis. Its small magnitude is honest. The proof is being recalled, not reconstructed from scratch, so this duration is defensible in the full lesson.

**Recap eigenvalue choice, local 10.5–17.68 seconds:** the actual perpendicular direction retains about .24 and discards 1.82; returning to the optimum exchanges these roles and ends with 1.823 > .241. The source audit correctly identifies these as planar values, distinct from the earlier spatial second eigenvalue. There is an approximately one-second clean numerical hold at the smaller eigenvalue and a roughly three-second final maximum hold. The latter gives the final comparison reading time rather than adding unexplained motion. The Cu label repair is needed to make the aligned-vector part as clear as the scores.

## Limits and integration follow-up

Compared with the saved reference mechanisms, both changes transfer persistent semantic objects and explicit causal changes rather than merely matching dark styling. The opening now earns the question; the recap tests the chain. Their typography still needs the two local repairs above. No claim of broad creator parity follows from these focused sequences.

After the repairs, inspect the native transitions again and verify the final assembly joins at frame 748 (opening to ruler) and frame 29763 (new example to recap). Source postcondition parity does not establish a visually clean cut. Normal-speed continuous visual playback remains a separate uncompleted evidence type.


## Closure — opening v4 and recap v2

Reviewed 2026-10-06. **Both required label-placement findings are closed for the exact focused renders below. The optional opening departure-overlap issue is also closed.** No further production revision is required by this sampled follow-up. Final assembly/joins and continuous playback remain separate from this narrow closure.

### Exact media and independent checks

- Opening: `output/pca-bookends-focus-v4/videos/focus-wrapper/1080p60/PCAOpeningFocus.mp4`, SHA-256 `6209d15ceecab8972d60f7c851322bc2bc9116de7e46e3e1f408026fb5aa01e5`. Independent complete decode: 748 frames, 1920×1080, 60 fps, 12.466667 seconds; every PTS interval 1/60 second. Author identifies frozen scene SHA `0a44cc2fab616fd34630e4c265ddff4c73ad5cc1276dcb3435dbdb056c297410`; the visual verdict is bound to the encoded clip hash above.
- Recap: `output/pca-bookends-focus-v2/videos/focus-wrapper/1080p60/PCARecapFocus.mp4`, SHA-256 `ca798111a1203499efced5c9ce0c7ceb62e6251720383b077b546f9fa377ec7a`. Independent complete decode: 1061 frames, 1920×1080, 60 fps, 17.683333 seconds; every PTS interval 1/60 second.

Independently extracted and inspected 21 opening timestamps and 30 recap timestamps. Opening transfer sampled every .2 second from 4.9 through 6.7; recap samples cover the whole angle range with .2-second intervals entering the short-vector endpoint. All seven contact sheets were viewed, with additional native whole-frame inspection at opening 3.50, 5.90, 6.70 and recap 7.50, 12.00. Evidence: `.runtime/pca-bookends-critic/opening-v4/` and `recap-v2/`, each with exact sample metadata and decode/hash checks.

### What now works

At opening 3.50, x2=2.23 and x1=3.56 are separate right-panel rows. Their thin colored leaders point to the correct measurement segments without crossing one another, while neither label overlaps the cloud. The cloud, gold point and raw coordinate geometry retain their referents. During 5.1–6.3 seconds a single 3.56 moves and grows into the storage position; there is no doubled source number. The storage outline fades in only after the number arrives, so no drawing stroke crosses the digits. The missing-vertical-value demonstration and hollow alternatives still settle clearly by the final hold. The changed layout is a cleaner version of the same mechanism rather than an unrelated panel.

At recap 7.50, the Cu label is in the empty upper-left area and the short pink sideways arrow is no longer beneath its letters. A thin muted leader reaches the covariance arrow's endpoint as the ruler turns. At the local 12.00 second-eigenaxis hold, the label remains clear instead of sitting on the gold ruler and cyan markers. The actual covariance vector is still short and aligned at this endpoint; the leader is visually subordinate and distinct from the thick purple mathematical arrow. The fixed-total tradeoff, return to zero sideways component and largest-eigenvalue comparison preserve their reviewed behavior in the sampled sequence.

No new clipping, held glyph collision, unrelated symbol morph or changed mathematical referent was found. This remains encoded still-sequence evidence. It does not claim continuous normal-speed playback, final assembled-film continuity, or broad creator parity.
