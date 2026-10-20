import http from 'node:http';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = fileURLToPath(new URL('../web/', import.meta.url));
const MAX_BODY = 64 * 1024 * 1024;
const token = () => randomBytes(32).toString('hex');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const DEMO_KEY = 'dcb31709b452b1cf9dc26972add0fda6'; // Desmos public documentation demo, never production default.

async function body(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(Error('Request too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
  catch { throw Object.assign(Error('Invalid JSON.'), { status: 400 }); }
}
function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

export async function createBridge({ dataDir, apiKey = process.env.DESMOS_API_KEY, commandTimeoutMs = 30000, port = 0 } = {}) {
  if (!dataDir) throw Error('dataDir required.');
  await mkdir(path.join(dataDir, 'sessions'), { recursive: true });
  await mkdir(path.join(dataDir, 'exports'), { recursive: true });
  let config = {};
  try { config = JSON.parse(await readFile(path.join(dataDir, 'config.json'), 'utf8')); } catch {}
  const sessions = new Map(), pending = new Map(), masterToken = token();
  let baseUrl, rpc;
  const makeSession = ({ id = randomUUID(), title = 'Desmos graph', settings = {}, state = null, demo = false, key = token() }) => {
    const s = { id, title, settings, state, demo, key, stream: null, lease: null, connected: false, queue: Promise.resolve(), lastError: null };
    sessions.set(id, s); return s;
  };
  for (const file of await readdir(path.join(dataDir, 'sessions'))) {
    if (!/^[a-f0-9-]+\.json$/.test(file)) continue;
    try { makeSession(JSON.parse(await readFile(path.join(dataDir, 'sessions', file), 'utf8'))); } catch {}
  }
  function publicSession(s) {
    return { sessionId: s.id, title: s.title, connected: s.connected, demo: s.demo, lastError: s.lastError, viewerUrl: `${baseUrl}/?session=${s.id}#token=${s.key}` };
  }
  async function persist(s) {
    // Serial writes per session prevent older checkpoints replacing newer ones.
    const data = JSON.stringify({ id: s.id, title: s.title, settings: s.settings, state: s.state, demo: s.demo, key: s.key });
    s.save = (s.save || Promise.resolve()).catch(() => {}).then(async () => {
      const target = path.join(dataDir, 'sessions', `${s.id}.json`), temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, data); await rename(temporary, target);
    });
    return s.save;
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const expectedHost = new URL(baseUrl).host;
      if (req.headers.host !== expectedHost) return send(res, 403, { error: 'Invalid host.' });
      if (req.headers.origin && req.headers.origin !== baseUrl) return send(res, 403, { error: 'Cross-origin requests denied.' });
      const url = new URL(req.url, baseUrl);
      if (url.pathname === '/rpc' && req.method === 'POST') {
        if (!same(req.headers.authorization, `Bearer ${masterToken}`)) return send(res, 401, { error: 'Unauthorized.' });
        const input = await body(req);
        return send(res, 200, await rpc(input.name, input.arguments || {}));
      }
      const match = url.pathname.match(/^\/s\/([a-f0-9-]+)\/(bootstrap|events|result|checkpoint|error|key)$/);
      if (match) {
        const s = sessions.get(match[1]);
        if (!s || !same(url.searchParams.get('token'), s.key)) return send(res, 401, { error: 'Invalid session capability.' });
        const route = match[2];
        if (route === 'bootstrap' && req.method === 'GET') return send(res, 200, {
          title: s.title, settings: s.settings, state: s.state,
          apiKey: apiKey || config.apiKey || (s.demo ? DEMO_KEY : null), demo: !apiKey && !config.apiKey && s.demo
        });
        if (route === 'events' && req.method === 'GET') {
          if (s.stream) return send(res, 409, { error: 'A renderer is already connected. Close its tab before opening another.' });
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
          s.stream = res; s.lease = token(); s.connected = true; s.lastError = null;
          res.write(`event: ready\ndata: ${JSON.stringify({ sessionId: s.id, lease: s.lease, state: s.state })}\n\n`);
          const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 10000);
          req.on('close', () => {
            clearInterval(heartbeat);
            if (s.stream === res) { s.stream = null; s.lease = null; s.connected = false; }
            for (const [id, p] of pending) if (p.sessionId === s.id) {
              clearTimeout(p.timer); pending.delete(id); p.reject(Error('Renderer disconnected after dispatch; outcome unknown. Inspect graph before retrying.'));
            }
          });
          return;
        }
        if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed.' });
        const input = await body(req);
        if (['result', 'checkpoint'].includes(route) && (!s.connected || !same(input.lease, s.lease))) return send(res, 409, { error: 'Renderer ownership expired; state was not saved.' });
        if (route === 'result') {
          const p = pending.get(input.id);
          if (!p || p.sessionId !== s.id) return send(res, 409, { error: 'Request expired or unknown; result ignored.' });
          pending.delete(input.id); clearTimeout(p.timer);
          if (input.error) p.reject(Error(input.error)); else p.resolve(input.result);
        } else if (route === 'checkpoint') {
          if (!input.state?.expressions || !Array.isArray(input.state.expressions.list)) throw Error('Invalid state checkpoint.');
          s.state = input.state; await persist(s);
        } else if (route === 'error') {
          s.lastError = String(input.error).slice(0, 2000);
        } else if (route === 'key') {
          if (typeof input.apiKey !== 'string' || !/^[a-zA-Z0-9_-]{8,256}$/.test(input.apiKey)) throw Error('Invalid API key format.');
          config.apiKey = input.apiKey;
          await writeFile(path.join(dataDir, 'config.json'), JSON.stringify(config), { mode: 0o600 });
        } else return send(res, 405, { error: 'Method not allowed.' });
        return send(res, 200, { ok: true });
      }
      const files = { '/': ['index.html', 'text/html'], '/viewer.mjs': ['viewer.mjs', 'text/javascript'], '/engine.mjs': ['engine.mjs', 'text/javascript'], '/style.mjs': ['style.mjs', 'text/javascript'], '/flow.mjs': ['flow.mjs', 'text/javascript'], '/scenes.mjs': ['scenes.mjs', 'text/javascript'], '/persistence.mjs': ['persistence.mjs', 'text/javascript'], '/calculator.mjs': ['calculator.mjs', 'text/javascript'] };
      if (req.method === 'GET' && files[url.pathname]) {
        const [file, type] = files[url.pathname];
        res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'content-security-policy': "frame-ancestors 'none'" });
        return res.end(await readFile(path.join(webRoot, file)));
      }
      send(res, 404, { error: 'Not found.' });
    } catch (e) { if (!res.headersSent) send(res, e.status || 400, { error: e.message }); else res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  async function command(sessionId, kind, params = {}) {
    const s = sessions.get(sessionId);
    if (!s) throw Error('Unknown sessionId. Use desmos_sessions to list graphs.');
    const work = s.queue.catch(() => {}).then(async () => {
      if (!s.connected || !s.stream) throw Error(`Renderer not connected. Open viewerUrl first. ${s.lastError || ''}`);
      return new Promise((resolve, reject) => {
        const id = randomUUID();
        const timer = setTimeout(() => { pending.delete(id); reject(Error('Command timed out after dispatch; outcome unknown. Inspect graph before retrying.')); }, commandTimeoutMs);
        pending.set(id, { sessionId, resolve, reject, timer });
        s.stream.write(`event: command\ndata: ${JSON.stringify({ id, kind, params, deadline: Date.now() + commandTimeoutMs })}\n\n`);
      });
    });
    s.queue = work;
    return work;
  }
  return {
    baseUrl, masterToken, dataDir, command,
    setRpc: handler => { rpc = handler; },
    list: () => [...sessions.values()].map(publicSession),
    async create(p) { if (sessions.size >= 100) throw Error('100-session limit reached.'); const s = makeSession(p); await persist(s); return publicSession(s); },
    async configure(key) {
      if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{8,256}$/.test(key)) throw Error('Invalid API key format.');
      config.apiKey = key; await writeFile(path.join(dataDir, 'config.json'), JSON.stringify(config), { mode: 0o600 }); return { configured: true };
    },
    async close() {
      for (const s of sessions.values()) s.stream?.end();
      for (const p of pending.values()) { clearTimeout(p.timer); p.reject(Error('Server stopped.')); }
      pending.clear(); server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
      await Promise.allSettled([...sessions.values()].map(s => s.save));
    }
  };
}
