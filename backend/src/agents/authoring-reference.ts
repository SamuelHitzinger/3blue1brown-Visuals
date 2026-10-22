// Scene-author view of shared/animlib/docs/reference.md. Whole-line HTML comment
// markers outside code fences select content:
//   <!-- host-only --> … <!-- /host-only -->        omitted from authoring prompts
//   <!-- family: id [id …] --> … <!-- /family -->   kept only when a listed family is selected
//   <!-- example: continues|skip -->                test-only hint for the next scene example
// Blocks do not nest. Any other whole-line comment, a stray or unclosed marker,
// or an unclosed fence is malformed and throws.

const familyId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TITLE = '# animlib scene-authoring reference';

type Block = { kind: 'host-only' } | { kind: 'family'; ids: string[] };

function parseMarker(line: string, number: number): { open?: Block; close?: Block['kind']; example?: true } | undefined {
  const comment = /^\s*<!--(.*)-->\s*$/.exec(line);
  if (!comment) {
    if (/^\s*<!--/.test(line)) throw new Error(`Malformed reference marker at line ${number}: ${line.trim()}`);
    return undefined;
  }
  const body = comment[1].trim();
  if (body === 'host-only') return { open: { kind: 'host-only' } };
  if (body === '/host-only') return { close: 'host-only' };
  if (body === '/family') return { close: 'family' };
  const family = /^family:(.*)$/.exec(body);
  if (family) {
    const ids = family[1].trim().split(/\s+/).filter(Boolean);
    if (!ids.length || ids.some(id => !familyId.test(id))) throw new Error(`Malformed family marker at line ${number}: ${line.trim()}`);
    return { open: { kind: 'family', ids } };
  }
  if (/^example:\s*(continues|skip)$/.test(body)) return { example: true };
  throw new Error(`Unknown reference marker at line ${number}: ${line.trim()}`);
}

/** Family IDs that the reference marks with family blocks, in first-seen order. */
export function referenceFamilies(reference: string): string[] {
  const ids = new Set<string>();
  scan(reference, (_line, marker) => { if (marker?.open?.kind === 'family') marker.open.ids.forEach(id => ids.add(id)); });
  return [...ids];
}

function scan(reference: string, visit: (line: string, marker: ReturnType<typeof parseMarker>, block: Block | undefined) => void): void {
  const lines = reference.replaceAll('\r\n', '\n').split('\n');
  let fence: { marker: string; length: number } | undefined;
  let block: (Block & { line: number }) | undefined;
  for (const [index, line] of lines.entries()) {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence.marker && fenceMatch[1].length >= fence.length && !fenceMatch[2].trim()) fence = undefined;
      visit(line, undefined, block);
      continue;
    }
    if (fenceMatch) {
      fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length };
      visit(line, undefined, block);
      continue;
    }
    const marker = parseMarker(line, index + 1);
    if (marker?.open) {
      if (block) throw new Error(`Nested reference marker at line ${index + 1}; ${block.kind} block from line ${block.line} is still open.`);
      block = { ...marker.open, line: index + 1 };
    } else if (marker?.close) {
      if (block?.kind !== marker.close) throw new Error(`Unmatched <!-- /${marker.close} --> at line ${index + 1}.`);
    }
    visit(line, marker, block);
    if (marker?.close) block = undefined;
  }
  if (fence) throw new Error('Unclosed fence in animlib reference.');
  if (block) throw new Error(`Unclosed ${block.kind} block in animlib reference (opened at line ${block.line}).`);
}

/**
 * Scene-authoring reference: drops host-only blocks and unselected family blocks,
 * strips markers, normalizes line endings, and replaces the document's H1 with the
 * authoring title. Without options every family is kept.
 */
export function buildAuthoringReference(reference: string, options?: { familyIds: readonly string[]; omitSections?: readonly string[] }): string {
  const kept: string[] = [];
  // Profile trimming: a heading whose number is listed (e.g. "11.2", "12") drops its section up to the next heading
  // at the same or a higher level. Headings inside code fences are never matched (scan reports them as fenced).
  const omit = new Set(options?.omitSections ?? []);
  let skipLevel = 0, fenced = false;
  scan(reference, (line, marker, block) => {
    if (marker) return;
    if (block?.kind === 'host-only') return;
    if (block?.kind === 'family' && options && !block.ids.some(id => options.familyIds.includes(id))) return;
    if (/^ {0,3}(`{3,}|~{3,})/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^(#{2,4}) (\d+(?:\.\d+)?)\.? /.exec(line);
    if (heading) {
      const level = heading[1].length;
      if (skipLevel && level <= skipLevel) skipLevel = 0;
      if (!skipLevel && omit.has(heading[2])) skipLevel = level;
    }
    if (skipLevel) return;
    kept.push(line);
  });
  const body = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/^# [^\n]*\n*/, '');
  if (!body) throw new Error('Authoring reference is empty.');
  return `${TITLE}\n\n${body}\n`;
}
