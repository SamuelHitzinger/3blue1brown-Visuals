export const COMPACT_SCENE_INPUT_DESCRIPTION = 'Word timing tables retain full word IDs and every original field/value. For each words table, columns names the fields in order and each rows entry supplies their values in that order. Optional missing lists absent column indexes per row; those null placeholders mean absent fields, not null values. All timestamps retain their original precision; all other scene input is unchanged.';

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a scene input object.');
  return value as RecordValue;
}

function utterances(input: unknown): RecordValue[] {
  const list = record(record(input).scene).utterances;
  if (!Array.isArray(list)) throw new Error('Scene utterances must be an array.');
  return list.map(record);
}

function assertJsonValue(value: unknown, parents = new Set<object>()): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return;
  if (!value || typeof value !== 'object' || parents.has(value)) throw new Error('Word fields must be losslessly JSON serializable.');
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new Error('Word fields must be plain JSON data.');
  if (Array.isArray(value) && Object.keys(value).length !== value.length) throw new Error('Word arrays must not be sparse.');
  parents.add(value);
  for (const child of Object.values(value)) assertJsonValue(child, parents);
  parents.delete(value);
}

/** Compact only word records; preserve the rest of the host packet and its frame. */
export function encodeSceneInput(input: unknown): unknown {
  // Check original words before cloning, so unsupported values cannot normalize silently.
  for (const utterance of utterances(input)) {
    if (!Array.isArray(utterance.words)) throw new Error('Expected unencoded word records.');
    for (const word of utterance.words) { record(word); assertJsonValue(word); }
  }
  const encoded = structuredClone(input);
  for (const utterance of utterances(encoded)) {
    const words = (utterance.words as unknown[]).map(record);
    // First-seen column order is deterministic and preserves the familiar schema order.
    const columns = [...new Set(words.flatMap(word => Object.keys(word)))];
    const missing = words.map(word => columns.flatMap((column, index) => Object.hasOwn(word, column) ? [] : [index]));
    utterance.words = {
      encoding: 'word-table-v1', columns,
      rows: words.map(word => columns.map(column => Object.hasOwn(word, column) ? word[column] : null)),
      ...(missing.some(indexes => indexes.length) ? { missing } : {}),
    };
  }
  return encoded;
}

/** Decode explicitly tagged tables, rejecting ambiguous or malformed metadata. */
export function decodeSceneInput(input: unknown): unknown {
  const decoded = structuredClone(input);
  for (const utterance of utterances(decoded)) {
    const table = record(utterance.words);
    const { columns, rows, missing } = table;
    if (table.encoding !== 'word-table-v1' || Object.keys(table).some(key => !['encoding', 'columns', 'rows', 'missing'].includes(key))
      || !Array.isArray(columns) || columns.some(column => typeof column !== 'string') || new Set(columns).size !== columns.length
      || !Array.isArray(rows) || missing !== undefined && (!Array.isArray(missing) || missing.length !== rows.length)) {
      throw new Error('Invalid word-table metadata.');
    }
    utterance.words = rows.map((row, index) => {
      const absent = missing === undefined ? [] : (missing as unknown[])[index];
      if (!Array.isArray(row) || row.length !== columns.length || !Array.isArray(absent)
        || absent.some(column => !Number.isInteger(column) || column < 0 || column >= columns.length)
        || new Set(absent).size !== absent.length || absent.some(column => row[column] !== null)) {
        throw new Error('Invalid word-table row.');
      }
      assertJsonValue(row);
      return Object.fromEntries(columns.flatMap((column, columnIndex) => absent.includes(columnIndex) ? [] : [[column, row[columnIndex]]]));
    });
  }
  return decoded;
}
