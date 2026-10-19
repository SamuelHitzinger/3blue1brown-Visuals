import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import http from 'node:http';
import { createBridge } from '../src/bridge.mjs';
import { createTools } from '../src/tools.mjs';

async function fixture(t, opts = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'desmos-test-'));
  const b = await createBridge({ dataDir: dir, ...opts });
  b.setRpc(createTools(b));
  t.after(async () => { await b.close(); await rm(dir, { recursive: true, force: true }); });
  return b;
}

test('HTTP RPC requires bearer and rejects foreign origins and hosts', async t => {
  const b = await fixture(t);
  const call = headers => fetch(`${b.baseUrl}/rpc`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ name: 'desmos_sessions' }) });
  assert.equal((await call({})).status, 401);
  assert.equal((await call({ authorization: `Bearer ${b.masterToken}`, origin: 'https://evil.example' })).status, 403);
  const spoofedHost = await new Promise((resolve, reject) => {
    const req = http.request(`${b.baseUrl}/rpc`, { method: 'POST', headers: { host: 'evil.example' } }, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', reject); req.end('{}');
  });
  assert.equal(spoofedHost, 403);
  assert.equal((await call({ authorization: `Bearer ${b.masterToken}` })).status, 200);
});

test('disconnected renderer rejects before dispatch and other sessions cannot authenticate', async t => {
  const b = await fixture(t), a = await b.create({ title: 'A' }), c = await b.create({ title: 'B' });
  await assert.rejects(b.command(a.sessionId, 'inspect'), /not connected/);
  const keyB = new URLSearchParams(new URL(c.viewerUrl).hash.slice(1)).get('token');
  assert.equal((await fetch(`${b.baseUrl}/s/${a.sessionId}/bootstrap?token=${keyB}`)).status, 401);
});

test('renderer command acknowledgements serialize and do not cross sessions', async t => {
  const b = await fixture(t), a = await b.create({ title: 'A' });
  const key = new URLSearchParams(new URL(a.viewerUrl).hash.slice(1)).get('token');
  const controller = new AbortController(); t.after(() => controller.abort());
  const r = await fetch(`${b.baseUrl}/s/${a.sessionId}/events?token=${key}`, { signal: controller.signal });
  const reader = r.body.getReader(); let text = '';
  async function nextEvent() {
    while (!text.includes('\n\n')) text += new TextDecoder().decode((await reader.read()).value);
    const i = text.indexOf('\n\n'), event = text.slice(0, i); text = text.slice(i + 2);
    const data = event.split('\n').find(x => x.startsWith('data: '));
    return data ? JSON.parse(data.slice(6)) : nextEvent();
  }
  const ready = await nextEvent();
  const duplicate = await fetch(`${b.baseUrl}/s/${a.sessionId}/events?token=${key}`);
  assert.equal(duplicate.status, 409);
  const stale = await fetch(`${b.baseUrl}/s/${a.sessionId}/checkpoint?token=${key}`, { method: 'POST', body: JSON.stringify({ state: { expressions: { list: [] } } }) });
  assert.equal(stale.status, 409);
  const one = b.command(a.sessionId, 'batch', { expressions: [{ id: 'a', latex: 'a=2' }] });
  const two = b.command(a.sessionId, 'inspect');
  const event = await nextEvent(); assert.equal(event.kind, 'batch');
  const reply = async (id, result) => fetch(`${b.baseUrl}/s/${a.sessionId}/result?token=${key}`, { method: 'POST', body: JSON.stringify({ id, result, lease: ready.lease }) });
  await reply(event.id, { expressionCount: 1 });
  assert.equal((await one).expressionCount, 1);
  const next = await nextEvent(); assert.equal(next.kind, 'inspect');
  await reply(next.id, { revision: 1 }); assert.equal((await two).revision, 1);
  controller.abort();
});

test('MCP initializes, lists tools and returns structured tool errors without stdout noise', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'desmos-mcp-test-'));
  const child = spawn(process.execPath, [new URL('../src/server.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')], { env: { ...process.env, DESMOS_STUDIO_HOME: dir }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  t.after(async () => { child.kill(); await new Promise(resolve => child.exitCode !== null ? resolve() : child.once('exit', resolve)); await rm(dir, { recursive: true, force: true }); });
  const messages = [], waiters = [];
  createInterface({ input: child.stdout }).on('line', l => { const x = JSON.parse(l); if (waiters.length) waiters.shift()(x); else messages.push(x); });
  const receive = () => messages.length ? Promise.resolve(messages.shift()) : new Promise(resolve => waiters.push(resolve));
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n');
  assert.equal((await receive()).result.serverInfo.name, 'desmos-studio');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  assert.ok((await receive()).result.tools.some(t => t.name === 'desmos_script'));
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'desmos_inspect', arguments: { sessionId: 'missing' } } }) + '\n');
  assert.equal((await receive()).result.isError, true);
  child.stdin.write('null\n');
  assert.equal((await receive()).error.code, -32600);
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'ping' }) + '\n');
  assert.deepEqual((await receive()).result, {});
});
