import { createServer } from '../../output/methanol-astra/vendor/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('./web/', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../../output/methanol-astra/player-vite-cache/', import.meta.url)),
  server: {
    host: '127.0.0.1', port: 5174, strictPort: true,
    fs: { allow: [root, realpathSync(new URL('../../output/methanol-astra/vendor/node_modules/', import.meta.url))] },
  },
});
await server.listen();
server.printUrls();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
  await server.close();
  process.exit(0);
});
