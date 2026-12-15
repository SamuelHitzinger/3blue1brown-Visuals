import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8');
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
let maximumTranslationError=0;
const outside=[],allBounds=[],states=[],glyphTileOverlaps=[],textOverlaps=[];
const overlaps=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
for(let k=0;k<=4320;k++){
  const t=k/60,f=evaluateScene(compiled,t),by=id=>f.elements.find(e=>e.id===id);
  assert.equal(JSON.stringify(f),JSON.stringify(evaluateScene(second,t)));
  const originals=f.elements.filter(e=>e.id.startsWith('part-'));assert.equal(originals.length,100);
  assert.equal(originals.filter(e=>e.fill==='#FFAC66').length,10);
  assert.equal(originals.filter(e=>e.fill==='#47D7C8').length,90);
  for(let i=0;i<100;i++){
    const a=by('part-'+pad(i));near(a.position[0],-5.65+i%10*.43);near(a.position[1],1.8-Math.floor(i/10)*.43);
    near(a.geometry.width,.32);near(a.geometry.height,.32);
  }
  const marks=f.elements.filter(e=>e.id.startsWith('positive-mark-'));
  for(const m of marks){const i=Number(m.id.slice(-3));assert.ok(selected.includes(i));assert.equal(m.fill,'none');assert.equal(m.stroke,'#F0F2F8');near(m.position[0],by('part-'+pad(i)).position[0]);near(m.position[1],by('part-'+pad(i)).position[1]);}
  if(t>=14&&t<24)assert.equal(marks.length,8);
  if(t>=25)assert.equal(marks.length,17);
  const copies=f.elements.filter(e=>e.id.startsWith('positive-copy-'));
  if(t>=38){
    assert.equal(copies.length,17);assert.equal(copies.filter(e=>e.fill==='#FFAC66').length,8);assert.equal(copies.filter(e=>e.fill==='#47D7C8').length,9);
    const dx=copies[0].position[0]-by('part-000').position[0];
    for(const i of selected){
      const a=by('part-'+pad(i)),b=by('positive-copy-'+pad(i));
      near(b.position[1],a.position[1]);near(b.position[0]-a.position[0],dx);
      assert.equal(b.fill,a.fill);near(b.geometry.width,.32);near(b.geometry.height,.32);assert.equal(b.stroke,'#F0F2F8');
      maximumTranslationError=Math.max(maximumTranslationError,Math.abs(b.position[0]-a.position[0]-dx));
    }
    if(t>=40)near(dx,6.35);
  }else assert.equal(copies.length,0);
  const visible=f.elements.filter(e=>e.opacity>.001);
  const boxes=new Map(visible.map(e=>[e.id,bounds(e)]));
  for(const e of visible){
    const b=boxes.get(e.id);allBounds.push(b);
    if(b[0]<30||b[1]<55||b[2]>1250||b[3]>620)outside.push({time:t,id:e.id,bounds:b});
  }
  const texts=visible.filter(e=>e.geometry.kind==='latex'&&e.opacity>.1);
  const squares=visible.filter(e=>e.geometry.kind==='rectangle');
  for(const a of texts){
    for(const b of squares)if(overlaps(boxes.get(a.id),boxes.get(b.id)))glyphTileOverlaps.push({time:t,a:a.id,b:b.id});
    for(const b of texts)if(a.id<b.id&&overlaps(boxes.get(a.id),boxes.get(b.id)))textOverlaps.push({time:t,a:a.id,b:b.id});
  }
  if([0,300,660,840,1380,1401,1440,1500,1560,2040,2280,2340,2400,2436,2640,2676,3180,3300,3660,3780,4320].includes(k))states.push({time:t,stateSha256:hash(JSON.stringify(f)),objects:f.elements.length});
}
assert.equal(outside.length,0,JSON.stringify(outside.slice(0,8)));
assert.equal(glyphTileOverlaps.length,0,JSON.stringify(glyphTileOverlaps.slice(0,8)));
assert.equal(textOverlaps.length,0,JSON.stringify(textOverlaps.slice(0,8)));
near(compiled.duration,72);near(10*.8,8);near(90*.1,9);near(8+9,17);
assert.ok(!evaluateScene(compiled,43.9).elements.some(e=>e.id==='conditional-symbol'));
assert.ok(evaluateScene(compiled,43.9).elements.find(e=>e.id==='positive-total').opacity===1);
const report={sourceSha256:hash(source),duration:compiled.duration,engine:'unchanged animlib dist/core.js',nativeSamples:4321,deterministicStates:states,arithmetic:{population:100,defective:10,sound:90,sensitivity:8/10,falsePositiveRate:9/90,positiveDefective:8,positiveSound:9,positiveTotal:17,posterior:8/17,prior:10/100},checks:{classConservation:true,selectedMembership:true,equalUnitAreas:true,rigidTranslation:true,colorsPreserved:true,denominatorVisibleBeforeEquation:true,repeatCompilationAndSeek:true,importantBounds:true,glyphTileBoundsDisjoint:true,textBoundsDisjoint:true},maximumTranslationError,occupiedBounds:[allBounds.reduce((v,b)=>Math.min(v,b[0]),Infinity),allBounds.reduce((v,b)=>Math.min(v,b[1]),Infinity),allBounds.reduce((v,b)=>Math.max(v,b[2]),-Infinity),allBounds.reduce((v,b)=>Math.max(v,b[3]),-Infinity)],boundsMethod:'native MathJax contour vertices, rectangle corners and line vertices plus stroke extent at 60Hz; fixed camera 90 px per unit',criticalIntervals:[[4,5],[11,15],[23,26],[34,35],[38,40],[40,44],[44,44.6],[53,55],[61,63]],limitations:['Author native subject verification only; no visual self-pass. Independent live player review remains pending.']};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['scene-initial-executed',0],['scene-endpoint-executed',72]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:hash(source),time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify(report,null,2));

