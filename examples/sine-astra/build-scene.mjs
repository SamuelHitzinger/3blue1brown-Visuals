import {readFile,writeFile} from 'node:fs/promises';
import {layoutLatex} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/latex.js';
const texes=['0','1','2','-1','-2','x','y','u','=', '+', '-', String.raw`\sin x`,String.raw`\sin`,String.raw`\frac{\pi}{2}`,String.raw`-\frac{\pi}{2}`,String.raw`\pi`,String.raw`\frac{3\pi}{2}`,String.raw`2\pi`,String.raw`\times 2`,String.raw`2y`,String.raw`x=u+\frac{\pi}{2}`,String.raw`u=x-\frac{\pi}{2}`,String.raw`(`,String.raw`)`,String.raw`u`,String.raw`\sin u`,String.raw`\text{same height}`];
const metrics={};
for(const tex of texes){const l=layoutLatex(tex),p=l.paths.flatMap(p=>p.contours.flat());metrics[tex]={left:Math.min(...p.map(p=>p[0])),right:Math.max(...p.map(p=>p[0])),baseline:l.baseline};}
const template=await readFile(new URL('scene.template.js',import.meta.url),'utf8');
await writeFile(new URL('scene.js',import.meta.url),template.replace('__METRICS__',JSON.stringify(metrics)));
console.log('Native MathJax geometry and common-em baseline metrics generated.');

