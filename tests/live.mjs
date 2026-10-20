// Runs the application in a rendering process. All manipulation goes through
// our HTTP/SSE API and Desmos JS API. No CDP, WebDriver or computer-use APIs.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, access, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import { createBridge } from '../src/bridge.mjs';
import { createTools } from '../src/tools.mjs';

const work = path.resolve(process.env.DESMOS_TEST_DIR || 'work/desmos-live');
await mkdir(work, { recursive: true });
const candidates = [process.env.DESMOS_CHROMIUM, path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe'), '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean);
let browser;
for (const p of candidates) { try { await access(p); browser = p; break; } catch {} }
if (!browser) throw Error('Set DESMOS_CHROMIUM to a Chromium executable.');
const b = await createBridge({ dataDir: path.join(work, 'data'), commandTimeoutMs: 45000 });
const invoke = createTools(b); b.setRpc(invoke);
const session = await b.create({ title: 'Desmos Studio API validation', demo: true });
const renderer = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', `--user-data-dir=${path.join(work, 'profile')}`, '--window-size=1440,1000', session.viewerUrl], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let logs = ''; renderer.stderr.on('data', x => { logs += x; });
const records = [];
const call = (name, p = {}) => invoke(`desmos_${name}`, { sessionId: session.sessionId, ...p });
async function check(name, fn) {
  const start = performance.now();
  try { const info = await fn(); records.push({ name, pass: true, ms: Math.round(performance.now() - start), info }); console.log(`PASS ${name}: ${Math.round(performance.now() - start)}ms`); }
  catch (e) { records.push({ name, pass: false, error: e.message }); console.error(`FAIL ${name}: ${e.message}`); }
}
try {
  const start = Date.now();
  while (!b.list().find(x => x.sessionId === session.sessionId).connected) {
    if (Date.now() - start > 45000) throw Error(`Renderer not ready: ${JSON.stringify(b.list())}\n${logs.slice(-3000)}`);
    await new Promise(r => setTimeout(r, 200));
  }
  await check('Public batch + evaluation', async () => {
    const r = await call('batch', { expressions: [{ id: 'a', latex: 'a=2' }, { id: 'f', latex: 'f(x)=a x^2' }, { id: 'curve', latex: 'y=f(x)' }] });
    assert.deepEqual(r.errors, []);
    assert.equal((await call('evaluate', { latex: ['f(3)'] })).values[0].value, 18); return r;
  });
  await check('1000 expressions in one direct API generator', async () => {
    const r = await call('script', { code: 'calculator.setExpressions(Array.from({length:1000}, (_,i)=>({id:`bulk_${i}`,latex:`y=${i/50}x+${i%17}`,hidden:true}))); return {created:1000};' });
    assert.equal(r.expressionCount, 1003); assert.deepEqual(r.errors, []); return { elapsedMs: r.elapsedMs };
  });
  await check('Remove batch + folders + image', async () => {
    await call('batch', { removeIds: Array.from({ length: 1000 }, (_, i) => `bulk_${i}`), experimental: true, items: [{ type: 'folder', id: 'art', title: 'API-built art', collapsed: true }] });
    const r = await call('image', { id: 'image', dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=', properties: { folderId: 'art', width: '2', height: '2', center: '(3,3)' } });
    const img = (await call('inspect', { view: 'expressions', ids: ['image'] })).expressions[0]; assert.equal(img.type, 'image'); return r;
  });
  await check('Native action changes scalar', async () => {
    await call('batch', { expressions: [{ id: 'n', latex: 'n=0' }, { id: 'step', latex: 'n\\to n+1' }] });
    await call('action', { id: 'step' });
    const r = await call('evaluate', { latex: ['n'] }); assert.equal(r.values[0].value, 1); return r;
  });
  await check('Native ticker runs and stops', async () => {
    await call('batch', { experimental: true, ticker: { handlerLatex: 'n\\to n+1', minStepLatex: '50', playing: true } });
    await new Promise(r => setTimeout(r, 250));
    await call('batch', { experimental: true, ticker: { playing: false } });
    const r = await call('evaluate', { latex: ['n'] }); assert.ok(r.values[0].value > 1); return r;
  });
  await check('Native slider animation', async () => {
    await call('batch', { expressions: [{ id: 't', latex: 't=0', sliderBounds: { min: '0', max: '10' }, playing: true }] });
    await new Promise(r => setTimeout(r, 150));
    await call('batch', { expressions: [{ id: 't', playing: false }] });
    const r = await call('evaluate', { latex: ['t'] }); assert.ok(r.values[0].value > 0); return r;
  });
  await check('Wall clock API timer', async () => {
    await call('clock', { id: 'clock', variable: 'q', speed: 2 });
    await new Promise(r => setTimeout(r, 150));
    await call('clock', { id: 'clock', stop: true });
    const r = await call('evaluate', { latex: ['q'] }); assert.ok(r.values[0].value > 0); return r;
  });
  await check('Invalid math reported', async () => {
    const r = await call('batch', { expressions: [{ id: 'bad', latex: 'y=\\frac{' }] });
    assert.ok(r.errors.some(x => x.id === 'bad')); await call('batch', { removeIds: ['bad'] }); return r.errors;
  });
  await check('PNG SVG state export and restore', async () => {
    const png = await call('export', { format: 'png', options: { width: 1000, height: 700 } });
    const svg = await call('export', { format: 'svg' });
    const state = await call('export', { format: 'state' });
    assert.ok(png.imageData.startsWith('iVBOR')); assert.ok(svg.path.endsWith('.svg'));
    await call('history', { operation: 'setBlank' });
    await call('import', { filePath: state.path });
    assert.ok((await call('inspect')).expressionCount > 1); return { png: png.path, svg: svg.path, state: state.path };
  });
  await check('Complete orbit recipe has no errors and its native action executes', async () => {
    const code = await readFile(new URL('../examples/kinetic-orbits.js', import.meta.url), 'utf8');
    const r = await call('script', { code }); assert.deepEqual(r.errors, []);
    await call('action', { id: 'step' });
    const values = await call('evaluate', { latex: ['a', 'n'] });
    assert.equal(values.values[0].value, 0.12); assert.equal(values.values[1].value, 1);
    const button = (await call('inspect', { view: 'expressions', ids: ['button'] })).expressions[0];
    assert.equal(button.clickableInfo.enabled, true);
    return { expressions: r.expressionCount, persistence: r.persistence };
  });
  await check('2D styles preserve graph and export actual background colors', async()=>{
    const count=(await call('inspect')).expressionCount;
    const result=await call('style',{preset:'midnight',preview:{width:800,height:600}});
    assert.equal(result.expressionCount,count);
    const png=await readFile(result.preview.path),chunks=[];let offset=8;
    while(offset<png.length){const n=png.readUInt32BE(offset);if(png.toString('ascii',offset+4,offset+8)==='IDAT')chunks.push(png.subarray(offset+8,offset+8+n));offset+=12+n;}
    const row=inflateSync(Buffer.concat(chunks));assert.deepEqual([...row.subarray(1,4)],[8,13,24]);
    await assert.rejects(call('style',{preset:'space'}),/3D/);
    return {background:[...row.subarray(1,4)],expressions:count,preview:result.preview.path};
  });
} finally {
  renderer.kill(); await new Promise(resolve => renderer.exitCode !== null ? resolve() : renderer.once('exit', resolve));
  await b.close();
  await writeFile(path.join(work, 'report.json'), JSON.stringify(records, null, 2));
  await writeFile(path.join(work, 'renderer.log'), logs);
}
if (records.some(x => !x.pass)) process.exitCode = 1;
