---
name: 3blue1brown-explanation-style
description: Use when creating, editing, storyboarding, or reviewing explanatory visual videos, real-time interactive canvas lessons, mathematical animations, or scientific explainers for this user, including silent clips, direct manipulation, and requests matching 3Blue1Brown or an approved earlier clip. Excludes ordinary static charts, unrelated websites, and non-explanatory entertainment videos.
---

# 3Blue1Brown-style visual explanations

The user's default is the geometry-led, continuous visual reasoning of the approved
Euler animation—not a presentation template wearing its colors. Apply this skill
before choosing the composition, storyboard, or animation architecture. An explicit
new user instruction can change the style, scope, engine, or audio requirement.

Create original scenes. Do not use extracted reference frames as output frames,
textures, or backgrounds. Do not claim affiliation or guaranteed pixel identity.

## Read the actual visual baseline

Read [visual-baseline.md](references/visual-baseline.md) and **view its bundled
images** before designing. If the user supplies a newer reference, inspect that
reference too; it takes priority. Do not rely on remembering a creator's palette.
Use available video sampling/playback tools and editable reference source when
useful. State the evidence honestly: sampled frames, source inspection, or playback.

The bundled images illustrate this user's approved direction, not the entirety of
3Blue1Brown's work. They are review references only. If full-motion reference is
unavailable, use the recorded mechanisms and mark temporal similarity unverified.

## Non-negotiable design defaults

1. **The mathematical world owns the frame.** Use a large continuous coordinate
   plane, geometric construction, spatial object, or other topic-appropriate world.
   Put space where the reasoning needs it. Do not start with a fixed centered
   heading, inset chart, footer sentence, and takeaway row. A short scene title or
   local formula is allowed when it helps identify the construction.
2. **Show an operation that earns the claim.** Start from a concrete object, expose
   the relevant components or invariant, perform the operation, hold its visible
   consequence, then name/generalize the relationship. A curve changing while a
   counter updates is not by itself the explanation of why that change happens.
3. **Preserve identity.** Keep origins, objects, selected points, units, and color
   roles continuous. Retain a useful initial copy while its transformed copy moves.
   Carry the meaningful construction into the next inference. Do not reset the
   entire scene just because the next sentence begins.
4. **Algebra belongs to the objects.** Put expressions beside the vector, length,
   point, area, or operation they describe. Use leaders when separation is needed.
   Preserve unchanged glyph anchors; copy or transform the changing term when its
   correspondence is meaningful. Avoid replacing/recentering a whole equation
   every beat. Moving glyphs without a mathematical correspondence are decoration.
5. **Color has a stable meaning.** Keep most syntax and scaffold neutral. Connect
   a colored term to its geometric referent and retain that role through motion.
   Do not recolor the full formula to announce a new chapter. Prefer a restrained
   set of accents over a different color for every topic.
6. **Typography is mathematical, not dashboard UI.** Use clean vector math and
   unobtrusive serif labels, common em scale within equations, readable fractions,
   deliberate spacing, thin axes, and quiet grid lines. Never normalize each glyph
   to an equal bounding-box height; fractions and short symbols then disagree.
7. **Motion directs attention.** Use smooth purposeful transforms, clear endpoints,
   brief emphasis on the exact active object, and real reading holds. Translate
   a whole construction coherently when a new relation needs space. Avoid uniform
   slide entrances, decorative camera drift, and repeated fade-in/hold/fade-out beats.
   If freezing a physical process could imply a stable intermediate or stopped
   motion, mark that instant as frozen for inspection and clear the cue on resume.
   Teaching time and physical time are different; do not infer rates from holds.
8. **Scope follows depth.** In a short clip, develop a small causal argument.
   Do not silently turn a plural topic into a catalogue of four or five demos.
   Preserve explicit user coverage; if it cannot fit, explain the timing conflict
   instead of replacing visual reasoning with a list of conclusions.

These defaults also apply outside mathematics: choose a manipulable representation
of the actual mechanism. Do not add arbitrary axes or flying symbols to a topic
that has no corresponding quantities.

