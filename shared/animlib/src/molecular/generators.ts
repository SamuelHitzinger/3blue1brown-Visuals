/** Registration of the content-layer atom generators with an engine registry. */
import { registerAtomGenerator as localRegister, type AtomDependencies, type AtomDeformerFactory, type AtomGenerator, type AtomParamValidator, type RegisterAtomGenerator } from './contract.js';
import { BLOB_VERSION, generateBlob, validateBlobParams } from './blob.js';
import { CROWD_SPECIES_VERSION, generateCrowdSpecies, validateCrowdSpeciesParams } from './crowd.js';
import { createDnaDeformer, DNA_VERSION, generateDna, validateDnaParams } from './dna.js';
import { generateMembrane, MEMBRANE_VERSION, validateMembraneParams } from './membrane.js';
import { createHelicalAssemblyDeformer, generateHelicalAssembly, generateSubunit, HELICAL_ASSEMBLY_VERSION, SUBUNIT_VERSION, validateHelicalAssemblyParams, validateSubunitParams, type HelicalAssemblyParams } from './helical-assembly.js';

export interface MolecularGeneratorDefinition {
  name: 'dna' | 'blob' | 'crowd-species' | 'helical-assembly' | 'membrane' | 'subunit';
  version: number;
  generate: AtomGenerator;
  validate: AtomParamValidator;
  /** Progress scalars the generator understands. */
  progress: readonly string[];
  /** Optional per-frame deformer (contract extension): the engine updates positions/radii in place per progress. */
  deformer?: AtomDeformerFactory;
}

/** An asset subunit is a nested atoms dependency the engine resolves through the scene's asset lease. */
const subunitOf = (params: HelicalAssemblyParams, deps?: AtomDependencies) => {
  const asset = params?.subunit?.asset;
  if (asset === undefined) return undefined;
  if (!deps) throw new Error(`helical-assembly subunit asset ${asset} needs an engine-resolved atoms dependency`);
  return { subunit: deps.atoms(asset, params.subunit?.chains) };
};

export const MOLECULAR_GENERATORS: readonly MolecularGeneratorDefinition[] = Object.freeze([
  { name: 'dna', version: DNA_VERSION, generate: params => generateDna(params), validate: params => validateDnaParams(params), progress: ['opening', 'invasion', 'synthesis', 'resection', '<segment.progress>', '<fill|trim.progress>'], deformer: params => createDnaDeformer(params) },
  { name: 'blob', version: BLOB_VERSION, generate: params => generateBlob(params), validate: params => validateBlobParams(params), progress: [] },
  { name: 'crowd-species', version: CROWD_SPECIES_VERSION, generate: params => generateCrowdSpecies(params), validate: params => validateCrowdSpeciesParams(params), progress: [] },
  { name: 'helical-assembly', version: HELICAL_ASSEMBLY_VERSION, generate: (params, _progress, deps) => generateHelicalAssembly(params, subunitOf(params, deps)),
    validate: (params, context) => validateHelicalAssemblyParams(params, context), progress: ['assembled'], deformer: (params, deps) => createHelicalAssemblyDeformer(params, subunitOf(params, deps)) },
  { name: 'subunit', version: SUBUNIT_VERSION, generate: (params, _progress, deps) => generateSubunit(params, deps), validate: (params, context) => validateSubunitParams(params, context), progress: [] },
  { name: 'membrane', version: MEMBRANE_VERSION, generate: params => generateMembrane(params), validate: params => validateMembraneParams(params), progress: [] },
]);

/**
 * Register every content generator (and its deformer). Pass the engine's `registerAtomGenerator`
 * (molecular-resources.ts); defaults to the local registry used by tests.
 */
export function registerMolecularGenerators(register: RegisterAtomGenerator = localRegister): void {
  for (const g of MOLECULAR_GENERATORS) register(g.name, g.version, g.generate, g.validate, g.deformer ? { deformer: g.deformer } : undefined);
}
