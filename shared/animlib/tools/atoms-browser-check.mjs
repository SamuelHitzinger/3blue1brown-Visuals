/** Headless Chrome run of demo/atoms-test.html (WebGL2 atoms + cinematic post).
 * Usage: node tools/atoms-browser-check.mjs <chrome.exe> [screenshotDir] */
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';
const server = await createServer({ configFile: new URL('../vite.config.ts', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), server: { port: 5199, strictPort: true } });
await server.listen();
const browser = await puppeteer.launch({ executablePath: process.argv[2], headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('console', m => console.log('page:', m.text()));
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.setViewport({ width: 1100, height: 900 });
  await page.goto('http://localhost:5199/atoms-test.html', { waitUntil: 'networkidle0' });
  await page.click('#run');
  const result = await page.evaluate(async () => { const r = await window.atomsTests; return r; });
  if (process.argv[3]) for (const [name, url] of Object.entries(result.images)) await writeFile(`${process.argv[3]}/webgl-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  const renderer = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); });
  console.log(JSON.stringify({ ok: result.ok, tests: result.tests, timings: result.timings, atoms: result.atoms, renderer }, null, 2));
  process.exitCode = result.ok ? 0 : 1;
} finally { await browser.close(); await server.close(); }
