/**
 * Planning session: topic → validated FilmDraft (script beats + visual plan). The planner can inspect the
 * structure library and fetch PDB entries before committing, so molecular scenes only name assets that exist.
 * A revision run gets the previous draft and the editor's notes.
 */
import { readFile } from 'node:fs/promises';
import { Type } from 'typebox';
import type { Llm } from './llm.ts';
import { checkNewPlan, planContract, validateDraft, draftSeconds } from './plan.ts';
import type { FilmDraft, NarrationMode } from './plan.ts';
import { catalog, ensureStructure, listLibrary } from './assets.ts';
import type { AssetLibrary } from './assets.ts';

export interface FilmRequest { topic: string; seconds: number; audience?: string; notes?: string; narration?: NarrationMode }
export const narrationOf = (r: FilmRequest): NarrationMode => r.narration ?? 'voice';
/** Longest request a plan can meet: 8 scenes of at most 45 s narrated (120 s silent), and plans may run 25% short. */
export const maxFilmSeconds = (narration: NarrationMode) => narration === 'none' ? 600 : Math.floor(8 * 45 / 0.75);

export async function planFilm(input: { llm: Llm; request: FilmRequest; library: AssetLibrary; revise?: { draft: FilmDraft; notes: string }; signal?: AbortSignal; onEvent?: (e: { type: string; [k: string]: unknown }) => void }): Promise<FilmDraft> {
  const { request, library } = input, narration = narrationOf(request);
  if (!(request.seconds >= 8 && request.seconds <= maxFilmSeconds(narration))) throw new Error(`A ${narration} film can be planned for 8–${maxFilmSeconds(narration)} s (requested ${request.seconds} s).`);
  let plan: FilmDraft | undefined;
  const tools = [
    { name: 'structure_library', description: 'List the molecular structures already available as assets (id, PDB accession, title, chains).',
      parameters: Type.Object({}), async execute() { return { text: catalog(await listLibrary(library)) || 'The library is empty.' }; } },
    { name: 'fetch_structure', description: 'Fetch a PDB entry from RCSB into the asset library (or find it there). Returns its asset id and chains. Use real entries that match the role.',
      parameters: Type.Object({ pdb: Type.String({ pattern: '^[0-9][A-Za-z0-9]{3}$' }) }),
      async execute({ pdb }: { pdb: string }) {
        try { const s = await ensureStructure(library, pdb, input.signal); input.onEvent?.({ type: 'structure', pdb, id: s.id }); return { text: catalog([s], 60) }; }
        catch (error) { return { text: (error as Error).message, error: true }; }
      } },
    { name: 'submit_plan', description: 'Submit the complete plan (JSON object). Validated by the host; on errors fix and resubmit. Ends the task when valid.',
      parameters: Type.Object({ plan: Type.Unknown() }),
      async execute({ plan: value }: { plan: unknown }) {
        try {
          const p = validateDraft(typeof value === 'string' ? JSON.parse(value) : value, narration, { minScenes: 1, maxScenes: 8, maxSeconds: request.seconds * 1.25 });
          checkNewPlan(p);
          const total = draftSeconds(p);
          if (total < request.seconds * 0.75) throw new Error(`The scenes add up to about ${total.toFixed(0)} s; the request is ${request.seconds} s (±25%).${narration !== 'none' ? ' The length comes from the narration (about 2.6 words per second plus pauses): write more beats or longer pauses where the viewer needs time.' : ''}`);
          const ids = new Set((await listLibrary(library)).map(s => s.id));
          for (const s of p.scenes) {
            if (s.kit === 'molecular' && !s.structures?.length) throw new Error(`Scene ${s.id} uses the molecular kit but lists no structures.`);
            for (const st of s.structures ?? []) if (!ids.has(st.id)) throw new Error(`Scene ${s.id}: structure id "${st.id}" is not in the library. Use structure_library / fetch_structure and use the returned asset id.`);
          }
          plan = p; return { text: 'Plan accepted.', terminate: true };
        } catch (error) { input.onEvent?.({ type: 'plan-invalid', message: (error as Error).message }); return { text: `Invalid plan: ${(error as Error).message}`, error: true }; }
      } },
  ];
  const system = `${await readFile(new URL('../prompts/planner.md', import.meta.url), 'utf8')}\n\n${planContract(narration)}`;
  const prompt = [`Plan a film on: ${request.topic}`, `Length: about ${request.seconds} seconds in total.`,
    `Narration: ${narration === 'voice' ? 'spoken voice-over (beats are read aloud by a narrator; subtitles are added)' : narration === 'captions' ? 'the beats are shown as captions at reading speed (no audio) — write them exactly as you would for a voice-over' : 'none — a labels-only film on numeric times'}.`,
    request.audience ? `Audience: ${request.audience}` : 'Audience: curious adults with high-school science and maths.',
    request.notes ? `Notes from the requester: ${request.notes}` : '',
    input.revise ? `REVISION. An editor reviewed your previous plan before any narration was recorded. Fix every point below and change nothing else: keep every other scene, beat, entity, id, time and label exactly as it was (unchanged parts were accepted). Resubmit the whole plan.\nEditor's notes:\n${input.revise.notes}\n\nPrevious plan:\n${JSON.stringify(input.revise.draft)}` : '',
  ].filter(Boolean).join('\n');
  await input.llm.run({ system, prompt, tools, maxTurns: 16, signal: input.signal, onTurn: t => input.onEvent?.({ type: 'plan-turn', index: t.index, tools: t.toolCalls }) });
  if (!plan) throw new Error('The planner did not submit a valid plan.');
  return plan;
}
