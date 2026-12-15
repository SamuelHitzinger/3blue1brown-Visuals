# Full Euler lesson plan — v6, before scene code

Proof source e205e85b8ddb3902ac9cee349913165a3c4d05e19845fa22a29c0f5094f2c939 has all four independent gates accepted in reviews/euler-proof-v6-r0-accepted.json. This author does not transfer those verdicts to the full lesson. Full expansion is authorized; source is not yet written at this checkpoint. Target duration76seconds, silent native live player, unchanged animlib. The proof, its failed preflight, captures and normalized author receipts remain unchanged.

## Causal argument and distinctions

Start with y'=y,y(0)=1. Establish the initial point before constructing a horizontal step. A run h and rise h×current y produce the diagonal Euler step. Replace the .5 step by two .25 steps on the same interval. The second short step uses the new approximate y1=1.25, visibly making its segment steeper. Reveal exact e^x only after the approximate construction; it passes above the approximate midpoint, not through it.

Expand the same world to x=1. Continue the coarse path from(.5,1.5) with slope1.5 to(1,2.25). Continue the fine path with slopes1.5625 and1.953125 to(1,2.44140625). Three endpoint values share x=1 and persistent colored leaders. The vertical fine-to-original-exact gap is accumulated/global endpoint error from x=0.

Then focus on the last **coarse** step. Temporarily dim the fine path and hide its point/label at x=1 to prevent its y=2.44140625 point colliding visually with the nearby restarted exact endpoint2.473081906. Preserve its IDs for restoration. Start a violet local exact solution at the actual approximate coarse anchor(.5,1.5): y_restart(x)=1.5 exp(x−.5). Its endpoint at x=1 is1.5exp(.5). Its gap to2.25 is the one-step local error **starting from this approximate anchor**. The original blue exact solution is not this restarted curve; the blue curve at x=.5 has y=exp(.5), above1.5.

After the local gap has held, replace its bracket with the coarse-to-original-exact bracket. Local restart labels/leaders disappear before the taller global bracket, preventing their leaders from crossing its route. The same retained coarse endpoint shows why the accumulated error compares with the original solution rather than the restarted solution. Restore the fine path and its endpoint at the end, returning attention to the smaller accumulated error from four steps. No generic stability guarantee or universal halving claim.

## Schedule (planned, adjust only if native checks require timing repair)

| Seconds | Visible operation and reading hold |
|---|---|
| 0–.1 | Empty dark stage, explicit camera. |
| .1–3 | Establish coordinate world, IVP and initial point. |
| 3–4.5 | Construct the h=.5 horizontal run from y=1. |
| 4.5–6 | Read the horizontal increment. |
| 6–7.5 | Construct rise .5×1; target operations explicitly distinct from partial lengths. |
| 7.5–8 | Join the original anchor to the settled coarse endpoint. |
| 8–12 | Hold complete run/rise/diagonal update; local arithmetic gives1.5. |
| 12–14 | Grow first .25 step, retaining the coarse result. |
| 14–18 | Hold y1=1.25 and slope f(.25,1.25)=1.25 tied to that approximate anchor. |
| 18–21 | Grow second .25 step with its recalculated slope. Moving run/rise meet moving endpoint. |
| 21–24 | Hold same-x endpoints1.5 and1.5625. |
| 24–25 | Reveal original exact e^x and the remaining gap. |
| 25–29 | Read gap at x=.5; exact curve does not pass through approximate midpoint. |
| 29–32 | Coherently reframe the existing geometry and labels to admit x=1; no reset. |
| 32–34 | Extend the same exact reference to x=1, keep endpoint guide. |
| 34–37 | Continue coarse path from(.5,1.5) using slope1.5. |
| 37–40 | Hold coarse endpoint2.25 and same interval. |
| 40–42 | Fine third step uses1.5625, ends at(.75,1.953125). |
| 42–44 | Hold and recalculate next slope at that approximate point. |
| 44–47 | Fine fourth step uses1.953125 and reaches2.44140625. |
| 47–50 | Read all three x=1 endpoint values. |
| 50–54 | Fine-to-original-exact bracket earns accumulated/global endpoint error≈.2769. |
| 54–56 | Focus the coarse last step; dim/hide fine comparison labels and endpoint temporarily. |
| 56–59 | Grow the violet restarted exact curve from(.5,1.5) over the same last-step interval. |
| 59–63 | Hold local step gap≈.2231 to coarse endpoint; original blue solution remains distinct. |
| 63–65 | Clear local leader/bracket annotations; show coarse accumulated error≈.4683 to original exact endpoint. |
| 65–70 | Hold original versus restarted reference distinction in the same world. |
| 70–72 | Restore fine path/endpoint and fine accumulated-error bracket; preserve all meaningful identities. |
| 72–76 | Hold final fixed-x comparison and fine accumulated error. No recap card. |

