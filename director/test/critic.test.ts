import { describe, expect, it } from 'vitest';
import { compareKeys, reviewKey, reviewPasses, witnessTimes } from '../src/critic.ts';
import type { Review } from '../src/critic.ts';

const review = (over: Partial<Review> = {}): Review => ({ verdict: 'accept', scores: { causal: 3, concurrency: 3, motion: 3, camera: 3, labels: 3, completeness: 3, teaching: 3, sync: 3 }, findings: [], insufficient: [], summary: '', rulings: [], ...over });

describe('review gate', () => {
  it('needs an explicit accept, nothing unjudged, and every dispute upheld', () => {
    expect(reviewPasses(review())).toBe(true);
    expect(reviewPasses(review({ verdict: 'revise' }))).toBe(false);
    expect(reviewPasses(review({ insufficient: ['contact at 3 s'] }))).toBe(false);
    expect(reviewPasses(review({ findings: [{ time: 1, severity: 'major', problem: 'p', fix: 'f' }] }))).toBe(false);
    const disputes = [{ index: 2, reason: 'impossible as written' }];
    expect(reviewPasses(review(), disputes)).toBe(false);
    expect(reviewPasses(review({ rulings: [{ assertion: 2, ruling: 'rejected', reason: 'no' }] }), disputes)).toBe(false);
    expect(reviewPasses(review({ rulings: [{ assertion: 2, ruling: 'upheld', reason: 'purpose met' }] }), disputes)).toBe(true);
  });

  it('ranks blockers and majors before score totals', () => {
    const high = review({ scores: { causal: 4, concurrency: 4, motion: 4, camera: 4, labels: 4, completeness: 2, teaching: 4, sync: 4 }, findings: [{ time: 1, severity: 'major', problem: 'p', fix: 'f' }] });
    expect(compareKeys(reviewKey(review()), reviewKey(high))).toBeGreaterThan(0);
  });

  it('puts witness frames for failing assertions first', () => {
    const scene = { duration: 20, events: [{ start: 0, end: 20 }], shots: [{ start: 0 }], assertions: [{ during: [10, 12] }, { during: [0, 20] }] } as never;
    const times = witnessTimes(scene, [{ index: 0, kind: 'near', status: 'fail', worstAt: 11.37, coverage: 1, detail: '' }, { index: 1, kind: 'exists', status: 'pass', coverage: 1, detail: '' }], [], 4);
    expect(times).toContain(11.37);
    expect(times.length).toBeLessThanOrEqual(4);
  });
});

describe('dispute rulings (review round 3)', () => {
  it('rejects contradictory or duplicate rulings', () => {
    const disputes = [{ index: 0, reason: 'r' }];
    expect(reviewPasses(review({ rulings: [{ assertion: 0, ruling: 'upheld', reason: 'a' }, { assertion: 0, ruling: 'rejected', reason: 'b' }] }), disputes)).toBe(false);
    expect(reviewPasses(review({ rulings: [{ assertion: 0, ruling: 'upheld', reason: 'a' }, { assertion: 0, ruling: 'upheld', reason: 'b' }] }), disputes)).toBe(false);
  });
});
