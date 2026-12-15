import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url), source=await fs.readFile(new URL('proof.js',dir),'utf8');
const compiled=await compileSource(source), sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
near(compiled.duration,8);
const critical={'model-scope':'classical same-site model','event-scope':'selected events; time is illustrative','shape-scope':'shapes mark identity, not chemical recognition','enzyme-label':'enzyme','site-label':'one active site','inhibitor-glyph':'I','inhibitor-label':'inhibitor','substrate-glyph':'S','substrate-label':'substrate','product-glyph':'P','product-label':'product'};
const all=[...compiled.initial,...compiled.lifecycle.flatMap(l=>l.elements||[])];
const conversionTime=compiled.lifecycle.find(l=>l.type==='add'&&l.ids.includes('product-glyph')).time;
for(const [id,value] of Object.entries(critical)){const e=all.find(x=>x.id===id);assert.ok(e,`Missing ${id}`);assert.equal(e.geometry.tex,'\\text{'+value+'}');assert.ok(!/[\x00-\x08\x0b-\x1f]/.test(e.geometry.tex));}
const cache=new Map();
function box(e){let b=cache.get(e.id);if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());b=[Math.min(...p.map(p=>p[0])),Math.max(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[1]))];cache.set(e.id,b);}return{l:e.position[0]+b[0]*e.geometry.fontSize,r:e.position[0]+b[1]*e.geometry.fontSize,b:e.position[1]+b[2]*e.geometry.fontSize,t:e.position[1]+b[3]*e.geometry.fontSize};}
const rectangleGap=(a,b)=>Math.hypot(Math.max(0,a.l-b.r,b.l-a.r),Math.max(0,a.b-b.t,b.b-a.t));
const circleGap=(b,p,r)=>Math.hypot(Math.max(b.l-p[0],0,p[0]-b.r),Math.max(b.b-p[1],0,p[1]-b.t))-r;
const annotations=Object.keys(critical).filter(id=>!id.endsWith('-glyph'));
let minMoleculeSeparation=Infinity,minLabelGap=Infinity,minLabelObjectGap=Infinity,closest=null;
const swept={};
for(let n=0;n<=480;n++){
 const t=n/60,f=evaluateScene(compiled,t),get=id=>f.elements.find(e=>e.id===id),I=get('inhibitor'),S=get('substrate-product');
 assert.equal(I.stroke,'#FFAC66');assert.equal(S.stroke,'#47D7C8');assert.equal(I.geometry.kind,'path');
 near(get('inhibitor-glyph').position[0],I.position[0]);near(get('inhibitor-glyph').position[1],I.position[1]);
 const moleculeDistance=dist(I.position,S.position);minMoleculeSeparation=Math.min(minMoleculeSeparation,moleculeDistance);assert.ok(moleculeDistance>.69,'No molecule contact or simultaneous occupancy');
 if(t<=2.15)near(dist(I.position,[.15,0]),0);
 if(t>=1.6&&t<=3.6)near(dist(S.position,[2,0]),0);
 if(t>=3.15)near(dist(I.position,[2.75,1.7]),0);
 if(t>=4.4&&t<=5.4)near(dist(S.position,[.15,0]),0);
 if(t<conversionTime){assert.ok(get('substrate-glyph'));assert.ok(!get('product-glyph'));}else {assert.ok(get('product-glyph'));assert.ok(!get('substrate-glyph'));}
 const glyph=get(t<conversionTime?'substrate-glyph':'product-glyph');near(dist(glyph.position,S.position),0);
 const label=get(t<conversionTime?'substrate-label':'product-label');near(label.position[0]-S.position[0],1.4);near(label.position[1]-S.position[1],-.72);
 near(get('inhibitor-label').position[0]-I.position[0],1.1);near(get('inhibitor-label').position[1]-I.position[1],.8);
 const present=annotations.map(get).filter(Boolean).map(e=>[e.id,box(e)]);
 for(const [id,b] of present){
  assert.ok(b.l>=-6.78&&b.r<=6.78&&b.t<3.39&&b.b>-3.1,`${id} outside safe stage ${t}`);
  swept[id] ||= {l:Infinity,r:-Infinity,b:Infinity,t:-Infinity};
  for(const k of ['l','b'])swept[id][k]=Math.min(swept[id][k],b[k]);for(const k of ['r','t'])swept[id][k]=Math.max(swept[id][k],b[k]);
  for(const [p,r] of [[I.position,.38],[S.position,.31]]){const g=circleGap(b,p,r);minLabelObjectGap=Math.min(minLabelObjectGap,g);assert.ok(g>.06,`${id} hits molecule ${t}, gap ${g}`);}
 }
 for(let i=0;i<present.length;i++)for(let j=i+1;j<present.length;j++){const g=rectangleGap(present[i][1],present[j][1]);if(g<minLabelGap){minLabelGap=g;closest={time:t,ids:[present[i][0],present[j][0]]};}assert.ok(g>.07,`Annotation overlap ${present[i][0]} ${present[j][0]} ${t}`);}
}
const last=evaluateScene(compiled,8);assert.deepEqual(evaluateScene(compiled,6.4),last);
const report={source_sha256:sha,duration:compiled.duration,engine:'unchanged vendor animlib dist/core.js',sample_count:481,critical_text_checks:critical,invariants:['I and S/P preserve object IDs and colors','molecular distance always exceeds summed maximal radii','S stationary throughout I departure and empty-site hold','I stationary during S binding and conversion','I retains geometry and never becomes P','P exists only after S bound; same substrate-product object released','every molecule glyph shares body coordinates','external molecule labels retain constant offsets','endpoint settled from 6.4 through 8'],measured:{minMoleculeSeparation,minLabelGap,minLabelObjectGap,closest},swept_annotation_bounds_world:swept,annotation_scope:'Native MathJax glyph contours; all annotation pairs, molecule circle envelopes, stage/control margins; enzyme-label and site-label deliberately inhabit enzyme body. Outline/leader perceptual check pending native images.',visual_status:'uninspected pending centralized source-bound witness',witness_times:[0,1.6,2.65,3.4,4.4,5.2,6.4,8]};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial-executed',0],['proof-endpoint-executed',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify(report,null,2));
