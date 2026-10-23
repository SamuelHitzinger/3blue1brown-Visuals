/**
 * Phase 0 spike: prove the real model path — gpt-6-astra on the openai-codex Pi login — completes a
 * tool → image → revision loop. The model writes a tiny animlib scene, previews rendered frames (images
 * returned in the tool result), must change something it sees, and submits.
 *   node director/spikes/phase0.ts [outDir]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Type } from 'typebox';
import { openGpu, renderScene } from 'animlib/offline';
import { PiLlm, pngImage } from '../src/llm.ts';

const out = resolve(process.argv[2] ?? 'director/spikes/out/phase0');
await mkdir(out, { recursive: true });
const gpu = await openGpu();
const llm = new PiLlm();
let previews = 0, submitted: string | undefined;
const log: unknown[] = [];

const system = `You write animlib scenes: one JavaScript module, exactly \`export default scene(options, s => { ... })\`.
API subset: s.circle(id, {position:[x,y], radius, fill}), s.rectangle(id, {position, width, height, fill}),
s.text(id, {text, position, fontSize}), handle.moveTo([x,y]), handle.fadeIn(), handle.animate({fill}),
s.play(action | [actions], {duration, ease?: 'linear'|'smooth'|'in'|'out'}), s.wait(seconds). Colors: Color.RED, Color.BLUE, Color.YELLOW, Color.GREEN, Color.WHITE.
The visible 2D area is about x ∈ [-7, 7], y ∈ [-4, 4].`;
const prompt = `Make a 3-second scene: a ground line near the bottom, a red ball that falls onto it and bounces twice
with decreasing height, and a white label "bounce" above the ball's resting place. First call preview with your
source and 3–4 times. Look at the images. In your reply text, state one concrete thing you saw in the frames
(position, size, overlap, color) and change something based on it; preview again; then call submit.`;

const result = await llm.run({
  system, prompt, maxTurns: 10,
  onTurn: t => { console.log(`turn ${t.index}: tools=${t.toolCalls.join(',') || '-'} in=${t.inputTokens} out=${t.outputTokens}`); if (t.text) console.log(`  text: ${t.text.slice(0, 400)}`); },
  tools: [
    {
      name: 'preview', description: 'Compile the scene and render frames at the given times (seconds). Returns PNG images, or compile errors.',
      parameters: Type.Object({ source: Type.String({ maxLength: 20000 }), times: Type.Array(Type.Number({ minimum: 0 }), { minItems: 1, maxItems: 4 }) }),
      async execute({ source, times }: { source: string; times: number[] }) {
        const n = ++previews;
        await writeFile(join(out, `preview-${n}.js`), source);
        try {
          return await renderScene(gpu, source, { width: 640, height: 360 }, async shot => {
            const images = [];
            for (const t of times) { const bytes = await shot.still(Math.min(t, shot.duration)); await writeFile(join(out, `preview-${n}-${t}.png`), bytes); images.push(pngImage(bytes)); }
            log.push({ preview: n, times, duration: shot.duration });
            return { text: `Rendered ${times.length} frames at 640×360; scene duration ${shot.duration}s. Images follow in time order: ${times.join(', ')}.`, images };
          });
        } catch (error) { return { text: `Compile/render error: ${error instanceof Error ? error.message : String(error)}`, error: true }; }
      },
    },
    {
      name: 'submit', description: 'Submit the final scene source. Ends the task.',
      parameters: Type.Object({ source: Type.String({ maxLength: 20000 }) }),
      async execute({ source }: { source: string }) {
        try { await renderScene(gpu, source, { width: 64, height: 36 }, async () => {}); }
        catch (error) { return { text: `Rejected: ${error instanceof Error ? error.message : String(error)}`, error: true }; }
        submitted = source; await writeFile(join(out, 'final.js'), source);
        return { text: 'Accepted.', terminate: true };
      },
    },
  ],
});
gpu.dispose();
const report = { model: llm.label, previews, submitted: Boolean(submitted), terminatedBy: result.terminatedBy, turns: result.turns.map(t => ({ tools: t.toolCalls, in: t.inputTokens, out: t.outputTokens, text: t.text.slice(0, 600) })) };
await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ model: report.model, previews, submitted: report.submitted, terminatedBy: result.terminatedBy }));
process.exit(0);
