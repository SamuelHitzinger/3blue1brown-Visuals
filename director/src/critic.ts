/**
 * Scene review by a separate model session. It sees the plan, the host's assertion evidence, event-aligned
 * frames and motion strips — never the author's own reasoning — and returns a typed, timestamped review.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Type } from 'typebox';
import type { Llm } from './llm.ts';
import { pngImage } from './llm.ts';
import type { FilmPlan, ScenePlan } from './plan.ts';
import type { AssertionResult } from './assertions.ts';
import { Workbench, compositionText, eventTimes } from './workbench.ts';

export const DIMENSIONS = ['causal', 'concurrency', 'motion', 'camera', 'labels', 'completeness'] as const;
export interface Finding { time: number; severity: 'blocker' | 'major' | 'minor'; problem: string; fix: string }
export interface Review { verdict: 'accept' | 'revise'; scores: Record<typeof DIMENSIONS[number], number>; findings: Finding[]; insufficient: string[]; summary: string }

export function reviewPasses(r: Review): boolean {
  return !r.findings.some(f => f.severity !== 'minor') && DIMENSIONS.every(d => r.scores[d] >= 3);
}
export function reviewRank(r: Review | undefined): number {
  if (!r) return -1e6;
  return -100 * r.findings.filter(f => f.severity === 'blocker').length - 10 * r.findings.filter(f => f.severity === 'major').length + DIMENSIONS.reduce((n, d) => n + r.scores[d], 0);
}
export function findingsText(r: Review): string {
  return [`Reviewer scores: ${DIMENSIONS.map(d => `${d} ${r.scores[d]}`).join(', ')}. ${r.summary}`,
    ...r.findings.map(f => `- [${f.severity}] t=${f.time.toFixed(2)}s: ${f.problem} → Fix: ${f.fix}`),
    ...(r.insufficient.length ? [`Reviewer could not judge: ${r.insufficient.join('; ')}`] : [])].join('\n');
}

export async function reviewScene(input: { llm: Llm; bench: Workbench; plan: FilmPlan; scene: ScenePlan; source: string; checks: AssertionResult[]; disputes: { index: number; reason: string }[]; dir: string; round: number; signal?: AbortSignal }): Promise<Review> {
  const { scene } = input;
  const times = eventTimes(scene);
  // Motion strips around the two longest events' middles: where concurrency and continuity show.
  const strips = [...scene.events].sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, 2).map(e => (e.start + e.end) / 2);
  const look = await input.bench.look(input.source, times, strips);
  await writeFile(join(input.dir, `review${input.round}.sheet.png`), look.sheet);
  for (const [i, s] of look.strips.entries()) await writeFile(join(input.dir, `review${input.round}.strip${i}.png`), s.image);
  let review: Review | undefined;
  const tool = {
    name: 'submit_review', description: 'Submit the review. Ends the task.',
    parameters: Type.Object({
      verdict: Type.Union([Type.Literal('accept'), Type.Literal('revise')]),
      scores: Type.Object(Object.fromEntries(DIMENSIONS.map(d => [d, Type.Integer({ minimum: 0, maximum: 4 })])) as Record<typeof DIMENSIONS[number], ReturnType<typeof Type.Integer>>),
      findings: Type.Array(Type.Object({ time: Type.Number({ minimum: 0 }), severity: Type.Union([Type.Literal('blocker'), Type.Literal('major'), Type.Literal('minor')]), problem: Type.String({ maxLength: 600 }), fix: Type.String({ maxLength: 600 }) }), { maxItems: 12 }),
      insufficient: Type.Array(Type.String({ maxLength: 300 }), { maxItems: 6 }),
      summary: Type.String({ maxLength: 800 }),
    }),
    async execute(args: Review) {
      const consistent = args.verdict === 'accept' ? reviewPasses(args) : true;
      if (!consistent) return { text: 'Inconsistent: "accept" requires no blocker/major findings and every score ≥ 3. Fix the verdict or the findings.', error: true };
      review = args; return { text: 'Review recorded.', terminate: true };
    },
  };
  const composition = await input.bench.composition(input.source, scene.entities.map(e => e.id), times).then(compositionText, () => '');
  const evidence = input.checks.map(r => `#${r.index} ${r.kind}: ${r.status}${input.disputes.some(d => d.index === r.index) ? ' (disputed by author)' : ''} — ${r.detail}`).join('\n');
  const prompt = [
    `Film: "${input.plan.title}" — question: ${input.plan.question}`,
    `Scene plan:\n${JSON.stringify(scene, null, 1)}`,
    `Host assertion evidence (measured at every frame):\n${evidence}`,
    composition ? `Measured composition of the planned entities at the sheet times (frame fractions):\n${composition}` : '',
    input.disputes.length ? `Author disputes:\n${input.disputes.map(d => `#${d.index}: ${d.reason}`).join('\n')}\nJudge whether each disputed assertion's purpose is nonetheless met on screen.` : '',
    `Image 1: contact sheet, 3 columns, frames at t = ${look.times.map(t => t.toFixed(2)).join(', ')} s (left→right, top→bottom).`,
    ...look.strips.map((s, i) => `Image ${i + 2}: motion strip, 6 consecutive frames at t = ${s.times.join(', ')} s.`),
    'Review the scene now and call submit_review.',
  ].filter(Boolean).join('\n\n');
  await input.llm.run({ system: await readFile(new URL('../prompts/critic.md', import.meta.url), 'utf8'), prompt, tools: [tool], maxTurns: 4, signal: input.signal,
    images: [pngImage(look.sheet), ...look.strips.map(s => pngImage(s.image))] });
  if (!review) throw new Error('The reviewer did not submit a review.');
  await writeFile(join(input.dir, `review${input.round}.json`), JSON.stringify(review, null, 2));
  return review;
}
