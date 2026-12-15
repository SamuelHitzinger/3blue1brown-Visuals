# Animation task: scene 7 of 7: Not always, but in general

Write **one Manim Community Edition scene** for an explanatory animation about
**Matrix multiplication is composition**, for Beginning linear algebra students who work in the plane R^2. They have already seen that a 2x2 matrix is a linear map whose columns are the images of e1 and e2. They have also watched single matrices move the grid. This film builds the product BA as the matrix of 'first A, then B'..

## Overarching context

**Course material:** Linear Algebra, Lecture 3: Linear maps, matrices and determinants
**This film:** film 3 of 4: Matrix multiplication is composition
**What the film teaches:** Multiplying matrices means doing one linear map after another. BA means 'first A, then B', and each column of BA is B applied to the matching column of A. Because order matters for motions, AB ≠ BA in general.
**The film's question:** If we do one linear map and then another, what single matrix describes the result, and why does the order matter?
**Viewers already know:** A linear map of R^2 is fully determined by where it sends e1 and e2, The columns of a 2x2 matrix are the images of e1 and e2, Matrix–vector product A v = v1·(column 1) + v2·(column 2), seen as the grid moving along with e1 and e2, Recognising the 90° rotation R = [[0,-1],[1,0]] and the shear S = [[1,1],[0,1]] as grid motions
**Covered in earlier films (do not re-teach):** Basis vectors, coordinates and span, Linear maps and their matrices
**Coming in later films (do not anticipate):** The determinant as area scaling

**Teaching plan for the whole film**
- Learning goal: The student can explain that a matrix product BA is the single matrix of the motion 'first A, then B'. Given two 2x2 matrices, they can find BA by watching (or working out) where B sends the columns of A. They can also explain with a picture why SR and RS differ, and why some pairs of matrices still commute.
- Key insight the film builds to: Doing one linear map after another is again just one linear map, so it has its own matrix, and that matrix is the product. To read it off, follow e1 and e2 through both motions: column i of BA is where B sends column i of A. Because the product is a sequence of motions, doing them in a different order moves the grid somewhere else, so AB ≠ BA in general.
- Running example: One running example: the plane R^2 with its grid and the basis arrows e1 (green) and e2 (red). First apply the 90° rotation R, then the shear S, and follow both arrows to read off SR = [[1,-1],[1,0]]. Then replay the motions in the opposite order (shear first, then rotation) next to it to get RS = [[0,-1],[1,1]]. The two final grids sit side by side and plainly differ.
- Misconceptions to prevent: Matrix multiplication means multiplying matching entries (so SR would be [[0,-1],[0,0]]). Prevent this by showing that this 'entrywise product' squashes the plane onto a line, while the real composite grid clearly does not.; BA means 'do B first' because B is written first (left to right). Prevent this by attaching the label SR to the animation that runs R first, with an arrow pointing right to left from the vector v toward R, then toward S.; Order doesn't matter, like multiplying numbers. Prevent this by showing the two final grids side by side: e1 and e2 land in visibly different places.; Doing two maps in a row is something new that needs a separate formula, not just another matrix. Prevent this by showing that the composite grid lines stay straight, parallel and evenly spaced, with the origin fixed, so it is one linear map with columns we can read off.; Column i of BA comes from B's columns (or from rows of A). Prevent this by tracking the arrow for e1: R moves it to column 1 of R, then S moves that arrow on to column 1 of SR. Highlight in color that the first column of A is the input to B.; Matrices never commute. Prevent this by showing a pair that does commute (rotation with rotation, or rotation with uniform scaling), so the statement reads as 'not in general' rather than 'never'.
- **This scene serves step 7 of 7:** The student generalises: AB ≠ BA in general, because motions done in a different order give different results. They also know this is 'not always' rather than 'never', since some pairs, like two rotations or a rotation and a uniform scaling, do commute.
  (why here: Once the key insight has landed, it needs clear boundaries. A commuting example stops the viewer from overcorrecting to 'matrices never commute', and an everyday analogy makes the general rule stick.; visual idea: First, a split screen with R and the uniform scaling 2I in both orders: the two final grids match exactly and glow. Then return briefly to S and R, where the grids differ, with the caption 'AB ≠ BA in general'. Close with a short side-by-side of a shape (for example a small arrow-shaped figure) that is rotated then sheared versus sheared then rotated, ending in two different poses.)

**All scenes of this film** (you are writing scene 7):

   1. Two motions make one: Doing the rotation R and then the shear S still gives a linear map: one grid motion with straight, parallel, evenly spaced lines and a fixed origin.
   2. Follow e1 and e2: The matrix of the combined motion can be read off by following where e1 and e2 end up after R and then S.
   3. Definition of BA: The product BA is defined as the matrix with (BA)v = B(Av) for every v, and SR is the case B = S, A = R.
   4. Column rule: Column i of BA is B times column i of A. That makes it possible to compute SR without animating anything, and it rules out entrywise multiplication.
   5. Read right to left: In BA the vector meets A first, so a product is read from right to left: SR means first R, then S.
   6. RS versus SR: Shearing first and then rotating moves the grid somewhere else, so RS = [[0,-1],[1,1]] ≠ SR.
