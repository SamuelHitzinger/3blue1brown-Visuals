/** Registration point for the engine's atom generators (`dna`, `blob`, `crowd-species`, `helical-assembly`, …).
 * Import generator modules here for their registerAtomGenerator side effects: compiler.ts imports this file,
 * so every realm that compiles or renders scenes (host page, compiler worker, Node review/export tools,
 * backend validation) registers the same generators and versions. */
export {};
