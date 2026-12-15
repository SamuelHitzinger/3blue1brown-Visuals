# Lecture-note input: cooling a ring

Original short notes for this transfer test. Intentionally incomplete at N3; not a finished explanation.

## N1 — Model

A thin homogeneous metal ring has radius R and thermal diffusivity kappa > 0. No heater remains and no heat escapes to the surroundings. Temperature is uniform across the wire's cross-section, so only position around the ring matters. Let theta run from 0 to 2*pi, with the endpoints identified.

## N2 — Equation and periodicity

The model is T_t=(kappa/R^2)*T_theta_theta. Temperature and its angular derivative match at theta=0 and theta=2*pi. Heat is redistributed; the average stays fixed.

## N3 — Modes [missing bridge]

The nth sine or cosine Fourier mode decays as exp(-kappa*n^2*t/R^2). Thus short wavelength ripples disappear first. [Explain why the rate contains n squared. Do not assume learners know second derivatives, PDEs, or eigenfunctions.]

## N4 — Example

Start with T(theta,0)=20+6*cos(theta)+2*sin(4*theta), in degrees Celsius. Find T(theta,t), and explain what remains at tau=kappa*t/R^2=1/8 and at long times.

## N5 — Intended scope

Learners know functions, sine waves, and arithmetic. Explain the supplied finite Fourier sum completely. A proof that arbitrary functions have Fourier series and an algorithm for recovering coefficients from measurements are outside this lesson.
