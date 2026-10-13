import { expect, test } from 'bun:test';
import { sampleReviewTimes } from '../src/agents/review-times.js';
import type { CompiledScene, Track } from 'animlib/core';

function scene(duration: number, intervals: [number, number, string?][], events: { time: number; type: 'add' | 'remove' | 'keep'; ids: string[] }[] = []) {
  return { duration, tracks: intervals.map(([start, end, type = 'move']) => ({ start, duration: end - start, action: { type } } as Track)), lifecycle: events } as CompiledScene;
}
function inRange(times: number[], start: number, end: number) { return times.some(time => time > start && time < end); }

test('samples short settled docking and blocked-contact holds before withdrawal', () => {
  const times = sampleReviewTimes(scene(39.467, [
    [0, 6.5778, 'camera'], [7, 12], [13.2, 16.6667], [18.98, 21.2667],
    [22.2, 24.4], [25.5834, 28.2], [29, 33.0222, 'camera'],
  ]));
  expect(inRange(times, 16.6667, 18.98)).toBe(true);
  expect(inRange(times, 24.4, 25.5834)).toBe(true);
  expect(inRange(times, 7, 12)).toBe(true); // Longest object action retains an interior sample.
  expect(times).toContain(0); expect(times).toContain(39.467);
  expect(times.length).toBeLessThanOrEqual(12);
});

test('simultaneous parts settle together while camera keeps moving', () => {
  const times = sampleReviewTimes(scene(24, [[1, 7], [2, 8], [3, 8], [0, 20, 'camera'], [8.4, 19]]));
  expect(inRange(times, 8, 8.4)).toBe(true);
  expect(times).toContain(10);
  expect(inRange(times, 8.4, 19)).toBe(true);
});

test('samples a 2D color outcome between lifecycle changes without treating keep as motion', () => {
  const times = sampleReviewTimes(scene(20, [[2, 3, 'color'], [3.4, 12]], [
    { time: 3.1, type: 'add', ids: ['label'] }, { time: 3.3, type: 'remove', ids: ['label'] },
    { time: 3.2, type: 'keep', ids: ['shape'] },
  ]));
  expect(inRange(times, 3.1, 3.3)).toBe(true);
});

test('static, zero-duration setup and crowded timelines stay deterministic and bounded', () => {
  for (const input of [scene(0, []), scene(6, [[0, 0]]), scene(3, []),
    scene(100, Array.from({ length: 30 }, (_, i) => [i * 3, i * 3 + 1] as [number, number]))]) {
    const times = sampleReviewTimes(input);
    expect(times).toEqual(sampleReviewTimes(input));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.length).toBeLessThanOrEqual(12);
    expect(new Set(times).size).toBe(times.length);
    expect(times.every(time => Number.isFinite(time) && time >= 0 && time <= input.duration)).toBe(true);
    expect(times).toContain(0); expect(times).toContain(input.duration);
  }
});
