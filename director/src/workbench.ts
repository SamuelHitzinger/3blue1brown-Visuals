/**
 * Deterministic scene services shared by the author tools, the critic and the renderer:
 * compile (diagnostics, duration, element ids), check (plan assertions on the production sampler),
 * look (event-aligned contact sheet, motion strip) and render (MP4).
 */
import { createHash } from 'node:crypto';
import { SceneCompileError, getScreenBounds, withOfflineScene } from 'animlib/core';
import type { AssetRegistry } from 'animlib/core';
import { openGpu, renderScene } from 'animlib/offline';
import type { Gpu } from 'animlib/offline';
import { evaluateAssertions } from './assertions.ts';
import type { Assertion, AssertionResult } from './assertions.ts';

export interface CompositionSample { time: number; span: [number, number]; offset: [number, number]; offscreen: string[]; edge: string[]; small: string[] }
/** One line per sample, plus a verdict hint for prompts. */
export function compositionText(samples: CompositionSample[]): string {
  const lines = samples.map(c => `t=${c.time.toFixed(2)}s: subjects span ${Math.round(c.span[0] * 100)}% × ${Math.round(c.span[1] * 100)}% of the frame, centre offset (${c.offset[0]}, ${c.offset[1]})${c.offscreen.length ? `; mostly off-screen: ${c.offscreen.join(', ')}` : ''}${c.edge.length ? `; at the edge: ${c.edge.join(', ')}` : ''}${c.small.length ? `; text too small to read at delivery size: ${c.small.join(', ')}` : ''}`);
  const small = samples.filter(c => c.span[0] * c.span[1] < 0.35).length, off = samples.filter(c => Math.abs(c.offset[0]) > 0.15 || Math.abs(c.offset[1]) > 0.15).length;
  const hints = [small ? `${small}/${samples.length} samples: subjects cover under 35% of the frame area (consider framing closer or using the free space)` : '', off ? `${off}/${samples.length} samples: subjects off-centre by more than 15% (consider re-centring)` : ''].filter(Boolean);
  return `${lines.join('\n')}${hints.length ? `\nHints: ${hints.join('; ')}.` : ''}`;
}

export interface ContinuitySample { id: string; jump: number; sizeRatio: number; fillChanged: boolean }
export function continuityText(samples: ContinuitySample[], transition: 'fade' | 'cut'): string {
  if (!samples.length) return 'No element ids are shared with the previous scene.';
  const lines = samples.map(c => `${c.id}: screen jump ${Math.round(c.jump * 100)}% of the frame, size ×${c.sizeRatio}${c.fillChanged ? ', colour changed' : ''}`);
  const abrupt = samples.filter(c => c.jump > 0.15 || c.sizeRatio > 1.6 || c.sizeRatio < 0.6 || c.fillChanged);
  return `${lines.join('\n')}${abrupt.length && transition === 'cut' ? `\nNote: a cut with ${abrupt.map(c => c.id).join(', ')} changing this much is a match-cut only if intended (new framing of the same state); otherwise keep position, size and colour.` : ''}`;
}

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
      evaluateAssertions(assertions, { sample: t => sampler.sample(t), duration: sampler.scene.duration, assetGeometry: sampler.assetGeometry, scene: sampler.scene }, this.viewport),
    { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
  }

  /**
   * Advisory composition measurements at the given times: the screen box spanned by the planned entities
   * (fractions of the frame), how far its centre sits from the frame centre, and which entities are mostly
   * off-screen or crowding an edge. Geometry is measured, not judged by a model.
   */
  async composition(source: string, ids: string[], times: number[]): Promise<CompositionSample[]> {
    return withOfflineScene(source, this.input(), sampler => {
      const { width, height } = this.viewport;
      return times.map(time => {
        const frame = sampler.sample(time), present = new Set(frame.elements.filter(e => e.opacity > 0.05).map(e => e.id));
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        const offscreen: string[] = [], edge: string[] = [];
        for (const id of ids) {
          if (!present.has(id)) continue;
          let full, clipped;
          try { full = getScreenBounds(frame, id, { width, height, clip: false, assetGeometry: sampler.assetGeometry }); clipped = getScreenBounds(frame, id, { width, height, clip: true, assetGeometry: sampler.assetGeometry }); } catch { continue; }
          if (!full) continue;
          const area = (b?: { left: number; right: number; top: number; bottom: number }) => b ? Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top) : 0;
          if (area(full) > 0 && area(clipped) / area(full) < 0.5) offscreen.push(id);
          else if (clipped && (clipped.left < width * 0.02 || clipped.right > width * 0.98 || clipped.top < height * 0.02 || clipped.bottom > height * 0.98) && area(full) < width * height * 0.5) edge.push(id);
          if (clipped) { left = Math.min(left, clipped.left); top = Math.min(top, clipped.top); right = Math.max(right, clipped.right); bottom = Math.max(bottom, clipped.bottom); }
        }
        // Legibility: visible text / LaTeX whose on-screen height is under ~2.2% of the frame (≈ 16 px at 720p).
        const small: string[] = [];
        for (const e of frame.elements) {
          if ((e.geometry.kind !== 'text' && e.geometry.kind !== 'latex') || e.opacity < 0.5) continue;
          try { const b = getScreenBounds(frame, e.id, { width, height, clip: true, assetGeometry: sampler.assetGeometry }); if (b && b.bottom > b.top && b.bottom - b.top < height * 0.022) small.push(e.id); } catch { /* no bounds */ }
        }
        if (!(right > left)) return { time, span: [0, 0] as [number, number], offset: [0, 0] as [number, number], offscreen, edge, small };
        const r = (v: number) => Math.round(v * 100) / 100;
        return { time, span: [r((right - left) / width), r((bottom - top) / height)] as [number, number],
          offset: [r(((left + right) / 2 - width / 2) / width), r(((top + bottom) / 2 - height / 2) / height)] as [number, number], offscreen, edge, small };
      });
    }, { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
  }

  /**
   * Continuity across a scene boundary (advisory): for every element id present at the end of `previous` and the
   * start of `next`, the screen-centre jump and size ratio (frame fractions) and whether its fill changed.
   */
  async continuity(previous: string, next: string): Promise<ContinuitySample[]> {
    const { width, height } = this.viewport;
    const snapshot = (source: string, end: boolean) => withOfflineScene(source, this.input(), sampler => {
      const frame = sampler.sample(end ? sampler.scene.duration : 0), out = new Map<string, { cx: number; cy: number; size: number; fill: string }>();
      for (const e of frame.elements) {
        if (e.opacity < 0.05 || e.id.includes('/') || e.id.startsWith('crowd-')) continue;
        try {
          const b = getScreenBounds(frame, e.id, { width, height, clip: false, assetGeometry: sampler.assetGeometry });
          if (b) out.set(e.id, { cx: (b.left + b.right) / 2 / width, cy: (b.top + b.bottom) / 2 / height, size: Math.max(b.right - b.left, b.bottom - b.top) / width, fill: JSON.stringify(e.fill) });
        } catch { /* elements without screen bounds are skipped */ }
      }
      return out;
    }, { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
    const [a, b] = [await snapshot(previous, true), await snapshot(next, false)];
    const r = (v: number) => Math.round(v * 100) / 100;
    return [...a].filter(([id]) => b.has(id)).map(([id, x]) => { const y = b.get(id)!;
      return { id, jump: r(Math.hypot(y.cx - x.cx, y.cy - x.cy)), sizeRatio: r(x.size > 0 ? y.size / x.size : 1), fillChanged: x.fill !== y.fill }; });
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