## Geometry and annotation plan

Initial mapping inherited from accepted proof: X=260+1180x,Y=520−480(y−1). Expanded mapping: X=220+590x,Y=550−240(y−1). This is a uniform spatial scale change plus translation; labels retain readable font sizes and deliberately relocated local anchors. Morph actual geometry from variables, with circles and connecting paths using exactly the same maps at intermediate times. The reframing removes old endpoint labels and gap brackets before moving and reintroduces correctly placed values afterward. The x bracket denotes an interval, not a displaced y=0 axis.

Expanded endpoint ordinates: exact y≈137.212, fine≈204.063, coarse250. Exact label upper right near y100, fine label near y260, coarse label near y310/340. Leaders fan into separate lanes. The fine global bracket sits just right of x=1 between exact and fine; leader routes stay outside its vertical span. A coarse global bracket spans farther and would cross a local-restart leader, so that leader must be removed before the global bracket enters. The local restarted exact endpoint y≈196.460 is only7.60pixels above fine endpoint: hide the fine endpoint during local-error exposition rather than pretending they are separated. Full-source bounds and independent rendered grouping checks must verify actual placements, not accept these planned coordinates as sufficient.

Stable colors: neutral syntax/scaffold, orange coarse Euler path, teal fine Euler path, blue original exact solution, violet exact solution restarted from the selected approximate anchor. Violet appears only when its distinct initial condition is explicit. Coarse and fine segments follow the differential-equation direction at their approximate anchors, not tangents to the original exact curve. No formula-layer crossfades; common operators stay stationary if operands change, and unrelated replacement operands have disjoint visibility windows.

## Expected invariants and verification

Independently derive recurrence from Δy=h f(x,y), f=y. Count steps from fixed interval length/h. Check native segment incidence with points, slope at each anchor, completed horizontal lengths, current triangle closure during growth, identity through reframe, shared endpoint abscissae and original/restarted curve equations. Local second-coarse error=1.5(exp(.5)−1−.5); accumulated coarse error=exp(1)−2.25; accumulated fine error=exp(1)−2.44140625. Exact restart cannot be mislabeled as the original IVP solution.

Check compiled critical text, internal glyph layers, occupied strokes/glyph motion envelopes, control regions, competing label groups, and leader routes. Native geometric checks cover dense interior times plus settled boundaries. Save executed initial/end state separately from expectations. Run direct repeated compile/seek checks, then freeze scene.js SHA256 and request native source-bound setup, constructions, reframe, endpoint comparisons, local-restart, local/global transition and final images at both authored and tall viewport. Personally view every supplied image before receipt. All full gates remain independent.

## Checkpoint / resume

2026-10-10: full plan and scene-expected-states.json saved before scene.js. No full source exists yet. Next action: implement this76-second timeline in scene.js within this topic, write independent verify-scene.mjs, run/repair native checks preserving failures, then freeze and request central captures. Yielding only to let the original motional author inspect its queued proof images; no permission or scene-design blocker.
