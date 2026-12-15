import{readFile,writeFile}from'node:fs/promises';
import{layoutLatex}from'../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/latex.js';
const src=await readFile(new URL('scene.template.js',import.meta.url),'utf8');
const tex=new Set([...src.matchAll(/String\.raw`([^`]*)`/g)].map(m=>m[1]));
for(const t of ['-3','-2','-1','0','1','2','3','x','-','(',')'])tex.add(t);
const metrics={};for(const t of tex){const l=layoutLatex(t),pts=l.paths.flatMap(p=>p.contours.flat());metrics[t]=[Math.min(...pts.map(v=>v[0])),Math.min(...pts.map(v=>v[1])),Math.max(...pts.map(v=>v[0])),Math.max(...pts.map(v=>v[1])),l.baseline];}
for(const proof of [true,false])await writeFile(new URL(proof?'proof.js':'scene.js',import.meta.url),src.replace('__METRICS__',JSON.stringify(metrics)).replace('__FULL__',String(!proof)));
console.log('Native scenes built.');
