import { createHash } from 'node:crypto';
import type { Frame } from 'animlib/core';

export const PREVIOUS_GEOMETRY_RANGE_LIMIT = 2048;
export interface GeometryReference {
  kind: 'previous-geometry-reference';
  /** Scoped to the complete evaluated frame, including non-geometry state. */
  ref: string;
  /** Hash of the exact referenced array. */
  sha256: string;
  /** JSON pointer identifying the original field in previousFrame. */
  path: string;
  length: number;
}
export interface ReadPreviousGeometryInput { ref: string; sha256: string; start: number; count: number }
export interface PreviousGeometryRange extends ReadPreviousGeometryInput { total: number; data: unknown[] }
export type ReadPreviousGeometry = (input: ReadPreviousGeometryInput, signal: AbortSignal) => Promise<unknown>;
type PromptValue<T> = T extends readonly unknown[] ? { [K in keyof T]: PromptValue<T[K]> }
  : T extends object ? { [K in keyof T]: K extends 'vertices' | 'triangles' ? T[K] | GeometryReference : PromptValue<T[K]> } : T;
export type PromptFrame = PromptValue<Frame>;
export interface InheritedSceneContext {
  previousFrame: PromptFrame | undefined;
  previousSource: { source: string; sha256: string; authority: string } | undefined;
  readPreviousGeometry?: (input: ReadPreviousGeometryInput, signal: AbortSignal) => Promise<PreviousGeometryRange>;
}
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const pointerKey = (key: string) => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** Prompt representation only. The compiled handoff keeps the original evaluated frame. */
export function inheritedSceneContext(previousFrame?: Frame, previousSource?: string): InheritedSceneContext {
  if (!previousFrame) return { previousFrame: undefined, previousSource: undefined };
  const snapshot = structuredClone(previousFrame);
  const frameHash = sha256(JSON.stringify(snapshot));
  const arrays = new Map<string, { sha256: string; data: unknown[] }>();
  const compact = (value: unknown, path: string): unknown => {
    if (Array.isArray(value)) return value.map((item, index) => compact(item, `${path}/${index}`));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, child]) => {
      const childPath = `${path}/${pointerKey(key)}`;
      if ((key === 'vertices' || key === 'triangles') && Array.isArray(child)) {
        const ref = `previous-geometry:${frameHash}:${childPath}`;
        const hash = sha256(JSON.stringify(child));
        arrays.set(ref, { sha256: hash, data: child });
        const descriptor: GeometryReference = { kind: 'previous-geometry-reference', ref, sha256: hash, path: childPath, length: child.length };
        return [key, descriptor];
      }
      return [key, compact(child, childPath)];
    }));
  };
  const promptFrame = compact(snapshot, '') as PromptFrame;
  return {
    previousFrame: promptFrame,
    previousSource: previousSource === undefined ? undefined : {
      source: previousSource, sha256: sha256(previousSource),
      authority: 'Prior scene source is subordinate construction context, not the current state. The evaluated previousFrame is authoritative; its geometry references resolve exact current arrays through read_previous_geometry. Source parameters may describe an earlier pose.',
    },
    ...(arrays.size ? { readPreviousGeometry: async (input: ReadPreviousGeometryInput, signal: AbortSignal): Promise<PreviousGeometryRange> => {
      signal.throwIfAborted();
      const stored = arrays.get(input.ref);
      if (!stored) throw new Error('Unknown or stale previous geometry reference. Use the exact ref from this previousFrame.');
      if (input.sha256 !== stored.sha256) throw new Error('Previous geometry hash mismatch. Use the exact sha256 from the reference.');
      if (!Number.isSafeInteger(input.start) || input.start < 0 || !Number.isSafeInteger(input.count) || input.count < 1 || input.count > PREVIOUS_GEOMETRY_RANGE_LIMIT) {
        throw new Error(`Geometry range requires an integer start >= 0 and count between 1 and ${PREVIOUS_GEOMETRY_RANGE_LIMIT}.`);
      }
      if (input.start + input.count > stored.data.length) throw new Error('Geometry range exceeds the referenced array; ranges are never truncated.');
      return { ...input, total: stored.data.length, data: structuredClone(stored.data.slice(input.start, input.start + input.count)) };
    } } : {}),
  };
}