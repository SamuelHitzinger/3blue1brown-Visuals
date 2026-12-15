import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex');
const compiled=await compileSource(source,{executionLimitMs:20000}),issues=[],near=(a,b,msg)=>{if(Math.abs(a-b)>1e-7)issues.push({kind:'relation',msg,a,b});};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],B=[0,0,-.5],v=[1,0,0],positiveForce=cross(v,B),rodMagneticForce=cross([0,1,0],B);
[0,.5,0].forEach((x,i)=>near(positiveForce[i],x,'positive-charge cross product'));[-.5,0,0].forEach((x,i)=>near(rodMagneticForce[i],x,'rod-force cross product'));
const points=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((a,i)=>a.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(p=>[e.position[0]+e.scale*p[0],e.position[1]+e.scale*p[1]]);};
const area=p=>Math.abs(p.reduce((a,q,i)=>{const r=p[(i+1)%p.length];return a+q[0]*r[1]-r[0]*q[1];},0)/2);
const glyphBounds=e=>{const l=layoutLatexGeometry(e.geometry),p=l.paths.flatMap(v=>v.contours.flat()).map(v=>[e.position[0]+e.scale*v[0]*e.geometry.fontSize,e.position[1]+e.scale*v[1]*e.geometry.fontSize]);return [Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];};
const segHit=(a,b,z,pad=0)=>{let lo=0,hi=1;for(let k=0;k<2;k++){const d=b[k]-a[k],l=z[k]-pad,h=z[k+2]+pad;if(Math.abs(d)<1e-10){if(a[k]<l||a[k]>h)return false;}else{let u=(l-a[k])/d,w=(h-a[k])/d;if(u>w)[u,w]=[w,u];lo=Math.max(lo,u);hi=Math.min(hi,w);if(lo>hi)return false;}}return true;};
const gap=(a,b)=>Math.hypot(Math.max(0,a[0]-b[2],b[0]-a[2]),Math.max(0,a[1]-b[3],b[1]-a[3]));
const intended={orientation:String.raw`\text{CCW positive},\quad\hat n\text{ out of page}`,'field-label':String.raw`B\text{ into page; uniform}`,'rod-length':String.raw`\ell`,'area-operand':String.raw`\ell\Delta x`,'flux-prefix':String.raw`\Delta\Phi=-B`,'emf-rate':String.raw`\mathcal E=-\frac{\Delta\Phi}{\Delta t}`,'emf-result':String.raw`=B\ell\frac{\Delta x}{\Delta t}=B\ell v`,'displacement':String.raw`\Delta x=v\Delta t`,'freeze':String.raw`\text{Frozen inspection }(\tau=2\,\mathrm{s})`};
const witnessTimes=[0,.8,1.7,2.2,2.7,3.4,4.1,4.6,5.5,7.8],witnesses=[],closestLabels={gap:Infinity},closestStrokes={gap:Infinity},max={stripError:0,clockError:0,fluxError:0,rateError:0},initial=evaluateScene(compiled,0);assert.equal(initial.elements.length,0);
let lastTau=0,lastFlux=0,internalLayers=0,phaseChecks=0;
for(let i=0;i<=936;i++){
 const t=i/120,f=evaluateScene(compiled,t),get=id=>f.elements.find(e=>e.id===id),visible=f.elements.filter(e=>e.opacity>.01);
 if(t<.2-1e-9)continue;
 const rod=points(get('rod')),tau=Math.max(0,Math.min(2,t-1.2)),px0=-200,scale=120,ell=(rod[1][1]-rod[0][1])/scale,x=rod[0][0];
 near(ell,2,'rod physical length');near(rod[1][0],x,'vertical rod');near(x,px0+v[0]*scale*tau,'prescribed displacement');
 near(get('junction-top').position[0],x,'top junction x');near(get('junction-bottom').position[0],x,'bottom junction x');near(get('junction-top').position[1],rod[1][1],'top junction y');near(get('junction-bottom').position[1],rod[0][1],'bottom junction y');
 const rt=points(get('rail-top')),rb=points(get('rail-bottom'));near(rod[1][1],rt[0][1],'top rail incidence');near(rod[0][1],rb[0][1],'bottom rail incidence');assert.ok(x>=rt[0][0]&&x<=rt[1][0]);
 const ap=points(get('swept-strip'));near(ap[0][0],px0,'strip initial edge');near(ap[1][0],px0,'strip initial edge');near(ap[2][0],x,'strip moving edge');near(ap[3][0],x,'strip moving edge');near(ap[2][1],rod[1][1],'strip top');near(ap[3][1],rod[0][1],'strip bottom');
 const stripArea=area(ap)/scale**2,physicalArea=ell*v[0]*tau,flux=B[2]*stripArea;max.stripError=Math.max(max.stripError,Math.abs(stripArea-physicalArea));max.fluxError=Math.max(max.fluxError,Math.abs(flux-B[2]*ell*v[0]*tau));max.clockError=Math.max(max.clockError,Math.abs(get('physical-clock').geometry.numbers.t-tau));
 if(t>1.2+1e-6&&t<3.2-1e-6){const rate=-(flux-lastFlux)/(tau-lastTau);max.rateError=Math.max(max.rateError,Math.abs(rate-positiveForce[1]*ell));}lastTau=tau;lastFlux=flux;
 const cr=points(get('current-rod')),ct=points(get('current-top')),cb=points(get('current-bottom'));assert.ok(cr[1][1]>cr[0][1]&&ct[1][0]<ct[0][0]&&cb[1][0]>cb[0][0]);near(cr[0][0],x,'rod current attached');assert.equal(get('rod').stroke,'#7EA8FF');assert.equal(get('swept-strip').fill,'#47D7C8');
 if(t>=3.2-1e-7){assert.ok(get('freeze'));assert.ok(!get('velocity'));near(tau,2,'frozen physical clock');}else assert.ok(!get('freeze'));phaseChecks++;
 const labels=visible.filter(e=>e.geometry.kind==='latex');
 for(const e of labels){
  const b=glyphBounds(e);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex),e.id);if(intended[e.id])assert.equal(e.geometry.tex,intended[e.id]);
  if(e.morph)issues.push({time:t,kind:'unexpected internal latex morph',id:e.id});internalLayers++;
  if(b[0]<-620||b[2]>620||b[1]<-270||b[3]>305)issues.push({time:t,kind:'control or stage bound',id:e.id,b});
  for(const o of visible.filter(o=>o.geometry.points&&o.stroke!=='none')){
   const ps=points(o);for(let j=1;j<ps.length;j++){
    if(segHit(ps[j-1],ps[j],b,o.strokeWidth/2+1))issues.push({time:t,kind:'glyph stroke collision',label:e.id,object:o.id});
    let lo=0,hi=200;for(let k=0;k<12;k++){const mid=(lo+hi)/2;if(segHit(ps[j-1],ps[j],b,o.strokeWidth/2+mid))hi=mid;else lo=mid;}if(lo<closestStrokes.gap)Object.assign(closestStrokes,{gap:lo,time:t,label:e.id,stroke:o.id});
   }
  }
 }
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){
  const d=gap(glyphBounds(labels[a]),glyphBounds(labels[b]));if(d<closestLabels.gap)Object.assign(closestLabels,{gap:d,time:t,labels:[labels[a].id,labels[b].id]});if(d===0)issues.push({time:t,kind:'glyph overlap',ids:[labels[a].id,labels[b].id]});
 }
 if(witnessTimes.some(q=>Math.abs(q-t)<1e-8))witnesses.push({time:t,physicalTime:tau,rodWorld:rod,stripAreaM2:stripArea,fluxIncrementWb:flux,emfFromCrossProductV:positiveForce[1]*ell,labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,numbers:e.geometry.numbers,bounds:glyphBounds(e),position:e.position,internalLayers:e.morph?'morph':'one'}))});
}
near(compiled.duration,7.8,'duration');for(const [k,e]of Object.entries(max))if(e>1e-7)issues.push({kind:'max error',k,e});
const uniq=[...new Map(issues.map(e=>[JSON.stringify({...e,time:undefined}),e])).values()];
const report={sourceSha256:sha,status:uniq.length?'failed preflight':'native subject checks pass; visually uninspected',duration:compiled.duration,independentDerivation:{source:'OpenStax13.3 full direct read; explicit cross product and polygon surface integral',positiveChargeForcePerCoulomb:positiveForce,magneticRodForceDirection:rodMagneticForce,positiveOrientation:'CCW / +z',signedFlux:'dot(B,n) * executed polygon area',equalPhysicalIntervals:[{seconds:[0,1],displacementM:1,areaM2:2},{seconds:[1,2],displacementM:1,areaM2:2}]},sampleCount:937,metrics:max,phaseChecks,compiledCriticalText:intended,internalLayerChecks:{checked:internalLayers,method:'No LaTeX morph objects or superposed old/new layers; same area operand translates as one object; numeric slot alone changes.'},closestGlyphApproach:closestLabels,closestStrokeApproach:closestStrokes,directGroupingChecks:[{group:'field-label / physical-clock',meaning:'Separate field direction at y185 and time at y125; neither is a measurement of the other.'},{group:'rod-length / emf-rate',meaning:'ell remains alongside vertical length bracket atx805; emf expression begins to its right and has its own equals sign.'},{group:'area-operand / flux-prefix',meaning:'After transfer the same teal ellDeltax is a factor following -B. Prefix appears only once transfer settles.'},{group:'interval-first / interval-second',meaning:'Each1s label is inside its distinct equal-width strip, partitioned by fixed midpoint guide. They are elapsed times, not charges or added conductors.'},{group:'displacement / current-legend',meaning:'Teal displacement is centered under swept span; orange current legend anchored under stationary return portion.'}],witnesses,issues:uniq,viewport:{canonical:[1280,720],host:[1530,1039],navigation:[0,44],transport:[640,720]},limitations:'Geometry/text/source inspection only; native rendered images and independent gates still required.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
await fs.writeFile(new URL('proof-preflight-'+sha.slice(0,12)+'.json',dir),JSON.stringify(report,null,2));
for(const[name,t]of[['proof-executed-initial',0],['proof-executed-endpoint',compiled.duration]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:sha,time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify({sha,duration:compiled.duration,max,closestLabels,closestStrokes,issues:uniq},null,2));
assert.equal(uniq.length,0,'preflight issues retained');
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({topic:'motional-emf-strip',candidate:'proof',source:'proof.js',sourceSha256:sha,source_sha256:sha,skillVersion:'v6',duration:compiled.duration,status:'source frozen; central source-bound images requested; author has not yet viewed candidate',setup:[.8],hardestInterior:[1.7,2.2,2.7,3.4,4.1,5.5],result:[7.8],viewports:[[1280,720],[1530,1039]],closestGlyphApproach:closestLabels,closestStrokeApproach:closestStrokes,request:'Capture native setup, rod moving across equal-time midpoint, area operand transfer, rate result and tall host with controls. Author will personally inspect every supplied image; independent four-gate review must follow.'},null,2));
