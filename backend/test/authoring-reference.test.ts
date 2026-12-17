import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { buildAuthoringReference, referenceFamilies } from '../src/agents/authoring-reference.js';
import { STYLE_FAMILIES } from '../src/agents/visual-references.js';

const reference = readFileSync(new URL('../../shared/animlib/docs/reference.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const none = buildAuthoringReference(reference, { familyIds: [] });
const molecular = buildAuthoringReference(reference, { familyIds: ['molecular-mechanisms'] });
const title = '# animlib scene-authoring reference';

const core = ['## 1. Scene source', '## 2. Timing', '## 3. Colors', '## 4. Elements and coordinates',
  '## 5. Animating elements', '## 6. LaTeX and text', '## 7. Layout and relationships',
  '## 8. Persistence and scene handoffs', '## 9. Controls and reactive bindings', '## 10. Behaviors', '## 11. 3D',
  '## 12. Domain helpers', '## 13. Assets: images and models', '## 15. Audio', '## 16. Limits', '## 17. Inspection semantics'];
const hostOnly = ['## Host integration', 'interface Player', 'type Submission', 'createPlayer(', 'setSceneBarriers',
  'POST /api/models', 'parseModelGLB(bytes)', 'getInteractionSnapshot', 'Custom behaviors', 'tools/load-assets.mjs'];
const familyRecipes: Record<string, string> = {
  'analytical-canvas': '#### Function plots and a visible residual',
  'discrete-computation': '#### Graph traversal and compact frontiers',
  'statistical-ensembles': '#### Scientific traces and projected state',
  'spatial-geometry': '#### Surfaces, fields, and informative views',
  'molecular-mechanisms': '## 14. Molecular and biological scenes',
};

test('keeps every core authoring section and key API names for every family selection', () => {
  for (const output of [none, molecular, buildAuthoringReference(reference)]) {
    expect(output.startsWith(`${title}\n\n`)).toBe(true);
    for (const heading of core) expect(output).toContain(heading);
    for (const name of ['s.play', 's.wait', 's.keep', 's.previous.get', 's.previous.exiting', 'morphTo', '\\animpart',
      '\\animnum', 'countTo', 's.bind', 's.deform', 's.time', 's.nextTo', 's.pin', 's.connect', 's.attach',
      "type: 'drag'", 'control: split', 'along:', 'bounds:', 'path:', 's.view', 's.camera.to3D', 'clipPlanes',
      'labelOcclusion', 'bumpStrength', 'emissiveIntensity', 'castShadow', 'publish_model', 's.model', 's.image',
      's.plane', 's.graph', 's.collection', 's.compactQueue', 's.sampledState', 'strokeEnd', '#### Persistent objects, controls, and timing discipline']) {
      expect(output).toContain(name);
    }
  }
});

test('omits host-only content and strips every marker', () => {
  for (const output of [none, molecular, buildAuthoringReference(reference)]) {
    for (const text of hostOnly) expect(output).not.toContain(text);
    expect(output).not.toMatch(/^\s*<!--/m);
  }
  for (const text of hostOnly) expect(reference).toContain(text);
});

test('includes family recipes only when their family is selected', () => {
  for (const [family, heading] of Object.entries(familyRecipes)) {
    expect(none).not.toContain(heading);
    expect(buildAuthoringReference(reference, { familyIds: [family] })).toContain(heading);
    expect(buildAuthoringReference(reference)).toContain(heading);
  }
  expect(molecular).toContain("s.molecule('protein'");
  expect(molecular).toContain('s.nucleicTranslationCycle');
  expect(none).not.toContain("s.molecule('protein'");
  expect(none).not.toContain('importPDBStructure');
  const spatial = buildAuthoringReference(reference, { familyIds: ['spatial-geometry'] });
  expect(spatial).toContain('#### Coordinate maps, basis vectors, and algebra');
  expect(spatial).not.toContain('#### Graph traversal and compact frontiers');
});

test('family markers name only real style families, and every family has content', () => {
  expect(referenceFamilies(reference).sort()).toEqual([...STYLE_FAMILIES].sort());
});

test('stays compact', () => {
  expect(Buffer.byteLength(none)).toBeLessThan(70_000);
  // The engine's molecular section grew with molecularStage (the director's cinematic kit) after the website's last
  // release; the website selects it whole for molecular-mechanisms lessons.
  expect(Buffer.byteLength(molecular)).toBeLessThan(105_000);
});

test('normalizes line endings and keeps fenced marker-like lines verbatim', () => {
  expect(buildAuthoringReference(reference.replaceAll('\n', '\r\n'), { familyIds: [] })).toBe(none);
  const fenced = '```md\n<!-- host-only -->\n# not a title\n```\n';
  expect(buildAuthoringReference(`# t\n\n${fenced}`)).toBe(`${title}\n\n${fenced}`);
});

test('extracts blocks by marker regardless of headings', () => {
  const doc = ['# Doc', 'core', '<!-- host-only -->', 'host', '<!-- /host-only -->',
    '<!-- family: a b -->', 'ab', '<!-- /family -->', '<!-- example: skip -->', 'tail'].join('\n');
  expect(buildAuthoringReference(doc, { familyIds: [] })).toBe(`${title}\n\ncore\ntail\n`);
  expect(buildAuthoringReference(doc, { familyIds: ['b'] })).toBe(`${title}\n\ncore\nab\ntail\n`);
  expect(buildAuthoringReference(doc)).toBe(`${title}\n\ncore\nab\ntail\n`);
});

test.each([
  ['unclosed block', 'a\n<!-- host-only -->\nb\n', 'Unclosed host-only'],
  ['stray close', 'a\n<!-- /family -->\n', 'Unmatched'],
  ['mismatched close', '<!-- family: a -->\nx\n<!-- /host-only -->\n', 'Unmatched'],
  ['nested blocks', '<!-- family: a -->\n<!-- host-only -->\n<!-- /host-only -->\n<!-- /family -->\n', 'Nested'],
  ['empty family list', '<!-- family: -->\nx\n<!-- /family -->\n', 'Malformed family'],
  ['invalid family id', '<!-- family: Bad_ID -->\nx\n<!-- /family -->\n', 'Malformed family'],
  ['unknown marker', 'a\n<!-- hostonly -->\n', 'Unknown reference marker'],
  ['multi-line comment', 'a\n<!-- host-only\n-->\n', 'Malformed reference marker'],
  ['unclosed fence', 'a\n```js\nb\n', 'Unclosed fence'],
])('rejects %s', (_name, input, message) => {
  expect(() => buildAuthoringReference(input)).toThrow(message);
});
