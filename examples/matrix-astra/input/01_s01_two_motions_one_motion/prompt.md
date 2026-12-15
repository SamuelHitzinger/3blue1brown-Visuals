# Animation task: scene 1 of 7: Two motions make one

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
- **This scene serves step 1 of 7:** The student sees that doing R and then S to the plane still gives a linear map: the result is one grid motion with straight, parallel, evenly spaced lines and the origin fixed.
  (why here: This builds directly on the earlier picture of a single matrix as a grid motion. Before naming any product, the viewer needs to see that two motions together make one motion of the same kind.; visual idea: The grid with e1 and e2 rotates 90° under R and then shears under S. A ghost copy of the original grid stays faintly in the background. At the end, freeze the frame, highlight that the lines are still straight and parallel and the origin hasn't moved, and add a small label 'v → S(R v)'. Pick one vector v and draw its path: v, then R v, then S(R v).)

**All scenes of this film** (you are writing scene 1):

**→ 1. Two motions make one: Doing the rotation R and then the shear S still gives a linear map: one grid motion with straight, parallel, evenly spaced lines and a fixed origin.**
   2. Follow e1 and e2: The matrix of the combined motion can be read off by following where e1 and e2 end up after R and then S.
   3. Definition of BA: The product BA is defined as the matrix with (BA)v = B(Av) for every v, and SR is the case B = S, A = R.
   4. Column rule: Column i of BA is B times column i of A. That makes it possible to compute SR without animating anything, and it rules out entrywise multiplication.
   5. Read right to left: In BA the vector meets A first, so a product is read from right to left: SR means first R, then S.
   6. RS versus SR: Shearing first and then rotating moves the grid somewhere else, so RS = [[0,-1],[1,1]] ≠ SR.
   7. Not always, but in general: AB ≠ BA in general because motions done in a different order give different results, but some pairs (such as a rotation and a uniform scaling) do commute.

**Next scene:** Follow e1 and e2: The matrix of the combined motion can be read off by following where e1 and e2 end up after R and then S.
Your scene must hand over cleanly: it continues the previous scene's idea and sets up the next one, without repeating or skipping ahead.

The scene is defined by its START and its END. Your animation is the motion that turns
the start picture into the end picture while making the purpose visible.

## START scene (first frame)

The film opens here: An empty dark frame. The fixed text panel (dark backing rectangle with a thin muted border) already sits on the right third and is still empty. The left two thirds are blank.

## END scene (last frame)

Grid in its original position over the faint ghost grid, with e1 (green), e2 (red) and v (yellow) at their starting positions. The panel holds only the formula 'v ↦ S(Rv)', with S in gold and R in blue.

On screen at the end, with the same names and roles used across the film:
- ghost_grid: faint muted copy of the original grid
- grid: coordinate grid back in its original position
- e1: green basis arrow
- e2: red basis arrow
- v: yellow example vector
- panel: fixed right-hand text panel showing 'v ↦ S(Rv)'

The next scene ("Follow e1 and e2") starts from your final frame.

## The animation: from START to END

**Purpose:** Doing the rotation R and then the shear S still gives a linear map: one grid motion with straight, parallel, evenly spaced lines and a fixed origin.

**What it shows:** The coordinate grid fades in on the left with e1 (green) and e2 (red) and one example vector v (yellow). A faint muted ghost of the original grid is left behind. 'R' appears in blue in the panel and pulses while the whole grid, carrying e1, e2 and v, rotates a quarter turn. The new position of v leaves a dot labelled Rv. 'S' appears in gold to the left of R in the panel and pulses while the same grid shears, so v moves on to its final spot. The dotted yellow path now runs v → Rv → S(Rv). The frame freezes. Two parallel grid lines briefly brighten and the origin dot pulses, which shows the lines are still straight, parallel and evenly spaced and the origin has not moved. So the combined motion is itself a linear map. The panel shows 'v ↦ S(Rv)'. The highlights and the Rv dot then fade, and the grid snaps back to its original position (reverse motion played quickly) so that scene 2 can track the basis vectors.

**Ideas the visuals must make visible, in order:**
- R moves the whole grid, then S moves that already-moved grid
- v travels v → Rv → S(Rv)
- The final grid is still straight, parallel and evenly spaced, with the origin fixed, so the result is one linear map
- Formula confirms: v ↦ S(Rv)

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

- One Python file with `class S01TwoMotionsOneMotion(Scene)`.
- Total running time **32 s** (±0.3 s): the `run_time`s and `wait`s must add up to it.
- Return only the complete Python file in one ```python block.
