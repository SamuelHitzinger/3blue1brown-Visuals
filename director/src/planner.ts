/**
 * Planning session: topic → validated FilmPlan. The planner can inspect the structure library and fetch PDB
 * entries before committing, so molecular scenes only name assets that exist (asset feasibility before plan).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { Type } from 'typebox';
import type { Llm } from './llm.ts';
import { PLAN_CONTRACT, validatePlan } from './plan.ts';
import type { FilmPlan } from './plan.ts';
import { catalog, ensureStructure, listLibrary } from './assets.ts';
import type { AssetLibrary } from './assets.ts';

export interface FilmRequest { topic: string; seconds: number; audience?: string; notes?: string }

export async function planFilm(input: { llm: Llm; request: FilmRequest; library: AssetLibrary; path: string; signal?: AbortSignal; onEvent?: (e: { type: string; [k: string]: unknown }) => void }): Promise<FilmPlan> {
  const { request, library } = input;
  let plan: FilmPlan | undefined;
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
          const p = validatePlan(typeof value === 'string' ? JSON.parse(value) : value, { minScenes: 1, maxScenes: 8, maxSeconds: request.seconds * 1.25 });
          const total = p.scenes.reduce((n, s) => n + s.duration, 0);
          if (total < request.seconds * 0.75) throw new Error(`The scenes add up to ${total} s; the request is ${request.seconds} s (±25%).`);
          const ids = new Set((await listLibrary(library)).map(s => s.id));
          for (const s of p.scenes) {
            if (s.kit === 'molecular' && !s.structures?.length) throw new Error(`Scene ${s.id} uses the molecular kit but lists no structures.`);
            for (const st of s.structures ?? []) if (!ids.has(st.id)) throw new Error(`Scene ${s.id}: structure id "${st.id}" is not in the library. Use structure_library / fetch_structure and use the returned asset id.`);
          }
          plan = p; return { text: 'Plan accepted.', terminate: true };
        } catch (error) { input.onEvent?.({ type: 'plan-invalid', message: (error as Error).message }); return { text: `Invalid plan: ${(error as Error).message}`, error: true }; }
      } },
  ];
  const system = `${await readFile(new URL('../prompts/planner.md', import.meta.url), 'utf8')}\n\n${PLAN_CONTRACT}`;
  const prompt = [`Plan a film on: ${request.topic}`, `Length: about ${request.seconds} seconds in total.`,
    request.audience ? `Audience: ${request.audience}` : 'Audience: curious adults with high-school science and maths.',
    request.notes ? `Notes from the requester: ${request.notes}` : ''].filter(Boolean).join('\n');
  await input.llm.run({ system, prompt, tools, maxTurns: 16, signal: input.signal, onTurn: t => input.onEvent?.({ type: 'plan-turn', index: t.index, tools: t.toolCalls }) });
  if (!plan) throw new Error('The planner did not submit a valid plan.');
  await writeFile(input.path, JSON.stringify(plan, null, 2));
  return plan;
}
