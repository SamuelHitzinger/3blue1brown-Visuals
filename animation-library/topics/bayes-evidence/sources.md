# Mathematical and visual sources

- OpenStax, Statistics, 3.1 Terminology: https://openstax.org/books/statistics/pages/3-1-terminology (opened 2026-10-10). Conditional probability reduces the sample space to the condition event and divides the intersection probability by the condition probability. The same source distinguishes theoretical probability from measured frequency and warns that short samples need not match expected proportions.
- Batch brief `../../batches/batch-02-plan.md`: specified hypothetical manufactured-parts parameters, not measured data. P(D)=0.10, P(+|D)=0.80, P(+|sound)=0.10. Per 100 expected units: 10 defective, 90 sound, 8 true positives, 9 false positives, 17 positives. P(D|+)=8/(8+9)=8/17=0.470588..., approximately 47%. Sensitivity 8/10 and prior 10/100 have different denominators.
- ANI1 v1 `../../skills/ani1/SKILL.md`, visual-baseline.md and review-gate.md; all three baseline PNGs actually viewed. Adopt preserved-copy operations, stable color roles, and local notation. Reference images are not output assets.
- Actual engine: `../../../output/methanol-astra/vendor/shared/animlib/docs/reference.md`, src/types.ts, runtime.ts; compile/evaluate from unchanged dist/core.js.

The modeled count distribution is expected-frequency bookkeeping. It is not a claim that a randomly drawn sample always yields exactly these class or test counts. There is no empirical dataset or estimated uncertainty in this lesson.
