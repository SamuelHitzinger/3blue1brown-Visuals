# Sources and scope

Primary teaching source: Alan V. Oppenheim, MIT OpenCourseWare, Signals and Systems, Lecture4, Convolution (Spring2011), https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/resources/mitres_6_007s11_lec04-1/ . The source establishes continuous convolution as integration of a fixed signal times a reflected and shifted second signal.

Additional primary visual-operation source: MIT MAS.160, Signals, Systems and Information for Media Technology (Fall2007), graphical convolution, https://ocw.mit.edu/courses/mas-160-signals-systems-and-information-for-media-technology-fall-2007/469837e1f4301c9ca4047cef7a915278_rec9.pdf , pages11–15. This supports flip/shift/multiply/sum sequencing for the discrete example, not the particular continuous pulse values authored here.

Authored illustration: f(tau)=1 for0≤tau≤3,0 otherwise; h(u)=1 for0≤u≤2,0 otherwise. Thus h(x−tau) is supported on[x−2,x]. Product support is[max(0,x−2),min(3,x)] when nonempty. Its height is1, so area=max(0,min(3,x)−max(0,x−2)). Output y(x) rises x on[0,2], holds2 on[2,3], falls5−x on[3,5], and is zero outside. Endpoint values at jumps do not affect the integral.

No system-causality or physical-propagation claim is made. The horizontal coordinate x selects an output sample; tau is an integration coordinate; u is the kernel's argument. The future full lesson uses an asymmetric tagged coordinate u=0.5 to expose tau=x−u and the reversed direction of u, without altering this rectangular kernel.
