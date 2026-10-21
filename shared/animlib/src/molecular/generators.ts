/** Registration of the content-layer atom generators with an engine registry. */
import { registerAtomGenerator as localRegister, attachAtomDeformer, type AtomDeformerFactory, type AtomGenerator, type AtomParamValidator, type RegisterAtomGenerator } from './contract.js';
import { BLOB_VERSION, generateBlob, validateBlobParams } from './blob.js';
import { CROWD_SPECIES_VERSION, generateCrowdSpecies, validateCrowdSpeciesParams } from './crowd.js';
import { createDnaDeformer, DNA_VERSION, generateDna, validateDnaParams } from './dna.js';
import { createHelicalAssemblyDeformer, generateHelicalAssembly, HELICAL_ASSEMBLY_VERSION, validateHelicalAssemblyParams } from './helical-assembly.js';

export interface MolecularGeneratorDefinition {
  name: 'dna' | 'blob' | 'crowd-species' | 'helical-assembly';
  version: number;
  generate: AtomGenerator;
  validate: AtomParamValidator;
  /** Progress scalars the generator understands. */
  progress: readonly string[];
  /** Optional per-frame deformer (contract extension). */
  deformer?: AtomDeformerFactory;
}

export const MOLECULAR_GENERATORS: readonly MolecularGeneratorDefinition[] = Object.freeze([
  { name: 'dna', version: DNA_VERSION, generate: generateDna, validate: validateDnaParams, progress: ['opening', 'invasion', '<segment.progress>'], deformer: createDnaDeformer },
  { name: 'blob', version: BLOB_VERSION, generate: generateBlob, validate: validateBlobParams, progress: [] },
  { name: 'crowd-species', version: CROWD_SPECIES_VERSION, generate: generateCrowdSpecies, validate: validateCrowdSpeciesParams, progress: [] },
  { name: 'helical-assembly', version: HELICAL_ASSEMBLY_VERSION, generate: params => generateHelicalAssembly(params), validate: validateHelicalAssemblyParams, progress: ['assembled'], deformer: params => createHelicalAssemblyDeformer(params) },
]);

/**
 * Register every content generator. Pass the engine's `registerAtomGenerator`
 * (molecular-resources.ts); defaults to the local registry used by tests.
 */
export function registerMolecularGenerators(register: RegisterAtomGenerator = localRegister): void {
  for (const g of MOLECULAR_GENERATORS) {
    register(g.name, g.version, g.generate, g.validate);
    if (register === localRegister && g.deformer) attachAtomDeformer(g.name, g.deformer);
  }
}
