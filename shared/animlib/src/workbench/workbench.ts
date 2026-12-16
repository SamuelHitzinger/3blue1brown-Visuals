/**
 * Deterministic scene services shared by the author tools, the critic and the renderer:
 * compile (diagnostics, duration, element ids), check (plan assertions on the production sampler),
 * look (event-aligned contact sheet, motion strip) and render (MP4).
 */
import { createHash } from 'node:crypto';
import { SceneCompileError, getScreenBounds, withOfflineScene } from '../core.js';
import type { AssetRegistry } from '../core.js';

import { DEFAULT_LEGIBLE_MIN_HEIGHT, evaluateAssertions, labelGlyphHeight } from '../verify/assertions.js';
import type { Assertion, AssertionResult } from '../verify/assertions.js';
/** The slice of the native renderer (tools/offline-render.mjs: WebGPU via Dawn, ffmpeg) the workbench uses. */
interface Gpu { readonly format: string; dispose(): void }
interface Shot {
  readonly duration: number; readonly width: number; readonly height: number;
  still(time: number): Promise<Buffer>;
  sheet(times: number[], columns?: number, cellWidth?: number): Promise<Buffer>;
  video(path: string, options?: { fps?: number; ffmpeg?: string; onProgress?: (done: number, total: number) => void }): Promise<{ output: string; frames: number; fps: number; duration: number }>;
}
interface OfflineRenderer {
  openGpu(): Promise<Gpu>;
  renderScene<T>(gpu: Gpu, source: string, options: { width?: number; height?: number; modelAssets?: AssetRegistry; input?: Record<string, unknown> }, use: (shot: Shot) => Promise<T>): Promise<T>;
}
/** Loaded only when a frame or video is requested, so compile and check never need a GPU or ffmpeg. */
const OFFLINE_RENDERER = '../../tools/offline-render.mjs';
const offline = () => import(OFFLINE_RENDERER) as Promise<OfflineRenderer>;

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

/** One element on screen: box [left, top, right, bottom] and size as fractions of the frame; occlusion unmeasured. */
export interface LayoutEntry { id: string; kind: string; opacity: number; box: [number, number, number, number]; region: string; onScreen: number | null; size: number; extent?: 'unbounded' }
/** Structured compile failure: what the compiler reported, where, and its hint. */
export interface CompileDiagnostic { code: string; severity: string; message: string; line?: number; column?: number; hint?: string }
/**
 * `ids` are the element ids seen at sampled times (every `idSampling.step` s plus the end), not an exhaustive
 * inventory: an element that exists only between samples can be missed.
 */
