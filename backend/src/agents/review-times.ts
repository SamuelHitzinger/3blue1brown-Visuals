import type { CompiledScene } from 'animlib/core';

const BUDGET = 12;
const EPSILON = 1e-6;

/** Sample action interiors and settled outcomes, not only uniformly spaced instants.
 * This is bounded review evidence: concurrent/time-bound motion can still hide defects.
 */
export function sampleReviewTimes(scene: Pick<CompiledScene, 'duration' | 'tracks' | 'lifecycle'>): number[] {
  const duration = scene.duration;
  const times: number[] = [];
  const add = (time: number) => {
    if (Number.isFinite(time) && time >= 0 && time <= duration
      && !times.some(other => Math.abs(other - time) <= EPSILON)) times.push(time);
  };
  const spread = (candidates: number[], limit: number) => {
    const ordered = [...new Set(candidates)].filter(time => Number.isFinite(time) && time >= 0 && time <= duration).sort((a, b) => a - b);
    for (let count = 0; count < limit && times.length < BUDGET; count++) {
      let best: number | undefined, gap = EPSILON;
      for (const time of ordered) {
        const distance = Math.min(...times.map(other => Math.abs(other - time)));
        if (distance > gap) { best = time; gap = distance; }
      }
      if (best === undefined) break;
      add(best);
    }
  };
  add(0); add(Math.min(0.5, duration / 4)); add(duration);
  const tracks = scene.tracks.filter(track => track.duration > EPSILON);
  spread(tracks.filter(track => track.action.type === 'camera').map(track => track.start + track.duration / 2), 4);
  const actions = tracks.filter(track => track.action.type !== 'camera');
  const longest = [...actions].sort((a, b) => b.duration - a.duration || a.start - b.start)[0];
  if (longest) add(longest.start + longest.duration / 2);

  // Parts moving at the same time form one action episode. Camera motion does not
  // erase a hold of the object whose settled geometry the reviewer needs to see.
  const episodes: { start: number; end: number }[] = [];
  for (const track of [...actions].sort((a, b) => a.start - b.start)) {
    const start = Math.max(0, track.start), end = Math.min(duration, track.start + track.duration);
    if (end <= start) continue;
    const last = episodes.at(-1);
    if (last && start <= last.end + EPSILON) last.end = Math.max(last.end, end);
    else episodes.push({ start, end });
  }
  const holds: number[] = [];
  const visibleEvents = scene.lifecycle.filter(event => event.type !== 'keep').map(event => event.time);
  for (const [index, episode] of episodes.entries()) {
    const end = episodes[index + 1]?.start ?? duration;
    // A label added or removed during a hold changes the evidence. Sample each
    // resulting interval as a candidate; keep is bookkeeping, not a visual cut.
    const boundaries = [episode.end, ...visibleEvents.filter(time => time > episode.end && time < end), end].sort((a, b) => a - b);
    for (let i = 1; i < boundaries.length; i++) {
      if (boundaries[i] - boundaries[i - 1] > EPSILON) holds.push((boundaries[i] + boundaries[i - 1]) / 2);
    }
  }
  spread(holds, 4);
  const candidates = [
    ...Array.from({ length: 11 }, (_, i) => duration * (i + 1) / 12),
    ...tracks.flatMap(track => [track.start, track.start + track.duration / 2, track.start + track.duration]),
    ...visibleEvents,
  ];
  spread(candidates, BUDGET);
  return times.sort((a, b) => a - b);
}
