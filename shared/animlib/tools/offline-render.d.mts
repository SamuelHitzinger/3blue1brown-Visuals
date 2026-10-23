import type { AssetRegistry } from '../dist/asset-types.js';
import type { CompileInput, CompiledScene, Frame } from '../dist/types.js';

export interface Gpu { readonly format: string; requestAdapter(): Promise<unknown>; dispose(): void }
export function openGpu(): Promise<Gpu>;

export interface VideoOptions { fps?: number; from?: number; to?: number; crf?: number | string; ffmpeg?: string; onProgress?: (done: number, total: number) => void }
export interface RenderedShot {
  readonly scene: CompiledScene;
  readonly duration: number;
  readonly width: number;
  readonly height: number;
  sample(time: number): Frame;
  /** RGBA pixels. */
  frame(time: number): Promise<Uint8Array>;
  /** PNG bytes. */
  still(time: number): Promise<Buffer>;
  /** PNG contact sheet of `times`, `columns` wide with `cellWidth` px cells. */
  sheet(times: number[], columns?: number, cellWidth?: number): Promise<Buffer>;
  video(path: string, options?: VideoOptions): Promise<{ output: string; frames: number; fps: number; duration: number }>;
}
export interface RenderOptions { width?: number; height?: number; modelAssets?: AssetRegistry; input?: CompileInput; executionLimitMs?: number }
export function renderScene<T>(gpu: Gpu, source: string, options: RenderOptions, use: (shot: RenderedShot) => Promise<T>): Promise<T>;
export function encodeVideo(frame: (time: number) => Promise<Uint8Array>, duration: number, width: number, height: number, out: string, options?: VideoOptions): Promise<{ output: string; frames: number; fps: number; duration: number }>;
export function png(width: number, height: number, rgba: Uint8Array): Buffer;
export function contactSheet(frames: Uint8Array[], width: number, height: number, columns?: number, cellWidth?: number): Buffer;
