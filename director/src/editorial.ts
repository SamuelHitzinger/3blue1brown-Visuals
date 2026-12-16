/**
 * Editorial gate: a separate session reads the script and visual plan as a teacher and editor would, before
 * any narration is recorded or any scene is animated (the spending boundary). It approves, or returns notes
 * that the planner revises against (the film loop allows at most REVISIONS = 3 revisions, see film.ts).
 */
import { readFile } from 'node:fs/promises';
import { Type } from 'typebox';
import type { Llm } from './llm.ts';
import type { FilmDraft } from './plan.ts';
import { sceneSeconds } from './plan.ts';

export interface EditNote { scene: string; beat?: string; severity: 'major' | 'minor'; problem: string; fix: string }
export interface Edit { verdict: 'approve' | 'revise'; notes: EditNote[]; summary: string }

export const editPasses = (e: Edit) => e.verdict === 'approve' && !e.notes.some(n => n.severity === 'major');
export const editText = (e: Edit) => [e.summary, ...e.notes.map(n => `- [${n.severity}] ${n.scene}${n.beat ? `/${n.beat}` : ''}: ${n.problem} → ${n.fix}`)].join('\n');

/** The draft as a reader sees it: per scene, the spoken beats with what the picture does meanwhile. */
export function scriptText(d: FilmDraft): string {
  const at = (v: unknown) => typeof v === 'number' ? `${v}s` : String(v);
  return [`# ${d.title}`, `Audience: ${d.audience}`, `Question: ${d.question}`, `Answer shown: ${d.answer}`,
    `Claims:\n${d.claims.map(c => `- ${c.text} (basis: ${c.basis})`).join('\n')}`,
    ...d.scenes.map((s, i) => [`## Scene ${i + 1}: ${s.id} — ${s.kit}, ${s.mode}, ~${sceneSeconds(s).toFixed(0)} s, ${s.transition} in`,
      `Purpose: ${s.purpose}`, `Setup: ${s.setup}`,
      ...s.beats.map(b => `[${b.id}] "${b.say}"${b.pauseAfter ? ` (pause ${b.pauseAfter} s)` : ''}\n    picture: ${b.focus}`),
      `Events: ${s.events.map(e => `${e.id} ${at(e.start)}→${at(e.end)}: ${e.what}`).join('; ')}`,
      `Labels: ${s.labels.map(l => `"${l.text}" ${at(l.start)}→${at(l.end)}`).join('; ') || 'none'}`,
      `Camera: ${s.shots.map(x => `${at(x.start)} ${x.camera}`).join('; ')}`,
      `End state: ${s.endState}`].join('\n'))].join('\n\n');
}

/** `previous`: the editor's notes on the draft this one revises — checked first, so a revision converges instead of being re-judged from scratch. */
export async function editDraft(input: { llm: Llm; draft: FilmDraft; seconds: number; previous?: Edit; signal?: AbortSignal }): Promise<Edit> {
  let edit: Edit | undefined;
  const sceneIds = new Set(input.draft.scenes.map(s => s.id));
  const tool = {
    name: 'submit_edit', description: 'Submit the editorial verdict. Ends the task.',
    parameters: Type.Object({
      verdict: Type.Union([Type.Literal('approve'), Type.Literal('revise')]),
      notes: Type.Array(Type.Object({ scene: Type.String(), beat: Type.Optional(Type.String()), severity: Type.Union([Type.Literal('major'), Type.Literal('minor')]), problem: Type.String({ maxLength: 600 }), fix: Type.String({ maxLength: 600 }) }), { maxItems: 14 }),
      summary: Type.String({ maxLength: 800 }),
    }),
    async execute(args: Edit) {
      const bad = args.notes.find(n => !sceneIds.has(n.scene));
      if (bad) return { text: `Note scene "${bad.scene}" is not a scene id (${[...sceneIds].join(', ')}).`, error: true };
      if (args.verdict === 'approve' && args.notes.some(n => n.severity === 'major')) return { text: 'Inconsistent: "approve" requires no major notes.', error: true };
      edit = args; return { text: 'Recorded.', terminate: true };
    },
  };
  const narrated = input.draft.narration !== 'none';
  const prompt = [`Requested length: about ${input.seconds} s. Narration: ${input.draft.narration}.`,
    narrated ? 'Read the beats aloud in your head at a calm pace: that is the film’s soundtrack, and the picture lines describe what is on screen at that moment.' : 'This film is labels-only: judge the visual plan and labels.',
    scriptText(input.draft),
    input.previous ? `This is a revision. Your notes on the previous draft were:\n${editText(input.previous)}\n\nFirst check each of those notes: resolved or not (an unresolved one keeps its severity). Then look for problems the revision introduced. Do not re-open what you accepted before; raise a new major only for something that would mislead the viewer or lose them.` : '',
    'Call submit_edit.'].filter(Boolean).join('\n\n');
  const system = await readFile(new URL('../prompts/editorial.md', import.meta.url), 'utf8');
  // A session that ends without calling submit_edit is asked once more; a second miss fails the gate.
  for (let attempt = 0; attempt < 2 && !edit; attempt++)
    await input.llm.run({ system, prompt: attempt ? `${prompt}

Your previous session ended without a verdict. Review the plan and call submit_edit exactly once.` : prompt, tools: [tool], maxTurns: 4, thinking: 'high', signal: input.signal });
  if (!edit) throw new Error('The editor did not submit a verdict (two sessions).');
  return edit;
}
