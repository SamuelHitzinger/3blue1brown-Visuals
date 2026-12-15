/**
 * Author-facing API reference: the mandatory core contract plus the sections a kit needs, cut from
 * shared/animlib/docs/reference.md by section number. Interactive-lesson material (controls, drag,
 * behaviors, audio, persistence) is left out: films are non-interactive; narration audio is the host's.
 */
import { readFile } from 'node:fs/promises';
import type { Kit } from './plan.ts';

const REFERENCE = new URL('../../shared/animlib/docs/reference.md', import.meta.url);

const CORE = ['1', '2', '3', '4', '4.1', '4.2', '5', '5.1', '5.2', '6', '7', '7.1', '7.2', '9.2', '9.3', '16', '17'];
const KIT_SECTIONS: Record<Kit, string[]> = {
  math: ['6.1', '6.2', '6.3', '11.5', '11.8', '11.9', '12', '12.1'],
  physics: ['11', '11.1', '11.2', '11.4', '11.5', '11.6', '11.8', '12'],
  'bio-schematic': ['6.1', '6.2', '11.8', '12', '12.1', '14.5', '14.6'],
  molecular: ['11.8', '14', '14.9', '14.10'],
  general: ['11', '11.1', '11.2', '11.3', '11.4', '11.5', '11.6', '11.7', '11.8', '12'],
};

export interface Section { number: string; title: string; body: string }

export function parseReference(markdown: string): Section[] {
  const usable = markdown.replace(/\r\n?/g, '\n').split('<!-- host-only -->')[0];
  const sections: Section[] = [];
  let current: Section | undefined;
  for (const line of usable.split('\n')) {
    const m = /^(#{2,3}) (\d+(?:\.\d+)?)\.? (.*)$/.exec(line);
    if (m) { current = { number: m[2], title: m[3].trim(), body: `${line}\n` }; sections.push(current); continue; }
    if (current) current.body += `${line}\n`;
  }
  return sections;
}

let cached: Promise<Section[]> | undefined;
export const referenceSections = () => cached ??= readFile(REFERENCE, 'utf8').then(parseReference);

/** Core contract + kit sections, in document order. */
export async function authoringReference(kits: Kit[]): Promise<string> {
  const wanted = new Set([...CORE, ...kits.flatMap(k => KIT_SECTIONS[k])]);
  const sections = await referenceSections();
  const missing = [...wanted].filter(n => !sections.some(s => s.number === n));
  if (missing.length) throw new Error(`API reference sections not found: ${missing.join(', ')}`);
  return sections.filter(s => wanted.has(s.number)).map(s => s.body.trimEnd()).join('\n\n');
}

/** Section lookup for the author's `docs` tool (number or keyword). */
export async function lookupReference(query: string): Promise<string> {
  const sections = await referenceSections(), q = query.trim().toLowerCase();
  const byNumber = sections.filter(s => s.number === q || s.number.startsWith(`${q}.`));
  const hits = byNumber.length ? byNumber : sections.filter(s => s.title.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)).slice(0, 3);
  if (!hits.length) return `No reference section matches "${query}". Sections: ${sections.map(s => `${s.number} ${s.title}`).join('; ')}`;
  return hits.map(s => s.body.trimEnd()).join('\n\n').slice(0, 24_000);
}
