import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { buildAuthorFirstReference, buildReferenceCatalog } from '../src/agents/reference-catalog.js';

const reference = readFileSync(new URL('../../shared/animlib/docs/reference.md', import.meta.url), 'utf8');
const lf = reference.replaceAll('\r\n', '\n');

test('preserves the complete real guide and indexes every heading in document order', () => {
  const catalog = buildReferenceCatalog(reference);
  expect(catalog.fullReference).toBe(reference);
  expect(catalog.library.full).toBe(reference);
  expect(catalog.library.index).toBe(catalog.index);
  expect(catalog.sections).toHaveLength(35);
  expect(catalog.sections.map(section => section.id)).toContain('canvas-navigation-and-camera-access');
  for (const section of catalog.sections) {
    expect(catalog.index).toContain(`${section.id} | ${section.heading}`);
    expect(catalog.library[section.id]).toBe(catalog.getSection(section.id));
    const lines = reference.match(/[^\n]*(?:\n|$)/g)!.filter(Boolean);
    expect(catalog.getSection(section.id)).toBe(lines.slice(section.startLine - 1, section.endLine).join(''));
  }
});

test('top-level sections partition every original byte and nested retrieval includes the full subtree', () => {
  const catalog = buildReferenceCatalog(reference);
  const firstChapter = reference.indexOf('## 1. The gist');
  expect(reference.slice(0, firstChapter) + catalog.sections.filter(section => section.level === 2)
    .map(section => catalog.getSection(section.id)).join('')).toBe(reference);
  const behaviors = catalog.getSection('behaviors-and-live-bindings');
  expect(behaviors).toContain(catalog.getSection('custom-behaviors'));
  expect(behaviors).toContain(catalog.getSection('canvas-navigation-and-camera-access'));
  expect(behaviors).not.toContain('### Element animation and coordinates');
  expect(catalog.getSection('writing-a-scene')).toContain(behaviors);
});

test('essential initial contract is composed of exact full sections and the complete index', () => {
  const catalog = buildReferenceCatalog(reference);
  const required = ['color-palettes', 'source-format', 'local-timing', 'elements-and-coordinates',
    'persistence-and-scene-handoffs', 'execution-environment', 'one-audio-track-per-scene', 'current-boundaries-and-next-steps'];
  for (const id of required) expect(catalog.initialReference).toContain(catalog.getSection(id));
  expect(catalog.initialReference).toContain(catalog.index);
  expect(catalog.initialReference.length).toBeLessThan(reference.length);
  // Omitted initial API examples are still available, not summarized or discarded.
  expect(catalog.initialReference).not.toContain(catalog.getSection('named-formula-parts'));
  expect(catalog.library['named-formula-parts']).toContain('### Named formula parts');
  expect(catalog.library['player-api']).toContain('### Player API');
});

test.each([['LF', lf], ['CRLF', lf.replaceAll('\n', '\r\n')], ['no terminal newline', lf.trimEnd()]])(
  'preserves %s input exactly and is deterministic', (_name, source) => {
    const a = buildReferenceCatalog(source), b = buildReferenceCatalog(source);
    expect(a.fullReference).toBe(source);
    expect(a.library).toEqual(b.library);
    expect(a.initialReference).toBe(b.initialReference);
    expect(a.getSection('current-boundaries-and-next-steps')).toBe(source.slice(source.indexOf('## 10. Current boundaries and next steps')));
  },
);

test.each([
  ['unknown heading', lf.replace('### Local timing', '### New timing API')],
  ['new heading', lf.replace('### Local timing', '#### New API\n\n### Local timing')],
  ['missing heading', lf.replace('### Local timing\n', '')],
  ['duplicate heading', lf.replace('### Local timing', '### Local timing\n\n### Local timing')],
  ['reordered headings', lf.replace('### Source format', '### TEMP').replace('### Local timing', '### Source format').replace('### TEMP', '### Local timing')],
  ['missing title', lf.replace('# animlib reference\n', '')],
  ['setext heading', lf.replace('### Local timing', 'Unexpected API\n====\n\n### Local timing')],
])('fails closed on %s', (_name, source) => {
  expect(() => buildReferenceCatalog(source)).toThrow('reference structure');
});

