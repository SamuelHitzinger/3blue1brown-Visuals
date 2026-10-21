/**
 * Idealized heavy-atom B-DNA nucleotide templates in the base-pair frame.
 *
 * Provenance (idealized, not experimental coordinates):
 * - Base atoms: the standard base reference frame coordinates of Olson et al.
 *   (2001) "A standard reference frame for the description of nucleic acid
 *   base-pair geometry", J. Mol. Biol. 313:229–237 (x toward the major
 *   groove, y toward the strand-I backbone, z along strand I 5'→3').
 * - Sugar-phosphate backbone: fitted by least squares (this repository, one-off
 *   script) to standard bond lengths and angles (C–C 1.52, C–O 1.43–1.45,
 *   P–O 1.49–1.61 Å; tetrahedral sugar angles; O3'(i)–P(i+1) 1.61 Å) under
 *   ideal B-DNA screw symmetry (rise 3.38 Å, twist 34.3°) with a 3.0 Å
 *   non-bonded clash floor against neighbours, bases and the partner strand.
 *   Result: C1' r = 5.9 Å, P r = 9.0 Å, OP2 r = 10.2 Å (≈20 Å diameter), with
 *   both glycosidic bonds on the minor-groove side (x < 0) giving the
 *   characteristic major/minor groove asymmetry.
 * Strand II nucleotides are the dyad image (x, −y, −z) of the strand-I template.
 */
import { ELEMENT } from './contract.js';

export type BaseCode = 0 | 1 | 2 | 3; // A C G T
export const BASES = 'ACGT';
export const COMPLEMENT: readonly BaseCode[] = [3, 2, 1, 0];
export const RISE = 3.38;
export const TWIST_DEG = 34.3;

type Atom = [name: string, element: number, x: number, y: number, z: number];
const { C, N, O, P } = ELEMENT;

/** Backbone (11 heavy atoms incl. C1'), strand-I base-pair frame, Å. */
export const BACKBONE: readonly Atom[] = [
  ['P', P, -0.739, 8.917, -1.015], ['OP1', O, -0.502, 7.844, -0.009], ['OP2', O, -0.030, 10.221, -0.838],
  ["O5'", O, -2.294, 9.218, -1.052], ["C5'", C, -3.261, 8.402, -1.722], ["C4'", C, -3.574, 7.151, -0.966],
  ["O4'", O, -2.558, 6.137, -1.195], ["C3'", C, -3.748, 7.264, 0.550], ["O3'", O, -5.012, 6.692, 0.911],
  ["C2'", C, -2.613, 6.401, 1.104], ["C1'", C, -2.479, 5.370, 0.000],
];

/** Base atoms (Olson et al. 2001 standard frame), excluding C1'. */
export const BASE_ATOMS: readonly (readonly Atom[])[] = [
  [ // A
    ['N9', N, -1.291, 4.498, 0], ['C8', C, 0.024, 4.897, 0], ['N7', N, 0.877, 3.902, 0], ['C5', C, 0.071, 2.771, 0],
    ['C6', C, 0.369, 1.398, 0], ['N6', N, 1.611, 0.909, 0], ['N1', N, -0.668, 0.532, 0], ['C2', C, -1.912, 1.023, 0],
    ['N3', N, -2.320, 2.290, 0], ['C4', C, -1.267, 3.124, 0],
  ],
  [ // C
    ['N1', N, -1.285, 4.542, 0], ['C2', C, -1.472, 3.158, 0], ['O2', O, -2.628, 2.709, 0], ['N3', N, -0.391, 2.344, 0],
    ['C4', C, 0.837, 2.868, 0], ['N4', N, 1.875, 2.027, 0], ['C5', C, 1.056, 4.275, 0], ['C6', C, -0.023, 5.068, 0],
  ],
  [ // G
    ['N9', N, -1.289, 4.551, 0], ['C8', C, 0.023, 4.962, 0], ['N7', N, 0.870, 3.969, 0], ['C5', C, 0.071, 2.833, 0],
    ['C6', C, 0.424, 1.460, 0], ['O6', O, 1.554, 0.955, 0], ['N1', N, -0.700, 0.641, 0], ['C2', C, -1.999, 1.087, 0],
    ['N2', N, -2.949, 0.139, 0], ['N3', N, -2.342, 2.364, 0], ['C4', C, -1.265, 3.177, 0],
  ],
  [ // T
    ['N1', N, -1.284, 4.500, 0], ['C2', C, -1.462, 3.135, 0], ['O2', O, -2.562, 2.608, 0], ['N3', N, -0.298, 2.407, 0],
    ['C4', C, 0.994, 2.897, 0], ['O4', O, 1.944, 2.119, 0], ['C5', C, 1.106, 4.338, 0], ['C7', C, 2.466, 4.961, 0],
    ['C6', C, -0.024, 5.057, 0],
  ],
];

/** Flattened template for one nucleotide type on one strand side. */
export interface NucleotideTemplate {
  count: number;
  /** 3n positions in the base-pair frame. */
  xyz: Float32Array;
  element: Uint8Array;
  /** 0 = backbone, 1 = base. */
  part: Uint8Array;
  names: readonly string[];
  /** Backbone and base centroids (for rope beads and radial directions). */
  backboneCentroid: [number, number, number];
  baseCentroid: [number, number, number];
}

function build(base: BaseCode, strandII: boolean): NucleotideTemplate {
  const atoms = [...BACKBONE.map(a => [a, 0] as const), ...BASE_ATOMS[base].map(a => [a, 1] as const)];
  const n = atoms.length, xyz = new Float32Array(3 * n), element = new Uint8Array(n), part = new Uint8Array(n);
  const bb = [0, 0, 0], bs = [0, 0, 0]; let nb = 0, ns = 0;
  atoms.forEach(([[, e, x, y, z], kind], i) => {
    const Y = strandII ? -y : y, Z = strandII ? -z : z;
    xyz[3 * i] = x; xyz[3 * i + 1] = Y; xyz[3 * i + 2] = Z; element[i] = e; part[i] = kind;
    const acc = kind ? bs : bb; acc[0] += x; acc[1] += Y; acc[2] += Z; if (kind) ns++; else nb++;
  });
  return { count: n, xyz, element, part, names: atoms.map(([a]) => a[0]),
    backboneCentroid: [bb[0] / nb, bb[1] / nb, bb[2] / nb], baseCentroid: [bs[0] / ns, bs[1] / ns, bs[2] / ns] };
}
/** TEMPLATES[side][base]: side 0 = strand I, 1 = strand II (dyad image). */
export const TEMPLATES: readonly (readonly NucleotideTemplate[])[] = [
  [0, 1, 2, 3].map(b => build(b as BaseCode, false)),
  [0, 1, 2, 3].map(b => build(b as BaseCode, true)),
];
