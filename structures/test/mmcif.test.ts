import { expect, test } from 'bun:test';
import { column, readCif } from '../src/mmcif.js';
import type { CifValue } from '../src/mmcif.js';

test('reads loop and key-value categories with quoted, embedded-quote, missing and text values', async () => {
  const text = [
    'data_TEST', '# leading comment',
    "_struct.entry_id   TEST", "_struct.title      'Kinase; it's \"bound\"'   # trailing comment",
    'LOOP_', '_Entity.ID', '_entity.type', '_entity.pdbx_description',
    "1 polymer \"DNA (5'-D(*CP*G)-3')\"", "2 non-polymer '?'", '3 water ?', '4 . .',
    'loop_', '_entity_poly.entity_id', '_entity_poly.pdbx_seq_one_letter_code',
    '1', ';MKV', 'LLA', ';', '2 ;not-a-text-field',
  ].join('\n');
  const tables = await readCif(text, { keep: new Set(['_struct', '_entity', '_entity_poly']) });
  expect(column(tables.get('_struct'), 'title')).toEqual(['Kinase; it\'s "bound"']);
  expect(column(tables.get('_entity'), 'id')).toEqual(['1', '2', '3', '4']);
  // Quoted '?' is a literal; unquoted ? and . are missing values.
  expect(column(tables.get('_entity'), 'pdbx_description')).toEqual(["DNA (5'-D(*CP*G)-3')", '?', null, null]);
  expect(column(tables.get('_entity'), 'type')[3]).toBeNull();
  expect(column(tables.get('_entity_poly'), 'pdbx_seq_one_letter_code')).toEqual(['MKV\nLLA', ';not-a-text-field']);
  expect(column(tables.get('_entity'), 'absent')).toEqual([null, null, null, null]);
});

test('streams one category row by row, maps absent columns to null, accepts CRLF and stops at the next data block', async () => {
  const text = ['data_A', 'loop_', '_atom_site.id', '_atom_site.label_atom_id', '_atom_site.Cartn_x', '1 "O5\'" 1.5', "2 C1' -2", '3 ? .',
    'data_B', 'loop_', '_atom_site.id', '9 X 0'].join('\r\n');
  const rows: CifValue[][] = [];
  let present: readonly boolean[] = [];
  const tables = await readCif(text, { yieldEvery: 1, stream: { category: '_atom_site', columns: ['label_atom_id', 'cartn_x', 'missing'], begin: p => { present = p; }, row: row => rows.push([row.get(0), row.get(1), row.get(2)]) } });
  expect(present).toEqual([true, true, false]);
  expect(rows).toEqual([["O5'", '1.5', null], ["C1'", '-2', null], [null, null, null]]);
  expect(tables.size).toBe(0);
});

test('streams a single-row key-value category', async () => {
  const rows: CifValue[][] = [];
  await readCif('data_X\n_atom_site.id 1\n_atom_site.Cartn_x 2.5\n_other.value 3\n', { stream: { category: '_atom_site', columns: ['cartn_x', 'id'], row: row => rows.push([row.get(0), row.get(1)]) } });
  expect(rows).toEqual([['2.5', '1']]);
});

test('rejects malformed CIF instead of guessing', async () => {
  await expect(readCif("data_X\n_struct.title 'unterminated\n")).rejects.toThrow('unterminated quoted value');
  await expect(readCif('data_X\n_struct.title\n;never closed\n')).rejects.toThrow('unterminated text field');
  await expect(readCif('data_X\nloop_\n_a.x\n_a.y\n1 2 3\n')).rejects.toThrow('incomplete row');
  await expect(readCif('data_X\nloop_\n_a.x\n_a.y\n1 2 3\n', { keep: new Set(['_a']) })).rejects.toThrow('incomplete row');
  await expect(readCif('data_X\nloop_\n_a.x\n_b.y\n1 2\n')).rejects.toThrow('mixes');
  await expect(readCif('data_X\n_a.x\n_a.y 2\n')).rejects.toThrow('has no value');
  await expect(readCif('data_X\nstray\n')).rejects.toThrow('value without a tag');
  const controller = new AbortController(); controller.abort(new Error('stopped'));
  await expect(readCif('data_X\n_a.x 1\n', { signal: controller.signal })).rejects.toThrow('stopped');
});