**→ 7. Not always, but in general: AB ≠ BA in general because motions done in a different order give different results, but some pairs (such as a rotation and a uniform scaling) do commute.**

**Previous scene:** RS versus SR: Shearing first and then rotating moves the grid somewhere else, so RS = [[0,-1],[1,1]] ≠ SR.
Your scene must hand over cleanly: it continues the previous scene's idea and sets up the next one, without repeating or skipping ahead.

The scene is defined by its START and its END. Your animation is the motion that turns
the start picture into the end picture while making the purpose visible.

## START scene (first frame)

Starting picture (the previous scene's final frame): Two half-planes sit side by side in the geometry area. On the left is the teal-tinted SR grid with e1 at (1,1) and e2 at (-1,0). On the right is the purple-tinted RS grid with e1 at (0,1) and e2 at (-1,1). The panel holds SR = [[1,-1],[1,0]] in teal, RS = [[0,-1],[1,1]] in purple, and 'SR ≠ RS'. Coordinate labels and the overlay are cleared.

Show this picture on your first frame with `self.add(...)` and no animation. (When run through `scenegen animate`, the previous scene's code is attached here so you can match it exactly.)

## END scene (last frame)

Two half-planes side by side, each with its grid, e1, e2 and the small arrow-shaped figure. The figure is teal and posed by rotate-then-shear on the left, and purple and posed by shear-then-rotate on the right, in clearly different orientations. The panel shows SR and RS with their matrices and the formula 'AB ≠ BA' (in general). This frame is held as the final image.

On screen at the end, with the same names and roles used across the film:
- plane_SR: left half-plane with the arrow figure after rotate-then-shear (teal)
- plane_RS: right half-plane with the arrow figure after shear-then-rotate (purple)
- e1: green arrows in both planes
- e2: red arrows in both planes
- panel: 'SR = [[1,-1],[1,0]]', 'RS = [[0,-1],[1,1]]', 'AB ≠ BA'

This is the last scene: end on a clean, readable hold.

## The animation: from START to END

**Purpose:** AB ≠ BA in general because motions done in a different order give different results, but some pairs (such as a rotation and a uniform scaling) do commute.

**What it shows:** Both half-planes reset to the original grid. In the panel, S is replaced by the uniform scaling 2I, shown in muted-neutral brackets so it does not reuse gold. The left plane runs R then 2I, and the right plane runs 2I then R, at the same time. Both grids land on exactly the same rotated, doubled grid. e1 and e2 match in both, and both grids glow together while the panel shows '(2I)R = R(2I)'. Then the planes reset and the S and R pair replays quickly in both orders, landing on the teal and purple grids that visibly differ again. The panel replaces the commuting equation with 'AB ≠ BA (in general)', written only as a formula. Finally the grids give way to a small arrow-shaped figure in each plane. On the left it is rotated then sheared, and on the right sheared then rotated, so it ends in two clearly different poses. Hold.

**Ideas the visuals must make visible, in order:**
- Rotation and uniform scaling give the same grid in either order, so they commute
- Shear and rotation give different grids, so they do not commute
- AB ≠ BA in general, not never
- The same shape done in two orders ends in two different poses

You choose the concrete example (numbers, vectors, positions) and how to animate it.
Pick values that make the idea easy to see and keep them consistent with the START scene.

## Style

Visual style: 3Blue1Brown-like explanatory animation.
- Dark background, few bright colours. Each colour means ONE concept for the whole
  film (e.g. green = first basis vector, red = second). Never recolour an object
  to mean something else.
- Show before you name: let a concrete object move or change, then put the
  formula on screen to confirm what the viewer already saw.
- Every "therefore" needs a visible reason: a moving vector, a sliding value, a
  highlighted correspondence between a number and a piece of geometry.
- Keep identities: the same object stays the same object across scenes. Move,
  transform or recolour it in place; do not fade it out and draw a lookalike.
- Continuous motion driven by real values (ValueTracker + updaters), so
  intermediate frames are mathematically true, not arbitrary morphs.
- Separate construction time from reading time: finish building a result quickly,
  then hold it still long enough to read (at least ~1.5 s).
- Text is secondary to geometry: short labels, large enough to read at 1080p,
  never overlapping geometry. Formulas stay fixed to the screen.
- No full-screen clears without a narrative reason. No decorative motion.

Simplicity (the most important rule; clutter is the most common failure):
- Less is more. Show the fewest objects that make the point; one idea at a time.
- Never leave duplicates behind. When a vector is stretched, scaled, moved or
  rotated, animate THAT object; do not keep the original next to a stretched copy.
  A temporary helper copy must be removed as soon as it has done its job.
- A scene ends with only the core objects the story still needs (e.g. grid, basis
  vectors, the example vector, the current matrix). Helper constructions,
  highlights, counters and intermediate equations are cleared before the scene ends.
- No numeric counters/decimal readouts on the geometry; put numbers in the panel.

On-screen text (strict):
- Only necessary text: short object labels (e.g. v, î, A), formulas, matrices and
  numbers that are part of the mathematics. Nothing else.
- NO explanatory sentences or captions in the animation ("Lines stay straight",
  "Record where î lands", "Order matters!", titles, bullet points). The motion itself
  must carry the explanation; a narrator will add the words later.
- If a word seems necessary, show the idea visually instead (highlight, colour,
  motion, side-by-side comparison).

Layout (keep it identical in every scene):
- Geometry on the left two thirds of the frame; a fixed text panel on the right
  third (dark backing rectangle, thin border) for formulas and matrices. Geometry
  never enters the panel; text never sits on the grid except short object labels.
- Labels sit beside what they name with a visible gap and move with it; nothing
  touches or overlaps, including during motion.
- Minimum text height about 0.35 Manim units; keep 0.4+ margin from the frame edge.
- Vectors with stroke_width >= 6 so lines stay crisp at 1080p.

Colour meanings (fixed for the whole film):
- first basis vector e1 and everything derived from it (column 1 of any matrix): `ACCENT_GREEN` (#83C167)
- second basis vector e2 and everything derived from it (column 2 of any matrix): `ACCENT_RED` (#FC6255)
- example vector v and its path: `SECONDARY` (#FFFF00)
- rotation R (its symbol, matrix brackets and the moment it acts): `PRIMARY` (#58C4DD)
- shear S (its symbol, matrix brackets and the moment it acts): `ACCENT_GOLD` (#F0AC5F)
- the composite SR (first R, then S) and its final grid: `ACCENT_TEAL` (#5CD0B3)
- the composite RS (first S, then R) and its final grid: `ACCENT_PURPLE` (#9A72AC)
- ghost of the original grid, wrong or rejected constructions, panel border: `MUTED` (#6B7280)
- moving coordinate grid: `GRID` (#2A3A55)
- formulas and labels: `TEXT` (#ECEFF4)

```python
BACKGROUND = "#0F1117"
TEXT = "#ECEFF4"
MUTED = "#6B7280"
GRID = "#2A3A55"
PRIMARY = "#58C4DD"
SECONDARY = "#FFFF00"
ACCENT_GREEN = "#83C167"
ACCENT_RED = "#FC6255"
ACCENT_TEAL = "#5CD0B3"
ACCENT_GOLD = "#F0AC5F"
ACCENT_PURPLE = "#9A72AC"
```
Set the background to `BACKGROUND`.

## Arrows: no leftover heads (hard rule)

A stretched or scaled arrow must never show a second arrowhead. This is the most
common bug, so build every arrow this way:
- To stretch/scale a vector, animate the SAME arrow: drive its length with a
  ValueTracker and rebuild it each frame,
  `v = always_redraw(lambda: Arrow(ORIGIN, end(t.get_value()), buff=0, stroke_width=6,
  max_tip_length_to_length_ratio=0.25, color=C))`. Do not use `.scale()` or
  `.stretch()` on an Arrow (the tip distorts), and do not grow a new longer arrow on
  top of the old one.
- Never draw two arrows along the same line from the same start (e.g. a scaled
  2·î drawn over the original î): the shorter arrow's head shows up in the middle of
  the longer one. If a scaled copy is needed, first fade the original out (or move the
  copy off the original's line), and bring it back afterwards.
- When one arrow replaces another, use `ReplacementTransform(old, new)` or
  `self.remove(old)`; after `Transform(a, b)` only `a` is on screen, and `b` must never
  also be added.
- Before finishing, check every moment where an arrow changes length: exactly one
  arrowhead per arrow must be visible.

## Tools: Explanation Studio plugin

The plugin is at `C:\Users\felix\Desktop\VIS Hackathon\explanation-studio-1.0.0`. For craft guidance, read
`skills/explanation-video/references/visual-reasoning.md` and look at
`examples/pca/scene.py` for driving geometry with real values.
- LaTeX may be missing: typeset formulas with
  `from studio.math_labels import math_label` (`math_label(r"A\vec{v}", height=0.5, color=TEXT)`)
  instead of `MathTex`/`Tex`.
- Visuals only: no narration, voice or `film.json`.

## Deliverable

- One Python file with `class S07NotInGeneral(Scene)`.
- Total running time **36 s** (±0.3 s): the `run_time`s and `wait`s must add up to it.
- Return only the complete Python file in one ```python block.