**Check the visible relation, not only its numerical value.** A drawn secant must
reach its defining points; a projection must meet its target; a mechanism claim
must follow from the depicted interactions. Inspect these relations during the
hard passage, including sign changes and disappearing participants. For a
comparative claim, make the changed opportunities or constraints visible in a
shared context. Added objects plus a conclusion label do not establish causation.
Use only checks relevant to the scene; do not add universal geometry scaffolding.
Derive critical subject expectations from a definition, calculation, or primary
subject source independently of the scene's chosen literals. Then check the
actual depicted participants against that relation. Preserving an authored base
sequence, for example, does not establish complementary pairing. A direct
derivation is sufficient where it establishes the claim; check the lesson's
critical relations rather than collecting unrelated facts.
Choose repeated marks by their depicted meaning, not authoring chunk boundaries.
Inspect whether spacing, size, or density implies an unintended quantity; preserve
variation when that variation carries the intended explanation.

## Real-time interaction from instructions

When instructions request live controls, dragging, camera movement, parameter
changes, or other direct manipulation, read
[real-time interaction authoring](references/realtime-interactions.md). Turn the
requested actions into an explicit interaction contract before scene code. Include
what changes, what stays invariant, behavior while playing/paused, and evidence
that will demonstrate it. A seeker alone does not implement object interaction.

Requested interaction during playback belongs in the running scene. A separate
paused exploration view is an additional mode only when it fits the user's
instructions. Preserve the object-led visual language under manipulation: labels,
bonds, leaders and displayed values follow the same effective geometry. Resolve
camera/annotation conflicts through layout or presentation changes that preserve
the requested interaction.

Use this mode only for requested interactive work; encoded-only lessons retain
their normal workflow. A live canvas does not automatically require every gesture,
a physics simulation, or a new control panel.

## Production sequence

**Before scene code:** write a compact `style-contract.md` in the project. Identify
the reference, observed composition, persistent objects, term-to-object colors,
one concrete inference, intended motion, reading hold, and known rejection patterns.
Record delivery mode (live player or encoded video), audio mode, and the actual
viewport/control footprint. Silence does not require a narration pipeline; a live
player request does not require an MP4.
Separate explicit user requirements from inferred coverage. Existing authorized
scope is enough; this internal checkpoint does not require another permission ask.

**Use the requested engine.** If the user selected `3yellow3white`, use its actual
animlib scene compiler, timeline, geometry, glyphs, and renderer. Inspect the
requested branch. Do not render in Manim and call the encoding wrapper animlib.
Without an engine constraint, choose a suitable vector animation library. Engine
choice does not establish visual quality. Compute geometry from real variables
and preserve invariants during intermediate motion, not only at the endpoints.

**Lay out annotations over their whole motion.** Reserve occupied text bounds,
including fractions and changing digits, against objects and other labels. Plan
the swept region of moving labels, not just their starting and final centers.
Give values, increments, and symbols separate local space where needed. Derive a
leader's target from its referent's current position; remove it when its referent
or explanatory role disappears. Keep a consistent anchor relation during motion.
Check closest approaches to strokes, outlines, and other moving objects. A clear
endpoint does not excuse a label crossing its object halfway through. Reposition
or reframe the coherent construction when space runs out; do not shrink important
text into illegibility or solve every collision with a detached caption panel.
Include a label's own enclosing outline, not just other objects. Guide rails and
comparison connectors also occupy space; remove them when their role ends, and
recheck transitions from two participants to one or none. Preserve intentional
annotation-to-object contact while preventing strokes from crossing glyphs.
Trace the whole connector route past nearby competing referents. Reaching the
right endpoint is insufficient if the route visually assigns it to another label.
Crossing another curve alone is not a failure: judge the visible endpoint, color,
line weight, and competing referents together.
Also read neighboring labels as a group without their connectors: proximity can
attach an arc label to a clock or combine two endpoint labels into one expression
even when glyph bounds never overlap. Make each label's intended object or group
clear through local placement and anchoring. Judge the resulting meaning, not a
universal minimum gap; closely set notation can be correct.
Include outgoing and incoming annotations while both are visible, even when they
are separate objects. If their combined display obscures which operation is
current, finish the old label's exit before the new entrance or clarify ownership
spatially. Co-visible labels are allowed when their relationship stays clear.

