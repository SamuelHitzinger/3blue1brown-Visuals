import { describe, expect, it } from 'vitest';
import { buildDna, generateDna, invasionWeight, validateDnaParams, type DnaParams } from '../src/molecular/dna.js';
import { TEMPLATES, RISE, TWIST_DEG, BASES } from '../src/molecular/nucleotide-templates.js';
import type { AtomBuffer } from '../src/molecular/contract.js';

const atomIndex = (buffer: AtomBuffer, group: number, name: string, side: number, base: number): number => {
  const start = buffer.groups.indexOf(group);
  const offset = TEMPLATES[side][base].names.indexOf(name);
  if (start < 0 || offset < 0) throw new Error(`missing ${name} in group ${group}`);
  return start + offset;
};
const pos = (b: AtomBuffer, i: number) => [b.positions[3 * i], b.positions[3 * i + 1], b.positions[3 * i + 2]];
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const finite = (b: AtomBuffer) => b.positions.every(Number.isFinite) && b.radii.every(Number.isFinite);
const insideBounds = (b: AtomBuffer) => { for (let i = 0; i < b.count; i++) for (let c = 0; c < 3; c++) { const v = b.positions[3 * i + c]; if (v < b.bounds.min[c] - 1e-3 || v > b.bounds.max[c] + 1e-3) return false; } return true; };
const maxShift = (a: Float32Array, b: Float32Array) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; };

