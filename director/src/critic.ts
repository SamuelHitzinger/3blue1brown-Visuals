/**
 * Scene review by a separate model session. It sees the plan, the host's structured assertion evidence,
 * measured composition, witness frames (failing/uncertain assertions first, then events) and motion strips —
 * never the author's own reasoning — can request a bounded number of targeted observations, must rule on every
 * author dispute, and returns a typed, timestamped review.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Type } from 'typebox';
import type { Llm } from './llm.ts';
import { pngImage } from './llm.ts';
import type { FilmPlan, ScenePlan } from './plan.ts';
import type { AssertionResult } from './assertions.ts';
import { compositionText, continuityText, eventTimes } from './workbench.ts';
import type { CompositionSample } from './workbench.ts';
import type { SceneBench } from './scene-bench.ts';
import { beatAt } from './timing.ts';

export const DIMENSIONS = ['causal', 'concurrency', 'motion', 'camera', 'labels', 'completeness', 'teaching', 'sync'] as const;
export interface Finding { time: number; severity: 'blocker' | 'major' | 'minor'; problem: string; fix: string }
export interface Ruling { assertion: number; ruling: 'upheld' | 'rejected'; reason: string }
export interface Review {
  verdict: 'accept' | 'revise'; scores: Record<typeof DIMENSIONS[number], number>; findings: Finding[];
  insufficient: string[]; summary: string; rulings: Ruling[];
}
export interface Dispute { index: number; reason: string }

const blockers = (r: Review) => r.findings.filter(f => f.severity === 'blocker').length;
const majors = (r: Review) => r.findings.filter(f => f.severity === 'major').length;
/** Acceptance requires an explicit accept, nothing left unjudged, no blocker/major, every score ≥ 3, and every
 * author dispute upheld by the reviewer. */
export function reviewPasses(r: Review, disputes: Dispute[] = []): boolean {
  const rulings = r.rulings ?? [];
  return r.verdict === 'accept' && !r.insufficient.length && !blockers(r) && !majors(r) && DIMENSIONS.every(d => r.scores[d] >= 3)
    && disputes.every(d => { const mine = rulings.filter(x => x.assertion === d.index); return mine.length === 1 && mine[0].ruling === 'upheld'; });
}
/** Lexicographic key, larger is better: blockers, majors, unjudged items, then the score total. */
export function reviewKey(r: Review | undefined): number[] {
  if (!r) return [-1e6, 0, 0, 0];
  return [-blockers(r), -majors(r), -r.insufficient.length, DIMENSIONS.reduce((n, d) => n + r.scores[d], 0)];
}
export function compareKeys(a: number[], b: number[]): number { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; } return 0; }
export function findingsText(r: Review): string {
  return [`Reviewer verdict ${r.verdict}; scores: ${DIMENSIONS.map(d => `${d} ${r.scores[d]}`).join(', ')}. ${r.summary}`,
    ...r.findings.map(f => `- [${f.severity}] t=${f.time.toFixed(2)}s: ${f.problem} → Fix: ${f.fix}`),
    ...(r.rulings ?? []).filter(x => x.ruling === 'rejected').map(x => `- Dispute on assertion #${x.assertion} rejected: ${x.reason}. Satisfy the assertion.`),
    ...(r.insufficient.length ? [`Reviewer could not judge: ${r.insufficient.join('; ')}`] : [])].join('\n');
}

export function evidenceText(checks: AssertionResult[], disputes: Dispute[]): string {
  return checks.map(r => `#${r.index} ${r.kind}: ${r.status.toUpperCase()}${disputes.some(d => d.index === r.index) ? ' (DISPUTED by author)' : ''}`
    + `${r.measured !== undefined ? ` — measured ${+r.measured.toFixed(4)}${r.unit ? ` ${r.unit}` : ''} vs limit ${r.limit}` : ''}`
    + `${r.worstAt !== undefined ? `, worst at t=${r.worstAt.toFixed(2)}s` : ''}, interval coverage ${Math.round(r.coverage * 100)}% — ${r.detail}${r.why ? ` (purpose: ${r.why})` : ''}`).join('\n');
}

/** Witness times: failing / uncertain / disputed assertions first (their worst time or interval middle), then
 * event-aligned times, capped at `max`, at least 0.3 s apart. */
export function witnessTimes(scene: ScenePlan, checks: AssertionResult[], disputes: Dispute[], max = 12): number[] {
  const priority = checks.filter(r => r.status !== 'pass' || disputes.some(d => d.index === r.index)).map(r => {
    const a = scene.assertions[r.index]; return Math.min(scene.duration, r.worstAt ?? (a ? (a.during[0] + a.during[1]) / 2 : 0));
  });
  const out: number[] = [];
  for (const t of [...priority, ...eventTimes(scene, max)]) if (out.length < max && out.every(x => Math.abs(x - t) >= 0.3)) out.push(t);
  return out.sort((a, b) => a - b);
}

/**
 * Framing problems the host measured: planned entities cut by or crowding the frame edge, mostly off-screen, or
 * text too small at delivery size. A reviewer may not score camera 4 over them, and must address them when they persist.
 */
