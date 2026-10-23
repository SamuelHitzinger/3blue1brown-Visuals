/**
 * Minimal streaming CIF 1.1 reader for wwPDB mmCIF files.
 *
 * Handles loop_ and key-value categories, single/double quoted values (a quote only closes when
 * followed by whitespace), semicolon text fields, comments and the unquoted '?' (unknown) and '.'
 * (inapplicable) markers, which are returned as null. Only the first data block is read.
 * Retained categories are kept as small tables; one category may be streamed row by row so large
 * `_atom_site` loops never become per-atom string arrays.
 */

export type CifValue = string | null;
export interface CifTable { items: string[]; rows: CifValue[][] }
export interface CifRow { get(column: number): CifValue }
export interface CifStream {
  /** Lower-case category name including the leading underscore, e.g. `_atom_site`. */
  category: string;
  /** Lower-case item names; `CifRow.get(i)` returns the value of `columns[i]` (null when absent). */
  columns: readonly string[];
  /** Called once with the items present before any row. */
  begin?(present: readonly boolean[]): void;
  row(row: CifRow): void;
}
export interface CifReadOptions {
  /** Lower-case category names retained as tables. */
  keep?: ReadonlySet<string>;
  stream?: CifStream;
  signal?: AbortSignal;
  /** Rows between cooperative yields while streaming (default 50,000). */
  yieldEvery?: number;
}

const enum Token { End, Tag, Loop, Data, Save, Global, Stop, Value }
const white = (c: number) => c === 32 || c === 9 || c === 10 || c === 13;

class Tokenizer {
  position = 0; start = 0; end = 0; quoted = false; text = false; line = 1;
  constructor(readonly source: string) {}
  next(): Token {
    const s = this.source, n = s.length;
    let i = this.position;
    for (;;) {
      while (i < n && white(s.charCodeAt(i))) i++;
      if (i >= n) { this.position = i; return Token.End; }
      const c = s.charCodeAt(i);
      if (c === 35) { while (i < n && s.charCodeAt(i) !== 10 && s.charCodeAt(i) !== 13) i++; continue; }
      if (c === 59 && (i === 0 || s.charCodeAt(i - 1) === 10 || s.charCodeAt(i - 1) === 13)) {
        const close = s.indexOf('\n;', i + 1);
        if (close < 0) throw new Error('Malformed mmCIF: unterminated text field');
        let start = i + 1, end = close;
        if (s.charCodeAt(start) === 13) start++;
        if (s.charCodeAt(start) === 10 && start < end) start++;
        if (end > start && s.charCodeAt(end - 1) === 13) end--;
        this.start = start; this.end = Math.max(start, end); this.quoted = true; this.text = true;
        this.position = close + 2;
        return Token.Value;
      }
      if (c === 39 || c === 34) {
        let j = i + 1;
        for (;; j++) {
          if (j >= n) throw new Error('Malformed mmCIF: unterminated quoted value');
          const d = s.charCodeAt(j);
          if (d === 10 || d === 13) throw new Error('Malformed mmCIF: unterminated quoted value');
          if (d === c && (j + 1 >= n || white(s.charCodeAt(j + 1)))) break;
        }
        this.start = i + 1; this.end = j; this.quoted = true; this.text = false; this.position = j + 1;
        return Token.Value;
      }
      let j = i;
      while (j < n && !white(s.charCodeAt(j))) j++;
      this.start = i; this.end = j; this.quoted = false; this.text = false; this.position = j;
      if (c === 95) return Token.Tag;
      const length = j - i;
      if (length >= 5 && (c | 32) >= 100) {
        const head = s.slice(i, i + 5).toLowerCase();
        if (head === 'loop_' && length === 5) return Token.Loop;
        if (head === 'data_') return Token.Data;
        if (head === 'save_') return Token.Save;
        if (head === 'stop_' && length === 5) return Token.Stop;
        if (length === 7 && s.slice(i, j).toLowerCase() === 'global_') return Token.Global;
      }
      return Token.Value;
    }
  }
  /** Value of the current token, with unquoted '?' and '.' mapped to null. */
  value(): CifValue {
    if (!this.quoted && this.end - this.start === 1) {
      const c = this.source.charCodeAt(this.start);
      if (c === 63 || c === 46) return null;
    }
    return this.source.slice(this.start, this.end);
  }
}

function splitTag(tag: string): [string, string] {
  const dot = tag.indexOf('.');
  // DDL1-style tags without a dot: treat the whole tag as an item of an anonymous category.
  return dot < 0 ? [tag.toLowerCase(), ''] : [tag.slice(0, dot).toLowerCase(), tag.slice(dot + 1).toLowerCase()];
}

