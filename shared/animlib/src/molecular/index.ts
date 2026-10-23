/**
 * Cinematic molecular content layer: generators (dna, blob, crowd-species,
 * helical-assembly), LOD builder, VM-safe kit/choreography and the stage facade.
 */
import { createMolecularKit } from './kit.js';
import { createChoreography } from './choreography.js';
import { createMolecularStage, type StageOptions } from './stage.js';
import { createRopeKit } from './rope.js';

export * from './contract.js';
export { buildAtomLods, unionVolume, DEFAULT_LOD_LEVELS } from './lod.js';
export { generateBlob, validateBlobParams, BLOB_VERSION, BLOB_PARAM_KEYS, type BlobParams } from './blob.js';
export { generateMembrane, validateMembraneParams, membraneLayout, MEMBRANE_VERSION, MEMBRANE_PARAM_KEYS, type MembraneParams } from './membrane.js';
export { generateCrowdSpecies, validateCrowdSpeciesParams, CROWD_SPECIES_VERSION, type CrowdSpeciesParams } from './crowd.js';
export { buildDna, generateDna, createDnaDeformer, validateDnaParams, dnaNucleotideId, dnaFillFront, fillFraction, fillFrontRank, DNA_VERSION, DNA_PARAM_KEYS, type DnaParams, type DnaSegment, type DnaFill, type DnaInvasion, type DnaJunction } from './dna.js';
export { type ChromatinParams } from './chromatin.js';
export { buildHelicalAssembly, generateHelicalAssembly, createHelicalAssemblyDeformer, validateHelicalAssemblyParams, HELICAL_ASSEMBLY_VERSION, HELICAL_ASSEMBLY_PARAM_KEYS, type HelicalAssemblyParams, generateSubunit, validateSubunitParams, SUBUNIT_VERSION, SUBUNIT_PARAM_KEYS, type SubunitParams } from './helical-assembly.js';
export { registerMolecularGenerators, MOLECULAR_GENERATORS, type MolecularGeneratorDefinition } from './generators.js';
export { createMolecularKit, type MolecularKit, type Pose } from './kit.js';
export { createChoreography, type Choreography, type Site } from './choreography.js';
export { createMolecularStage, type StageOptions, type MolecularHandle, type MolecularStage } from './stage.js';
export { createRopeKit, type RopeKit, type RopeSpec, type RopePin, type RopeRoute, type RopeWrithe } from './rope.js';
export { bindCurveWarp, applyCurveWarp, curveWarpBounds, type CurveWarpBinding } from './curve-warp.js';

/** Self-contained factories, installable by source in the scene VM (like runtime.ts domainFactories). */
export const molecularStageFactories = Object.freeze({ createMolecularKit, createChoreography, createRopeKit, createMolecularStage });

/**
 * JavaScript source defining `molecularStage(s, options)` inside a sandbox
 * (the compiler can prepend it to scene code or expose it on the scene API).
 */
export function molecularStageSource(name = 'molecularStage'): string {
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw new Error('Invalid identifier');
  // The host may install a native rope kernel as globalThis.__ropeHost; the stage captures it and removes the
  // global before scene code runs, so scene code reaches it only through validated stage calls.
  return `const ${name} = (() => { const ropeHost = typeof globalThis.__ropeHost === 'object' && globalThis.__ropeHost ? globalThis.__ropeHost : undefined; delete globalThis.__ropeHost; const kit = (${createMolecularKit.toString()})(); const choreography = (${createChoreography.toString()})(kit); const rope = (${createRopeKit.toString()})(kit); return (${createMolecularStage.toString()})({ kit, choreography, rope, ropeHost }).stage; })();`;
}

/** Host-side convenience (tests, node tools): a stage bound to fresh kit/choreography instances. */
export function stage(s: unknown, options?: StageOptions) {
  const kit = createMolecularKit();
  return createMolecularStage({ kit, choreography: createChoreography(kit), rope: createRopeKit(kit) }).stage(s, options);
}
