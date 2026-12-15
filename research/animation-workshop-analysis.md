# Workshop analysis: spatial animation and production craft

Researcher: independent baseline critic. Date: 2026-10-06. Reference: [How I animate 3Blue1Brown — A Manim demo with Ben Sparks](https://www.youtube.com/watch?v=rbu7Zu5X1zI), [creator lesson page](https://www.3blue1brown.com/lessons/manim-demo/).

## Evidence boundary

Inspected the creator's complete Lorenz scene source and relevant official caption intervals. Source pinned to [a848d29f6a823e7aa1cde4058f5ad1bdac821fba](https://github.com/3b1b/videos/blob/a848d29f6a823e7aa1cde4058f5ad1bdac821fba/_2024/manim_demo/lorenz.py); fetched current text matched this revision. The revision postdates the workshop publication, so it corroborates implementation, not every frame of the released edit. [Creator sentence timings](https://github.com/3b1b/captions/blob/main/2024/manim-demo/english/sentence_timings.json) were read via the connected GitHub tool; no full transcript copied into the package.

Actual workshop pixels were inspected in parent-captured browser screenshots: `research/frames/workshop-3341.jpg`, `workshop-3905.jpg`, `workshop-4605.jpg`, and `workshop-4837.jpg`. The parent verified player timestamps during capture. This reviewer's browser API reported no available browsers; the parent supplied the screenshots without a downloaded-video workaround. Audio input is unsupported; no listening claim. Four sampled frames do not establish continuous motion or exact easing. References below distinguish pixel observations, source/caption facts, and design inferences.

## Observed workshop frames

- **33:41:** in the rendering viewport, yellow/blue looping trajectories rise through a gray three-axis frame. Bright current markers dominate over thin axes/ticks. The image has strong black negative space and little competing annotation. This demonstrates scaffold hierarchy and retained trajectory context; one frame alone does not prove camera motion.
- **39:05:** the same kind of three-axis world contains separated luminous blue points while the previously visible dense curves are absent. Together with the caption interval, this supports deliberate removal of visible history to emphasize current states, not indiscriminate accumulation of objects.
- **46:05:** three aligned typeset differential equations sit in the upper-left of the rendering viewport. The world axes occupy the rest; fixed-in-frame behavior is established by source/captions, not inferred from the still alone. A speaker inset obscures some geometry in the workshop recording.
- **48:37:** pale cyan looping histories dominate the rendering viewport, with brighter ends and subdued gray axes. Equations occupy a compact upper-left corner instead of a separate prose panel. The visible editor uses a five-second `TracingTail`, `MoveAlongPath(..., rate_func=linear)` and a simultaneous camera reorientation. This differs from the fetched source's three-second tail and growing-curve updater, confirming that source and released workshop state are not identical. The transferable mechanism is one trajectory controlling point, recent history and camera presentation—not a frozen list of API calls or a universal duration.

These screenshots include the editor, console, speaker insets and browser chrome. Analyze the rendering viewport, not the workshop's split-screen layout as a finished-film composition. The screenshots are research-only and not distributable plugin media. Cropped `workshop-3411.jpg` and mislabeled `workshop-3339.jpg` are excluded from composition evidence.

## Verified mechanisms and precise search intervals

| Evidence | What it establishes | Consequence for our films |
|---|---|---|
| Source lines 33–45 | Real three-axis coordinate system, deliberate initial camera orientation, slow theta update. | A camera should project one coherent 3D world. A skewed 2D rectangle alone does not establish volume. |
| Captions 33:52.48–34:05.46; 34:48.44–35:34.40 | Camera movement is discussed as a way to keep perceived depth alive and inspect different angles. | Do not ban slow camera motion categorically. Choose it to reveal depth or change overlapping silhouettes, with readable endpoints. |
| Source lines 69–95 | Ten nearby initial states feed an ODE solver; point positions follow their own solution curves. | Visible movement must derive from the quantity being explained. Independent decorative motion breaks causal correspondence. |
| Captions 37:56.10–38:49.10; source lines 97–110 | Hidden trajectories still drive points; short fading tails reveal recent history. | Separate computational scaffolding from what the learner needs to see. Keep useful history with lower contrast rather than all objects at equal prominence. |
| Captions 39:53.02–40:26.48 | Tail opacity and stroke width taper; history duration is explicitly adjusted. | Transparency and stroke hierarchy can explain time/depth; uniform persistent lines make clutter. Three seconds is this example's setting, not a universal rule. |
| Source lines 49–67; captions 45:35.68–45:43.80 | Aligned LaTeX equations use coordinate colors and stay fixed in frame. | Formulas do not orbit with the camera. World labels need separate anchored, camera-facing treatment. |
| Captions 47:41.64–47:54.60; 48:07.26–48:15.84 | Draw order and depth testing differ; a backstroke protects text over geometry. | Explicitly inspect occlusion and label contrast. A 3D class name does not prove correct depth compositing. |
| Captions 35:58.56–36:08.20 | Discusses distinguishability versus harmonious related shades. | Similar colors may group a family; contrast must remain sufficient for the comparison the viewer must make. |

The workshop shows Lorenz trajectories, not PCA. Its source does not require spheres, glossy materials, a specific plane opacity, or our projected right-angle layout. Those are implementation choices to test against the user's criticism. Do not present them as copied creator rules.

The [creator workflow](https://github.com/3b1b/videos/blob/master/README.md#workflow) uses interactive checkpoints and selective recording. Transfer the short feedback loop, not unsupported ManimGL calls into Manim Community. Creator scene source is CC BY-NC-SA 4.0; this package contains original mechanisms and links, not copied scene/media assets.

## Actual generated-film comparison

Inspected this pass: `output/pca-v6/contact-sheet-3.jpg`, `.runtime/pca-focus-v7/sheet.jpg`, `output/heat-v2/contact-sheet-1.jpg`, plus previously audited temporal samples documented in `evaluations/global-craft-review-v6-v2.md`.

**PCA v6 spatial section:** at 435.2/454.1 seconds, small flat-looking dots and a faint quadrilateral occupy only the left portion of the image while prose owns the right. The mathematics uses 3D coordinates and camera changes, but the picture gives weak cues to front/back ordering and plane thickness. The ungridded plane and small residuals have little explanatory emphasis. This is a material failure against the user's spatial-quality request, not a mathematical invalidity. Raise spatial scaffold, focal object scale, occlusion and camera reveal before adding extra content.

**PCA focus v7:** signed weighting now uses large recognizable source/weighted arrows, matching-color formulas and an enlarged average. These are meaningful improvements over v6's tiny covariance construction. It remains largely a flat proof passage, which is appropriate to that local operation. It does not fix the separate 3D section. At 50/54 seconds in the focus contact sheet, the small common-scale note crowds the upper summation limits; production-size typography still needs inspection. A 480p/15fps focus draft cannot certify smoothness or final graphics.

**Heat v2:** linked ring and graph communicate a one-dimensional physical model; slope, flux and curvature are naturally planar. Making those proofs three-dimensional would add no missing mathematical degree of freedom. However, the physical ring introduction could use a restrained genuine spatial view if it visibly clarifies the object and then transitions to the unchanged angular-coordinate model. Its actual persistent ring-to-graph mapping is a stronger continuity mechanism than a generic collection of 3D shots. Current draft resolution and recurring small formulas remain delivery limitations.

## Prescription sent to spatial-prototype author

1. Use one actual oblique cloud, three-axis frame and computed principal plane. Coordinate mapping, projection feet, residuals and plane normal share the same numerical state. Show an off-plane point well separated from its foot at the chosen camera endpoints.
2. Allocate most frame width to that mechanism. Establish bright selected point, lower-contrast neighbors, thin plane grid and distinct basis axes. Avoid reserving half the frame for a static explanatory list.
3. Depth test world geometry. Show at least one clear near/far occlusion relationship across the camera move; preserve enough dim original points to compare projection loss. Do not let an opaque plane erase the evidence it is supposed to explain.
4. Construct the selected projection and true normal residual. Place a right-angle marker in its actual world plane; choose a view where it reads. Never paste a screen-space square onto an oblique angle to fake perpendicularity.
5. Move the camera only after the relevant geometry exists. A useful reveal changes whether point/foot or plane thickness overlaps in projection. Pause to read the completed relation; avoid continuous decorative spinning of text.
6. Collapse each point to its own computed foot, retaining dim originals/residuals long enough to show what is lost. Keep the selected point identity through the aggregate operation. Label the approximation's rank only after that relationship is visible.
7. Render a 20–30 second 1920×1080, 60 fps sample before rebuilding the long film. Inspect actual encoded pixels at native size, several temporal intervals, and render metadata. This is a graphics proof, not a finished narrated lesson or parity certification.

## Acceptance record

Existing film/user criticism is the failed baseline. New packaged guidance is a narrow intervention responding to those observed failures. The author read it and applied a short native-resolution test before a long render.

The first OpenGL test **failed actual pixel inspection**: `.runtime/spatial-critic/first-6.5.png` shows a checkerboard surface with black spiky triangles across it; 1.5/3.5-second frames show speckled spheres. The author independently identified generic Surface conversion as the cause and replaced it with native OpenGL surfaces. Actual `.runtime/spatial-first-v2/plane.png` has clean shaded spheres, a large plane and improved spatial composition, but both plane-basis labels are visibly clipped to small glyph fragments. These are material render failures, not optional polish.

The v3 actual `plane.png` and `moved.png` restore full basis labels, proper title separation and clear shaded points. They also reveal broken plane grid lines that resemble short scratches, likely inconsistent line-versus-surface depth handling; the author replaced world lines with thin native cylindrical meshes for the full render. This cause is an author diagnosis, not established by pixels alone. The short-proof gate caught these issues before a long final render.

The first complete **22.6-second 1080p60** output received an independent 19-sample temporal review plus four native-size inspections: [formal scored review](../evaluations/spatial-proof-review-1.md). The spatial camera reveal and actual projection are substantial improvements. Three material findings remain: selected-point/residual label collision, incomplete opaque-plane grid, and absent final `u1` label. Native cylinders alone did not fix the grid in actual output. Documentation has changed author behavior and exposed failures through a short proof, but neither this passage nor the general skill has earned a full quality pass yet.

**Subsequent resolution:** final v4 closes those three findings in actual encoded output. [Independent revision review](../evaluations/spatial-proof-review-2.md) inspects 19 temporal samples plus native frames and grants the narrow inspected-frame spatial graphics pass. A plane-material lattice replaces faulty overlapping grids; a short residual label stays separate; both basis labels return; the final floor grid disappears. Explicit selected shader files, not a discarded wrapper edit, produced the successful lattice. The complete narrated-film and reference-parity gates remain open.
