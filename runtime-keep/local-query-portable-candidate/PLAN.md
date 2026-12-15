# Source note: one field, three local questions

This original silent example asks where a stationary field has negative, zero or positive outward flux per unit volume. Its sole conceptual target is the spatially varying local answer. It assumes vector fields, outward signed face flux and volume normalization; it does not introduce the whole divergence theorem.

The normalized field is F=(1+x²,y,z). A measuring cube with side h=0.8 and center (c,0,0) visits c=−2, −1, 1. Every face has positive area h² and volume is h³. The x-face quotient is [(1+(c+h/2)²)−(1+(c−h/2)²)]/h=2c; the y and z pairs each contribute +1. Total flux/volume is exactly 2c+2 for this field, giving −2, 0 and 4. This exact finite centered-cube equality is not a general midpoint rule.

One current center value drives the box, face sample points, nonlinear component arrows and readouts. Faint cyan arrows are full field vectors. Colored arrows show face-normal coordinate components, using the same disclosed factor 0.4. The x arrows point right on both faces; outward signs distinguish inflow and outflow. Tangential sample offsets keep parallel shafts separate without changing their face-constant normal components.

| Seconds | Visible operation |
|---|---|
| 0–2 | Establish the stationary field and measuring cube at c=−2. |
| 2–5 | Link actual y components ±0.4 to their quotient; retain y:+1. |
| 5–8 | Repeat for z, retaining the y result. |
| 8–11 | Compare signed x-face contributions and reveal total −2. |
| 11–14 | Move to c=−1 while recomputing every sample and reading. |
| 14–17 | Show zero as cancellation of x:−2 with y:+1 and z:+1. |
| 17–21 | Move to c=1 in the same field. |
| 21–26 | Retain the three answers; the final total is +4. |

Persistent coordinate, volume and arrow-scale definitions support the reading. Callout leaders stop outside their labels. Attached numeric values align using a MathText zero reference; retained results use coordinate keys and spatial markers. The fixed camera and common world transform preserve comparable geometry. The final query bounds are [0.6,1.4]×[−0.4,0.4]²; they are not the B=[1,2]×[0,1]² cell of the longer divergence lesson.

Use the installed package's `studio` helpers and the explicit workspace commands in `README.md`. All timing is authored for silent visual review. Native review and full-film integration each require their own evidence; source arithmetic and measured annotation bounds alone do not establish visual acceptance.
