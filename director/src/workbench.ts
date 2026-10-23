/**
 * Deterministic scene services shared by the author tools, the critic and the renderer:
 * compile (diagnostics, duration, element ids), check (plan assertions on the production sampler),
 * look (event-aligned contact sheet, motion strip) and render (MP4).
 */
import { createHash } from 'node:crypto';
import { SceneCompileError, withOfflineScene } from 'animlib/core';
import type { AssetRegistry } from 'animlib/core';
import { openGpu, renderScene } from 'animlib/offline';
import type { Gpu } from 'animlib/offline';
import { evaluateAssertions } from './assertions.ts';
import type { Assertion, AssertionResult } from './assertions.ts';

export interface CompileReport { ok: boolean; duration?: number; ids?: string[]; error?: string; warnings: string[] }

export function diagnostic(error: unknown): string {
  if (error instanceof SceneCompileError) {
    const d = error.diagnostic;
    return `${d.code}${d.line !== undefined ? ` at line ${d.line}${d.column !== undefined ? `:${d.column}` : ''}` : ''}: ${d.message}${d.hint ? `\nHint: ${d.hint}` : ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export const hash = (source: string) => createHash('sha256').update(source).digest('hex').slice(0, 12);

export class Workbench {
  private gpu?: Promise<Gpu>;
  private compiled = new Map<string, CompileReport>();
  readonly modelAssets: AssetRegistry | undefined;
  readonly viewport: { width: number; height: number };
  constructor(modelAssets: AssetRegistry | undefined, viewport = { width: 1280, height: 720 }) { this.modelAssets = modelAssets; this.viewport = viewport; }

  private input() { return {}; }

  /** Compiles once per source; lists every element id that exists at some sampled time. */
  async compile(source: string, expected?: { ids?: string[]; duration?: number }): Promise<CompileReport> {
    const key = hash(source) + JSON.stringify(expected ?? {});
    const cached = this.compiled.get(key); if (cached) return cached;
    let report: CompileReport;
    try {
      report = await withOfflineScene(source, this.input(), sampler => {
        const duration = sampler.scene.duration, ids = new Set<string>();
        for (let t = 0; t <= duration + 1e-9; t += Math.max(0.25, duration / 80)) for (const e of sampler.sample(t).elements) ids.add(e.id);
        for (const e of sampler.sample(duration).elements) ids.add(e.id);
        const warnings: string[] = [];
        if (expected?.ids) { const missing = expected.ids.filter(id => !ids.has(id)); if (missing.length) warnings.push(`Planned entities missing (create them with exactly these ids): ${missing.join(', ')}.`); }
        if (expected?.duration !== undefined && Math.abs(duration - expected.duration) > Math.max(0.5, expected.duration * 0.05)) warnings.push(`Duration is ${duration.toFixed(2)} s; the plan says ${expected.duration} s (end with s.wait to fill time, or shorten).`);
        return { ok: true, duration, ids: [...ids].sort(), warnings };
      }, { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
    } catch (error) { report = { ok: false, error: diagnostic(error), warnings: [] }; }
    if (this.compiled.size > 64) this.compiled.delete(this.compiled.keys().next().value!);
    this.compiled.set(key, report);
    return report;
  }

  async check(source: string, assertions: Assertion[]): Promise<AssertionResult[]> {
    return withOfflineScene(source, this.input(), sampler =>
      evaluateAssertions(assertions, { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry }, this.viewport),
    { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
  }

  private device() { return this.gpu ??= openGpu(); }

  /** Contact sheet at `times` (3 columns), and an optional motion strip of 6 frames at 1/6 s around `stripAt`. */
  async look(source: string, times: number[], stripAt?: number[]): Promise<{ sheet: Buffer; times: number[]; strips: { at: number; times: number[]; image: Buffer }[] }> {
    return renderScene(await this.device(), source, { width: 960, height: 540, modelAssets: this.modelAssets }, async shot => {
      const clamp = (t: number) => Math.max(0, Math.min(shot.duration, t));
      const ts = [...new Set(times.map(t => Math.round(clamp(t) * 100) / 100))].sort((a, b) => a - b).slice(0, 12);
      const sheet = await shot.sheet(ts, 3, 480);
      const strips = [];
      for (const at of (stripAt ?? []).slice(0, 2)) {
        const st = Array.from({ length: 6 }, (_, i) => Math.round(clamp(at - 0.5 + i / 6) * 1000) / 1000);
        strips.push({ at, times: st, image: await shot.sheet(st, 6, 320) });
      }
      return { sheet, times: ts, strips };
    });
  }

  async render(source: string, out: string, options: { width: number; height: number; fps: number; ffmpeg?: string; onProgress?: (done: number, total: number) => void }) {
    return renderScene(await this.device(), source, { width: options.width, height: options.height, modelAssets: this.modelAssets },
      shot => shot.video(out, { fps: options.fps, ffmpeg: options.ffmpeg, onProgress: options.onProgress }));
  }

  async dispose() { (await this.gpu)?.dispose(); }
}

/** Event-aligned sample times for a scene plan: starts, middles and ends of events, shot cuts, start and end. */
export function eventTimes(scene: { duration: number; events: { start: number; end: number }[]; shots: { start: number }[] }, max = 12): number[] {
  const raw = [0.3, scene.duration - 0.05, ...scene.shots.map(s => s.start + 0.3), ...scene.events.flatMap(e => [e.start + 0.2, (e.start + e.end) / 2, e.end - 0.1])]
    .map(t => Math.max(0, Math.min(scene.duration, t))).sort((a, b) => a - b);
  const out: number[] = [];
  for (const t of raw) if (!out.length || t - out[out.length - 1] >= 0.4) out.push(t);
  while (out.length > max) { // drop the point whose neighbours are closest together
    let best = 1, gap = Infinity;
    for (let i = 1; i < out.length - 1; i++) { const g = out[i + 1] - out[i - 1]; if (g < gap) { gap = g; best = i; } }
    out.splice(best, 1);
  }
  return out;
}
