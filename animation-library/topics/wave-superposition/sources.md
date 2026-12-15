# Physics and model

Inspected 2026-10-10: [OpenStax University Physics 1, §16.5, Superposition and Interference](https://openstax.org/books/university-physics-volume-1/pages/16-5-interference-of-waves). This authoritative university text defines displacement superposition at the same mass element and states that sums of solutions of the linear wave equation remain solutions. Its pulse encounter establishes propagation continuing after overlap. Original visuals/code here do not reproduce textbook figures.

Also inspected [§16.2, Mathematics of Waves](https://openstax.org/books/university-physics-volume-1/pages/16-2-mathematics-of-waves): a translating pulse retains its shape; medium particles and wave propagation have different motions.

Chosen mathematical model (our derivation): F(u)=exp(-(u/1.4)^2), y1/A=F(x-d), y2/A=-F(x+d), y/A=F(x-d)-F(x+d), with d=c*tau and c>0. Thus the positive packet travels right and the negative packet travels left. At tau=0, y is identically zero. Each translating term solves the nondispersive linear wave equation; their sum does too. Physical assumptions are an ideal linear medium, small transverse displacements, no boundary encounter or dispersion. Display ordinate is magnified: one normalized amplitude maps to 1.5 world units. The physical time tau pauses during explanation holds; timeline time is pedagogical time.

Selected material position x=0.8 remains constant. No particle transport with the pulse is implied. No energy claim is made. Sampled numerical coordinates approximate analytic translation between animation keyframes; verification records maximum analytic and sum errors.
