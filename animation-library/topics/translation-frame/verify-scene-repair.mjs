import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),oldSha='05b39aee676a0e44fecd88b3b86ac2f9c49930b6ef2828cfe4bd2ff5d0c54935';
const oldSource=await fs.readFile(new URL('scene-r0-05b39aee676a/scene.js',dir),'utf8'),source=await fs.readFile(new URL('scene.js',dir),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hash(oldSource),oldSha);
assert.equal(source,oldSource.replace("x-67,470+y,19,c,items,0","x-52,430+y,19,c,items,0").replace("x+67,470+y,19,c,items,0","x+52,430+y,19,c,items,0"));
const before=await compileSource(oldSource),after=await compileSource(source),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const cache=new Map(),bounds=e=>{const k=e.geometry.tex+'|'+e.geometry.fontSize;let b=cache.get(k);if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[v[0]*e.geometry.fontSize,v[1]*e.geometry.fontSize]);b=[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];cache.set(k,b);}return b.map((x,i)=>x+e.position[i%2]);};
const get=(f,id)=>f.elements.find(e=>e.id===id),point=(e,j)=>e.geometry.points[j].map((v,k)=>v+e.position[k]);
let minPolarityGap=Infinity,minReferentAdvantage=Infinity,maxOwnDistance=0,comparedStates=0;
const witnesses=[];
for(let k=0;k<=8400;k++){
 const time=k/120,a=evaluateScene(before,time),b=evaluateScene(after,time);assert.equal(a.elements.length,b.elements.length);
 for(let j=0;j<a.elements.length;j++){
  const x=a.elements[j],y=b.elements[j];assert.equal(x.id,y.id);
  if(/^anticodon-[35]-(gly|lys|ser)$/.test(x.id)){
   const delta=x.id.startsWith('anticodon-3-')?15:-15;near(y.position[0]-x.position[0],delta);near(y.position[1]-x.position[1],40);near(y.position[2],x.position[2]);x.position=[...y.position];
  }
 }
 assert.deepEqual(a,b,`unaffected native property changed at ${time}`);comparedStates++;
 const prime=b.elements.filter(e=>/^anticodon-[35]-/.test(e.id)&&e.opacity>.01),arms=b.elements.filter(e=>e.id.startsWith('anticodon-arm-')&&e.opacity>.01);
 for(const e of prime){
  const name=e.id.split('-').at(-1),side=e.id.split('-')[1],arm=get(b,'anticodon-arm-'+name),endpoint=point(arm,side==='3'?0:1),distance=Math.hypot(e.position[0]-endpoint[0],e.position[1]-endpoint[1]);maxOwnDistance=Math.max(maxOwnDistance,distance);
  assert.ok(e.position[1]>endpoint[1],'end label must be above its own anticodon arm');assert.ok(side==='3'?e.position[0]<endpoint[0]:e.position[0]>endpoint[0],'end label must sit just outside its own arm endpoint');
  for(const other of arms.filter(o=>o!==arm))for(let j=0;j<2;j++){const p=point(other,j),d=Math.hypot(e.position[0]-p[0],e.position[1]-p[1]);minReferentAdvantage=Math.min(minReferentAdvantage,d-distance);assert.ok(d-distance>20,'competing anticodon endpoint too close');}
 }
 for(let i=0;i<prime.length;i++)for(let j=i+1;j<prime.length;j++){const x=bounds(prime[i]),y=bounds(prime[j]),dx=Math.max(x[0]-y[2],0,y[0]-x[2]),dy=Math.max(x[1]-y[3],0,y[1]-x[3]),d=Math.hypot(dx,dy);minPolarityGap=Math.min(minPolarityGap,d);assert.ok(d>30,`polarity grouping gap ${d} at${time}`);}
 if([12.6,19.5,21.6,25.5,27,34,45.5,47.6,51.5,53,60,70].some(t=>Math.abs(t-time)<1e-8))witnesses.push({time,labels:prime.map(e=>({id:e.id,position:e.position,glyphBounds:bounds(e)}))});
}
const report={sourceSha256:hash(source),previousSourceSha256:oldSha,duration:after.duration,comparedStates,scope:'Only six anticodon polarity-label positions changed;3′ labels move15px inward,5′ labels15px inward, all40px upward. Source is exactly two helper-line substitutions.',checks:{allOtherNativePropertiesEquivalent:true,allBiologicalGeometryAndTimingUnchanged:true,ownEndpointNearest:true,allPolarityGlyphGapsAbove30px:true},metrics:{minOccupiedPolarityGap:minPolarityGap,minOwnVsCompetingEndpointAdvantage:minReferentAdvantage,maxOwnEndpointDistance:maxOwnDistance},associationReasoning:'Each polarity label is above and slightly outside its own anticodon-arm endpoint. The two labels now flank one90px arm, rather than occupying the narrow space between neighboring triplets. The own-arm endpoint is visibly nearest; occupied labels of neighboring groups stay over30px apart. This is an explicit grouping criterion beyond zero intersection. Actual rendered clarity still needs current-source images.',witnesses,provenance:{trigger:'author actual-image discovery in full05b39aee25-image receipt',parentConfirmation:'after author cue',correctiveCycle:1},visualStatus:'repaired source visually uninspected; new actual-browser captures required'};
await fs.writeFile(new URL('scene-repair-verification.json',dir),JSON.stringify(report,null,2));
const request=JSON.parse(await fs.readFile(new URL('scene-review-request.json',dir),'utf8'));assert.equal(request.sourceSha256,report.sourceSha256);request.repair={previousSourceSha256:oldSha,report:'scene-repair-verification.json',scope:report.scope,associationReasoning:report.associationReasoning};request.setup=[0,3.5,7,12.6];request.hardestInterior=[19.5,21.6,25.5,26.99,27,28,34,39.4,45.5,47.6,51.5,52.99,53,54,60];request.result=[36,62,70];request.tallWitnesses=[25.5,51.5,70];request.request='Current-source native JPEG witnesses of repaired own-arm3prime/5prime grouping in setup, arrival, paired/transfer/translocation states, reframe and endpoint, both cycles; tall hard interiors25.5/51.5 and70. Existing05b39aee images cannot certify repair.';
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify(request,null,2));
console.log(JSON.stringify({sourceSha256:report.sourceSha256,comparedStates,metrics:report.metrics,checks:report.checks},null,2));
