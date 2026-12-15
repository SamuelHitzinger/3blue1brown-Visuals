import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const originalSource=await fs.readFile(new URL('candidates/proof-eabbe54a28b6.js',dir),'utf8'),source=await fs.readFile(new URL('proof.js',dir),'utf8');
assert.equal(sha(originalSource),'eabbe54a28b6ff3516b0f2cc99298eaffbff179093b6800cab89f3be7eff4514');
const before=await compileSource(originalSource),after=await compileSource(source),rails=new Set(['common-start','common-end']);
assert.equal(before.duration,after.duration);
const pointSegment=(p,a,b)=>{const d=b.map((v,i)=>v-a[i]),u=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2)));return Math.hypot(p[0]-a[0]-u*d[0],p[1]-a[1]-u*d[1]);};
let oldClosest={gap:Infinity},newClosest={gap:Infinity},equivalentElementSamples=0,preRepairFrameSamples=0;
for(let n=0;n<=960;n++){
 const t=n/120,a=evaluateScene(before,t),b=evaluateScene(after,t);
 assert.deepEqual({...a,elements:[]},{...b,elements:[]});
 if(t<4.6){assert.deepEqual(a,b);preRepairFrameSamples++;}
 const unaffectedA=a.elements.filter(e=>!rails.has(e.id)),unaffectedB=b.elements.filter(e=>!rails.has(e.id));assert.deepEqual(unaffectedA,unaffectedB);equivalentElementSamples+=unaffectedA.length;
 if(t>=4.6)assert.equal(b.elements.filter(e=>rails.has(e.id)).length,0);
 for(const [frame,isOld] of [[a,true],[b,false]])if(t>=4.6){
  for(const p of frame.elements.filter(e=>e.id.startsWith('particle-')&&e.opacity>.01))for(const line of frame.elements.filter(e=>e.geometry.points&&e.opacity>.01)){
   const ps=line.geometry.points.map(q=>q.map((v,i)=>v+line.position[i]));
   for(let k=1;k<ps.length;k++){const gap=pointSegment(p.position,ps[k-1],ps[k])-p.geometry.radius*p.scale-p.strokeWidth/2-line.strokeWidth/2;
    if(isOld&&gap<oldClosest.gap)oldClosest={time:t,particle:p.id,stroke:line.id,gap};
    if(!isOld&&gap<newClosest.gap)newClosest={time:t,particle:p.id,stroke:line.id,gap};
    if(!isOld)assert.ok(gap>2,`unintended particle/guide contact at${t}: ${p.id},${line.id},gap${gap}`);
   }
  }
 }
}
assert.ok(oldClosest.gap<0);assert.ok(newClosest.gap>2);
const report={revision:'r1',source_sha256:sha(source),prior_source_sha256:sha(originalSource),duration:after.duration,status:'native narrow repair and unaffected equivalence verified; new-source visual inspection pending',mutation:'Remove common-start and common-end at4.6s; no other source behavior changed.',sampleCount:961,preRepairIdenticalFrameSamples:preRepairFrameSamples,unaffectedExactElementComparisons:equivalentElementSamples,originalParticleGuideClosest:oldClosest,repairedParticleStrokeClosest:newClosest,checks:['Complete native frames identical before4.6s.','Every non-rail native element and all camera/frame metadata identical at961 samples.','Both comparison rails absent from4.6 through8s.','All visible particle-to-stroke clearances exceed2px throughout event phase.','Duration and event boundary times unchanged.'],provenance:{authorDiscovery:'Original r0 receipt identified rail contact from6.64s native image before parent cue.',parentConfirmation:'animation-library/reviews/equilibrium-proof-v4-r0-revise.json confirms after author cue; author-triggered1,parent-cued0.',originalReceiptPreserved:true},limits:'Native state/equivalence and geometric clearance only. New-source raster images and playback not inspected.'};
await fs.writeFile(new URL('proof-r1-repair-verification.json',dir),JSON.stringify(report,null,2));
const request=JSON.parse(await fs.readFile(new URL('proof-review-request.json',dir),'utf8'));
Object.assign(request,{revision:'r1',repair:'Retired both obsolete comparison rails at4.6s. All other state verified equivalent to original.',setup:[.4],hardestInterior:[2.35,4.5,4.85,5.16,5.82,6.64],result:[7.999],status:'r1 source frozen; affected/context native images requested; visually uninspected'});
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify(request,null,2));
console.log(JSON.stringify(report,null,2));
