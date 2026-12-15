#!/usr/bin/env node
/**
 * animlib — the agent-facing command line. Every command prints exactly one JSON object on stdout (progress and
 * logs go to stderr) and exits with a typed code:
 *   0 ok (and every mandatory check passed)   1 completed, a mandatory check failed   2 invalid arguments/config/schema
 *   3 invalid scene (compile/runtime/budget)  4 unavailable asset, GPU, encoder or I/O 5 mandatory evidence unknown
 *   6 internal tool defect
 * Run `animlib help` for the commands.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile, copyFile, stat } from 'node:fs/promises';
import { basename, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { Workbench } from '../workbench/workbench.js';
import { validateAssertion, ASSERTION_KINDS, ASSERTION_DOC } from '../verify/assertions.js';
import type { Assertion, AssertionResult } from '../verify/assertions.js';
import type { AssetRegistry } from '../core.js';
import { loadConfig, InputError } from './config.js';
import type { ShotConfig } from './config.js';
import { loadTopics, lookup } from './docs.js';
import { bindTarget, loadTargets, machineVerdict } from './targets.js';
import { suggestFor } from './suggest.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SCHEMA = 'animlib.cli/1';
const EXIT = { ok: 0, failed: 1, input: 2, scene: 3, dependency: 4, unknown: 5, internal: 6 } as const;

class SceneError extends Error { constructor(message: string, readonly diagnostic?: unknown) { super(message); } }
class DependencyError extends Error {}

interface Artifact { id: string; kind: string; mimeType: string; path: string; absolutePath: string; sha256: string; bytes: number; width?: number; height?: number; tiles?: { rectPx: [number, number, number, number]; time: number; frame?: number }[] }

const sha = (b: string | Buffer | Uint8Array) => createHash('sha256').update(b).digest('hex');
const slash = (p: string) => p.replace(/\\/g, '/');

function parseArgs(argv: string[]) {
  const positional: string[] = [], flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); if (v !== undefined) flags[k] = v; else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[k] = argv[++i]; else flags[k] = true; }
    else positional.push(a);
  }
  return { positional, flags };
}
const str = (v: string | true | undefined, name: string) => { if (v === true) throw new InputError(`--${name} needs a value`); return v; };
const numbers = (v: string | true | undefined, name: string) => { const s = str(v, name); if (s === undefined) return undefined; const xs = s.split(',').map(Number); if (!xs.length || xs.some(x => !Number.isFinite(x))) throw new InputError(`--${name} takes comma-separated numbers, e.g. --${name} 0.5,2,4`); return xs; };

async function packageVersion() { try { return JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version as string; } catch { return 'unknown'; } }
/** Identity of the engine and tooling that produced a result: every built module and tool, by content. */
async function buildId() {
  const files: string[] = [];
  const walk = async (dir: string): Promise<void> => { for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) { const p = join(dir, e.name); if (e.isDirectory()) await walk(p); else if (/\.(js|mjs)$/.test(e.name)) files.push(p); } };
  await walk(join(ROOT, 'dist')); await walk(join(ROOT, 'tools'));
  files.sort();
  const parts = await Promise.all(files.map(async f => `${slash(relative(ROOT, f))}:${sha(await readFile(f))}`));
  return sha(parts.join('\n')).slice(0, 16);
}

async function readScene(path: string | undefined): Promise<{ path: string; source: string }> {
  if (!path) throw new InputError('A scene file is required, e.g. `animlib compile scene.js --config shot.json`.');
  const file = resolve(path);
  try { return { path: file, source: await readFile(file, 'utf8') }; } catch (e) { throw new InputError(`Cannot read scene ${path}: ${(e as Error).message}`); }
}

