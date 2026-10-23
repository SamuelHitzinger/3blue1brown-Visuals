/**
 * Rope gate check: samples a scene with dynamic DNA headlessly and reports, per rope element,
 *  - hold error: distance (Å) between each held base pair's centreline point and its target element's centre
 *    (only for holds given as `{ basePair, target: <element id> }` in --holds),
 *  - contour: min/max ratio of solved node spacing to rest spacing,
 *  - determinism: max |Δ| (Å) between sequential and shuffled-order sampling of the same times.
 *
 *   node tools/check-rope.mjs scene.js --assets dir [--holds dna:0:left,dna:299:right] [--times 0,1,2…]
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { withOfflineScene } from '../dist/core.js';
import { loadAssetRegistry } from './load-assets.mjs';

const args = process.argv.slice(2), opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const scenePath = args[0];
const assetDir = opt('assets');
const paths = [];
if (assetDir) for (const part of assetDir.split(',')) { const p = resolve(part); if ((await stat(p)).isDirectory()) for (const f of await readdir(p)) { if (extname(f) === '.aatm') paths.push(join(p, f)); } else paths.push(p); }
const modelAssets = await loadAssetRegistry(paths);
const holds = (opt('holds') ?? '').split(',').filter(Boolean).map(h => { const [rope, bp, target] = h.split(':'); return { rope, bp: Number(bp), target }; });
await withOfflineScene(await readFile(scenePath, 'utf8'), {}, async sampler => {
  const D = sampler.scene.duration;
  const fps = Number(opt('fps') ?? 30);
  const times = opt('times') ? opt('times').split(',').map(Number) : Array.from({ length: Math.floor(D * fps) + 1 }, (_, i) => Math.min(D, i / fps));
  const snapshot = time => {
    const frame = sampler.sample(time), out = {};
    for (const e of frame.elements) if (e.geometry.kind === 'atoms') out[e.id] = { centerline: e.geometry.centerline, axis: e.geometry.axis, position: e.position, scale: e.geometry.scale };
    return out;
  };
  const sequential = times.map(snapshot);
  const order = times.map((t, i) => i).sort((a, b) => Math.sin(a * 12.9898) - Math.sin(b * 12.9898));
  const shuffled = []; for (const i of order) shuffled[i] = snapshot(times[i]);
  const report = {};
  for (const [id, first] of Object.entries(sequential[0])) {
    if (!first.centerline) continue;
    const n = first.axis.length / 3, rest = Math.hypot(first.axis[3] - first.axis[0], first.axis[4] - first.axis[1], first.axis[5] - first.axis[2]);
    let lo = Infinity, hi = 0, hiAt = [0, 0], diff = 0, jump = 0, jumpAt = 0, cLo = Infinity, cHi = 0;
    sequential.forEach((snap, k) => {
      const c = snap[id].centerline, d = shuffled[k][id].centerline;
      let contour = 0;
      for (let i = 0; i < n - 1; i++) { const seg = Math.hypot(c[3 * i + 3] - c[3 * i], c[3 * i + 4] - c[3 * i + 1], c[3 * i + 5] - c[3 * i + 2]), l = seg / rest; contour += seg; lo = Math.min(lo, l); if (l > hi) { hi = l; hiAt = [times[k], i]; } }
      cLo = Math.min(cLo, contour / (rest * (n - 1))); cHi = Math.max(cHi, contour / (rest * (n - 1)));
      for (let i = 0; i < c.length; i++) diff = Math.max(diff, Math.abs(c[i] - d[i]));
      // Largest single-frame node displacement (pops / resets).
      if (k > 0) { const p = sequential[k - 1][id].centerline; for (let i = 0; i < n; i++) { const m = Math.hypot(c[3 * i] - p[3 * i], c[3 * i + 1] - p[3 * i + 1], c[3 * i + 2] - p[3 * i + 2]); if (m > jump) { jump = m; jumpAt = times[k]; } } }
    });
    report[id] = { nodes: n, spacingRatio: [Number(lo.toFixed(3)), Number(hi.toFixed(3))], maxStretchAt: [Number(hiAt[0].toFixed(2)), hiAt[1]], contourRatio: [Number(cLo.toFixed(3)), Number(cHi.toFixed(3))],
      maxFrameJumpA: Number(jump.toFixed(1)), maxFrameJumpAt: Number(jumpAt.toFixed(3)), shuffledMaxDiffA: diff };
  }
  for (const h of holds) {
    let worst = 0;
    sequential.forEach((snap, k) => {
      const r = snap[h.rope], t = snap[h.target]; if (!r || !t) return;
      const spacing = Math.hypot(r.axis[3] - r.axis[0], r.axis[4] - r.axis[1], r.axis[5] - r.axis[2]), u = h.bp * 3.38 / spacing, i = Math.min(Math.floor(u), r.axis.length / 3 - 2), f = u - i, c = r.centerline;
      const p = [0, 1, 2].map(a => c[3 * i + a] + (c[3 * i + 3 + a] - c[3 * i + a]) * f), q = t.position.map(v => v / r.scale);
      // Only judge holds once fully engaged (from the first sample onward for constructor holds).
      worst = Math.max(worst, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    });
    report[`hold ${h.rope}:${h.bp}->${h.target}`] = { maxErrorA: Number(worst.toFixed(2)) };
  }
  console.log(JSON.stringify(report, null, 1));
}, { modelAssets, executionLimitMs: 10_000 });