describe('dna generator', () => {
  const seq = 'ACGTTGCAAGCTTACG';
  const straight = generateDna({ basePairs: seq.length, sequence: seq, lods: false });

  it('is deterministic and versioned', () => {
    const again = generateDna({ basePairs: seq.length, sequence: seq, lods: false });
    expect(again.identity).toBe(straight.identity);
    expect(Array.from(again.positions)).toEqual(Array.from(straight.positions));
    const other = generateDna({ basePairs: 16, seed: 2, lods: false });
    expect(other.identity).not.toBe(generateDna({ basePairs: 16, seed: 3, lods: false }).identity);
    expect(straight.identity.startsWith('dna@1:')).toBe(true);
  });

  it('places ~20–22 heavy atoms per nucleotide with united-atom radii', () => {
    const expected = [...seq].reduce((s, c) => { const b = BASES.indexOf(c); return s + TEMPLATES[0][b].count + TEMPLATES[1][3 - b].count; }, 0);
    expect(straight.count).toBe(expected);
    expect(straight.count / (2 * seq.length)).toBeGreaterThan(19.5);
    expect(straight.count / (2 * seq.length)).toBeLessThan(22.5);
    expect(new Set(Array.from(straight.radii).map(r => r.toFixed(2)))).toEqual(new Set(['1.90', '1.74', '1.70', '2.02']));
    expect(finite(straight)).toBe(true);
    expect(insideBounds(straight)).toBe(true);
  });

  it('has B-DNA rise, twist and ~20 Å diameter', () => {
    const N = seq.length;
    const ps = Array.from({ length: N }, (_, k) => pos(straight, atomIndex(straight, k, 'P', 0, BASES.indexOf(seq[k]))));
    for (let k = 1; k < N; k++) {
      expect(ps[k][0] - ps[k - 1][0]).toBeCloseTo(RISE, 2);
      const a0 = Math.atan2(ps[k - 1][2], ps[k - 1][1]), a1 = Math.atan2(ps[k][2], ps[k][1]);
      const d = ((a1 - a0) * 180 / Math.PI + 540) % 360 - 180;
      expect(Math.abs(Math.abs(d) - TWIST_DEG)).toBeLessThan(0.5);
    }
    let rMax = 0;
    for (let i = 0; i < straight.count; i++) rMax = Math.max(rMax, Math.hypot(straight.positions[3 * i + 1], straight.positions[3 * i + 2]) + straight.radii[i]);
    expect(2 * rMax).toBeGreaterThan(19);
    expect(2 * rMax).toBeLessThan(26);
  });

  it('pairs Watson–Crick bases across the axis at hydrogen-bond distances', () => {
    const N = seq.length;
    for (let k = 0; k < N; k++) {
      const b = BASES.indexOf(seq[k]), c = 3 - b;
      const purine = b === 0 || b === 2;
      const [n1, n3] = purine ? [atomIndex(straight, k, 'N1', 0, b), atomIndex(straight, N + k, 'N3', 1, c)] : [atomIndex(straight, k, 'N3', 0, b), atomIndex(straight, N + k, 'N1', 1, c)];
      const d = dist(pos(straight, n1), pos(straight, n3));
      expect(d).toBeGreaterThan(2.6); expect(d).toBeLessThan(3.2);
      const c1a = atomIndex(straight, k, "C1'", 0, b), c1b = atomIndex(straight, N + k, "C1'", 1, c);
      expect(dist(pos(straight, c1a), pos(straight, c1b))).toBeCloseTo(10.7, 0);
    }
  });

  it('connects the backbone and keeps non-bonded atoms apart', () => {
    const N = seq.length;
    for (let k = 0; k + 1 < N; k++) {
      const o3 = atomIndex(straight, k, "O3'", 0, BASES.indexOf(seq[k])), p = atomIndex(straight, k + 1, 'P', 0, BASES.indexOf(seq[k + 1]));
      expect(dist(pos(straight, o3), pos(straight, p))).toBeCloseTo(1.61, 1);
    }
    let close = 0;
    for (let i = 0; i < straight.count; i++) for (let j = i + 1; j < straight.count; j++) if (dist(pos(straight, i), pos(straight, j)) < 1.2) close++;
    expect(close).toBe(0);
  });

  it('has a narrow minor and wide major groove', () => {
    // Shortest cross-strand P–P distances on either side of a reference phosphate.
    const N = seq.length, k = 7;
    const p1 = pos(straight, atomIndex(straight, k, 'P', 0, BASES.indexOf(seq[k])));
    const d = Array.from({ length: N }, (_, j) => ({ j, d: dist(p1, pos(straight, atomIndex(straight, N + j, 'P', 1, 3 - BASES.indexOf(seq[j])))) }));
    const above = Math.min(...d.filter(x => x.j > k + 1).map(x => x.d)), below = Math.min(...d.filter(x => x.j < k - 1).map(x => x.d));
    const minor = Math.min(above, below), major = Math.max(above, below);
    expect(minor).toBeGreaterThan(9); expect(minor).toBeLessThan(15);
    expect(major).toBeGreaterThan(minor + 3);
  });

  it('follows a curved path with continuous frames', () => {
    const R = 120, pts = Array.from({ length: 17 }, (_, i) => [R * Math.cos(i * Math.PI / 16), R * Math.sin(i * Math.PI / 16), 0] as [number, number, number]);
    const g = buildDna({ path: pts, seed: 4, lods: false });
    expect(g.model.basePairs).toBe(Math.floor(Math.PI * R / RISE) + 1);
    expect(finite(g.buffer)).toBe(true);
    for (let k = 1; k < g.model.basePairs; k++) {
      const a = [g.model.o[3 * k - 3], g.model.o[3 * k - 2], g.model.o[3 * k - 1]], b = [g.model.o[3 * k], g.model.o[3 * k + 1], g.model.o[3 * k + 2]];
      expect(dist(a, b)).toBeGreaterThan(RISE - 0.05); expect(dist(a, b)).toBeLessThan(RISE + 0.05);
      expect(Math.abs(Math.hypot(b[0], b[1]) - R)).toBeLessThan(0.5);
    }
  });

  it('opens a segment smoothly and separates the strands', () => {
    const base: DnaParams = { basePairs: 40, seed: 5, segments: [{ from: 12, to: 27, state: 'open' }], lods: false };
    const closed = generateDna({ ...base, progress: { opening: 0 } });
    const paired = generateDna({ basePairs: 40, seed: 5, lods: false });
    expect(maxShift(closed.positions, paired.positions)).toBeLessThan(1e-4);
    let previous = closed.positions;
    for (let p = 0.02; p <= 1.0001; p += 0.02) {
      const next = generateDna({ ...base, progress: { opening: Math.min(1, p) } }).positions;
      expect(maxShift(previous, next)).toBeLessThan(1.5);
      previous = next;
    }
    const open = generateDna({ ...base, progress: { opening: 1 } });
    // Mid-segment base atoms of the two strands no longer touch.
    const N = 40, k = 20, s1 = open.groups.indexOf(k), s2 = open.groups.indexOf(N + k);
    let minD = Infinity;
    for (let i = s1; open.groups[i] === k; i++) for (let j = s2; open.groups[j] === N + k; j++) minD = Math.min(minD, dist(pos(open, i), pos(open, j)));
    expect(minD).toBeGreaterThan(8);
    expect(insideBounds(open) && insideBounds(closed)).toBe(true);
    // Outside the segment nothing moves.
    const g0 = open.groups.indexOf(2), g1 = open.groups.indexOf(3);
    for (let i = g0; i < g1; i++) expect(dist(pos(open, i), pos(paired, i))).toBeLessThan(1e-4);
  });

  it('drops one strand for single-stranded segments', () => {
    const g = generateDna({ basePairs: 20, seed: 6, segments: [{ from: 0, to: 9, state: 'single', keep: 1 }], lods: false });
    const groups = new Set(Array.from(g.groups));
    for (let k = 0; k < 10; k++) { expect(groups.has(k)).toBe(true); expect(groups.has(20 + k)).toBe(false); }
    for (let k = 10; k < 20; k++) expect(groups.has(20 + k)).toBe(true);
  });

  it('invades a duplex continuously and forms a D-loop', () => {
    const base: DnaParams = { basePairs: 50, seed: 8, invasion: { from: 15, to: 34, flank5: 6, flank3: 6 }, lods: false };
    const N = 50, M = 20;
    let previous = generateDna({ ...base, progress: { invasion: 0 } }).positions;
    for (let p = 0.01; p <= 1.0001; p += 0.01) {
      const next = generateDna({ ...base, progress: { invasion: Math.min(1, p) } }).positions;
      expect(maxShift(previous, next)).toBeLessThan(9);
      previous = next;
    }
    const done = buildDna({ ...base, progress: { invasion: 1 } });
    const ref = generateDna({ basePairs: 50, seed: 8, lods: false });
    // Invader core nucleotides sit exactly where strand 1 was; displaced strand 1 bulges away.
    for (let j = 0; j < M; j++) {
      const inv = done.buffer.groups.indexOf(2 * N + 6 + j), s1 = ref.groups.indexOf(15 + j);
      expect(dist(pos(done.buffer, inv), pos(ref, s1))).toBeLessThan(1e-3);
    }
    const mid = done.buffer.groups.indexOf(25), midRef = ref.groups.indexOf(25);
    expect(dist(pos(done.buffer, mid), pos(ref, midRef))).toBeGreaterThan(8);
    expect(insideBounds(done.buffer)).toBe(true);
    expect(invasionWeight(0, 0, M, 4)).toBe(0);
    expect(invasionWeight(1, M - 1, M, 4)).toBe(1);
  });

  it('deformer reproduces generator output per progress value', () => {
    const params: DnaParams = { basePairs: 60, seed: 9, segments: [{ from: 10, to: 30, state: 'open' }], invasion: { from: 35, to: 50 }, lods: false };
    const g = buildDna({ ...params, progress: { opening: 0, invasion: 0 } });
    const positions = g.buffer.positions.slice(), radii = g.buffer.radii.slice();
    for (const p of [0.3, 0.75, 1]) {
      g.deformer.update({ opening: p, invasion: p }, positions, radii);
      const direct = generateDna({ ...params, progress: { opening: p, invasion: p } });
      expect(maxShift(positions, direct.positions)).toBeLessThan(1e-3);
    }
  });

  it('builds 3- and 4-way junctions with exchanged strands', () => {
    const arms = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]].map(d => ({ direction: d as [number, number, number], basePairs: 12 }));
    const g = buildDna({ topology: 'junction', junction: { arms }, seed: 3, lods: false });
    expect(g.model.n).toBe(4 * 24 + 8);
    expect(finite(g.buffer)).toBe(true);
    // Bridge nucleotides sit near the centre, between neighbouring arms.
    for (let i = 4 * 24; i < g.model.n; i++) expect(Math.hypot(g.model.o[3 * i], g.model.o[3 * i + 1], g.model.o[3 * i + 2])).toBeLessThan(25);
    const three = buildDna({ topology: 'junction', junction: { arms: arms.slice(0, 3) }, lods: false });
    expect(three.model.n).toBe(3 * 24 + 6);
  });

  it('offers a rope LOD representation and rope-based LOD levels', () => {
    const rope = generateDna({ basePairs: 100, representation: 'rope' });
    expect(rope.count).toBe(400);
    const atoms = generateDna({ basePairs: 100 });
    expect(atoms.lods?.length).toBe(2);
    expect(atoms.lods![0].count).toBe(200);
    expect(atoms.lods![1].count).toBeLessThan(80);
  });

  it('validates params with helpful errors', () => {
    expect(() => validateDnaParams({ basePairs: 0 })).toThrow(/basePairs/);
    expect(() => validateDnaParams({ basePairs: 6000 })).toThrow(/basePairs/);
    expect(() => validateDnaParams({ sequence: 'ACGU' })).toThrow(/sequence/);
    expect(() => validateDnaParams({ segments: [{ from: 5, to: 2, state: 'open' }] })).toThrow(/from/);
    expect(() => validateDnaParams({ wobble: 1 })).toThrow(/unknown parameter/);
    expect(() => validateDnaParams({ topology: 'junction' })).toThrow(/junction/);
    expect(() => validateDnaParams({ basePairs: 100000, representation: 'rope' })).toThrow();
    expect(() => validateDnaParams({ basePairs: 50000, representation: 'rope' })).not.toThrow();
  });

  it('generates 500 bp quickly', () => {
    generateDna({ basePairs: 500, lods: false });
    const t0 = performance.now();
    const runs = 5;
    let count = 0;
    for (let i = 0; i < runs; i++) count = generateDna({ basePairs: 500, seed: i, lods: false }).count;
    const ms = (performance.now() - t0) / runs;
    console.log(`dna 500 bp: ${count} atoms, ${ms.toFixed(2)} ms`);
    expect(count).toBeGreaterThan(19000);
    expect(ms).toBeLessThan(60);
  });

  it('deforms 50k atoms per frame quickly', () => {
    const g = buildDna({ basePairs: 1200, seed: 2, segments: [{ from: 100, to: 1100, state: 'open' }], lods: false, progress: { opening: 0 } });
    expect(g.buffer.count).toBeGreaterThan(48000);
    const P = g.buffer.positions.slice(), Rr = g.buffer.radii.slice();
    g.deformer.update({ opening: 0.1 }, P, Rr);
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) g.deformer.update({ opening: i / 10 }, P, Rr);
    const ms = (performance.now() - t0) / 10;
    console.log(`dna deform ${g.buffer.count} atoms: ${ms.toFixed(2)} ms/frame`);
    expect(ms).toBeLessThan(40);
  });
});
