# Source and independent derivation

Publisher page directly opened and read with web tool on 2026-10-10: https://openstax.org/books/calculus-volume-2/pages/4-2-direction-fields-and-numerical-methods . Specifically read the full relevant direction-field definition and Euler-method development through Theorem4.1 (rendered source lines51–62 and133–188), not a search snippet. It states that the right-hand side supplies the current slope and that Euler updates from the current approximate pair. I do not claim every page exercise was read. No source diagram copied.

Illustrative model fixed by the brief: y'=f(x,y)=y, y(0)=1. Independently, a linear step of horizontal displacement h and slope f(x_n,y_n) has vertical displacement h f(x_n,y_n). Thus x_(n+1)=x_n+h and y_(n+1)=y_n+h y_n=(1+h)y_n. A fixed interval L needs N=L/h steps when this quotient is an integer.

For L=.5: h=.5 gives N=1 and y=1+.5(1)=1.5. h=.25 gives N=2: y1=1+.25(1)=1.25; y2=1.25+.25(1.25)=1.5625. The second direction is f(.25,1.25)=1.25; original e^x has slope e^.25≈1.284025 and does not pass through (.25,1.25). The exact curve is independently verified by differentiating e^x and checking e^0=1. At x=.5, e^.5≈1.6487212707. Positive endpoint gaps are≈.1487212707 and≈.0862212707.

Full lesson later: at x=1 coarse two steps yield2.25, fine four yield2.44140625, exact e≈2.7182818285. A local one-step error starting at an exact/current reference y is y(e^h-1-h); an accumulated endpoint error from x=0 is e^(Nh)-(1+h)^N. These are distinct. No universal error-halving or stability guarantee follows from this example.

Engine evidence: read actual reference.md authoring, timing, coordinate, morph and text sections; determinant-area proof and verifier as API examples; actual renderer geometry/LaTeX-layer branches. Read actual animation-library/web/main.ts canonical iframe fitting and player loading. Missing singular web/style.css was only a read typo; actual filename is styles.css. Do not infer inspected runtime playback from this source evidence.
