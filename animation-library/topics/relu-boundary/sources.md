# Sources and independent model derivation

Direct full-PDF text opened via web tool: Glorot, Bordes and Bengio (AISTATS2011), https://proceedings.mlr.press/v15/glorot11a/glorot11a.pdf. Read printed page315, lines45–48 in tool extraction: rectifier definition max(0,x). Also requested native PDF page0 screenshot. This is a direct source read, not search-snippet evidence. No empirical, learning or biological claims from the paper enter this lesson.

The score and all geometry are original illustrative assumptions fixed by the brief: f(x,y)=y−1/2−(1/2)max(0,x), one linear y path and one rectified x branch, fixed weight1/2. Features x,y are real and dimensionless. Activation a is a scalar derived from x, never a second feature coordinate.

Independent derivation before scene code: by ordering, max(0,x)=0 for x≤0 and x for x≥0. Solving the specified score equation0=y−1/2−a/2 for y gives y=1/2+a/2. Thus boundary ordinate is1/2 at every negative input and1/2+x/2 at every positive input. Both one-sided values tend to1/2 at0, hence continuity; one-sided slopes0 and1/2 differ, so no unique ordinary derivative exists at the hinge. For any fixedx, substituting boundary ordinate plus displacement d in the original score yields f=d exactly.

Independent table: x=-2→a0,weighted0,boundary0.5; x=-1→0,0,0.5; x=0→0,0,0.5; x=0.5→0.5,0.25,0.75; x=1→1,0.5,1; x=2→2,1,1.5. Signed test expectations (for later full lesson): (−1,0.8) gives+0.3; (−1,0.2) gives−0.3; (1,1.3) gives+0.3; (1,0.7) gives−0.3. The native verifier will derive rectification using branch comparison from decoded input positions, solve the score independently, and compare actual finite geometry. It will not merely repeat authored counters.