export function framingIssues(samples: CompositionSample[]): { time: number; what: string }[] {
  return samples.flatMap(c => {
    const what = [c.offscreen.length ? `mostly off-screen: ${c.offscreen.join(', ')}` : '', c.edge.length ? `cut by or crowding the frame edge: ${c.edge.join(', ')}` : '',
      c.small.length ? `text too small: ${c.small.join(', ')}` : ''].filter(Boolean).join('; ');
    return what ? [{ time: c.time, what }] : [];
  });
}

export async function reviewScene(input: { llm: Llm; bench: SceneBench; plan: FilmPlan; scene: ScenePlan; source: string; checks: AssertionResult[]; disputes: Dispute[]; dir: string; round: number; signal?: AbortSignal; previous?: { scene: ScenePlan; source: string } }): Promise<Review> {
  const { scene, disputes } = input;
  /** Each frame time with the words being spoken then (narrated films). */
  const spoken = (ts: number[]) => ts.map((t, i) => {
    const b = beatAt(scene.beats, t), w = b?.words.filter(x => x.start <= t + 0.6 && x.end >= t - 1.2).map(x => x.text).join(' ');
    return `${i + 1}. t=${t.toFixed(2)} s${b ? (t > b.speechEnd ? ` — pause after [${b.id}]` : ` — [${b.id}] "…${w}…"`) : scene.beats.length ? ' — lead-in (silence)' : ''}`;
  }).join('\n');
  const times = witnessTimes(scene, input.checks, disputes);
  // Motion strips around the two longest events' middles: where concurrency and continuity show.
  const strips = [...scene.events].sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, 2).map(e => (e.start + e.end) / 2);
  // Two columns of 640 px cells: label legibility and collisions are judged near delivery size.
  const look = await input.bench.look(input.source, times, strips, { columns: 2, cellWidth: 640 });
  await writeFile(join(input.dir, `review${input.round}.sheet.png`), look.sheet);
  for (const [i, s] of look.strips.entries()) await writeFile(join(input.dir, `review${input.round}.strip${i}.png`), s.image);
  const samples = await input.bench.composition(input.source, scene.entities.map(e => e.id), times).catch(() => [] as CompositionSample[]);
  const composition = samples.length ? compositionText(samples) : '', framing = framingIssues(samples);
  const persistent = framing.length >= Math.max(2, Math.ceil(samples.length / 3));
  let review: Review | undefined, looks = 0;
  // The scene source is evidence (what drives each visual), not the author's reasoning: it settles questions such
  // as "is this readout computed from the live state?" that frames cannot.
  const sourceTool = {
    name: 'source', description: 'Read the scene source (JavaScript) to check how a visual is driven, e.g. whether a readout derives from the same state as the motion.',
    parameters: Type.Object({}),
    async execute() { return { text: input.source.length > 60000 ? `${input.source.slice(0, 60000)}
… (truncated)` : input.source }; },
  };
  const lookTool = {
    name: 'look', description: 'Render up to 6 more frames at chosen times (seconds) to examine something the supplied images do not show. At most 2 calls.',
    parameters: Type.Object({ times: Type.Array(Type.Number({ minimum: 0 }), { minItems: 1, maxItems: 6 }) }),
    async execute({ times: ts }: { times: number[] }) {
      if (looks >= 2) return { text: 'Observation budget used. Judge with the evidence you have; list anything unresolved under "insufficient".', error: true };
      looks++;
      const extra = await input.bench.look(input.source, ts, undefined, { columns: 2, cellWidth: 640 });
      await writeFile(join(input.dir, `review${input.round}.look${looks}.png`), extra.sheet);
      return { text: `Frames (2 columns):\n${spoken(extra.times)}`, images: [pngImage(extra.sheet)] };
    },
  };
  const tool = {
    name: 'submit_review', description: 'Submit the review. Ends the task.',
    parameters: Type.Object({
      verdict: Type.Union([Type.Literal('accept'), Type.Literal('revise')]),
      scores: Type.Object(Object.fromEntries(DIMENSIONS.map(d => [d, Type.Integer({ minimum: 0, maximum: 4 })])) as Record<typeof DIMENSIONS[number], ReturnType<typeof Type.Integer>>),
      findings: Type.Array(Type.Object({ time: Type.Number({ minimum: 0 }), severity: Type.Union([Type.Literal('blocker'), Type.Literal('major'), Type.Literal('minor')]), problem: Type.String({ maxLength: 600 }), fix: Type.String({ maxLength: 600 }) }), { maxItems: 12 }),
      insufficient: Type.Array(Type.String({ maxLength: 300 }), { maxItems: 6 }),
      summary: Type.String({ maxLength: 800 }),
      rulings: Type.Array(Type.Object({ assertion: Type.Integer({ minimum: 0 }), ruling: Type.Union([Type.Literal('upheld'), Type.Literal('rejected')]), reason: Type.String({ maxLength: 600 }) }), { maxItems: 6 }),
    }),
    async execute(args: Review) {
      const rulings = args.rulings ?? [];
      const duplicate = rulings.find((x, i) => rulings.findIndex(y => y.assertion === x.assertion) !== i), unrelated = rulings.find(x => !disputes.some(d => d.index === x.assertion));
      if (duplicate) return { text: `Exactly one ruling per disputed assertion (#${duplicate.assertion} has several).`, error: true };
      if (unrelated) return { text: `Assertion #${unrelated.assertion} is not disputed; rule only on disputed assertions.`, error: true };
      const missing = disputes.filter(d => !rulings.some(x => x.assertion === d.index));
      if (missing.length) return { text: `Rule on every disputed assertion (missing: ${missing.map(d => `#${d.index}`).join(', ')}): "upheld" if the assertion is inappropriate as written AND its purpose is visibly met on screen, else "rejected".`, error: true };
      if (args.verdict === 'accept' && !reviewPasses(args, disputes)) return { text: 'Inconsistent: "accept" requires no blocker/major findings, nothing under "insufficient", every score ≥ 3, and every dispute upheld. Fix the verdict or the review.', error: true };
      if (framing.length && args.scores.camera > 3) return { text: `The host measured framing problems (${framing.slice(0, 3).map(f => `t=${f.time.toFixed(2)} s ${f.what}`).join(' | ')}): camera cannot score 4. Re-score, and judge whether they matter.`, error: true };
      if (persistent && !args.findings.some(f => framing.some(x => Math.abs(f.time - x.time) <= 1.5))) return { text: `The host measured framing problems in ${framing.length} of ${samples.length} samples (${framing.slice(0, 4).map(f => `t=${f.time.toFixed(2)} s ${f.what}`).join(' | ')}). Add a finding at one of those times: major if a subject the narration refers to is cut off, cramped or unreadable, minor if it is harmless (say why).`, error: true };
      review = args; return { text: 'Review recorded.', terminate: true };
    },
  };
  const continuity = input.previous ? await input.bench.continuity(input.previous, input.source).then(x => continuityText(x, scene.transition), () => '') : '';
  const prompt = [
    `Film: "${input.plan.title}" — question: ${input.plan.question} Answer shown on screen: ${input.plan.answer}`,
    `Claims the film makes (with their basis; judge whether the scene shows them correctly):\n${input.plan.claims.map(c => `- ${c.id}: ${c.text} (basis: ${c.basis})`).join('\n')}`,
    `Scene plan:\n${JSON.stringify(scene, null, 1)}`,
    `Host assertion evidence (motion assertions about 30 times per second, label checks 8–10 times per second plus the start, middle and end of every transition; geometric proxies, not proof of molecular contact or identity):\n${evidenceText(input.checks, disputes)}`,
    composition ? `Measured composition of the planned entities at the sheet times (frame fractions):\n${composition}` : '',
    continuity ? `Previous scene "${input.previous!.scene.id}" ended: ${input.previous!.scene.endState}\nMeasured continuity at the boundary (${scene.transition}; ids shared with the previous scene's last frame):\n${continuity}\nJudge continuity against the plan's continuity statement: ${scene.continuity}` : '',
    disputes.length ? `Author disputes — rule on each in "rulings" ("upheld" only if the assertion is inappropriate as written AND its purpose is visibly met on screen):\n${disputes.map(d => `#${d.index}: ${d.reason}`).join('\n')}` : '',
    scene.beats.length ? `Narration (beats with their times; subtitles are added later):\n${scene.beats.map(b => `[${b.id}] ${b.start.toFixed(2)}–${b.speechEnd.toFixed(2)} s (pause to ${b.end.toFixed(2)} s): "${b.say}" — planned picture: ${b.focus ?? ''}`).join('\n')}` : '',
    `Image 1: contact sheet, 2 columns (left→right, top→bottom); failing, uncertain or disputed assertions are covered first. Frames:\n${spoken(look.times)}`,
    ...look.strips.map((s, i) => `Image ${i + 2}: motion strip, 6 frames spaced 1/6 s at t = ${s.times.join(', ')} s.`),
    'Use `look` (at most twice) if a decisive moment is not shown, and `source` to check how something is driven. List under "insufficient" only what frames, extra looks and the source together cannot settle. Then call submit_review.',
  ].filter(Boolean).join('\n\n');
  const system = await readFile(new URL('../prompts/critic.md', import.meta.url), 'utf8'), images = [pngImage(look.sheet), ...look.strips.map(s => pngImage(s.image))];
  // A session that ends without submit_review is asked once more (a missing review would cost a repair round).
  for (let attempt = 0; attempt < 2 && !review; attempt++)
    await input.llm.run({ system, prompt: attempt ? `${prompt}

Your previous session ended without a review. Judge the scene and call submit_review exactly once.` : prompt, tools: [lookTool, sourceTool, tool], maxTurns: 8, signal: input.signal, images });
  if (!review) throw new Error('The reviewer did not submit a review (two sessions).');
  await writeFile(join(input.dir, `review${input.round}.json`), JSON.stringify(review, null, 2));
  return review;
}
