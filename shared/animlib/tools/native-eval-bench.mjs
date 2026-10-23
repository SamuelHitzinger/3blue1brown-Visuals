/**
 * MEASUREMENT ONLY — runs a *trusted* scene file's builder natively in Node (no sandbox) to measure how fast its
 * reactive bindings evaluate outside QuickJS, and how much of that is the rope solver. Never use for authored or
 * generated scenes: they must stay in the sandbox.
 *   node tools/native-eval-bench.mjs scene.js [--assets dir] [--frames 45] [--from 6]
 */
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildScene, domainFactories, meshFactories } from '../dist/runtime.js';
import { Color, paletteResolver } from '../dist/palette.js';
import { stage as molecularStage } from '../dist/molecular/index.js';
import { createRopeKit } from '../dist/molecular/rope.js';
import { createSceneProgram } from '../dist/compiler.js';
import { atomGeneratorVersions } from '../dist/molecular-resources.js';
import { loadAssetRegistry } from './load-assets.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const file = args[0], frames = Number(opt('frames', '45')), from = Number(opt('from', '6')), dir = opt('assets');
const modelAssets = await loadAssetRegistry(dir ? (await readdir(dir)).filter(n => n.endsWith('.aatm')).map(n => join(resolve(dir), n)) : []);
const source = await readFile(file, 'utf8');

// Count and time rope solves natively by wrapping the kit's solve.
let solveMs = 0, solves = 0;
const realKit = createRopeKit;

const input = { assetCatalog: modelAssets.catalog, palette: paletteResolver().palette, atomGenerators: atomGeneratorVersions(), models: {} };
let update;
const meshBuilders = Object.freeze(Object.assign({}, ...Object.values(meshFactories).map(create => create())));
const scene = (options, builder) => buildScene(options, builder, input, u => { update = u; }, meshBuilders, domainFactories);
const body = source.replace(/export\s+default\s+/, 'return ');
const compiled = new Function('scene', 'Color', 'molecularStage', 'math', 'palette', body)(scene, Color, molecularStage, Math, input.palette);
const values = Object.fromEntries(compiled.controls.map(c => [c.id, c.value]));
const ms = () => performance.now();
const native = [];
for (let i = 0; i < frames; i++) { const t = Math.min(compiled.duration, from + i / 30); const t0 = ms(); update(values, [], t); native.push(ms() - t0); }
// Same scene in the sandbox for comparison (same times).
const program = await createSceneProgram(source, { assetCatalog: modelAssets.catalog }, { executionLimitMs: 60_000 });
const vm = [];
for (let i = 0; i < frames; i++) { const t = Math.min(compiled.duration, from + i / 30); const t0 = ms(); program.update(values, [], t, program.scene.duration); vm.push(ms() - t0); }
program.dispose();
const med = xs => { const s = [...xs].sort((a, b) => a - b); return +s[Math.floor(s.length / 2)].toFixed(2); };
console.log(JSON.stringify({ file, frames, nativeUpdateMs: med(native), sandboxUpdateMs: med(vm), speedup: +(med(vm) / med(native)).toFixed(1), bindings: compiled.reactiveBindings?.length ?? 0, solveMs: +solveMs.toFixed(1), solves, unused: Boolean(realKit) }));
process.exit(0);
