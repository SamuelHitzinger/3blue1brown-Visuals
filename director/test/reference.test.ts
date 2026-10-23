import { describe, expect, it } from 'vitest';
import { authoringReference, parseReference } from '../src/reference.ts';
import { eventTimes } from '../src/workbench.ts';

describe('authoring reference', () => {
  it('parses headings with either line ending', () => {
    const md = '# t\n\n## 1. One\nbody\n### 1.1 Sub\nx\n<!-- host-only -->\n## 2. Host\n';
    for (const text of [md, md.replaceAll('\n', '\r\n')]) {
      const sections = parseReference(text);
      expect(sections.map(s => s.number)).toEqual(['1', '1.1']);
      expect(sections[0].title).toBe('One');
    }
  });

  it('assembles every kit from the real reference, including scheduling', async () => {
    for (const kit of ['math', 'physics', 'molecular', 'general'] as const) {
      const text = await authoringReference([kit]);
      expect(text).toContain('s.parallel');
      expect(text.length).toBeGreaterThan(20_000);
    }
    expect(await authoringReference(['molecular'])).toContain('molecularStage');
  });

  it('picks event-aligned sample times', () => {
    const times = eventTimes({ duration: 10, shots: [{ start: 0 }, { start: 6 }], events: [{ start: 1, end: 9 }, { start: 3, end: 4 }] });
    expect(times.length).toBeLessThanOrEqual(12);
    expect(times[0]).toBeCloseTo(0.3);
    expect(times).toContain(6.3);
    expect(times.every((t, i) => i === 0 || t - times[i - 1] >= 0.4 - 1e-9)).toBe(true);
  });
});
