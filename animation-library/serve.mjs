import { createServer } from '../output/methanol-astra/vendor/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';
import { realpathSync, readFileSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';

const root = fileURLToPath(new URL('./', import.meta.url));
const workspace = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({
  configFile: false, root,
  cacheDir: resolve(root, '.vite-cache'),
  plugins: [{ name: 'plain-artifacts', configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/artifact/')) return next();
      const relative = decodeURIComponent(req.url.split('?')[0].slice('/artifact/'.length));
      const target = resolve(root, relative);
      if (!target.startsWith(root.endsWith(sep) ? root : root + sep)) { res.statusCode = 403; res.end(); return; }
      try {
        const mime = extname(target) === '.json' ? 'application/json' : 'text/plain';
        res.setHeader('Content-Type', mime + '; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(readFileSync(target));
      } catch { res.statusCode = 404; res.end('Artifact not found'); }
    });
  }}],
  server: { host: '127.0.0.1', port: 5175, strictPort: true,
    fs: { allow: [workspace, realpathSync(new URL('../output/methanol-astra/vendor/node_modules/', import.meta.url))] } },
});
await server.listen();
server.printUrls();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await server.close(); process.exit(0); });
