import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileSource, evaluateScene } from '../src/core.js';
import type { CompiledScene, Frame, ModelMetadata } from '../src/types.js';
import { createAssetRegistry } from '../src/asset-registry.js';
import { encodeAATM } from './atoms-fixture.js';

// The reference must not drift from the engine:
// - every complete example (`export default scene(`) compiles; it is a `js scene`
//   fence unless marked `<!-- example: continues -->` (compiled after the previous
//   example's final frame) or `<!-- example: skip -->` (keep rare);
// - every `js` fragment compiles inside a 3D scene builder, with free identifiers
//   (such as `dot` or `label`) declared as stand-in circles.
const reference = readFileSync(new URL('../docs/reference.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

type Example = { name: string; source: string; info: string; marker?: 'continues' | 'skip'; complete: boolean };

function fences(): Example[] {
  const lines = reference.split('\n'), found: Example[] = [];
  let heading = 'reference', marker: Example['marker'];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (open) {
      const body: string[] = [];
      let j = i + 1;
      for (; j < lines.length; j++) {
        const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(lines[j]);
        if (close && close[1][0] === open[1][0] && close[1].length >= open[1].length) break;
        body.push(lines[j]);
      }
      if (j >= lines.length) throw new Error(`Unclosed fence after line ${i + 1}`);
      const source = body.join('\n'), info = open[2].trim();
      const complete = source.includes('export default scene(');
      if (complete || info === 'js') found.push({ name: `line ${i + 1} (${heading})`, source, info, marker, complete });
      marker = undefined;
      i = j;
      continue;
    }
    const hint = /^<!--\s*example:\s*(continues|skip)\s*-->$/.exec(line.trim());
    if (hint) marker = hint[1] as Example['marker'];
    else if (line.trim()) {
      marker = undefined;
      const title = /^#{1,6}\s+(.+)$/.exec(line);
      if (title) heading = title[1].trim();
    }
  }
  return found;
}

const all = fences();
const complete = all.filter(example => example.complete);
const fragments = all.filter(example => !example.complete && example.marker !== 'skip');

// Stand-in GLB inventory for the documented `published-model-id` with a `Panel` part.
const box = { min: [-1, -1, -1] as [number, number, number], max: [1, 1, 1] as [number, number, number] };
const models: Record<string, ModelMetadata> = { 'published-model-id': { version: 1, bounds: box, triangles: 24, materials: [],
  parts: [{ id: 'node-0', name: 'Body', position: [0, 0, 0], primitives: [0] },
    { id: 'node-1', name: 'Panel', parent: 'node-0', position: [0, 0, 0], primitives: [1] }],
  primitives: [{ bounds: box, triangles: 12 }, { bounds: box, triangles: 12 }] } };

// Stand-in atoms asset for the documented `example-protein` (a small globular chain A).
const atoms = createAssetRegistry([{ id: 'example-protein', kind: 'atoms', version: 1, bytes: encodeAATM(Array.from({ length: 240 }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / 240, r = 18 * Math.cbrt((i % 7 + 1) / 7), a = i * 2.39996;
  return { position: [r * Math.sqrt(1 - z * z) * Math.cos(a), r * z, r * Math.sqrt(1 - z * z) * Math.sin(a)] as [number, number, number], element: i % 3 };
})) }]);
async function compile(name: string, source: string, previous?: Frame): Promise<CompiledScene> {
  try {
    const assetCatalog = (await atoms).catalog;
    return await compileSource(source, previous ? { previous, models, assetCatalog } : { models, assetCatalog });
  } catch (error) {
    throw new Error(`${name} failed to compile: ${(error as Error).message}`);
  }
}

describe('reference examples', () => {
  it('labels complete examples consistently and keeps skips rare', () => {
    expect(complete.length).toBeGreaterThan(10);
    expect(fragments.length).toBeGreaterThan(10);
    for (const example of complete) {
      if (example.marker) expect(example.info, example.name).toBe('js');
      else expect(example.info, `${example.name} must be a \`js scene\` fence or carry an example marker`).toBe('js scene');
    }
    for (const example of all.filter(e => !e.complete)) expect(example.marker, example.name).not.toBe('continues');
    expect(complete[0].marker).toBeUndefined();
    expect(all.filter(example => example.marker === 'skip').length).toBeLessThanOrEqual(2);
  });

  it('compiles every complete example, chaining handoff examples', async () => {
    let previous: Frame | undefined;
    for (const example of complete) {
      if (example.marker === 'skip') continue;
      if (example.marker === 'continues') expect(previous, `${example.name} has no preceding example`).toBeDefined();
      const compiled = await compile(example.name, example.source, example.marker === 'continues' ? previous : undefined);
      expect(compiled.duration, example.name).toBeGreaterThan(0);
      const frame = evaluateScene(compiled, compiled.duration);
      expect(frame.elements.length, example.name).toBeGreaterThan(0);
      previous = frame;
    }
  }, 120_000);

  it.each(fragments.map(example => [example.name, example] as const))('fragment %s compiles in a builder', async (_name, example) => {
    const stubs: string[] = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      const source = `export default scene({ mode: '3d' }, s => {\n${stubs.join('\n')}\n${example.source}\ns.wait(1);\n});`;
      try {
        await compileSource(source, { models });
        return;
      } catch (error) {
        const message = (error as Error).message;
        const missing = /'?([A-Za-z_$][\w$]*)'? is not defined/.exec(message)?.[1];
        if (!missing || stubs.some(stub => stub.startsWith(`const ${missing} `))) throw new Error(`${example.name}: ${message}`);
        stubs.push(`const ${missing} = s.circle('stub-${missing}', { radius: 0.2 });`);
      }
    }
    throw new Error(`${example.name}: too many undefined identifiers`);
  }, 20_000);
});