async function registry(config: ShotConfig): Promise<AssetRegistry | undefined> {
  if (!config.assets.length) return undefined;
  for (const a of config.assets) await stat(a).catch(() => { throw new DependencyError(`Asset not found: ${a} (paths in shot.json resolve relative to the config file)`); });
  const ASSETS = join(ROOT, 'tools/load-assets.mjs');
  const mod = await import(new URL(`file:///${ASSETS.replace(/\\/g, '/')}`).href) as { loadAssetRegistry(paths: string[]): Promise<AssetRegistry> };
  try { return await mod.loadAssetRegistry(config.assets); } catch (e) { throw new DependencyError(`Cannot load assets: ${(e as Error).message}`); }
}
async function assetsDigest(config: ShotConfig) { const parts: string[] = []; for (const a of config.assets) parts.push(`${basename(a)}:${sha(await readFile(a).catch(() => Buffer.from('')))}`); return sha(parts.join('\n')); }

async function bench(config: ShotConfig) {
  return new Workbench(await registry(config), { width: config.viewport[0], height: config.viewport[1] }, { ...(config.input.seed !== undefined ? { seed: config.input.seed } : {}), ...(config.input.controls ? { controls: config.input.controls } : {}) });
}
/** A failed compile with, for unknown API names, the closest real ones and where to read about them. */
async function explain(report: Awaited<ReturnType<Workbench['compile']>>, source: string, config?: ShotConfig) {
  const missing = report.diagnostic && /Missing (atoms|model|image) asset: ([^\s]+)/.exec(report.diagnostic.message);
  if (missing) return { ...report, missingAsset: missing[2], diagnostic: { ...report.diagnostic!, hint: `The scene uses ${missing[1]} asset "${missing[2]}", which is not loaded. Add its file (${missing[1] === 'atoms' ? `${missing[2]}.aatm` : 'its package manifest'}; the asset id is the file name) to "assets" in shot.json. Loaded: ${config?.assets.length ? config.assets.map(a => basename(a)).join(', ') : 'none'}.` } };
  const suggestion = report.diagnostic ? await suggestFor(report.diagnostic, source).catch(() => undefined) : undefined;
  if (!suggestion) return report;
  const names = suggestion.candidates.map(c => `\`${c.symbol}\``).join(', ');
  const hint = suggestion.owners?.length ? `\`${suggestion.unknown}\` failed: \`${suggestion.unknown.split('.').pop()}\` exists only on ${suggestion.owners.map(o => `\`${o}\``).join(', ')} — \`${suggestion.unknown.split('.')[0]}\` is something else here. Read \`animlib docs ${suggestion.unknown.split('.').pop()}\`.`
    : suggestion.candidates.length ? `\`${suggestion.unknown}\` is not part of the API. Did you mean ${names}? Read \`animlib docs ${suggestion.candidates[0].symbol.split('.').pop()}\`.` : `\`${suggestion.unknown}\` is not part of the API; search \`animlib docs <topic>\`.`;
  return { ...report, suggestion, diagnostic: { ...report.diagnostic!, hint } };
}
/**
 * Errors while rendering: scene errors stay scene errors (exit 3) — a binding can fail at a time compile never
 * sampled — and only GPU, encoder and I/O failures are dependencies (exit 4).
 */
function classify(e: unknown, what: 'look' | 'render'): Error {
  if (e instanceof InputError || e instanceof SceneError || e instanceof DependencyError) return e as Error;
  const err = e as Error & { code?: string; diagnostic?: unknown }, msg = err?.message ?? String(e);
  if (err?.name === 'SceneCompileError') return new SceneError(msg, err.diagnostic);
  if (err?.code || /adapter|webgpu|gpu device|device lost|dawn|ffmpeg|spawn|encoder/i.test(msg)) return new DependencyError(`${what} failed in the renderer or encoder (run \`animlib doctor --gpu${what === 'render' ? ' --ffmpeg' : ''}\`): ${msg}`);
  return new SceneError(`The scene failed while rendering frames (${what}): ${msg}`);
}
/** Flags each command accepts; anything else is an input error (a typo must not silently fall back to defaults). */
const FLAGS: Record<string, string[]> = {
  help: [], doctor: ['gpu', 'ffmpeg'], docs: ['limit'], recipes: [], new: ['recipe', 'target'], compile: ['config'],
  check: ['config', 'assertions'], look: ['config', 'times', 'strip', 'stills', 'out'], render: ['config', 'out', 'size', 'fps'], target: ['config'],
};
async function compiled(wb: Workbench, source: string, config?: ShotConfig) {
  const report = await wb.compile(source);
  if (!report.ok) { const r = await explain(report, source, config); if ('missingAsset' in r) throw new DependencyError(r.diagnostic!.hint!); throw new SceneError(r.error ?? 'Scene failed to compile', { ...r.diagnostic, ...('suggestion' in r ? { suggestion: r.suggestion } : {}) }); }
  return report;
}

