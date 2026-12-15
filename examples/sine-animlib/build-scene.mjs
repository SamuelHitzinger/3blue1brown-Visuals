import {readFile,writeFile} from 'node:fs/promises';
import {layoutLatex} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/latex.js';
const template=await readFile(new URL('scene.template.js',import.meta.url),'utf8');
const texts=new Set([...template.matchAll(/String\.raw`([^`]*)`/g)].map(m=>m[1]).filter(t=>!t.includes('animnum')));
for(const t of ['-2','-1','0','1','2','3','x','y'])texts.add(t);
const metrics={};
for(const tex of texts){const pts=layoutLatex(tex).paths.flatMap(p=>p.contours.flat());metrics[tex]=[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];}
await writeFile(new URL('scene.js',import.meta.url),template.replace('__METRICS__',JSON.stringify(metrics)));
console.log('Sine scene built with native MathJax metrics.');
