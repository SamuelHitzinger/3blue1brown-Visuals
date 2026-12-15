import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const hash=x=>createHash('sha256').update(x).digest('hex');
const compiled=await compileSource(source,{seed:1}),second=await compileSource(source,{seed:1});
const selected=[0,1,2,3,4,5,6,7,10,11,12,13,14,15,16,17,18],pad=i=>String(i).padStart(3,'0');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const glyphs=new Map();
function bounds(e){
  const g=e.geometry;let p=[];
  if(g.kind==='rectangle')p=[[-g.width/2,-g.height/2],[g.width/2,g.height/2]];
  else if(g.kind==='line')p=g.points;
  else if(g.kind==='latex'){
    if(!glyphs.has(g.tex))glyphs.set(g.tex,layoutLatexGeometry(g).paths.flatMap(a=>a.contours.flat()));
    p=glyphs.get(g.tex).map(v=>v.map(x=>x*g.fontSize));
  }
  const w=e.strokeWidth/2;
  const x=p.map(v=>640+90*(v[0]+e.position[0])),y=p.map(v=>360-90*(v[1]+e.position[1]));
  return [Math.min(...x)-90*w,Math.min(...y)-90*w,Math.max(...x)+90*w,Math.max(...y)+90*w];
}
let maximumTranslationError=0;const outside=[],allBounds=[],states=[];
for(let k=0;k<=480;k++){
  const t=k/60,f=evaluateScene(compiled,t),by=id=>f.elements.find(e=>e.id===id);
  assert.equal(JSON.stringify(f),JSON.stringify(evaluateScene(second,t)));
  const originals=f.elements.filter(e=>e.id.startsWith('part-'));assert.equal(originals.length,100);
  assert.equal(originals.filter(e=>e.fill==='#FFAC66').length,10);
  assert.equal(originals.filter(e=>e.fill==='#47D7C8').length,90);
  const copies=f.elements.filter(e=>e.id.startsWith('positive-copy-'));
  if(t>=1){
    assert.equal(copies.length,17);assert.equal(copies.filter(e=>e.fill==='#FFAC66').length,8);assert.equal(copies.filter(e=>e.fill==='#47D7C8').length,9);
    const dx=copies[0].position[0]-by('part-000').position[0];
    for(const i of selected){
      const a=by('part-'+pad(i)),b=by('positive-copy-'+pad(i));
      near(b.position[1],a.position[1]);near(b.position[0]-a.position[0],dx);
      assert.equal(b.fill,a.fill);near(b.geometry.width,.32);near(b.geometry.height,.32);assert.equal(b.stroke,'#F0F2F8');
      maximumTranslationError=Math.max(maximumTranslationError,Math.abs(b.position[0]-a.position[0]-dx));
    }
    if(t>=3)near(dx,6.35);
  }
  for(const e of f.elements.filter(e=>e.opacity>.001)){
    const b=bounds(e);allBounds.push(b);
    if(b[0]<30||b[1]<55||b[2]>1250||b[3]>620)outside.push({time:t,id:e.id,bounds:b});
  }
  if([0,60,120,180,216,288,324,480].includes(k))states.push({time:t,stateSha256:hash(JSON.stringify(f)),objects:f.elements.length});
}
assert.equal(outside.length,0,JSON.stringify(outside.slice(0,8)));
near(compiled.duration,8);near(10*.8,8);near(90*.1,9);near(8+9,17);
assert.ok(!evaluateScene(compiled,4.79).elements.some(e=>e.id==='conditional-symbol'));
assert.ok(evaluateScene(compiled,4.79).elements.find(e=>e.id==='positive-total').opacity===1);
const report={sourceSha256:hash(source),duration:compiled.duration,engine:'unchanged animlib dist/core.js',nativeSamples:481,deterministicStates:states,arithmetic:{population:100,defective:10,sound:90,sensitivity:.8,falsePositiveRate:.1,positiveDefective:8,positiveSound:9,positiveTotal:17,posterior:8/17,prior:10/100},checks:{classConservation:true,selectedMembership:true,equalUnitAreas:true,rigidTranslation:true,colorsPreserved:true,denominatorVisibleBeforeEquation:true,repeatCompilationAndSeek:true,importantBounds:true},maximumTranslationError,occupiedBounds:[Math.min(...allBounds.map(b=>b[0])),Math.min(...allBounds.map(b=>b[1])),Math.max(...allBounds.map(b=>b[2])),Math.max(...allBounds.map(b=>b[3]))],boundsMethod:'native MathJax contour vertices, rectangle corners and line vertices plus stroke extent at 60Hz; fixed camera 90 px per unit',criticalIntervals:[[1,3],[3,3.6],[3.6,4.8],[4.8,5.4],[5.4,8]],limitations:['Author native subject verification only; no visual self-pass. Independent live player review remains pending.']};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial-executed',0],['proof-endpoint-executed',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:hash(source),time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify(report,null,2));
