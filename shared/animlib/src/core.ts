/** Scene compilation and state evaluation without browser rendering dependencies. */
export { compileSource, SceneCompileError } from "./compiler.js";
export { SceneSequence } from "./sequence.js";
export { evaluateScene } from "./timeline.js";
export { withOfflineScene } from './offline-sampling.js';
export type { OfflineSceneSampler } from './offline-sampling.js';
export { detectOverlaps, detectSceneOverlaps } from "./overlap.js";
export { validateRenderableScene } from './render-validation.js';
export { getLocalBounds, getWorldBounds, getCameraBounds, getScreenBounds } from "./bounds.js";
export { Color, THREE_BLUE_ONE_BROWN_PALETTE } from "./palette.js";
export { CINEMATIC_BACKGROUND, SCHEMATIC_BACKGROUND, resolveLook, validateLook } from "./look.js";
export type { ResolvedLook } from "./look.js";
export { importPDB } from './molecular-data.js';
export { createMolecularEnvelope, createMolecularEnvelopeParts } from './molecular-envelope.js';
export type { MolecularEnvelopeOptions, MolecularEnvelopePartsOptions } from './molecular-envelope.js';
export type * from "./types.js";
export { createCoordinateBuilders } from './diagrams/coordinates.js';
export { createGraphAlgorithms, createGraphBuilders } from './diagrams/graphs.js';
export { createCollectionBuilders } from './diagrams/collections.js';
export { createCompactQueueBuilders } from './diagrams/compact-queue.js';
export { createMolecularBackboneBuilders } from './molecular-backbone.js';
export { createMoleculeBuilders } from './molecules.js';
export { strokeContours } from './path-stroke.js';
export { createAssetRegistry } from './asset-registry.js';
export { decodeModelPackage, decodeImagePackage } from './asset-package.js';
export { sceneAssetRefs } from './asset-geometry.js';
export { registerAtomGenerator, atomGeneratorVersions, prepareAtomSource, decodeAtomsAsset, clearAtomCaches, ATOM_LIMITS, ELEMENT_RADII } from './molecular-resources.js';
export type { AtomAssetResolver, AtomSource, AtomAppearance, DecodedAtoms } from './molecular-resources.js';
export { thermalOffset } from './thermal.js';

export { createNucleicBuilders } from './nucleic-structures.js';
export { createNucleicProcessingBuilders } from './nucleic-processing.js';
export { createNucleicTranscriptionCycleBuilders } from './nucleic-transcription-cycle.js';
export { createNucleicTranslationBuilders } from './nucleic-translation.js';
export { createPeptideBuilders } from './peptide-motion.js';
export { importPDBStructure, structureBackboneProps } from './molecular-structure-data.js';
export { createSampledState } from './diagrams/sampled-state.js';

export { parseModelGLB, MODEL_LIMITS } from "./models.js";
export { validateModelMetadata } from "./model-metadata.js";
export { createModelGLB } from './model-export.js';
export type { GeneratedModel } from './model-export.js';

/** Cinematic molecular content layer (generators, LODs, choreography, stage facade). */
export * as molecular from './molecular/index.js';
export { worldAtoms, atomGap, AtomStore } from './atoms-world.js';
export type { WorldAtoms, AtomSelect } from './atoms-world.js';
