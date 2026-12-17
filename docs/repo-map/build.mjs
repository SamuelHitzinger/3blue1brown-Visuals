#!/usr/bin/env node
/**
 * Builds the interactive repository map: `node docs/repo-map/build.mjs` → docs/repo-map/index.html (self-contained).
 *
 * Structure and import edges are scanned from the tracked files (`git ls-files`); grouping, descriptions, runtime
 * connections and pipelines come from architecture.mjs. Re-run after changing the code; edit architecture.mjs when
 * a file lands in the wrong group or a new runtime connection appears (the build warns about unplaced files and
 * unresolved references).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as arch from './architecture.mjs';

const ts = createRequire(import.meta.url)('typescript');

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const tracked = git('ls-files').split('\n').filter(Boolean).filter(f => !f.startsWith('docs/repo-map/'));
const trackedSet = new Set(tracked);
const warnings = [];

// ── Nodes ────────────────────────────────────────────────────────────────────────────────────────────────────
const nodes = new Map();
const add = node => { if (nodes.has(node.id)) throw new Error(`duplicate node ${node.id}`); nodes.set(node.id, node); return node; };
add({ id: 'repo', label: '3yellow3white', kind: 'root', desc: 'Explanatory film generator: topic in, film out. An LLM agent plans, writes, checks, reviews and renders short, labels-only explanatory animation films (molecular and cell biology, mathematics, physics) on a sandboxed, seekable animation engine.' });
for (const g of [...arch.groups, ...arch.externalGroups]) add({ kind: 'group', ...g });
for (const e of arch.externals) add({ ...e });

const CODE = /\.(ts|mts|js|mjs)$/;
const kindOf = f => /\.(test|browser|gpu|smoke)\.ts$|\/test\//.test(f) ? 'test'
  : CODE.test(f) ? 'code' : /\.md$/.test(f) ? 'doc' : /(^|\/)(package(-lock)?\.json|tsconfig[^/]*\.json|\.git\w+|vite[^/]*\.ts)$/.test(f) ? 'config' : 'data';

function place(file) {
  for (const [rule, group] of arch.placement) if (typeof rule === 'string' ? rule === file : rule.test(file)) return group;
  return undefined;
}

// Directories that become nested groups automatically (fixture sets, the test corpus), and collapsed blob folders.
const AUTO_DIRS = [['animlib.fixtures', 'shared/animlib/fixtures/']];
function ensureDirGroup(parent, base, relDir) {
  let id = parent;
  const parts = relDir.split('/').filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const gid = `${parent}:${parts.slice(0, i + 1).join('/')}`;
    if (!nodes.has(gid)) add({ id: gid, parent: id, label: `${parts[i]}/`, kind: 'group', path: base + parts.slice(0, i + 1).join('/') + '/', auto: true, desc: `Directory ${base}${parts.slice(0, i + 1).join('/')}/` });
    id = gid;
  }
  return id;
}

const blobs = new Map();
for (const file of tracked) {
  let group = place(file);
  if (!group) { warnings.push(`unplaced: ${file}`); continue; }
  if (!nodes.has(group)) throw new Error(`placement of ${file} names unknown group ${group}`);
  const blob = file.match(/^(.*\/blobs)\/[^/]+$/);
  for (const [g, base] of AUTO_DIRS) if (group === g && file.startsWith(base)) {
    const rel = (blob ? blob[1] : posix.dirname(file)).slice(base.length);
    group = ensureDirGroup(g, base, blob ? posix.dirname(rel) : rel);
  }
  if (blob) {
    const id = `${blob[1]}/*`;
    let b = blobs.get(id);
    if (!b) { b = add({ id, parent: group, label: 'blobs/*', kind: 'file', fileKind: 'data', path: id, files: 0, bytes: 0, lines: 0 }); blobs.set(id, b); }
    b.files++; b.bytes += statSync(join(ROOT, file)).size;
    b.desc = `${b.files} content-addressed binary blobs (${(b.bytes / 1024).toFixed(0)} KB): vertex, index and image payloads referenced by the manifests next to this folder.`;
    continue;
  }
  const label = /^shared\/animlib\/test\/corpus\//.test(file) ? `corpus/${posix.basename(file)}` : /^shared\/animlib\/test\/scenes\//.test(file) ? `scenes/${posix.basename(file)}` : posix.basename(file);
  add({ id: file, parent: group, label, kind: 'file', fileKind: kindOf(file), path: file });
}

// ── File contents: size, header, exports, imports ────────────────────────────────────────────────────────────
const fileNodes = [...nodes.values()].filter(n => n.kind === 'file' && !n.id.endsWith('/*'));
const BINARY = /\.(png|bin|wav|glb|gz|pdb|cif|snap)$/i;

function headerComment(src) {
  // The first comment block before any code other than imports (file headers sit above or just below the imports).
  const lines = src.replace(/^#!.*\n/, '').split('\n');
  const out = [];
  let inBlock = false, inImport = false;
  for (const raw of lines.slice(0, 60)) {
    const line = raw.trim();
    if (inBlock) { out.push(line.replace(/\*\/\s*$/, '').replace(/^\*\s?/, '')); if (line.includes('*/')) { inBlock = false; if (out.join(' ').length > 30) break; } continue; }
    if (inImport) { if (/from\s*['"][^'"]+['"];?\s*$/.test(line)) inImport = false; continue; }
    if (line.startsWith('/// <reference') || line.startsWith('// @ts-')) continue;
    if (line.startsWith('/*')) { inBlock = !line.includes('*/', 2); out.push(line.replace(/^\/\*\*?/, '').replace(/\*\/\s*$/, '')); if (!inBlock && out.join(' ').length > 30) break; continue; }
    if (line.startsWith('//')) { out.push(line.replace(/^\/\/\s?/, '')); continue; }
    if (!line) { if (out.join(' ').length > 30) break; continue; }
    if (/^(import|export)\b.*\bfrom\s*['"]|^import\s+['"]/.test(line)) { out.length = 0; continue; }
    if (/^import\b|^export\s+(type\s+)?\{/.test(line)) { out.length = 0; inImport = true; continue; }
    break;
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}
function markdownSummary(src) {
  const title = src.match(/^#\s+(.+)$/m)?.[1];
  const para = src.split(/\n\s*\n/).map(p => p.trim()).find(p => p && !p.startsWith('#') && !p.startsWith('|') && !p.startsWith('```'));
  const sections = [...src.matchAll(/^##\s+(.+)$/gm)].map(m => m[1].trim());
  return { desc: [title, para && para.replace(/\s+/g, ' ').slice(0, 320)].filter(Boolean).join(' — '), sections };
}
function jsonSummary(src) {
  try {
    const j = JSON.parse(src);
    if (j && typeof j === 'object' && !Array.isArray(j)) {
      const bits = [j.title, j.intent, j._comment, j.description].filter(x => typeof x === 'string');
      if (bits.length) return bits.join(' — ').slice(0, 400);
      if (j.name && j.description) return `${j.name}: ${j.description}`;
    }
  } catch { /* not JSON */ }
  return '';
}

/** Import/export declarations, dynamic import() calls and import types, read with the TypeScript parser. */
function parseImports(src, file) {
  const out = [];
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, false, /.m?ts$/.test(file) ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const spec = n => n && ts.isStringLiteral(n) ? n.text : null;
  const visit = node => {
    if (ts.isImportDeclaration(node)) {
      const s = spec(node.moduleSpecifier), clause = node.importClause;
      if (!clause) out.push({ spec: s, names: [], type: false, side: true });
      else {
        const names = [], typed = [];
        if (clause.name) { names.push('default'); typed.push(clause.isTypeOnly); }
        const nb = clause.namedBindings;
        if (nb && ts.isNamespaceImport(nb)) { names.push('*'); typed.push(clause.isTypeOnly); }
        if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) { names.push((el.propertyName ?? el.name).text); typed.push(clause.isTypeOnly || el.isTypeOnly); }
        out.push({ spec: s, names, type: typed.length > 0 && typed.every(Boolean) });
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const names = [], typed = [];
      if (node.exportClause && ts.isNamedExports(node.exportClause)) for (const el of node.exportClause.elements) { names.push((el.propertyName ?? el.name).text); typed.push(node.isTypeOnly || el.isTypeOnly); }
      else { names.push('*'); typed.push(node.isTypeOnly); }
      out.push({ spec: spec(node.moduleSpecifier), names, type: typed.every(Boolean), reexport: true });
    } else if (ts.isImportTypeNode(node)) {
      const lit = node.argument && ts.isLiteralTypeNode(node.argument) ? spec(node.argument.literal) : null;
      if (lit) out.push({ spec: lit, names: node.qualifier ? [node.qualifier.getText(sf)] : ['*'], type: true });
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const s = spec(node.arguments[0]);
      if (s) out.push({ spec: s, names: [], type: false, dynamic: true });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out.filter(i => i.spec);
}
function exportsOf(src) {
  const names = new Set();
  for (const m of src.matchAll(/^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(function\*?|class|const|let|interface|type|enum)\s+([A-Za-z0-9_$]+)/gm)) names.add(m[2]);
  for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop()?.replace(/^type\s+/, ''); if (n) names.add(n); }
  if (/^export\s+default\b/m.test(src) && !names.size) names.add('default');
  return [...names];
}
function resolveSpec(from, spec) {
  if (arch.workspaceMap[spec]) return arch.workspaceMap[spec];
  if (!spec.startsWith('.')) {
    if (spec.startsWith('node:')) return null;
    for (const [re, id] of arch.packageMap) if (re.test(spec)) return id;
    return null;
  }
  let target = posix.normalize(posix.join(posix.dirname(from), spec));
  target = target.replace(/^shared\/animlib\/dist\//, 'shared/animlib/src/');
  const candidates = [target, target.replace(/\.js$/, '.ts'), target.replace(/\.mjs$/, '.mts'), `${target}.ts`, `${target}.tsx`, target.replace(/\.js$/, '.tsx'), `${target}/index.ts`, target.replace(/\.js$/, '.d.mts')];
  for (const c of candidates) if (trackedSet.has(c)) return c;
  warnings.push(`unresolved import ${spec} in ${from}`);
  return null;
}

const edges = [];
const edgeKey = new Map();
function addEdge(s, t, k, extra = {}) {
  if (!nodes.has(s) || !nodes.has(t)) { warnings.push(`edge to unknown node: ${s} → ${t}`); return; }
  if (s === t) return;
  const key = `${s}|${t}|${k}`;
  const existing = edgeKey.get(key);
  if (existing) { for (const n of extra.names ?? []) if (!existing.names.includes(n)) existing.names.push(n); return; }
  const e = { s, t, k, names: extra.names ?? [], ...(extra.note ? { note: extra.note } : {}), ...(extra.via ? { via: extra.via } : {}) };
  edges.push(e); edgeKey.set(key, e);
}

for (const node of fileNodes) {
  const abs = join(ROOT, node.id);
  const size = statSync(abs).size;
  node.bytes = size;
  if (BINARY.test(node.id)) { node.lines = 0; node.desc ??= `Binary file (${(size / 1024).toFixed(1)} KB).`; continue; }
  const src = readFileSync(abs, 'utf8');
  node.lines = src.split('\n').length;
  if (/\.md$/.test(node.id)) { const md = markdownSummary(src); node.header = md.desc; node.sections = md.sections; }
  else if (/\.json$/.test(node.id)) node.header = jsonSummary(src);
  else if (CODE.test(node.id)) {
    node.header = headerComment(src);
    node.exports = exportsOf(src);
    if (node.fileKind === 'test') {
      const titles = [...src.matchAll(/\b(?:describe|test|it)\(\s*(['"`])((?:(?!\1).){3,120})\1/g)].map(m => m[2]);
      node.testTitles = [...new Set(titles)].slice(0, 8);
    }
    for (const imp of parseImports(src, node.id)) {
      const target = resolveSpec(node.id, imp.spec);
      if (!target) continue;
      const kind = node.fileKind === 'test' ? 'tests' : imp.type ? 'type' : imp.dynamic ? 'dynamic' : 'import';
      addEdge(node.id, target, kind, { names: imp.names, via: /\/dist\//.test(imp.spec) ? 'dist' : undefined });
    }
  }
}
// A runtime edge to a section (e.g. "reads every target") becomes one edge per file in it, so it stays visible
// at every zoom level, including inside that section.
const leavesOf = id => { const kids = [...nodes.values()].filter(n => n.parent === id); return kids.length ? kids.flatMap(k => leavesOf(k.id)) : [id]; };
for (const [s, t, k, note] of arch.runtimeEdges) {
  const node = nodes.get(t);
  if (node && node.kind !== 'file' && !t.includes(':') && [...nodes.values()].some(n => n.parent === t)) for (const leaf of leavesOf(t)) addEdge(s, leaf, k, { note });
  else addEdge(s, t, k, { note });
}

// Descriptions: curated first, then the file's own header.
for (const node of nodes.values()) {
  const curated = arch.fileDescriptions[node.id];
  if (curated) { node.desc = curated; if (node.header && node.header !== curated && !arch.staleHeaders?.has(node.id)) node.note = node.header; }
  else if (!node.desc && node.header) node.desc = node.header;
  delete node.header;
  if (!node.desc && node.kind === 'file') { node.desc = fallbackDescription(node); node.autoDesc = true; }
}

function fallbackDescription(node) {
  const base = posix.basename(node.id);
  if (node.fileKind === 'test') {
    const targets = edges.filter(e => e.s === node.id && nodes.get(e.t)?.kind === 'file').map(e => posix.basename(e.t));
    const what = /\.gpu\.ts$/.test(base) ? 'Native WebGPU check' : /\.browser\.ts$/.test(base) ? 'Real-browser check' : /\.test\.ts$/.test(base) ? 'Test suite' : /corpus\//.test(node.id) ? 'Corpus scene' : /scenes\//.test(node.id) ? 'Test scene' : 'Test helper';
    return `${what}${targets.length ? ` — exercises ${[...new Set(targets)].slice(0, 6).join(', ')}${targets.length > 6 ? ' …' : ''}` : ''}.`;
  }
  if (node.exports?.length) return `Exports ${node.exports.slice(0, 8).join(', ')}${node.exports.length > 8 ? ' …' : ''}.`;
  if (/\.html$/.test(base)) return 'Demo / browser test page.';
  if (/\.d\.mts$/.test(base)) return 'Type declarations for the JavaScript module next to it.';
  if (/tsconfig/.test(base)) return 'TypeScript configuration.';
  if (/vite(st)?[.\w]*config/.test(base)) return 'Vite / Vitest configuration.';
  if (base === '.gitignore') return 'Ignored paths: dependencies, build output, local data and caches, the structure library, director run outputs.';
  if (base === '.gitattributes') return 'Line-ending and binary attributes.';
  if (/\.json$/.test(base)) return 'JSON data.';
  return 'File.';
}

// ── Tests: nest each test file under the subsystem it mostly exercises ───────────────────────────────────────
function parentOf(id) { return nodes.get(id)?.parent; }
function ancestorAt(id, depthParent) { // the ancestor of id whose parent is depthParent
  let cur = id;
  while (cur && parentOf(cur) !== depthParent) cur = parentOf(cur);
  return cur;
}
for (const [testsGroup, system] of [['animlib.tests', 'animlib']]) {
  const tests = [...nodes.values()].filter(n => n.parent === testsGroup);
  const sub = id => { const gid = `${testsGroup}:${id}`; if (!nodes.has(gid)) { const target = nodes.get(id); add({ id: gid, parent: testsGroup, kind: 'group', groupKind: 'tests', label: target ? `${target.label} tests` : id, desc: target ? `Tests that mostly exercise ${target.label}.` : id, testsOf: target ? id : undefined }); } return gid; };
  for (const t of tests) {
    if (/\/(corpus|scenes|__snapshots__)\//.test(t.id) || /corpus\.test\.ts$/.test(t.id)) { t.parent = sub('corpus'); nodes.get(t.parent).label = 'Scene corpus & snapshots'; nodes.get(t.parent).desc = 'Reference scenes (math, physics, biology) compiled and fingerprinted by corpus.test.ts, scenes used by proofs, and the snapshot file.'; continue; }
    const counts = new Map();
    for (const e of edges) if (e.s === t.id && nodes.get(e.t)?.kind === 'file') {
      const top = ancestorAt(e.t, system);
      if (top && top !== testsGroup) counts.set(top, (counts.get(top) ?? 0) + 1);
    }
    const best = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (best) t.parent = sub(best);
    else { t.parent = sub('helpers'); const h = nodes.get(t.parent); h.label = 'Test helpers & cases'; h.desc = 'Shared test cases, fixtures builders, stubs and capture helpers.'; }
  }
}

// ── Group colours (inherit / rotate hue), aggregated sizes ───────────────────────────────────────────────────
const children = new Map();
for (const n of nodes.values()) if (n.parent) { if (!children.has(n.parent)) children.set(n.parent, []); children.get(n.parent).push(n); }
const hexToHsl = hex => { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255; const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2; let h = 0, s = 0; if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s * 100, l * 100]; };
const hsl = ([h, s, l]) => `hsl(${((h % 360) + 360) % 360} ${Math.max(0, Math.min(100, s)).toFixed(0)}% ${Math.max(0, Math.min(100, l)).toFixed(0)}%)`;
function colorize(id, base) {
  const kids = (children.get(id) ?? []).filter(c => c.kind === 'group').sort((a, b) => a.id.localeCompare(b.id));
  kids.forEach((c, i) => {
    if (!c.color) { const [h, s, l] = base; const spread = kids.length > 1 ? (i / (kids.length - 1) - 0.5) * Math.min(110, kids.length * 14) : 0; c.color = hsl([h + spread, s, l + (i % 2 ? 6 : -2)]); c._hsl = [h + spread, s, l]; }
    else c._hsl = c.color.startsWith('#') ? hexToHsl(c.color) : base;
    colorize(c.id, c._hsl);
  });
}
colorize('repo', [210, 20, 70]);
for (const n of nodes.values()) { if (!n.color) n.color = nodes.get(n.parent)?.color ?? '#8b949e'; delete n._hsl; }
function aggregate(id) {
  const n = nodes.get(id), kids = children.get(id) ?? [];
  if (!kids.length) {
    n.items = 1; n.files = n.files ?? (n.kind === 'file' ? 1 : 0); n.lines = n.lines ?? 0;
    n.code = ['code', 'test', 'doc'].includes(n.fileKind) ? n.lines : 0; // sizes nodes: lockfiles and fixture JSON do not count
    return n;
  }
  n.files = 0; n.lines = 0; n.code = 0; n.items = 0;
  for (const c of kids) { aggregate(c.id); n.files += c.files; n.lines += c.lines; n.code += c.code; n.items += c.items; }
  return n;
}
aggregate('repo');

// ── Validate flows ───────────────────────────────────────────────────────────────────────────────────────────
for (const f of arch.flows) for (const [id] of f.steps) if (!nodes.has(id)) warnings.push(`flow ${f.id}: unknown node ${id}`);

// ── Emit ─────────────────────────────────────────────────────────────────────────────────────────────────────
const order = ['repo', ...[...nodes.keys()].filter(k => k !== 'repo')];
const data = {
  meta: { generated: new Date().toISOString(), commit: git('rev-parse', '--short', 'HEAD'), branch: git('rev-parse', '--abbrev-ref', 'HEAD'), trackedFiles: tracked.length, edges: edges.length },
  nodes: order.map(k => nodes.get(k)),
  edges,
  flows: arch.flows.map(f => ({ ...f, steps: f.steps.map(([node, text]) => ({ node, text })) })),
};
const template = readFileSync(join(HERE, 'template.html'), 'utf8');
const html = template.replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
writeFileSync(join(HERE, 'index.html'), html);
const unique = [...new Set(warnings)];
if (unique.length) console.warn(`${unique.length} warning(s):\n  ${unique.join('\n  ')}`);
console.log(`repo map: ${data.nodes.length} nodes, ${edges.length} edges, ${data.flows.length} flows → docs/repo-map/index.html`);
