import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkpoint } from '../web/persistence.mjs';
test('failed checkpoint is surfaced as applied but unsaved', async () => {
  const result = await checkpoint(async () => { throw Error('Request too large.'); }, () => ({ expressions: { list: [] } }), 'lease');
  assert.equal(result.saved, false);
  assert.match(result.error, /applied but unsaved/);
});
test('viewers without renderer lease cannot send checkpoints', async () => {
  let sent = false;
  const result = await checkpoint(async () => { sent = true; }, () => ({}), null);
  assert.equal(sent, false); assert.equal(result.saved, false);
});
