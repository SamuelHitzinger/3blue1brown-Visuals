/**
 * One authoring session for one scene: the model writes the scene through host tools that work on immutable,
 * hash-identified candidates. `submit` only accepts a candidate that compiles, creates every planned entity,
 * hits the duration, and passes every undisputed assertion — the model cannot override the gate.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Type } from 'typebox';
import type { Llm, HostTool, TurnInfo } from './llm.ts';
import { pngImage } from './llm.ts';
import type { FilmPlan, ScenePlan, Kit } from './plan.ts';
import type { AssertionResult } from './assertions.ts';
import { ASSERTION_DOC } from './assertions.ts';
import { authoringReference, lookupReference } from './reference.ts';
import { compositionText, continuityText, eventTimes, hash } from './workbench.ts';
import type { SceneBench } from './scene-bench.ts';
import { beatAt, CAPTION_BAND } from './timing.ts';

const PROMPTS = new URL('../prompts/', import.meta.url), EXEMPLARS = new URL('../exemplars/', import.meta.url);
const EXEMPLAR: Record<Kit, string[]> = {
  math: ['math-shear.js'], physics: ['physics-coupled-oscillators.js'], 'bio-schematic': ['bio-schematic-ribosome.js'], molecular: ['molecular-resection.js'], general: ['physics-coupled-oscillators.js', 'math-shear.js'],
};

export interface Candidate { id: string; hash: string; source: string; compiled?: { ok: boolean; duration?: number; warnings: string[]; error?: string }; checks?: AssertionResult[] }
export interface AuthorResult {
  accepted?: Candidate; best?: Candidate; disputes: { index: number; reason: string }[];
  candidates: Candidate[]; turns: TurnInfo[]; usage: { compiles: number; checks: number; looks: number };
}
export interface AuthorInput {
  llm: Llm; bench: SceneBench; plan: FilmPlan; scene: ScenePlan; dir: string;
  structures?: string; previous?: { scene: ScenePlan; source: string };
  repair?: { source: string; findings: string };
  signal?: AbortSignal; onEvent?: (e: { type: string; [k: string]: unknown }) => void;
}

export function passing(c: Candidate | undefined, disputed: Set<number>) {
  return Boolean(c?.compiled?.ok && !c.compiled.warnings.length && c.checks && c.checks.every(r => r.status === 'pass' || disputed.has(r.index)));
}
/** Lexicographic key (larger is better): compiles, passes the gate, failing assertions (disputed ones count),
 * contract warnings, later candidate. */
function score(c: Candidate, disputed: Set<number>, index: number): number[] {
  if (!c.compiled?.ok) return [0, 0, -1e6, -1e6, index];
  const failing = c.checks ? c.checks.filter(r => r.status !== 'pass').length : 1e3;
  return [1, Number(passing(c, disputed)), -failing, -c.compiled.warnings.length, index];
}
const better = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

export async function systemPrompt(kit: Kit): Promise<string> {
  const [craft, reference, ...exemplars] = await Promise.all([
    readFile(new URL('author.md', PROMPTS), 'utf8'), authoringReference([kit]),
    ...EXEMPLAR[kit].map(f => readFile(new URL(f, EXEMPLARS), 'utf8').then(src => `### Exemplar: ${f}\n\`\`\`js\n${src.trim()}\n\`\`\``)),
  ]);
  return [craft, '## Verified exemplars (same API version; adapt patterns, do not copy content)', ...exemplars, ASSERTION_DOC, '# API reference (animlib)', reference].join('\n\n');
}

