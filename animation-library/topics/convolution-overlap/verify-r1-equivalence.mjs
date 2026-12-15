import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),oldSource=await fs.readFile(new URL('candidates/proof-09016e6daa96.js',dir),'utf8'),newSource=await fs.readFile(new URL('proof.js',dir),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex'),oldHash=hash(oldSource),newHash=hash(newSource);
assert.equal(oldHash,'09016e6daa96ad2baaafac6c2102891f42fff9744e61c1b951a1419e005f5c57');
const before=String.raw`y(x)=\int f(\tau)h(x-\tau)\,d\tau`,after=String.raw`y(x)=\int_{-\infty}^{\infty} f(\tau)h(x-\tau)\,d\tau`;
assert.equal(oldSource.replace(before,after),newSource,'Only the formula limits may change in source');
const a=await compileSource(oldSource),b=await compileSource(newSource);assert.equal(a.duration,b.duration);
for(let i=0;i<=936;i++){
 const fa=evaluateScene(a,i/120),fb=evaluateScene(b,i/120);
 const label=fa.elements.find(e=>e.id==='output-area-relation');
 if(label){assert.equal(label.geometry.tex,before);label.geometry.tex=after;}
 assert.deepEqual(fb,fa,`Unexpected native state change at ${i/120}`);
}
const e=evaluateScene(b,.8).elements.find(e=>e.id==='output-area-relation');
assert.equal(e.geometry.tex,after);
const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(p=>[640+e.position[0]+p[0]*e.geometry.fontSize,360-e.position[1]-p[1]*e.geometry.fontSize]);
const bounds=[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))];
const report={oldSourceSha256:oldHash,newSourceSha256:newHash,status:'native equivalence passed except authorized formula limits',sourceChangeOnly:{object:'output-area-relation',before,after},framesCompared:937,timeStep:1/120,duration:a.duration,unchanged:['all other native element states','all identities','all geometry except authorized TeX glyphs','all positions including changed formula','camera','timing','motion','input/kernel supports','area→width→ordinate mapping','control footprint'],newFormulaNativeGlyphBoundsPixels:bounds,visualStatus:'new native render not yet inspected; original receipt retained as original-source evidence only'};
await fs.writeFile(new URL('proof-r1-equivalence.json',dir),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