test('fails closed on an empty leaf section or unclosed fence', () => {
  const start = lf.indexOf('### Local timing'), end = lf.indexOf('### Elements and coordinates');
  expect(() => buildReferenceCatalog(lf.slice(0, start) + '### Local timing\n\n' + lf.slice(end))).toThrow('empty');
  expect(() => buildReferenceCatalog(lf + '\n```js\n')).toThrow('fence');
});

test('ignores fake headings and mismatched closing markers inside fenced examples', () => {
  const source = lf.replace('```js\nexport default scene(', '````js\n# Not a heading\n```\n~~~\nexport default scene(')
    .replace('});\n```\n', '});\n````\n');
  const catalog = buildReferenceCatalog(source);
  expect(catalog.sections).toHaveLength(35);
  expect(catalog.fullReference).toBe(source);
  expect(catalog.getSection('the-gist')).toContain('# Not a heading');
});

test('immutable catalog rejects unknown section IDs without exposing inherited object keys', () => {
  const catalog = buildReferenceCatalog(reference);
  expect(Object.isFrozen(catalog)).toBe(true);
  expect(Object.isFrozen(catalog.sections)).toBe(true);
  expect(catalog.sections.every(Object.isFrozen)).toBe(true);
  expect(Object.isFrozen(catalog.library)).toBe(true);
  expect(Object.hasOwn(catalog.library, '__proto__')).toBe(false);
  for (const id of ['not-a-section', '__proto__', 'constructor']) {
    expect(() => catalog.getSection(id)).toThrow('Unknown reference section');
  }
});

test.each([['LF', lf], ['CRLF', lf.replaceAll('\n', '\r\n')]])(
  'author-first reorders all ten complete chapters exactly once without changing %s bytes', (_name, source) => {
    const catalog = buildReferenceCatalog(source);
    const originalChapters = catalog.sections.filter(section => section.level === 2);
    const order = [3, 4, 5, 6, 8, 10, 1, 2, 7, 9];
    const prefix = source.slice(0, source.indexOf('## 1. The gist'));
    const reorderedChunks = order.map(number => catalog.getSection(originalChapters[number - 1].id));
    const result = buildAuthorFirstReference(source);
    expect(result).toBe(prefix + reorderedChunks.join(''));
    expect(Buffer.byteLength(result)).toBe(Buffer.byteLength(source));
    expect(prefix + originalChapters.map(section => catalog.getSection(section.id)).join('')).toBe(source);
    const actualHeadings = result.match(/^## \d+\. .+$/gm)!.map(heading => heading.replace(/\r$/, ''));
    expect(actualHeadings).toEqual(order.map(number => originalChapters[number - 1].heading));
    expect(new Set(actualHeadings).size).toBe(10);
    expect(buildAuthorFirstReference(source)).toBe(result);
  },
);

test('author-first retains introductory fenced examples without mistaking their text for chapter boundaries', () => {
  const source = lf.replace('```sh\n', '```sh\n## 1. The gist\n');
  const result = buildAuthorFirstReference(source);
  const prefix = source.slice(0, source.indexOf('## 1. The gist\n\n```js'));
  expect(result.startsWith(prefix + '## 3. Writing a scene')).toBe(true);
  expect(Buffer.byteLength(result)).toBe(Buffer.byteLength(source));
});

test('author-first fails closed on changed structure and an unterminated final chapter', () => {
  expect(() => buildAuthorFirstReference(lf.replace('### Local timing', '### New timing API'))).toThrow('reference structure');
  // Moving this final chunk into the middle would merge its last line with the next heading.
  expect(() => buildAuthorFirstReference(lf.trimEnd())).toThrow('newline');
});
