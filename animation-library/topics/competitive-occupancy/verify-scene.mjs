import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),compiled=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
near(compiled.duration,72);
const critical={'model-scope':'classical same-site model','event-scope':'selected events; time is illustrative','shape-scope':'shapes mark identity, not chemical recognition','enzyme-label':'enzyme','site-label':'one active site','inhibitor-glyph':'I','inhibitor-label':'inhibitor','substrate-glyph':'S','substrate-label':'substrate','product-glyph':'P','product-label':'product','inhibitor-condition':'fixed free inhibitor concentration','reservoir-scope':'same reservoir','low-availability':'lower substrate','high-availability':'higher substrate','no-ejection':'adding S does not eject I','opportunities':'more S opportunities','open-condition':'when the site is open','inhibitor-can-rebind':'I can still bind','average-scope':'average behavior','average-consequence':'less inhibition at higher S'};
const all=[...compiled.initial,...compiled.lifecycle.flatMap(l=>l.elements||[])];
critical['rate-scope']='these events do not measure a rate';
critical['reservoir-scope']='same reservoir; binding chemistry fixed';
critical['low-choice']='encounter alternatives';critical['low-choice-scope']='paths are not probabilities';
critical['opportunities']='encounter alternatives';critical['open-condition']='paths are not probabilities';
for(const [id,value] of Object.entries(critical)){const e=all.find(x=>x.id===id);assert.ok(e,id);assert.equal(e.geometry.tex,'\\text{'+value+'}');}
for(let n=2;n<=5;n++)assert.equal(all.find(e=>e.id==='substrate-glyph-'+n).geometry.tex,'\\mathrm{S}_{'+n+'}');
for(let n=2;n<=3;n++)assert.equal(all.find(e=>e.id==='product-glyph-'+n).geometry.tex,'\\mathrm{P}_{'+n+'}');
for(const e of all)if(e.geometry.tex)assert.ok(!/[\x00-\x08\x0b-\x1f]/.test(e.geometry.tex));
const cache=new Map();
function box(e){let b=cache.get(e.id);if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());b=[Math.min(...p.map(p=>p[0])),Math.max(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[1]))];cache.set(e.id,b);}return{l:e.position[0]+b[0]*e.geometry.fontSize,r:e.position[0]+b[1]*e.geometry.fontSize,b:e.position[1]+b[2]*e.geometry.fontSize,t:e.position[1]+b[3]*e.geometry.fontSize};}
const gap=(a,b)=>Math.hypot(Math.max(0,a.l-b.r,b.l-a.r),Math.max(0,a.b-b.t,b.b-a.t));
const circleGap=(b,p,r)=>Math.hypot(Math.max(b.l-p[0],0,p[0]-b.r),Math.max(b.b-p[1],0,p[1]-b.t))-r;
const pointRect=(p,b)=>Math.hypot(Math.max(b.l-p[0],0,p[0]-b.r),Math.max(b.b-p[1],0,p[1]-b.t));
const internal=new Set(['enzyme-label','site-label','no-ejection','opportunities','open-condition','inhibitor-can-rebind','average-scope','average-consequence']);
internal.add('low-choice');internal.add('low-choice-scope');
const annotations=Object.keys(critical).filter(id=>!id.endsWith('-glyph'));
const swept={},occupiedIntervals=[],bodyIds=['inhibitor','substrate-product',...Array.from({length:4},(_,i)=>'substrate-product-'+(i+2))];
let minBodyGap=Infinity,minAnnotationGap=Infinity,minAnnotationBodyGap=Infinity,minExternalOutlineGap=Infinity,closest=null;
let minOptionUnrelatedBodyGap=Infinity,minOptionAnnotationGap=Infinity,optionSamples=0;
const stage=[];
const initial=evaluateScene(compiled,0),initialEnzyme=initial.elements.find(e=>e.id==='enzyme'),initialI=initial.elements.find(e=>e.id==='inhibitor');
for(let n=0;n<=4320;n++){
 const time=n/60,f=evaluateScene(compiled,time),get=id=>f.elements.find(e=>e.id===id),I=get('inhibitor');
 assert.equal(I.stroke,'#FFAC66');assert.equal(I.geometry.kind,'path');near(dist(get('inhibitor-glyph').position,I.position),0);
 assert.deepEqual(get('enzyme'),initialEnzyme);assert.deepEqual(f.camera,initial.camera);assert.deepEqual(I.geometry,initialI.geometry);
 const bodies=bodyIds.map(get).filter(e=>e&&e.opacity>.01);
 for(const a of bodies)if(a.id!=='inhibitor')assert.equal(a.stroke,'#47D7C8');
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
  const a=bodies[i],b=bodies[j],clear=dist(a.position,b.position)-(a.id==='inhibitor'?.38:.31)-(b.id==='inhibitor'?.38:.31);
  if(clear<minBodyGap){minBodyGap=clear;closest={time,ids:[a.id,b.id]};}assert.ok(clear>.025,`Body collision ${time} ${a.id}/${b.id}: ${clear}`);
 }
 const bound=bodies.filter(e=>dist(e.position,[.15,0])<.02);assert.ok(bound.length<=1,'Multiple occupancy '+time);
 if(bound.length)occupiedIntervals.push({time,id:bound[0].id});
 if(time>=5&&time<=12)near(dist(get('substrate-product').position,[2,0]),0);
 if(time<=8)near(dist(I.position,[.15,0]),0);
 if(time>=30&&time<=40)near(dist(I.position,[.15,0]),0);
 if(time>=36&&time<=45)near(dist(get('substrate-product-2').position,[2,0]),0);
 if(time>=56&&time<=60)near(dist(I.position,[.15,0]),0);
 for(const [n,convertAt] of [[1,16],[2,49],[3,64],[4,Infinity],[5,Infinity]]){
  const suffix=n===1?'':'-'+n,body=get('substrate-product'+suffix);if(!body)continue;
  const g=get((time<convertAt?'substrate-glyph':'product-glyph')+suffix);assert.ok(g,`${n} glyph missing ${time}`);near(dist(g.position,body.position),0);
  if(time>=convertAt)assert.ok(!get('substrate-glyph'+suffix));
 }
 if(time>=24){assert.ok(get('inhibitor-condition'));assert.ok(get('reservoir-scope'));}
 const present=annotations.map(get).filter(e=>e&&e.opacity>.01).map(e=>[e.id,box(e)]);
 const options=f.elements.filter(e=>e.id.includes('-option-')&&e.opacity>.01);
 for(const path of options){
  assert.equal(bound.length,0,'Encounter alternatives must only appear with an empty site');
  const pts=path.geometry.points;near(dist(pts.at(-1),[.15,0]),0);
  const owner=path.id.endsWith('-I')?'inhibitor':'substrate-product-'+path.id.at(-1);
  assert.equal(path.stroke,owner==='inhibitor'?'#FFAC66':'#47D7C8');
  const ownerBody=get(owner);assert.ok(ownerBody&&ownerBody.opacity>.99);
  const startDistance=dist(pts[0],ownerBody.position);assert.ok(startDistance>=.33&&startDistance<=.4,'Option starts at the correct molecule edge');
  for(let j=0;j<pts.length-1;j++)for(let q=0;q<=30;q++){
   const p=[pts[j][0]+(pts[j+1][0]-pts[j][0])*q/30,pts[j][1]+(pts[j+1][1]-pts[j][1])*q/30];
   for(const body of bodies)if(body.id!==owner){const clear=dist(p,body.position)-(body.id==='inhibitor'?.38:.31)-.009;minOptionUnrelatedBodyGap=Math.min(minOptionUnrelatedBodyGap,clear);assert.ok(clear>.04,'Alternative path crosses unrelated molecule at '+time);}
   for(const [id,b] of present){const clear=pointRect(p,b)-.009;minOptionAnnotationGap=Math.min(minOptionAnnotationGap,clear);assert.ok(clear>.04,'Alternative path hits label '+id+' at '+time);}
  }
  optionSamples++;
 }
 for(const [id,b] of present){
  assert.ok(b.l>=-6.78&&b.r<=6.78&&b.t<3.39&&b.b>-3.1,`Stage overflow ${time} ${id}`);
  swept[id] ||= {l:Infinity,r:-Infinity,b:Infinity,t:-Infinity};for(const k of ['l','b'])swept[id][k]=Math.min(swept[id][k],b[k]);for(const k of ['r','t'])swept[id][k]=Math.max(swept[id][k],b[k]);
  for(const body of bodies){const g=circleGap(b,body.position,body.id==='inhibitor'?.38:.31);minAnnotationBodyGap=Math.min(minAnnotationBodyGap,g);assert.ok(g>.05,`Annotation/body ${time} ${id}/${body.id} ${g}`);}
  if(!internal.has(id)){
   const pts=get('enzyme').geometry.points;
   for(let j=0;j<pts.length;j++){const a=pts[j],z=pts[(j+1)%pts.length];for(let q=0;q<=10;q++){const p=[a[0]+(z[0]-a[0])*q/10,a[1]+(z[1]-a[1])*q/10],g=pointRect(p,b)-.0175;minExternalOutlineGap=Math.min(minExternalOutlineGap,g);assert.ok(g>.015,`Annotation/outline ${time} ${id} ${g}`);}}
  }
 }
 for(let i=0;i<present.length;i++)for(let j=i+1;j<present.length;j++){const g=gap(present[i][1],present[j][1]);minAnnotationGap=Math.min(minAnnotationGap,g);assert.ok(g>.07,`Annotation pair ${time} ${present[i][0]}/${present[j][0]} ${g}`);}
 if(n%60===0)stage.push({time,bound:bound.map(e=>e.id),representatives:bodies.map(e=>({id:e.id,position:e.position}))});
}
assert.deepEqual(evaluateScene(compiled,67),evaluateScene(compiled,72));
for(const [time,id] of [[16,'substrate-product'],[49,'substrate-product-2'],[64,'substrate-product-3']]){
 const body=evaluateScene(compiled,time).elements.find(e=>e.id===id);near(dist(body.position,[.15,0]),0);
}
const lowOptions=evaluateScene(compiled,25).elements.filter(e=>e.id.includes('-option-'));
const highOptions=evaluateScene(compiled,44).elements.filter(e=>e.id.includes('-option-'));
assert.equal(lowOptions.length,2);assert.equal(highOptions.length,5);
assert.deepEqual(lowOptions.find(e=>e.id.endsWith('-I')).geometry,highOptions.find(e=>e.id.endsWith('-I')).geometry);
const report={source_sha256:sha,duration:compiled.duration,engine:'unchanged vendor animlib dist/core.js',samples:4321,critical_text_checks:critical,measured:{minBodyGap,minAnnotationGap,minAnnotationBodyGap,minExternalOutlineGap,closest},swept_annotation_bounds_world:swept,invariants:['At most one molecule at active site across all4321 samples','All molecule bodies retain unique IDs and colors; same I never converts','I bound and stationary while higher substrate arrives from30–40','Stationary waitingS throughout first and second inhibitor departure','One fixed enzyme and free inhibitor condition; representative molecules are not a finite-box count model','P glyph replaces matchingS only after bound turnover; three product lineages retained','All glyph centers match their body; external annotations clear all bodies and external labels sampled against enzyme outline','No displayed numerical rate, chance, Km or Vmax; final average trend is a sourced qualitative statement, not inferred from shown event count','Settled67–72 ending'],modality:'Native compile/evaluate states and native MathJax contour sweeps, not visual inspection',visual_status:'uninspected full lesson; proof acceptance does not transfer',samples_one_second:stage};
report.encounter_alternatives={lowAt25:{substrateLinks:1,inhibitorLinks:1},highAt44:{substrateLinks:4,inhibitorLinks:1},sameInhibitorLinkGeometry:true,optionSamples,minOptionUnrelatedBodyGap,minOptionAnnotationGap,checks:['Alternative links exist only while active site is empty','Every link starts at its corresponding visible molecule edge and ends at same site','No link crosses an unrelated molecule or any annotation','Each added S identity receives one additional categorical link; no path width/count is interpreted as odds or rates','Fixed binding chemistry means constants for each species remain unchanged, not that S and I have equal constants']};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,time] of [['scene-initial-executed',0],['scene-endpoint-executed',72]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time,frame:evaluateScene(compiled,time)},null,2));
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source_sha256:sha,duration:72,source:'scene.js',status:'render witness requested; author native full inspection pending',setup_times:[0,25,30,33],hardest_interior_times:[8.6,14,25,28.5,31.5,34.5,38,41,42.25,42.75,43.25,44.5,46,49.5,51.5,55,58,62.5,66.5],result_times:[19,52,67,72],viewport:[1280,720],host_viewport:[1530,1039],controls:{top:[0,44],bottom:[640,720]}},null,2));
console.log(JSON.stringify({source_sha256:sha,duration:72,samples:4321,measured:report.measured},null,2));
