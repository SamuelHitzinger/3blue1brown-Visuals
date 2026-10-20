import { createEngine } from './engine.mjs';
import { checkpoint } from './persistence.mjs';
import { makeCalculator } from './calculator.mjs';
const id = new URLSearchParams(location.search).get('session');
const key = new URLSearchParams(location.hash.slice(1)).get('token');
const el = x => document.getElementById(x);
const endpoint = route => `/s/${id}/${route}?token=${encodeURIComponent(key || '')}`;
async function post(route, data) {
  const r = await fetch(endpoint(route), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  if (!r.ok) throw Error((await r.json()).error || `HTTP ${r.status}`);
  return r.json();
}
function fail(error) {
  el('status').textContent = 'Connection needs attention';
  el('setup').hidden = false; el('error').textContent = error.message;
  post('error', { error: error.message }).catch(() => {});
}
async function boot() {
  if (!id || !key) throw Error('Open the complete viewerUrl returned by desmos_create or desmos_sessions.');
  const response = await fetch(endpoint('bootstrap'));
  const config = await response.json();
  if (!response.ok) throw Error(config.error);
  el('title').textContent = config.title; document.title = `${config.title} · Desmos Studio`;
  if (!config.apiKey) { el('setup').hidden = false; el('calculator').hidden = true; el('status').textContent = 'API key required'; return; }
  el('demo').hidden = !config.demo;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://www.desmos.com/api/v1.11/calculator.js?apiKey=${encodeURIComponent(config.apiKey)}`;
    script.onload = resolve; script.onerror = () => reject(Error('Desmos API could not load. Check network and API key.'));
    document.head.appendChild(script);
  });
  const calculator = makeCalculator(globalThis.Desmos, el('calculator'), config.settings);
  const engine = createEngine(calculator, Desmos, {onTheme:theme=>{
    document.body.style.backgroundColor=theme.background;
    document.body.style.color=theme.foreground;
    document.querySelector('header').style.backgroundColor=theme.background;
    document.querySelector('header').style.color=theme.foreground;
    el('status').style.color=theme.foreground;
    el('status').style.opacity='.7';
  }});
  if (config.state) engine.restoreState(config.state);
  let dirty = true, lease = null;
  calculator.observeEvent('change', () => { dirty = true; });
  const save = async () => {
    if (!lease) return { saved: false, error: 'Renderer disconnected.' };
    if (!dirty) return { saved: true };
    dirty = false;
    const result = await checkpoint(data => post('checkpoint', data), engine.exportState, lease);
    if (!result.saved) { dirty = true; el('status').textContent = result.error; }
    return result;
  };
  const saveTimer = setInterval(save, 2000);
  let sequence = Promise.resolve();
  const events = new EventSource(endpoint('events'));
  events.addEventListener('ready', event => {
    const ready = JSON.parse(event.data);
    engine.dispose();
    if (ready.state) engine.restoreState(ready.state);
    lease = ready.lease; dirty = true;
    el('status').textContent = 'Connected · checking evaluator';
    sequence = sequence.catch(() => {}).then(() => engine.execute('inspect')).then(result => {
      el('status').textContent = result.evaluation.status === 'ready' ? 'Live · evaluator ready' : 'Connected · evaluation pending';
    }).catch(error => { el('status').textContent = error.message; });
  });
  events.addEventListener('error', () => { lease = null; engine.dispose(); el('status').textContent = 'Reconnecting · close duplicate graph tabs'; });
  events.addEventListener('command', event => {
    const message = JSON.parse(event.data);
    sequence = sequence.catch(() => {}).then(async () => {
      try {
        if (!lease || Date.now() > message.deadline) throw Error('Command expired before execution; no changes made.');
        const result = await engine.execute(message.kind, message.params);
        if (result.evaluation) el('status').textContent = result.evaluation.status === 'ready' ? 'Live · evaluator ready' : 'Connected · evaluation pending';
        if (!['inspect', 'evaluate', 'export', 'verify'].includes(message.kind) && !(message.kind==='flow'&&message.params.operation==='status')) { dirty = true; result.persistence = await save(); }
        await post('result', { id: message.id, result, lease });
      } catch (e) { await post('result', { id: message.id, error: e.message, lease }).catch(() => {}); }
    });
  });
  addEventListener('pagehide', () => {
    if (lease) navigator.sendBeacon(endpoint('checkpoint'), new Blob([JSON.stringify({ state: engine.exportState(), lease })], { type: 'application/json' }));
    clearInterval(saveTimer); engine.dispose(); events.close(); calculator.destroy();
  });
}
el('key-form').addEventListener('submit', async e => {
  e.preventDefault();
  try { await post('key', { apiKey: el('key').value.trim() }); location.reload(); } catch (e) { fail(e); }
});
boot().catch(fail);