export interface CompileReport { ok: boolean; duration?: number; ids?: string[]; /** The scene's declared look preset ('custom' for look options, absent when none is declared). */ look?: string; idSampling?: { step: number; samples: number }; marks?: Record<string, number>; error?: string; diagnostic?: CompileDiagnostic; warnings: string[] }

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
  readonly sceneInput: Record<string, unknown>;
  /** `input`: the scene's compile input (seed, control values); every operation evaluates the same input. */
  constructor(modelAssets: AssetRegistry | undefined, viewport = { width: 1280, height: 720 }, input: Record<string, unknown> = {}) { this.modelAssets = modelAssets; this.viewport = viewport; this.sceneInput = input; }

  private input() { return this.sceneInput; }

  /** Compiles once per source; lists every element id that exists at some sampled time. */
  async compile(source: string, expected?: { ids?: string[]; duration?: number }): Promise<CompileReport> {
    const key = hash(source) + JSON.stringify(expected ?? {});
    const cached = this.compiled.get(key); if (cached) return cached;
    let report: CompileReport;
    try {
      report = await withOfflineScene(source, this.input(), sampler => {
        const duration = sampler.scene.duration, ids = new Set<string>(), escaped = new Set<string>(), step = Math.max(0.25, duration / 80);
        // Plain text renders backslashes literally: a TeX escape there ("0.37\\%", "\\theta") shows on screen as typed.
        const note = (e: { id: string; geometry: { kind: string; text?: string } }) => { ids.add(e.id); if (e.geometry.kind === 'text' && /\\[A-Za-z%$#&_{}^]/.test(e.geometry.text ?? '')) escaped.add(e.id); };
        let samples = 0;
        for (let t = 0; t <= duration + 1e-9; t += step, samples++) for (const e of sampler.sample(t).elements) note(e);
        for (const e of sampler.sample(duration).elements) note(e);
        samples++;
        const warnings: string[] = [];
        if (escaped.size) warnings.push(`Plain-text labels show TeX escapes literally: ${[...escaped].sort().join(', ')}. Write the character itself (%, °, ×, θ) or use s.latex for math.`);
        if (expected?.ids) { const missing = expected.ids.filter(id => !ids.has(id)); if (missing.length) warnings.push(`Planned entities missing (create them with exactly these ids): ${missing.join(', ')}.`); }
        if (expected?.duration !== undefined && Math.abs(duration - expected.duration) > Math.max(0.5, expected.duration * 0.05)) warnings.push(`Duration is ${duration.toFixed(2)} s; the plan says ${expected.duration} s (end with s.wait to fill time, or shorten).`);
        const look = sampler.scene.options.look, declared = look === undefined ? undefined : typeof look === 'string' ? look : 'custom';
        return { ok: true, duration, ids: [...ids].sort(), ...(declared ? { look: declared } : {}), idSampling: { step, samples }, marks: sampler.scene.marks ?? {}, warnings };
      }, { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
    } catch (error) {
      const d = error instanceof SceneCompileError ? error.diagnostic : undefined;
      report = { ok: false, error: diagnostic(error), ...(d ? { diagnostic: { code: d.code, severity: d.severity, message: d.message, ...(d.line !== undefined ? { line: d.line } : {}), ...(d.column !== undefined ? { column: d.column } : {}), ...(d.hint ? { hint: d.hint } : {}) } } : {}), warnings: [] };
    }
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
        // Legibility: visible text / LaTeX whose projected glyph (em) height is under DEFAULT_LEGIBLE_MIN_HEIGHT of the frame.
        const small: string[] = [];
        for (const e of frame.elements) {
          if ((e.geometry.kind !== 'text' && e.geometry.kind !== 'latex') || e.opacity < 0.5) continue;
          const h = labelGlyphHeight(frame, e.id, { width, height });
          if (h !== undefined && h < DEFAULT_LEGIBLE_MIN_HEIGHT) small.push(e.id);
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

  private device() { return this.gpu ??= offline().then(m => m.openGpu()); }

  /** Contact sheet at `times` (default 3 columns of 480 px cells), and an optional motion strip of 6 frames at 1/6 s around `stripAt`. */
  async look(source: string, times: number[], stripAt?: number[], layout: { columns: number; cellWidth: number } = { columns: 3, cellWidth: 480 }): Promise<{ sheet: Buffer; times: number[]; strips: { at: number; times: number[]; image: Buffer }[] }> {
    // Rendered at the configured viewport (the cells are downscaled), so sheets, stills and layout readouts all
    // describe the same screen-space geometry — screen-space text is sized in pixels.
    return (await offline()).renderScene(await this.device(), source, { width: this.viewport.width, height: this.viewport.height, modelAssets: this.modelAssets, input: this.input() }, async shot => {
      const clamp = (t: number) => Math.max(0, Math.min(shot.duration, t));
      const ts = [...new Set(times.map(t => Math.round(clamp(t) * 100) / 100))].sort((a, b) => a - b).slice(0, 12);
      const sheet = await shot.sheet(ts, layout.columns, layout.cellWidth);
      const strips = [];
      for (const at of (stripAt ?? []).slice(0, 3)) {
        const st = Array.from({ length: 6 }, (_, i) => Math.round(clamp(at - 0.5 + i / 6) * 1000) / 1000);
        strips.push({ at, times: st, image: await shot.sheet(st, 6, 320) });
      }
      return { sheet, times: ts, strips };
    });
  }

  /**
   * What is where on screen at each time: each visible element's on-screen box (the part inside the frame, as
   * fractions of it), the named 3×3 region of that box's centre (`top-left` … `bottom-right`), the fraction of the
   * element inside the frame, its visible size and opacity — largest visible first, at most `max`; elements with
   * nothing inside the frame are listed in `offscreen`. `extent: 'unbounded'` marks projections far larger than the
   * frame (camera inside a crowd, parked instances), whose inside-fraction is not meaningful. Occlusion is not measured.
   */
  async layout(source: string, times: number[], max = 40): Promise<{ time: number; elements: LayoutEntry[]; offscreen: string[]; truncated: number }[]> {
    return withOfflineScene(source, this.input(), sampler => {
      const { width, height } = this.viewport, r = (v: number) => Math.round(v * 1000) / 1000;
      const cols = ['left', 'center', 'right'], rows = ['top', 'middle', 'bottom'];
      return times.map(requested => {
        const time = Math.max(0, Math.min(sampler.scene.duration, requested)), frame = sampler.sample(time), out: LayoutEntry[] = [], offscreen: string[] = [];
        for (const e of frame.elements) {
          if (e.opacity <= 0.05 || e.geometry.kind === 'group') continue;
          let full, clipped;
          try { full = getScreenBounds(frame, e.id, { width, height, clip: false, assetGeometry: sampler.assetGeometry }); clipped = getScreenBounds(frame, e.id, { width, height, clip: true, assetGeometry: sampler.assetGeometry }); } catch { continue; }
          if (!full || !(full.right > full.left)) continue;
          const area = (b?: { left: number; right: number; top: number; bottom: number }) => b ? Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top) : 0;
          const frameArea = width * height, visible = area(clipped);
          if (!clipped || visible <= 0) { offscreen.push(e.id); continue; }
          const unbounded = area(full) > 50 * frameArea, cx = (clipped.left + clipped.right) / 2 / width, cy = (clipped.top + clipped.bottom) / 2 / height;
          const c = cols[Math.max(0, Math.min(2, Math.floor(cx * 3)))], w = rows[Math.max(0, Math.min(2, Math.floor(cy * 3)))];
          const region = w === 'middle' ? (c === 'center' ? 'center' : c) : c === 'center' ? w : `${w}-${c}`;
          out.push({ id: e.id, kind: e.geometry.kind, opacity: r(e.opacity), box: [r(clipped.left / width), r(clipped.top / height), r(clipped.right / width), r(clipped.bottom / height)], region,
            onScreen: unbounded ? null : r(visible / area(full)), size: r(visible / frameArea), ...(unbounded ? { extent: 'unbounded' as const } : {}) });
        }
        out.sort((a, b) => b.size - a.size);
        return { time, elements: out.slice(0, max), offscreen, truncated: Math.max(0, out.length - max) };
      });
    }, { modelAssets: this.modelAssets, executionLimitMs: 10_000 });
  }

  /** Full-size PNG stills at `times` (clamped to the scene; the actual times are returned). */
  async stills(source: string, times: number[], size?: { width: number; height: number }): Promise<{ requested: number; time: number; png: Buffer; width: number; height: number }[]> {
    return (await offline()).renderScene(await this.device(), source, { width: size?.width ?? this.viewport.width, height: size?.height ?? this.viewport.height, modelAssets: this.modelAssets, input: this.input() }, async shot => {
      const out = [];
      for (const requested of times) { const time = Math.max(0, Math.min(shot.duration, requested)); out.push({ requested, time, png: await shot.still(time), width: shot.width, height: shot.height }); }
      return out;
    });
  }

  async render(source: string, out: string, options: { width: number; height: number; fps: number; ffmpeg?: string; onProgress?: (done: number, total: number) => void }) {
    return (await offline()).renderScene(await this.device(), source, { width: options.width, height: options.height, modelAssets: this.modelAssets, input: this.input() },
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
