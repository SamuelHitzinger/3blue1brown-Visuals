/** Exemplars are shown to authors as working scenes: they must pass the host's label checks at 1080p themselves. */
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { Workbench } from '../src/workbench.ts';
import type { Assertion } from '../src/assertions.ts';

const dir = new URL('../exemplars/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.js') && !f.startsWith('molecular-'));

describe('exemplars pass the host checks at delivery size', () => {
  const bench = new Workbench(undefined, { width: 1920, height: 1080 });
  for (const file of files) it(file, async () => {
    const source = await readFile(new URL(file, dir), 'utf8');
    const compiled = await bench.compile(source);
    expect(compiled.ok, compiled.error).toBe(true);
    expect(compiled.look).toBe('schematic');
    const whole: [number, number] = [0, compiled.duration!];
    const checks: Assertion[] = [{ kind: 'legible', during: whole }, { kind: 'textClear', during: whole }, { kind: 'safeArea', during: whole }, { kind: 'noOverprint', during: whole }];
    const results = await bench.check(source, checks);
    expect(results.filter(r => r.status !== 'pass').map(r => `${r.kind}: ${r.detail}`)).toEqual([]);
  }, 60_000);
});
