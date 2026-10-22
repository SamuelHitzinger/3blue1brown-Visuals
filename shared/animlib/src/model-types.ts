import type { PreparedModelProps } from './asset-types.js';
import type { AnimationAction, ColorValue, Bounds3D, ElementHandle, ElementStyle, Vec3 } from './types.js';

/** Serializable inventory. Mesh/image bytes never enter the scene VM. */
export interface ModelMetadata {
  version: 1;
  parts: { id: string; name: string; parent?: string; position: Vec3; primitives: number[] }[];
  primitives: { bounds: Bounds3D; triangles: number }[];
  bounds: Bounds3D;
  triangles: number;
  materials: string[];
}
export interface ModelAsset {
  kind: 'model';
  url: string;
  /** SHA-256 of the immutable GLB; verified by the browser when supplied. */
  sha256?: string;
  metadata: ModelMetadata;
}
/** One contiguous chain range of an AATM v1 atoms file (see the molecular contract). */
export interface AtomsChain {
  id: string; name: string; entity?: string; kind: 'protein' | 'dna' | 'rna' | 'ligand';
  atomStart: number; atomCount: number; residueStart: number; residueCount: number;
  /** Author residue numbers (auth_seq_id) of the chain's residues in chain-local order (length residueCount). */
  residueNumbers?: number[];
}
/** Serializable inventory of a host-prepared AATM v1 file; atom arrays stay in the file. */
export interface AtomsMetadata {
  version: 1;
  format: 'AATM';
  count: number;
  units: 'angstrom';
  /** Source-frame point subtracted from every position. */
  origin: Vec3;
  /** Local (origin-subtracted) bounds enclosing every atom sphere. */
  bounds: Bounds3D;
  chains: AtomsChain[];
  byteLength: number;
}
export interface AtomsAsset {
  kind: 'atoms';
  url: string;
  /** SHA-256 of the immutable AATM file; verify before decoding when supplied. */
  sha256?: string;
  metadata: AtomsMetadata;
}
/** Imported GLB model with its authored hierarchy and materials. */
export interface GLBModelProps extends Pick<ElementStyle, "position" | "rotation" | "scale" | "opacity" | "castShadow"> { asset: string; source?: 'glb'; tint?: ColorValue }
/** Omit source for a unique inventory ID; select it explicitly when both inventories contain the ID. */
export type ModelProps = PreparedModelProps | GLBModelProps;
export interface ModelPartHandle extends ElementHandle {
  /** Set prepared mesh fill, or multiply imported GLB colors (WHITE restores GLB colors). */
  tintTo(color: ColorValue): AnimationAction;
}
export interface ModelHandle extends ModelPartHandle {
  /** Prepared part ID, or a GLB node ID / unambiguous node name. */
  part(id: string): ModelPartHandle;
}
export interface ModelReference { asset: string; primitive: number; bounds: Bounds3D }