**Render one representative 3–8 second motion proof first.** Include setup, the
hard explanatory transformation, endpoint, and hold at delivery aspect ratio.
Compare with the closest reference operation, including interior motion. Inspect
native frames for scale, collisions, text-to-object links, and color continuity.
For live delivery, inspect inside the actual player with controls visible; its
navigation and seeker occupy space even when the bare canvas looks clear.
Revise the proof before authoring all remaining beats.

**Inspect your own rendered candidate before submission.** View source-bound native
images of setup, the closest label/object approach, and result. After a repair,
inspect the new rendering of the affected passage, not only the rejected image.
Record source revision, times, image paths, and whether evidence is stills or
playback. If rendering is centralized, obtain these images from the orchestrator;
coordinate access to shared browser sessions. If unavailable, report the candidate
as visually uninspected. Native state and numerical bounds do not replace this
step, and author inspection does not replace the independent gate.

Check what the renderer actually receives: compare critical compiled label text
with its intended expression and inspect the displayed glyphs. Successful TeX
compilation or measured bounds can describe the wrong string. In JavaScript,
escape TeX backslashes correctly or use a suitable raw literal; reject accidental
control characters. For live delivery, check both the authored aspect and the
actual host viewport. Preserve world geometry and screen-space labels together
when fitting the composition; camera changes alone may not do that.

Read each complete displayed relation at operation boundaries and holds. Identify
what each side denotes now; distinguish subtotal, incoming contribution, and
completed quantity so an included contribution is not counted twice. During an
explicit construction, coefficients may identify target operations while geometry
interpolates. Check the settled result; distinguish those targets from labels
asserting the current measured state.

For a formula morph, inspect the old and new glyph layers inside the same object
at an interior time; inter-object bounds can miss their superposition. Preserve
common operators and unchanged results at stable anchors. Map the changing
operand when its correspondence explains the operation; when no such mapping
exists, replace that operand without overlapping both expressions. A brief empty
operand slot can belong to an explicit transition, but the settled relation must
be complete. Meaningful glyph morphs remain useful; this is not a blanket fade rule.

**Run a separate style gate.** Use [review-gate.md](references/review-gate.md).
When delegation exists, an independent reviewer must inspect the actual proof and
reference, not just its source or a self-score. Mathematical correctness,
readability, style correspondence, and media validity are separate judgments.
Any substantive failure in the requested style means `revise`, even if the movie
looks polished and all tests pass. If independent review is unavailable, perform
the comparison yourself and disclose that limitation.

**Then expand and verify.** Continue the same object language through the full
clip. Inspect transitions and the actual delivery surface after substantive fixes.
For encoded video, verify the export's duration, resolution, frame rate, and audio.
For live delivery, verify playback, backward/forward seeking, settled end state,
and readability with controls visible at the intended viewport. Report which
browser behaviors were actually observed; do not equate viewport-filling layout
with verified browser fullscreen. Record inspected times and source revision.
Preserve silent mode when requested. Do not add slogans, summary cards, narration,
or captions merely to make a sparse mathematical scene feel more like a product.
Necessary accessibility captions may accompany the work without becoming its
explanatory mechanism.

## Rejection patterns and recovery

- **Dark background + blue curve + centered formula + footer:** redesign composition
  and causal construction; changing the shade of blue does not fix it.
- **Formula changes, graph follows, caption tells why:** add the visible point,
  component, interval, or other mapping that explains the relationship.
- **Whole equation replaced or color-swapped:** preserve stable terms; emphasize
  the actual operand and its corresponding object.
- **A recap row finishes the film:** retain the earned geometric result and its
  necessary local notation unless the reference/user actually calls for a recap.
- **Technical success presented as style success:** run the reference comparison;
  report unresolved differences instead of claiming a match.
- **User rejects or stops the direction:** stop rendering, preserve the rejected
  proof as evidence, diagnose the design choice, and update the contract. Resume
  production only when requested. Do not keep polishing the rejected layout.

This skill guides decisions and requires evidence. It cannot guarantee that every
model invocation will match the desired style. A delivered clip must earn that
judgment through the rendered comparison.
