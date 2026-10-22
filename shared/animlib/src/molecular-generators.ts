/** Registration point for the engine's atom generators (`dna`, `blob`, `crowd-species`, `helical-assembly`).
 * compiler.ts imports this file, so every realm that compiles or renders scenes (host page, compiler worker,
 * Node review/export tools, backend validation) registers the same generators and versions. */
import { registerAtomGenerator } from './molecular-resources.js';
import { registerMolecularGenerators } from './molecular/generators.js';

registerMolecularGenerators(registerAtomGenerator);