/** Reads the first data block. Returns the retained categories keyed by lower-case name. */
export async function readCif(source: string, options: CifReadOptions = {}): Promise<Map<string, CifTable>> {
  const tokens = new Tokenizer(source), tables = new Map<string, CifTable>();
  const keep = options.keep ?? new Set<string>(), stream = options.stream, yieldEvery = options.yieldEvery ?? 50_000;
  let streamed = false, blocks = 0;
  let token = tokens.next();
  const tick = async (rows: number) => {
    if (rows % yieldEvery === 0) { await new Promise<void>(resolve => setImmediate(resolve)); options.signal?.throwIfAborted(); }
  };
  const begin = (items: string[]): number[] => {
    if (streamed) throw new Error(`Malformed mmCIF: repeated ${stream!.category} category`);
    streamed = true;
    const map = stream!.columns.map(column => items.indexOf(column));
    stream!.begin?.(map.map(index => index >= 0));
    return map;
  };
  while (token !== Token.End) {
    options.signal?.throwIfAborted();
    if (token === Token.Data) { if (++blocks > 1) break; token = tokens.next(); continue; }
    if (token === Token.Save || token === Token.Global || token === Token.Stop) { token = tokens.next(); continue; }
    if (token === Token.Value) throw new Error('Malformed mmCIF: value without a tag');
    if (token === Token.Tag) {
      // Key-value pairs; consecutive pairs of one category form a single row.
      const [category] = splitTag(source.slice(tokens.start, tokens.end));
      const items: string[] = [], values: CifValue[] = [];
      while (token === Token.Tag) {
        const [itemCategory, item] = splitTag(source.slice(tokens.start, tokens.end));
        if (itemCategory !== category) break;
        if (tokens.next() !== Token.Value) throw new Error(`Malformed mmCIF: tag ${category}.${item} has no value`);
        items.push(item); values.push(tokens.value());
        token = tokens.next();
      }
      if (stream?.category === category) {
        const map = begin(items);
        stream.row({ get: column => { const index = map[column]; return index >= 0 ? values[index] : null; } });
      } else if (keep.has(category)) {
        const table = tables.get(category);
        if (table) { // Split pairs of one category: merge into the existing single row.
          for (let i = 0; i < items.length; i++) { table.items.push(items[i]); table.rows[0]?.push(values[i]); }
        } else tables.set(category, { items, rows: [values] });
      }
      continue;
    }
    // loop_
    token = tokens.next();
    if (token !== Token.Tag) throw new Error('Malformed mmCIF: loop_ without tags');
    const [category] = splitTag(source.slice(tokens.start, tokens.end)), items: string[] = [];
    while (token === Token.Tag) {
      const [itemCategory, item] = splitTag(source.slice(tokens.start, tokens.end));
      if (itemCategory !== category) throw new Error(`Malformed mmCIF: loop mixes ${category} and ${itemCategory}`);
      items.push(item); token = tokens.next();
    }
    const width = items.length;
    if (stream?.category === category) {
      const map = begin(items), starts = new Int32Array(width), ends = new Int32Array(width), quoted = new Uint8Array(width);
      const row: CifRow = { get(column) {
        const index = map[column];
        if (index < 0) return null;
        const start = starts[index], end = ends[index];
        if (!quoted[index] && end - start === 1) { const c = source.charCodeAt(start); if (c === 63 || c === 46) return null; }
        return source.slice(start, end);
      } };
      let filled = 0, rows = 0;
      while (token === Token.Value) {
        starts[filled] = tokens.start; ends[filled] = tokens.end; quoted[filled] = tokens.quoted ? 1 : 0;
        if (++filled === width) { stream.row(row); filled = 0; await tick(++rows); }
        token = tokens.next();
      }
      if (filled) throw new Error(`Malformed mmCIF: ${category} loop has an incomplete row`);
    } else {
      const retain = keep.has(category), rows: CifValue[][] = [];
      let current: CifValue[] = [], filled = 0;
      while (token === Token.Value) {
        if (retain) current.push(tokens.value());
        if (++filled === width) { if (retain) rows.push(current); current = []; filled = 0; }
        token = tokens.next();
      }
      if (filled) throw new Error(`Malformed mmCIF: ${category} loop has an incomplete row`);
      if (retain) tables.set(category, { items, rows });
    }
  }
  return tables;
}

/** Column accessor for a retained table. */
export function column(table: CifTable | undefined, item: string): CifValue[] {
  if (!table) return [];
  const index = table.items.indexOf(item);
  return table.rows.map(row => index >= 0 ? row[index] ?? null : null);
}
