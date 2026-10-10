import { expect, test } from 'bun:test';
import { encodeSceneInput, decodeSceneInput } from '../src/agents/compact-scene-input.js';

const input = () => ({ packageId: 'package', untouched: { nested: ['keep', null] }, scene: {
  durationSec: 26.334500000000002,
  utterances: [{ id: 'beat-2.u1', role: 'narration', text: 'Now follow.', spokenText: ' Now follow. ',
    words: [
      { id: 'beat-2.u1.w1', utteranceId: 'beat-2.u1', text: 'Now', startSec: 0.012, endSec: 0.186, characterRange: [1, 4] },
      { id: 'beat-2.u1.w2', utteranceId: 'beat-2.u1', text: 'follow', startSec: 0.255, endSec: 0.499, characterRange: [5, 11] },
    ], sentences: [{ id: 'beat-2.u1.s1', text: 'Now follow.' }], extra: 'retained' }],
}, previousFrame: { elements: [{ id: 'dot', opacity: 1, position: [0, 0, 0] }] } });

test('word table roundtrips every field and exact number through JSON without changing the source packet', () => {
  const original = input(), before = structuredClone(original);
  const encoded = encodeSceneInput(original) as any;
  expect(encoded.scene.utterances[0].words.encoding).toBe('word-table-v1');
  expect(encoded.scene.utterances[0].words.rows[0]).toContain('beat-2.u1.w1');
  expect(encoded.scene.utterances[0].words.rows[0]).toContain('beat-2.u1');
  expect(decodeSceneInput(JSON.parse(JSON.stringify(encoded)))).toEqual(original);
  expect(original).toEqual(before);
  expect(encoded.previousFrame).toEqual(original.previousFrame);
});

test('heterogeneous additional word fields preserve absent versus null with a deterministic union of columns', () => {
  const original = input() as any;
  original.scene.utterances[0].words[0].confidence = null;
  original.scene.utterances[0].words[1].extra = { tags: ['one'], value: 1.2345678901234567 };
  const encoded = encodeSceneInput(original) as any;
  const table = encoded.scene.utterances[0].words;
  expect(table.columns).toContain('confidence');
  expect(table.columns).toContain('extra');
  expect(JSON.stringify(encodeSceneInput(original))).toBe(JSON.stringify(encoded));
  const decoded = decodeSceneInput(JSON.parse(JSON.stringify(encoded))) as any;
  expect(decoded).toEqual(original);
  expect(Object.hasOwn(decoded.scene.utterances[0].words[1], 'confidence')).toBe(false);
});

test('empty word and utterance lists roundtrip', () => {
  for (const original of [{ scene: { utterances: [] } }, { scene: { utterances: [{ words: [] }] } }]) {
    expect(decodeSceneInput(JSON.parse(JSON.stringify(encodeSceneInput(original))))).toEqual(original);
  }
});

test('malformed or already encoded packets fail closed', () => {
  expect(() => encodeSceneInput({ scene: { utterances: [{ words: null }] } })).toThrow();
  const encoded = encodeSceneInput(input());
  expect(() => encodeSceneInput(encoded)).toThrow();
  expect(() => decodeSceneInput(input())).toThrow();
});

test('word values that JSON would drop or normalize are rejected', () => {
  const cycle: any = {}; cycle.self = cycle;
  for (const value of [undefined, NaN, Infinity, -0, 1n, cycle, new Date(), [, 1]]) {
    const original = input() as any;
    original.scene.utterances[0].words[0].extra = value;
    expect(() => encodeSceneInput(original)).toThrow();
  }
});

test('decoder rejects corrupted column, row, and missing-field metadata', () => {
  for (const corrupt of [
    (table: any) => { table.columns.push(table.columns[0]); },
    (table: any) => { table.rows[0].pop(); },
    (table: any) => { table.missing = [[999], []]; },
    (table: any) => { table.missing = [[0, 0], []]; },
    (table: any) => { table.missing = [[]]; },
    (table: any) => { table.encoding = 'unknown'; },
  ]) {
    const encoded = encodeSceneInput(input()) as any;
    corrupt(encoded.scene.utterances[0].words);
    expect(() => decodeSceneInput(encoded)).toThrow();
  }
});