async function writeArtifact(outDir: string, name: string, kind: string, png: Buffer, extra: Partial<Artifact> = {}): Promise<Artifact> {
  await mkdir(outDir, { recursive: true });
  const path = join(outDir, name);
  await writeFile(path, png);
  return { id: name.replace(/\.png$/, ''), kind, mimeType: 'image/png', path: relative(process.cwd(), path).replace(/\\/g, '/'), absolutePath: path.replace(/\\/g, '/'), sha256: sha(png), bytes: png.length, ...extra };
}

/** Results with a stable shape: interval coverage, metric with units and limit, witness time, limitations. */
function shapeResult(id: string, a: Assertion, r: AssertionResult, required = true) {
  const limitations: string[] = [];
  if (a.kind === 'contact' || a.kind === 'ropeIntegrity') limitations.push('World-atom measurement; shader-level per-atom wiggle is not included.');
  if (a.kind === 'legible') limitations.push('Measures projected glyph (em) height, not visual contrast or occlusion.');
  if (a.kind === 'safeArea') limitations.push('Measures projected screen bounding boxes against the inset frame.');
  if (a.kind === 'onScreen' || a.kind === 'exists') limitations.push('Occlusion by other geometry is not measured.');
  if (a.kind === 'smooth') limitations.push('Tracks the bounding-box centre; local deformation and rotation are not measured.');
  return { id, kind: a.kind, required, status: r.status, during: a.during, coverage: r.coverage,
    ...(r.measured !== undefined ? { metric: { value: Number.isFinite(r.measured) ? r.measured : String(r.measured), unit: r.unit, limit: r.limit } } : {}),
    ...(r.worstAt !== undefined ? { witness: { time: r.worstAt } } : {}), detail: r.detail, limitations, docs: [`assertions.${a.kind}`] };
}

async function loadAssertions(path: string | undefined): Promise<Assertion[]> {
  if (!path) throw new InputError('--assertions <file.json> is required: a JSON array of assertions (see `animlib docs assertions`).');
  let raw: unknown;
  try { raw = JSON.parse(await readFile(resolve(path), 'utf8')); } catch (e) { throw new InputError(`Cannot read assertions ${path}: ${(e as Error).message}`); }
  const list = Array.isArray(raw) ? raw : (raw as { assertions?: unknown[] })?.assertions;
  if (!Array.isArray(list)) throw new InputError('Assertions file must be a JSON array (or { "assertions": [...] }).');
  return list.map((a, i) => { try { return validateAssertion(a, `assertions[${i}]`); } catch (e) { throw new InputError(`${(e as Error).message}\n${ASSERTION_DOC}`); } });
}

const HELP = `animlib <command> [args] — every command prints one JSON object on stdout.
  doctor [--gpu] [--ffmpeg]                         what works on this machine (compile always; GPU / encoder on request)
  docs [query] [--limit 6000]                       topic index, or the best topics for an API symbol / topic / id
  recipes                                           runnable starting points (scene + shot.json)
  new <dir> --recipe <id> [--target <id>]           copy a recipe into <dir> as scene.js + shot.json
  compile <scene.js> [--config shot.json]           duration, sampled element ids, structured diagnostics
  check <scene.js> --assertions a.json [--config]   typed assertion results (pass | fail | unknown)
  look <scene.js> [--times 1,2,3] [--strip 2.5] [--stills] [--out dir] [--config]
                                                    PNG contact sheet (+ motion strip, full-size stills) and a
                                                    per-element layout readout at the same times
  render <scene.js> --out film.mp4 [--size 1280x720] [--fps 30] [--config]
  target list | target show <id> | target check <id> <scene.js> --config shot.json
Exit codes: 0 ok, 1 mandatory check failed, 2 bad input, 3 invalid scene, 4 missing dependency, 5 evidence unknown, 6 internal.`;

