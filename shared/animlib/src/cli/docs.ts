/**
 * Targeted documentation lookup for agents: the canonical reference (docs/reference.md) and the agent guides
 * (docs/agents/*.md) are split into addressable topics with stable ids. A query returns the few best topics,
 * never a bulk dump, with explicit truncation.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface Topic { id: string; title: string; source: string; hostOnly: boolean; body: string }

const slug = (s: string) => s.toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Reference sections (`## 14.` / `### 14.10`) become `ref.14.10`; agent guides split at `##` into `<file>.<slug>`. */
export function parseTopics(markdown: string, source: string, numbered: boolean): Topic[] {
  const text = markdown.replace(/\r\n?/g, '\n'), hostAt = text.indexOf('<!-- host-only -->');
  const topics: Topic[] = [];
  let current: Topic | undefined, offset = 0;
  for (const line of text.split('\n')) {
    const hostOnly = hostAt >= 0 && offset >= hostAt;
    offset += line.length + 1;
    const m = numbered ? /^(#{2,3}) (\d+(?:\.\d+)?)\.? (.*)$/.exec(line) : /^(##) ()(.*)$/.exec(line);
    const h = !m && numbered ? /^(##) (.*)$/.exec(line) : null;
    // A guide's `# Title` and introduction are its first topic, addressed by the file name.
    const top = !numbered && !current && /^# (.*)$/.exec(line);
    if (top) { current = { id: source.replace(/\.md$/, ''), title: top[1].trim(), source, hostOnly: false, body: `${line}
` }; topics.push(current); continue; }
    if (m || h) {
      const title = (m ? m[3] : h![2]).trim();
      const id = m && numbered ? `ref.${m[2]}` : numbered ? `ref.${slug(title)}` : `${source.replace(/\.md$/, '')}.${slug(title)}`;
      current = { id, title, source, hostOnly, body: `${line}\n` };
      topics.push(current);
      continue;
    }
    if (current) current.body += `${line}\n`;
  }
  return topics;
}

export async function loadTopics(docsDir: string): Promise<Topic[]> {
  const topics = parseTopics(await readFile(join(docsDir, 'reference.md'), 'utf8'), 'reference.md', true);
  const agents = join(docsDir, 'agents');
  const guides = (await readdir(agents).catch(() => [] as string[])).filter(f => f.endsWith('.md')).sort();
  for (const f of guides) topics.push(...parseTopics(await readFile(join(agents, f), 'utf8'), f, false));
  return topics;
}

/**
 * Passages of a section that mention any term: blocks split at blank lines and at top-level list items (code fences
 * kept whole), each with the section heading first. Read the whole section with its id.
 */
function excerpt(body: string, terms: string[]): string | undefined {
  const lines = body.split('\n'), heading = lines[0], blocks: string[] = [];
  let current: string[] = [], fence = false;
  const flush = () => { if (current.length) blocks.push(current.join('\n')); current = []; };
  for (const line of lines.slice(1)) {
    if (line.startsWith('```')) fence = !fence;
    if (!fence && (line.trim() === '' || /^ {0,4}- /.test(line))) { flush(); if (line.trim() === '') continue; }
    current.push(line);
  }
  flush();
  // Prose and list items first; code examples (usually long) after them.
  const count = (b: string) => terms.reduce((n, term) => n + b.toLowerCase().split(term).length - 1, 0);
  const hits = blocks.filter(b => count(b) > 0).sort((a, b) => Number(a.startsWith('```')) - Number(b.startsWith('```')) || count(b) - count(a));
  if (!hits.length) return undefined;
  return `${heading}\n(passages mentioning ${terms.join(' ')}; the whole section is \`animlib docs <id>\`)\n\n${hits.join('\n\n')}\n`;
}
export interface DocsResult { query?: string; topics: { id: string; title: string; source: string; hostOnly: boolean; chars: number; text: string; truncated: boolean; excerpt?: boolean }[]; more: { id: string; title: string }[]; index?: { id: string; title: string; source: string; hostOnly: boolean }[] }

/**
 * No query: the index of topic ids and titles. A query: an exact id/number/slug match, else the topics ranked by
 * title words and occurrences of each term (API symbols such as `dock` or `st.dna` match literally), up to `limit`
 * characters in total; the rest are listed in `more`.
 */
export function lookup(topics: Topic[], query: string | undefined, limit = 6000, maxTopics = 3): DocsResult {
  const guide = query && topics.some(t => t.id === query.trim().toLowerCase() && !t.id.startsWith('ref.'));
  if (guide) maxTopics = 50;
  if (!query) return { topics: [], more: [], index: topics.map(t => ({ id: t.id, title: t.title, source: t.source, hostOnly: t.hostOnly })) };
  const q = query.trim().toLowerCase();
  // Exact: a topic id or number, a title, or a guide name (the whole guide, in order).
  const exact = topics.filter(t => t.id.toLowerCase() === q || t.id.toLowerCase() === `ref.${q}` || slug(t.title) === slug(q) || (!t.id.startsWith('ref.') && t.id.toLowerCase().startsWith(`${q}.`)));
  let ranked: Topic[];
  if (exact.length) ranked = exact;
  else {
    const terms = q.split(/\s+/).filter(Boolean);
    const score = (t: Topic) => {
      const title = t.title.toLowerCase(), body = t.body.toLowerCase();
      let s = 0;
      for (const term of terms) {
        if (title.includes(term)) s += 20;
        let n = 0, i = body.indexOf(term); while (i >= 0 && n < 25) { n++; i = body.indexOf(term, i + term.length); }
        if (!n) return 0;
        s += n;
      }
      return t.hostOnly ? s / 2 : s;
    };
    ranked = topics.map(t => ({ t, s: score(t) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.t);
  }
  const out: DocsResult['topics'] = [];
  let budget = limit;
  const terms = q.split(/\s+/).filter(Boolean);
  for (const t of ranked.slice(0, maxTopics)) {
    if (budget <= 0) break;
    // A searched (not exact) long section returns its passages that mention the terms, under its heading.
    const passages = !exact.length && t.body.length > 1500 ? excerpt(t.body, terms) : undefined;
    const body = passages ?? t.body;
    // Cut at a passage boundary (never mid-sentence) when the budget runs out.
    let text = body, truncated = false;
    if (body.length > budget) {
      const note = (n: number) => `\n\n[… ${n} more characters: animlib docs ${t.id} --limit ${body.length + 200}]\n`;
      const room = budget - note(body.length).length;
      // Not even a useful start of this topic fits with its note: leave it to `more` (the limit is a hard bound).
      if (room < 40) break;
      const cut = body.lastIndexOf('\n\n', room), end = cut > room / 3 ? cut : room;
      text = body.slice(0, end) + note(body.length - end); truncated = true;
    }
    out.push({ id: t.id, title: t.title, source: t.source, hostOnly: t.hostOnly, chars: t.body.length, text, truncated, ...(passages ? { excerpt: true } : {}) });
    budget -= text.length;
  }
  return { query, topics: out, more: ranked.slice(out.length, out.length + 12).map(t => ({ id: t.id, title: t.title })) };
}
