import {readFile,writeFile} from 'node:fs/promises';
import {layoutLatex} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/latex.js';
const texts=new Set(['2','3','i','+','=','-3','3i','2i','1i','-1i',String.raw`\times`,String.raw`\cdot`,String.raw`\frac{d}{dt}`,String.raw`e^{it}`,String.raw`\text{Velocity}`,String.raw`\text{Position}`,String.raw`\text{Rotate }90^{\circ}`,String.raw`e^0=1`,String.raw`e^{i\cdot0.00}`,String.raw`\text{Complex plane}`]);
texts.add('d');texts.add('dt');
for(let j=-7;j<=7;j++)texts.add(String(j));
for(let j=-3;j<=4;j++)if(j)texts.add((j<0?'-':'')+(Math.abs(j)===1?'':Math.abs(j))+'i');
const metrics={};
for(const tex of texts){const points=layoutLatex(tex).paths.flatMap(p=>p.contours.flat());metrics[tex]=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];}
const template=await readFile(new URL('scene.template.js',import.meta.url),'utf8');
await writeFile(new URL('scene.js',import.meta.url),template.replace('__METRICS__',JSON.stringify(metrics)));
console.log('Authored scene generated with native MathJax metrics.');