async function run(command: string, positional: string[], flags: Record<string, string | true>) {
  const configPath = str(flags.config, 'config');
  switch (command) {
    case 'help': case '--help': case '-h': case undefined: return { result: { help: HELP, assertionKinds: ASSERTION_KINDS } };
    case 'doctor': {
      const checks: Record<string, { ok: boolean; detail: string }> = {};
      checks.node = { ok: Number(process.versions.node.split('.')[0]) >= 22, detail: `Node ${process.versions.node} (22+ required)` };
      const wb = new Workbench(undefined);
      const c = await wb.compile(`export default scene({ mode: '2d' }, s => { s.circle('c', { radius: 1 }); s.wait(1); });`);
      checks.compile = { ok: c.ok, detail: c.ok ? 'QuickJS sandbox compiles scenes' : c.error ?? 'compile failed' };
      if (flags.gpu) { try { const shots = await wb.stills(`export default scene({ mode: '2d' }, s => { s.circle('c', { radius: 1 }); s.wait(1); });`, [0.5], { width: 64, height: 64 }); checks.gpu = { ok: shots.length === 1, detail: 'Native WebGPU renders a frame' }; } catch (e) { checks.gpu = { ok: false, detail: `No native WebGPU adapter: ${(e as Error).message}` }; } finally { await wb.dispose(); } }
      if (flags.ffmpeg) { const ff = process.env.FFMPEG ?? 'ffmpeg', r = spawnSync(ff, ['-version'], { encoding: 'utf8' }); checks.ffmpeg = { ok: r.status === 0, detail: r.status === 0 ? `${ff}: ${r.stdout.split('\n')[0]}` : `ffmpeg not runnable (${ff}); set FFMPEG to its path` }; }
      const failed = Object.entries(checks).filter(([, v]) => !v.ok).map(([k]) => k);
      return { result: { checks }, exit: failed.length ? EXIT.dependency : EXIT.ok };
    }
    case 'docs': {
      const limit = flags.limit !== undefined ? Number(str(flags.limit, 'limit')) : 6000;
      if (!(Number.isFinite(limit) && limit >= 200)) throw new InputError('--limit takes a number of characters ≥ 200');
      const r = lookup(await loadTopics(join(ROOT, 'docs')), positional.join(' ') || undefined, limit);
      return { result: r, exit: positional.length && !r.topics.length ? EXIT.input : EXIT.ok };
    }
    case 'recipes': {
      const dir = join(ROOT, 'recipes'), list = [];
      for (const d of (await readdir(dir, { withFileTypes: true }).catch(() => [])).filter(x => x.isDirectory())) {
        const meta = JSON.parse(await readFile(join(dir, d.name, 'recipe.json'), 'utf8').catch(() => '{}'));
        list.push({ id: d.name, ...meta });
      }
      return { result: { recipes: list } };
    }
    case 'new': {
      const dir = positional[0], recipe = str(flags.recipe, 'recipe');
      if (!dir || !recipe) throw new InputError('Usage: animlib new <dir> --recipe <id> [--target <id>] (see `animlib recipes`).');
      const from = join(ROOT, 'recipes', recipe);
      const files = await readdir(from).catch(() => { throw new InputError(`Unknown recipe ${recipe} (see \`animlib recipes\`).`); });
      await mkdir(dir, { recursive: true });
      const written: string[] = [];
      for (const f of files.filter(f => f !== 'recipe.json')) {
        const target = join(dir, f);
        if (await stat(target).then(() => true, () => false)) throw new InputError(`${target} exists; choose an empty directory.`);
        await copyFile(join(from, f), target); written.push(target.replace(/\\/g, '/'));
      }
      // shot.json: target bindings from the recipe (or placeholders that fail clearly), and asset paths that resolve.
      const shotPath = join(dir, 'shot.json'), cfg = JSON.parse(await readFile(shotPath, 'utf8').catch(() => '{"schemaVersion":"animlib.shot/1"}'));
      const meta = JSON.parse(await readFile(join(from, 'recipe.json'), 'utf8').catch(() => '{}')) as { bindings?: Record<string, { roles: Record<string, string>; events: Record<string, unknown> }> };
      let binding: string | undefined;
      if (flags.target) {
        const id = str(flags.target, 'target')!, t = (await loadTargets(join(ROOT, 'targets'))).find(x => x.id === id);
        if (!t) throw new InputError(`Unknown target ${id}; see \`animlib target list\`.`);
        cfg.target = id;
        const given = meta.bindings?.[id];
        cfg.roles = given?.roles ?? Object.fromEntries(Object.entries(t.roles).map(([k, r]) => [k, `TODO: ${r.description}`]));
        cfg.events = given?.events ?? Object.fromEntries(Object.keys(t.events).map(k => [k, [`mark:${k}-start`, `mark:${k}-end`]]));
        binding = given ? 'from the recipe' : 'placeholders: bind every role to an element id or selection, and record each event with s.mark(name) in the scene';
      }
      const assets: { file: string; found: boolean }[] = [];
      cfg.assets = await Promise.all((cfg.assets ?? []).map(async (a: string) => {
        const name = basename(a), here = resolve(dir, a);
        const candidates = [here, join(process.cwd(), 'structures', name), join(dir, 'structures', name), join(dir, '..', 'structures', name), join(process.cwd(), name)];
        for (const c of candidates) if (await stat(c).then(() => true, () => false)) { assets.push({ file: slash(c), found: true }); return slash(relative(resolve(dir), c)); }
        assets.push({ file: slash(here), found: false }); return a;
      }));
      await writeFile(shotPath, JSON.stringify(cfg, null, 2) + '\n');
      const missing = assets.filter(a => !a.found);
      return { result: { recipe, files: written, assets, ...(binding ? { binding } : {}),
        next: missing.length ? `Prepare ${missing.map(m => basename(m.file)).join(', ')} (see the recipe's assets) and put them in ./structures, then fix "assets" in ${slash(shotPath)}.` : `animlib compile ${slash(join(dir, 'scene.js'))} --config ${slash(shotPath)}` } };
    }
    case 'compile': {
      const scene = await readScene(positional[0] ?? (await loadConfig(configPath)).scene), config = await loadConfig(configPath);
      const report = await (await bench(config)).compile(scene.source);
      if (!report.ok) { const r = await explain(report, scene.source, config); return { result: r, exit: 'missingAsset' in r ? EXIT.dependency : EXIT.scene, scene, config }; }
      return { result: report, scene, config };
    }
    case 'check': {
      const config = await loadConfig(configPath), scene = await readScene(positional[0] ?? config.scene), assertions = await loadAssertions(str(flags.assertions, 'assertions'));
      const wb = await bench(config); await compiled(wb, scene.source, config);
      const results = await wb.check(scene.source, assertions);
      const checks = results.map((r, i) => shapeResult(`a${i}`, assertions[i], r));
      const verdict = machineVerdict(results.map(result => ({ required: true, result })));
      return { result: { verdict, checks }, exit: verdict === 'pass' ? EXIT.ok : verdict === 'fail' ? EXIT.failed : EXIT.unknown, scene, config };
    }
    case 'look': {
      const config = await loadConfig(configPath), scene = await readScene(positional[0] ?? config.scene);
      const wb = await bench(config), report = await compiled(wb, scene.source, config), d = report.duration!;
      const requested = numbers(flags.times, 'times') ?? Array.from({ length: 6 }, (_, i) => d * (i + 0.5) / 6), times = requested.slice(0, 12);
      const requestedStrips = numbers(flags.strip, 'strip') ?? [], strips = requestedStrips.slice(0, 3);
      const out = resolve(str(flags.out, 'out') ?? join('look', sha(scene.source).slice(0, 10)));
      try {
        const artifacts: Artifact[] = [];
        const look = await wb.look(scene.source, times, strips);
        const cell = 480, cellH = Math.round(cell * config.viewport[1] / config.viewport[0]);
        artifacts.push(await writeArtifact(out, 'sheet.png', 'contact-sheet', look.sheet, { tiles: look.times.map((t, i) => ({ rectPx: [(i % 3) * cell, Math.floor(i / 3) * cellH, cell, cellH] as [number, number, number, number], time: t, frame: Math.round(t * config.fps) })) }));
        for (const [k, s] of look.strips.entries()) artifacts.push(await writeArtifact(out, `strip-${k + 1}.png`, 'motion-strip', s.image, { tiles: s.times.map((t, i) => ({ rectPx: [i * 320, 0, 320, Math.round(320 * config.viewport[1] / config.viewport[0])] as [number, number, number, number], time: t, frame: Math.round(t * config.fps) })) }));
        // Stills are named by index and exact time, so nearby witness times never overwrite each other.
        if (flags.stills) for (const [k, s] of (await wb.stills(scene.source, times)).entries()) artifacts.push(await writeArtifact(out, `still-${k + 1}-${s.time.toFixed(4)}s.png`, 'still', s.png, { width: s.width, height: s.height, tiles: [{ rectPx: [0, 0, s.width, s.height], time: s.time, frame: Math.round(s.time * config.fps) }] }));
        const layout = await wb.layout(scene.source, look.times);
        return { result: { duration: d, requestedTimes: requested, times: look.times, truncatedTimes: Math.max(0, requested.length - look.times.length), requestedStrips, truncatedStrips: Math.max(0, requestedStrips.length - look.strips.length), layout, occlusion: 'unmeasured' }, artifacts, scene, config };
      } catch (e) { throw classify(e, 'look'); } finally { await wb.dispose(); }
    }
    case 'render': {
      const config = await loadConfig(configPath), scene = await readScene(positional[0] ?? config.scene), outFile = str(flags.out, 'out');
      if (!outFile) throw new InputError('--out <file.mp4> is required.');
      const size = str(flags.size, 'size')?.split('x').map(Number) ?? config.viewport, fps = flags.fps !== undefined ? Number(str(flags.fps, 'fps')) : config.fps;
      if (size.length !== 2 || size.some(v => !Number.isInteger(v) || v < 16)) throw new InputError('--size takes WIDTHxHEIGHT, e.g. 1280x720');
      if (!(Number.isInteger(fps) && fps >= 1 && fps <= 120)) throw new InputError('--fps takes an integer 1–120');
      // The evaluation conditions reported are the effective ones (command-line size and fps applied).
      const effective: ShotConfig = { ...config, viewport: [size[0], size[1]], fps };
      const wb = await bench(effective); await compiled(wb, scene.source, effective);
      try {
        const r = await wb.render(scene.source, resolve(outFile), { width: size[0], height: size[1], fps, ffmpeg: process.env.FFMPEG, onProgress: (i, n) => { if (i % (fps * 5) === 0) process.stderr.write(`frame ${i}/${n}\n`); } });
        const bytes = await readFile(resolve(outFile));
        return { result: r, artifacts: [{ id: basename(outFile), kind: 'video', mimeType: 'video/mp4', path: slash(relative(process.cwd(), resolve(outFile))), absolutePath: slash(resolve(outFile)), sha256: sha(bytes), bytes: bytes.length, width: size[0], height: size[1] }], scene, config: effective };
      } catch (e) { throw classify(e, 'render'); } finally { await wb.dispose(); }
    }
    case 'target': {
      const sub = positional[0], targets = await loadTargets(join(ROOT, 'targets'));
      if (sub === 'list') return { result: { targets: targets.map(t => ({ id: t.id, title: t.title, reference: t.reference, capabilities: t.capabilities?.filter(c => c.status !== 'available').map(c => `${c.id}: ${c.status}`) ?? [] })) } };
      const t = targets.find(x => x.id === positional[1]);
      if (!t) throw new InputError(`Unknown target ${positional[1] ?? '(none)'}; see \`animlib target list\`.`);
      if (sub === 'show') return { result: t };
      if (sub !== 'check') throw new InputError('Usage: animlib target list | show <id> | check <id> <scene.js> --config shot.json');
      const config = await loadConfig(configPath), scene = await readScene(positional[2] ?? config.scene);
      if (!configPath) throw new InputError('target check needs --config shot.json binding the target roles and events.');
      const wb = await bench(config), report = await compiled(wb, scene.source, config);
      const bound = bindTarget(t, config, report.duration!, report.marks ?? {});
      const results = await wb.check(scene.source, bound.map(b => b.assertion));
      const checks = bound.map((b, i) => shapeResult(b.id, b.assertion, results[i], b.required));
      const verdict = machineVerdict(bound.map((b, i) => ({ required: b.required, result: results[i] })));
      return { result: { target: t.id, revision: t.revision, targetSha256: sha(JSON.stringify(t)), machineVerdict: verdict, reviewVerdict: 'pending', acceptance: verdict === 'pass' ? 'needs-review' : verdict === 'fail' ? 'rejected' : 'incomplete',
        checks, visualRequirements: t.visualRequirements, mustShow: t.mustShow }, exit: verdict === 'pass' ? EXIT.ok : verdict === 'fail' ? EXIT.failed : EXIT.unknown, scene, config };
    }
    default: throw new InputError(`Unknown command ${command}.\n${HELP}`);
  }
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest);
  const tool = { name: 'animlib', version: await packageVersion(), buildId: await buildId() };
  let envelope: Record<string, unknown>, code: number;
  try {
    // `animlib <command> --help`: that command's usage lines (and the exit codes), without running it.
    const known = FLAGS[command ?? 'help'] ?? (command === '--help' || command === '-h' ? [] : undefined), unknownFlags = Object.keys(flags).filter(f => !['compact', 'help', 'h'].includes(f) && !(known ?? []).includes(f));
    if (known && unknownFlags.length) throw new InputError(`Unknown flag${unknownFlags.length > 1 ? 's' : ''} ${unknownFlags.map(f => `--${f}`).join(', ')} for \`${command}\` (accepted: ${known.length ? known.map(f => `--${f}`).join(', ') : 'none'}, --compact, --help).`);
    const usage = flags.help === true || flags.h === true ? { result: { command, usage: HELP.split('\n').filter((l, i, all) => l.startsWith(`  ${command} `) || (l.startsWith('    ') && all.slice(0, i).reverse().find(x => !x.startsWith('    '))?.startsWith(`  ${command} `))).join('\n') || HELP, exitCodes: HELP.split('\n').pop() } } : undefined;
    const r = (usage ?? await run(command, positional, flags)) as { result: unknown; exit?: number; artifacts?: Artifact[]; scene?: { path: string; source: string }; config?: ShotConfig };
    const input = r.scene || r.config ? { ...(r.scene ? { scene: r.scene.path.replace(/\\/g, '/'), sourceSha256: sha(r.scene.source) } : {}), ...(r.config ? { config: r.config.path?.replace(/\\/g, '/') ?? null, configSha256: sha(JSON.stringify(r.config)), assetsSha256: await assetsDigest(r.config), resolved: { assets: r.config.assets.map(a => a.replace(/\\/g, '/')), input: r.config.input, viewport: r.config.viewport, fps: r.config.fps } } : {}) } : undefined;
    code = r.exit ?? EXIT.ok;
    envelope = { schemaVersion: SCHEMA, command: command ?? 'help', status: 'completed', tool, ...(input ? { input } : {}), result: r.result, diagnostics: [], artifacts: r.artifacts ?? [] };
  } catch (e) {
    const err = e as Error;
    code = e instanceof InputError ? EXIT.input : e instanceof SceneError ? EXIT.scene : e instanceof DependencyError ? EXIT.dependency : EXIT.internal;
    const kind = e instanceof InputError ? 'input' : e instanceof SceneError ? 'scene' : e instanceof DependencyError ? 'dependency' : 'internal';
    envelope = { schemaVersion: SCHEMA, command: command ?? 'help', status: 'error', tool, result: null, diagnostics: [{ kind, message: err.message, ...(e instanceof SceneError && e.diagnostic ? { compile: e.diagnostic } : {}), ...(kind === 'internal' ? { stack: err.stack?.split('\n').slice(0, 6).join('\n') } : {}) }], artifacts: [] };
  }
  process.stdout.write(JSON.stringify(envelope, null, flags.compact ? 0 : 2) + '\n');
  process.exitCode = code;
}

main();
