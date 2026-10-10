// Benchmark-only catalog. A changed heading structure requires an explicit coverage review.
const manifest = [
  ['full', '# animlib reference'],
  ['the-gist', '## 1. The gist'],
  ['decisions-from-the-interview', '### Decisions from the interview'],
  ['host-interface', '## 2. The host interface'],
  ['color-palettes', '### Color palettes'],
  ['player-api', '### Player API'],
  ['typescript-surface', '### TypeScript surface'],
  ['writing-a-scene', '## 3. Writing a scene'],
  ['source-format', '### Source format'],
  ['local-timing', '### Local timing'],
  ['elements-and-coordinates', '### Elements and coordinates'],
  ['fading-a-composed-object', '### Fading a composed object'],
  ['behaviors-and-live-bindings', '### Behaviors and live bindings'],
  ['custom-behaviors', '#### Custom behaviors'],
  ['canvas-navigation-and-camera-access', '#### Canvas navigation and camera access'],
  ['element-animation-and-coordinates', '### Element animation and coordinates'],
  ['persistence-and-scene-handoffs', '## 4. Persistence and scene handoffs'],
  ['direct-navigation-and-reconstruction', '### Direct navigation and reconstruction'],
  ['morphing-shapes-and-latex', '## 5. Morphing shapes and LaTeX'],
  ['ordinary-shapes', '### Ordinary shapes'],
  ['named-formula-parts', '### Named formula parts'],
  ['anchors-and-counting-numbers', '### Anchors and counting numbers'],
  ['interaction-and-2d-3d-scenes', '## 6. Interaction and 2D/3D scenes'],
  ['controls-are-input-values', '### Controls are input values'],
  ['control-appearance', '### Control appearance'],
  ['overlay-placement', '### Overlay placement'],
  ['round-lines-and-arrows-in-3d', '### Round lines and arrows in 3D'],
  ['independent-view-regions', '### Independent view regions'],
  ['geometry-and-camera-transitions', '### Geometry and camera transitions'],
  ['live-source-submissions', '## 7. Live source submissions'],
  ['playback-after-successful-changes', '### Playback after successful changes'],
  ['execution-environment', '### Execution environment'],
  ['one-audio-track-per-scene', '## 8. One audio track per scene'],
  ['engine-structure-and-verification', '## 9. Engine structure and verification'],
  ['current-boundaries-and-next-steps', '## 10. Current boundaries and next steps'],
] as const;

const essentialIds = [
  'color-palettes', 'source-format', 'local-timing', 'elements-and-coordinates',
  'persistence-and-scene-handoffs', 'execution-environment', 'one-audio-track-per-scene',
  'current-boundaries-and-next-steps',
] as const;

export interface ReferenceSection {
  readonly id: string;
  readonly heading: string;
  readonly level: number;
  /** One-based inclusive lines, including all nested subsections. */
  readonly startLine: number;
  readonly endLine: number;
}

export interface ReferenceCatalog {
  readonly index: string;
  readonly sections: readonly ReferenceSection[];
  readonly initialReference: string;
  readonly fullReference: string;
  /** Exact section text, plus the synthetic index. Suitable for AgentTask.referenceLibrary. */
  readonly library: Readonly<Record<string, string>>;
  getSection(id: string): string;
}

/** Keeps original text and line endings; never summarizes or silently drops an unknown section. */
export function buildReferenceCatalog(reference: string): ReferenceCatalog {
  const structureError = () => new Error('Unexpected animlib reference structure; review catalog coverage before indexing.');
  if (/\r(?!\n)/.test(reference)) throw structureError();
  const lines = reference.match(/[^\n]*(?:\n|$)/g)!.filter(Boolean);
  const found: { heading: string; level: number; line: number; offset: number }[] = [];
  let fence: { marker: string; length: number } | undefined;
  let offset = 0;
  for (const [line, raw] of lines.entries()) {
    const text = raw.replace(/\r?\n$/, '');
    const start = offset;
    offset += raw.length;
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    if (fence) {
      if (marker && marker[1][0] === fence.marker && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    if (marker) { fence = { marker: marker[1][0], length: marker[1].length }; continue; }
    // Setext headings are not part of the reviewed structure either.
    if (/^ {0,3}(?:=+|-+)\s*$/.test(text) && line > 0 && lines[line - 1].trim()) throw structureError();
    const heading = /^ {0,3}(#{1,6})(?:\s|$)/.exec(text);
    if (heading) found.push({ heading: text, level: heading[1].length, line, offset: start });
  }
  if (fence) throw new Error('Unclosed fence in animlib reference.');
  if (found.length !== manifest.length || found[0]?.offset !== 0 || found.some((section, i) => section.heading !== manifest[i][1])) {
    throw structureError();
  }

  const library: Record<string, string> = Object.create(null);
  const sections = found.map((section, i): ReferenceSection => {
    const next = found.slice(i + 1).find(candidate => candidate.level <= section.level);
    const endLine = next?.line ?? lines.length;
    const text = reference.slice(section.offset, next?.offset ?? reference.length);
    if (!lines.slice(section.line + 1, endLine).some(line => line.trim() && !/^ {0,3}#/.test(line))) {
      throw new Error(`Animlib reference section is empty: ${section.heading}`);
    }
    const id = manifest[i][0];
    library[id] = text;
    return Object.freeze({ id, heading: section.heading, level: section.level, startLine: section.line + 1, endLine });
  });
  const index = [
    '# animlib reference catalog',
    'Read full for the complete guide, or a section ID for its exact text including nested subsections.',
    'Read the relevant sections before using APIs not covered by the initial reference.',
    'ID | Heading | Lines',
    ...sections.map(section => `${section.id} | ${section.heading} | ${section.startLine}-${section.endLine}`),
  ].join('\n') + '\n';
  library.index = index;
  Object.freeze(library);
  return Object.freeze({
    index,
    sections: Object.freeze(sections),
    initialReference: [index, ...essentialIds.map(id => library[id])].join('\n'),
    fullReference: reference,
    library,
    getSection(id: string): string {
      if (id === 'index' || !Object.hasOwn(library, id)) throw new Error(`Unknown reference section: ${id}. See the reference index for valid section IDs.`);
      return library[id];
    },
  });
}

/** Benchmark-only: reorder intact chapters while retaining the complete original guide exactly once. */
export function buildAuthorFirstReference(reference: string): string {
  const catalog = buildReferenceCatalog(reference);
  const chapters = catalog.sections.filter(section => section.level === 2)
    .map(section => catalog.getSection(section.id));
  // The original last chapter moves into the middle. Never silently add a separator or join headings to prose.
  if (!chapters.every(chapter => chapter.endsWith('\n'))) {
    throw new Error('Author-first reference requires a terminal newline on every chapter.');
  }
  const prefixLength = reference.length - chapters.reduce((sum, chapter) => sum + chapter.length, 0);
  return reference.slice(0, prefixLength) + [3, 4, 5, 6, 8, 10, 1, 2, 7, 9]
    .map(number => chapters[number - 1]).join('');
}
