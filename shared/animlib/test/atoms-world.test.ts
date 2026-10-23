import { describe, expect, it } from 'vitest';
import { atomGap } from '../src/atoms-world.js';

const set = (points: number[][], r = 1) => ({ count: points.length, positions: Float32Array.from(points.flat()), radii: Float32Array.from(points.map(() => r)), groups: new Uint32Array(points.length) });

describe('atomGap (exact within the decision radius)', () => {
  it('finds the globally closest positive gap, not just a nearby cell candidate', () => {
    const a = set([[0, 0, 0]], 0.1), b = set([[1.5, 0, 0], [0.4, 0, 0]], 0.1);
    expect(atomGap(a, b, 2)).toBeCloseTo(0.2, 6);
  });
  it('never misses an overlap and reports farther-than-within as Infinity', () => {
    const many = set(Array.from({ length: 3200 }, (_, i) => [i * 3, 0, 0]), 1);
    const probe = set([[3000 * 3 + 0.5, 0, 0]], 1);
    expect(atomGap(probe, many, 0.5)).toBeCloseTo(-1.5, 6);
    expect(atomGap(set([[0, 50, 0]]), many, 1)).toBe(Infinity);
  });
});