export async function authorScene(input: AuthorInput): Promise<AuthorResult> {
  const { bench, plan, scene, dir } = input;
  await mkdir(dir, { recursive: true });
  const candidates: Candidate[] = [], disputes: { index: number; reason: string }[] = [];
  const usage = { compiles: 0, checks: 0, looks: 0 }, limits = { compiles: 8, checks: 6, looks: 3 };
  const disputed = () => new Set(disputes.map(d => d.index));
  let accepted: Candidate | undefined;
  const expected = { ids: scene.entities.map(e => e.id), duration: scene.duration };
  const emit = (type: string, extra: Record<string, unknown> = {}) => input.onEvent?.({ type, scene: scene.id, ...extra });

  const remember = async (source: string): Promise<Candidate> => {
    const h = hash(source), existing = candidates.find(c => c.hash === h);
    if (existing) return existing;
    const c: Candidate = { id: `c${candidates.length + 1}`, hash: h, source };
    candidates.push(c);
    await writeFile(join(dir, `${c.id}.js`), source);
    return c;
  };
  const pick = (id?: string) => {
    const c = id ? candidates.find(x => x.id === id) : candidates.at(-1);
    if (!c) throw new Error(id ? `Unknown candidate ${id}; known: ${candidates.map(x => x.id).join(', ') || 'none'}.` : 'No candidate yet: call compile with the full source first.');
    return c;
  };
  const budget = (k: keyof typeof usage) => { if (usage[k] >= limits[k]) throw new Error(`The ${k} budget (${limits[k]}) is used up. Submit your best candidate.`); usage[k]++; };
  const compileCandidate = async (c: Candidate) => {
    if (!c.compiled) { budget('compiles'); const r = await bench.compile(c.source, expected); c.compiled = { ok: r.ok, duration: r.duration, warnings: r.warnings, error: r.error }; emit('compile', { candidate: c.id, ok: r.ok }); return r; }
    return bench.compile(c.source, expected);
  };
  const checkCandidate = async (c: Candidate) => {
    if (!c.checks) { budget('checks'); c.checks = await bench.check(c.source, scene.assertions); await writeFile(join(dir, `${c.id}.checks.json`), JSON.stringify(c.checks, null, 2)); emit('check', { candidate: c.id, failing: c.checks.filter(r => r.status !== 'pass').length }); }
    return c.checks;
  };
  const describe = (r: AssertionResult) => `#${r.index} ${r.kind}: ${r.status.toUpperCase()}${disputed().has(r.index) ? ' (disputed)' : ''} — ${r.detail}${r.measured !== undefined ? ` [measured ${+r.measured.toFixed(4)} vs limit ${r.limit} ${r.unit ?? ''}]` : ''}${r.why ? ` (purpose: ${r.why})` : ''}`;

  const tools: HostTool[] = [
    { name: 'compile', description: 'Store a complete scene source as a new candidate and compile it. Returns the candidate id, duration, element ids, compile errors (with line numbers) and contract warnings (missing planned entities, wrong duration).',
      parameters: Type.Object({ source: Type.String({ maxLength: 200_000 }) }),
      async execute({ source }: { source: string }) {
        const c = await remember(source), r = await compileCandidate(c);
        if (!r.ok) return { text: `${c.id}: compile error — ${r.error}`, error: true };
        return { text: `${c.id}: compiled. duration ${r.duration!.toFixed(2)} s. elements: ${r.ids!.filter(i => !/\/(grid|ticks?)\//.test(i)).slice(0, 80).join(', ')}${r.warnings.length ? `\nWARNINGS:\n- ${r.warnings.join('\n- ')}` : '\nNo contract warnings.'}` };
      } },
    { name: 'edit', description: 'Make a new candidate from an existing one by exact text replacement (each `find` must occur exactly once), then compile it. Use for small, local fixes.',
      parameters: Type.Object({ candidateId: Type.String(), edits: Type.Array(Type.Object({ find: Type.String({ minLength: 1 }), replace: Type.String() }), { minItems: 1, maxItems: 12 }) }),
      async execute({ candidateId, edits }: { candidateId: string; edits: { find: string; replace: string }[] }) {
        let source = pick(candidateId).source;
        for (const [i, e] of edits.entries()) {
          const n = source.split(e.find).length - 1;
          if (n !== 1) return { text: `Edit ${i + 1}: the text to find occurs ${n} times (must be exactly once). No candidate created.`, error: true };
          source = source.replace(e.find, () => e.replace);
        }
        const c = await remember(source), r = await compileCandidate(c);
        if (!r.ok) return { text: `${c.id}: compile error — ${r.error}`, error: true };
        return { text: `${c.id}: compiled. duration ${r.duration!.toFixed(2)} s.${r.warnings.length ? `\nWARNINGS:\n- ${r.warnings.join('\n- ')}` : ''}` };
      } },
    { name: 'check', description: 'Run the planned assertions on a compiled candidate, sampled over each interval (motion assertions about 30 times per second, label checks 8–10 times per second plus the start, middle and end of every transition; production sampler). Returns pass/fail/unknown with measured values and worst times.',
      parameters: Type.Object({ candidateId: Type.Optional(Type.String()) }),
      async execute({ candidateId }: { candidateId?: string }) {
        const c = pick(candidateId);
        if (!(await compileCandidate(c)).ok) return { text: `${c.id} does not compile.`, error: true };
        const results = await checkCandidate(c);
        const composition = await bench.composition(c.source, scene.entities.map(e => e.id), eventTimes(scene, 8)).then(compositionText, () => '');
        const continuity = input.previous ? await bench.continuity(input.previous, c.source).then(x => continuityText(x, scene.transition), () => '') : '';
        return { text: `${c.id} assertions:\n${results.map(describe).join('\n')}${passing(c, disputed()) ? '\nAll required checks pass.' : ''}${composition ? `\n\nComposition (advisory, measured on the planned entities):\n${composition}` : ''}${continuity ? `\n\nContinuity with the end of the previous scene (advisory, ${scene.transition}):\n${continuity}` : ''}` };
      } },
    { name: 'look', description: 'Render a contact sheet of the candidate at event-aligned times (default: the plan\'s event starts/middles/ends and cuts; or give up to 12 times), plus optional motion strips (6 frames over 1 s) centred on up to 2 times. Returns images in time order (left→right, top→bottom).',
      parameters: Type.Object({ candidateId: Type.Optional(Type.String()), times: Type.Optional(Type.Array(Type.Number({ minimum: 0 }), { maxItems: 12 })), motionAt: Type.Optional(Type.Array(Type.Number({ minimum: 0 }), { maxItems: 2 })) }),
      async execute({ candidateId, times, motionAt }: { candidateId?: string; times?: number[]; motionAt?: number[] }) {
        const c = pick(candidateId);
        if (!(await compileCandidate(c)).ok) return { text: `${c.id} does not compile.`, error: true };
        budget('looks');
        const look = await bench.look(c.source, times?.length ? times : eventTimes(scene), motionAt);
        const n = usage.looks;
        await writeFile(join(dir, `${c.id}.look${n}.png`), look.sheet);
        for (const [i, s] of look.strips.entries()) await writeFile(join(dir, `${c.id}.look${n}.strip${i}.png`), s.image);
        emit('look', { candidate: c.id });
        const spoken = (t: number) => { const b = beatAt(scene.beats, t); return b ? (t > b.speechEnd ? ` (pause after ${b.id})` : ` (${b.id}: "${b.words.filter(w => w.start <= t + 0.6 && w.end >= t - 1.2).map(w => w.text).join(' ')}")`) : ''; };
        return { text: `${c.id} contact sheet (3 columns, left→right, top→bottom) at t = ${look.times.map(t => `${t.toFixed(2)}${spoken(t)}`).join(', ')} s.${look.strips.map(s => `\nMotion strip around ${s.at} s: t = ${s.times.join(', ')}.`).join('')}`,
          images: [pngImage(look.sheet), ...look.strips.map(s => pngImage(s.image))] };
      } },
    { name: 'docs', description: 'Look up the animlib API reference by section number ("14.10") or keyword ("camera.path").',
      parameters: Type.Object({ query: Type.String({ maxLength: 80 }) }),
      async execute({ query }: { query: string }) { return { text: await lookupReference(query) }; } },
    { name: 'dispute', description: 'Record that a planned assertion is impossible or wrong as written (give its index and why). Disputed assertions no longer block submission; the reviewer sees the dispute.',
      parameters: Type.Object({ index: Type.Integer({ minimum: 0 }), reason: Type.String({ minLength: 10, maxLength: 600 }) }),
      async execute({ index, reason }: { index: number; reason: string }) {
        if (!scene.assertions[index]) return { text: `No assertion #${index}.`, error: true };
        if (disputes.length >= 3) return { text: 'At most 3 disputes per scene.', error: true };
        disputes.push({ index, reason }); emit('dispute', { index, reason });
        return { text: `Assertion #${index} disputed. It no longer blocks submission.` };
      } },
    { name: 'submit', description: 'Submit a candidate as the final scene. Accepted only if it compiles without contract warnings and every undisputed assertion passes. Ends the task.',
      parameters: Type.Object({ candidateId: Type.String() }),
      async execute({ candidateId }: { candidateId: string }) {
        const c = pick(candidateId), r = await compileCandidate(c);
        if (!r.ok) return { text: `${c.id} does not compile: ${r.error}`, error: true };
        if (r.warnings.length) return { text: `Rejected: ${r.warnings.join(' ')}`, error: true };
        if (!c.checks) { usage.checks = Math.min(usage.checks, limits.checks - 1); await checkCandidate(c); }
        if (!passing(c, disputed())) return { text: `Rejected — failing assertions:\n${c.checks!.filter(x => x.status !== 'pass' && !disputed().has(x.index)).map(describe).join('\n')}`, error: true };
        accepted = c; emit('submitted', { candidate: c.id });
        return { text: `Accepted ${c.id}.`, terminate: true };
      } },
  ];

  const sceneIndex = plan.scenes.findIndex(s => s.id === scene.id);
  const prompt = [
    `Film: "${plan.title}". Audience: ${plan.audience}. Question: ${plan.question} Answer shown on screen: ${plan.answer}`,
    `Claims (facts the film shows):\n${plan.claims.map(c => `- ${c.id}: ${c.text} (basis: ${c.basis})`).join('\n')}`,
    `Scenes: ${plan.scenes.map((s, i) => `${i + 1}. ${s.id} (${s.kit}, ${s.duration}s): ${s.purpose}`).join(' | ')}`,
    `Implement scene ${sceneIndex + 1} "${scene.id}". Its plan (times in seconds; assertions are indexed from 0):\n${JSON.stringify({ ...scene, beats: undefined }, null, 1)}`,
    scene.beats.length ? `Narration, already recorded (scene seconds; use __narration.at / __narration.word in the source rather than copying numbers):\n${scene.beats.map(b => `[${b.id}] ${b.start.toFixed(2)}–${b.speechEnd.toFixed(2)} s, pause to ${b.end.toFixed(2)} s: "${b.say}"\n    planned picture: ${b.focus ?? ''}`).join('\n')}` : '',
    plan.narration !== 'none' ? `${plan.narration === 'captions' ? 'Captions are burned into' : 'Subtitles are shown over'} the bottom ${Math.round(CAPTION_BAND * 100)}% of the frame: keep every label above that band (the host safeArea check enforces it); the picture itself may extend behind it.` : '',
    input.previous ? `The previous scene "${input.previous.scene.id}" ended in this state: ${input.previous.scene.endState}. Its source, for continuity of ids, colours, layout and camera:\n\`\`\`js\n${input.previous.source}\n\`\`\`` : '',
    input.structures ? `Molecular structures available as assets (use the id as \`asset\`, and chain ids from this list):\n${input.structures}` : '',
    input.repair ? `REPAIR ROUND. A reviewer watched your previous submission and found problems. Start from that source (it is stored as candidate c0 — use edit on "c0" for local fixes, or compile a rewrite) and fix every blocker and major finding without breaking what works:\n${input.repair.findings}` : '',
  ].filter(Boolean).join('\n\n');
  if (input.repair) { const c: Candidate = { id: 'c0', hash: hash(input.repair.source), source: input.repair.source }; candidates.push(c); await writeFile(join(dir, 'c0.js'), c.source); }
  await writeFile(join(dir, 'prompt.md'), prompt);

  const result = await input.llm.run({ system: await systemPrompt(scene.kit), prompt, tools, maxTurns: 18, signal: input.signal,
    onTurn: t => emit('turn', { index: t.index, tools: t.toolCalls, text: t.text.slice(0, 300) }) }).catch(error => {
    emit('author-error', { message: error instanceof Error ? error.message : String(error) });
    return { text: '', turns: [] as TurnInfo[] };
  });
  // Rank all candidates; evaluate unchecked compiled ones so "best" is evidence-based.
  for (const c of candidates) { if (!c.compiled) { const r = await bench.compile(c.source, expected); c.compiled = { ok: r.ok, duration: r.duration, warnings: r.warnings, error: r.error }; } if (c.compiled.ok && !c.checks) c.checks = await bench.check(c.source, scene.assertions); }
  const best = candidates.map((c, i) => ({ c, k: score(c, disputed(), i) })).sort((x, y) => better(y.k, x.k))[0]?.c;
  const out: AuthorResult = { accepted, best, disputes, candidates, turns: result.turns, usage };
  await writeFile(join(dir, 'author.json'), JSON.stringify({ accepted: accepted?.id, best: best?.id, disputes, usage, turns: result.turns, finalText: result.text,
    candidates: candidates.map(c => ({ id: c.id, hash: c.hash, compiled: c.compiled, failing: c.checks?.filter(r => r.status !== 'pass').map(r => r.index) })) }, null, 2));
  return out;
}
