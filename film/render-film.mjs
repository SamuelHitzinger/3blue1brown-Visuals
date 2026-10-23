// Render every shot in film.json and join them into out/film.mp4 with crossfades.
//   node film/render-film.mjs [--size 1920x1080] [--fps 30] [--reuse]   (--reuse keeps existing shot renders)
// ffmpeg: $FFMPEG or `ffmpeg` on PATH.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const here = import.meta.dirname, args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const size = opt('size', '1920x1080'), fps = opt('fps', '30'), reuse = args.includes('--reuse'), ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
const film = JSON.parse(readFileSync(join(here, 'film.json'), 'utf8')), out = join(here, 'out');
const clips = [];
for (const shot of film.shots) {
  const clip = join(out, `${basename(shot.file, '.js')}-${size}.mp4`);
  if (!reuse || !existsSync(clip)) {
    console.log(`rendering ${shot.file} (${shot.ref})`);
    execFileSync('node', [join(here, '../shared/animlib/tools/render-film.mjs'), join(here, shot.file), '--out', clip, '--size', size, '--fps', fps, '--assets', join(here, 'assets')], { stdio: ['ignore', 'inherit', 'inherit'] });
  }
  clips.push({ clip, duration: probe(clip) });
}
function probe(clip) {
  try { execFileSync(ffmpeg, ['-hide_banner', '-i', clip], { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) {
    const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(e.stderr.toString()); if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
  }
  throw new Error(`cannot read duration of ${clip}`);
}
// xfade chain: each transition starts `fade` s before the running end.
const fade = film.fade ?? 0.6, inputs = clips.flatMap(c => ['-i', c.clip]);
let chain = '', label = '0:v', t = clips[0].duration;
for (let i = 1; i < clips.length; i++) {
  const next = `v${i}`;
  chain += `[${label}][${i}:v]xfade=transition=fade:duration=${fade}:offset=${(t - fade).toFixed(3)}[${next}];`;
  label = next; t += clips[i].duration - fade;
}
const target = join(out, 'film.mp4');
execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', chain.replace(/;$/, ''), '-map', `[${label}]`, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target], { stdio: 'inherit' });
console.log(JSON.stringify({ output: target, shots: clips.length, duration: Number(t.toFixed(2)) }));
