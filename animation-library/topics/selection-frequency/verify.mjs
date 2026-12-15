import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const model=JSON.parse(await fs.readFile(new URL('expected-subject-relations.json',dir),'utf8')).input;
const expectedParents=Object.entries({A:model.A,a:model.a}).flatMap(([allele,n])=>Array.from({length:n},(_,j)=>({id:allele+(j+1),allele,weight:model.weights[allele]})));
const expectedMass=expectedParents.reduce((acc,p)=>(acc[p.allele]+=p.weight,acc),{A:0,a:0}),total=Object.values(expectedMass).reduce((a,b)=>a+b),pInitial=model.A/(model.A+model.a),pNext=expectedMass.A/total;
assert.equal(pInitial,1/3);assert.equal(pNext,1/2);assert.equal(model.A/(model.A+model.a),model.A*3/(model.A*3+model.a*3));
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const at=t=>evaluateScene(c,t),get=(f,id)=>f.elements.find(e=>e.id===id),visible=e=>e.opacity>.02;
const points=e=>e.morph?e.morph.from.points.map((p,i)=>p.map((v,j)=>v+(e.morph.to.points[i][j]-v)*e.morph.progress)):e.geometry.points;
const cache=new Map();
function bounds(e){let local=cache.get(e.geometry.tex);if(!local){const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());local=[Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];cache.set(e.geometry.tex,local);}return local.map((v,i)=>v*e.geometry.fontSize+e.position[i%2]);}
function hit(a,b,box,pad=0){let lo=0,hi=1;const bb=[box[0]-pad,box[1]-pad,box[2]+pad,box[3]+pad];for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<bb[j]||a[j]>bb[j+2])return false;}else{let l=(bb[j]-a[j])/d,h=(bb[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
const targetText={'model':String.raw`\text{Haploid, asexual; no mutation or migration}`,'initial-frequency':String.raw`p=\frac{4}{4+8}=\frac13`,'A-weight':'w_A=2','a-weight':'w_a=1','weight-context':String.raw`\text{model weights}`,'unit-meaning':String.raw`\text{Weighted expected contribution units}`,'A-contribution':String.raw`4\cdot2=8`,'a-contribution':String.raw`8\cdot1=8`,'normalized-frequency':String.raw`p'=\frac{8}{8+8}=\frac12`};
const collisions=[],controlOverlaps=[],labelOverlaps=[],grouping=[],familyMetrics=[];let maxEndpointError=0,minParentGlyphEnclosureClearance=Infinity,minUnitEdgeGap=Infinity,closestUnits=null;
const setup=at(1.2),end=at(c.duration);
for(const [id,tex] of Object.entries(targetText)){const e=get(end,id);assert.equal(e.geometry.tex,tex);assert.ok(!/[\u0000-\u001f]/.test(tex));}
for(let i=0;i<=960;i++){
 const t=i/120,f=at(t),labels=f.elements.filter(e=>e.geometry.kind==='latex'&&visible(e));
 for(const [index,p] of expectedParents.entries()){
  const parent=get(f,'parent-'+p.id),lab=get(f,'parent-label-'+p.id);assert.ok(parent&&lab);near(parent.position[0],-5.5+index);near(parent.position[1],1.25);assert.equal(lab.geometry.tex,p.allele+'_{'+p.id.slice(1)+'}');assert.equal(parent.stroke,p.allele==='A'?'#47D7C8':'#FFAC66');assert.equal(lab.fill,parent.stroke);
  if(visible(lab)){const b=bounds(lab);for(const corner of [[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]])minParentGlyphEnclosureClearance=Math.min(minParentGlyphEnclosureClearance,parent.geometry.radius-Math.hypot(corner[0]-parent.position[0],corner[1]-parent.position[1]));}
  if(t>=1.5)for(let k=1;k<=p.weight;k++){
   const unit=get(f,'unit-'+p.id+'-'+k),link=get(f,'inherit-'+p.id+'-'+k);assert.ok(unit&&link);assert.equal(unit.fill,parent.stroke);near(unit.geometry.width,.26);near(unit.geometry.height,.26);
   if(visible(unit)){const ps=points(link);maxEndpointError=Math.max(maxEndpointError,Math.hypot(ps[0][0]-parent.position[0],ps[0][1]-(parent.position[1]-parent.geometry.radius)),Math.hypot(ps[1][0]-unit.position[0],ps[1][1]-(unit.position[1]+unit.geometry.height/2)));}
  }
 }
 for(const e of labels){const b=bounds(e);if(b[0]<-7.111||b[2]>7.111||b[1]<-3.08||b[3]>3.50)controlOverlaps.push({time:t,id:e.id,bounds:b});for(const o of f.elements.filter(o=>visible(o)&&o.geometry.points)){const ps=points(o);if(ps.some((p,j)=>j>0&&hit(ps[j-1],p,b,o.strokeWidth/2+.012)))collisions.push({time:t,label:e.id,stroke:o.id});}}
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){const x=bounds(labels[a]),y=bounds(labels[b]);if(x[0]<y[2]&&x[2]>y[0]&&x[1]<y[3]&&x[3]>y[1])labelOverlaps.push({time:t,a:labels[a].id,b:labels[b].id});}
 const units=f.elements.filter(e=>e.id.startsWith('unit-')&&e.geometry.kind==='rectangle'&&visible(e));
 for(let a=0;a<units.length;a++)for(let b=a+1;b<units.length;b++){const dx=Math.abs(units[a].position[0]-units[b].position[0])-.26,dy=Math.abs(units[a].position[1]-units[b].position[1])-.26,gap=Math.max(dx,dy);if(gap<minUnitEdgeGap){minUnitEdgeGap=gap;closestUnits={time:t,pair:[units[a].id,units[b].id],gapWorld:gap,gapCanonicalPixels:gap*90};}}
}
near(c.duration,8);near(maxEndpointError,0,1e-7);assert.ok(minParentGlyphEnclosureClearance>0);
const pool=end.elements.filter(e=>e.id.startsWith('unit-')&&e.geometry.kind==='rectangle'&&visible(e));assert.equal(pool.length,total);
const measured={A:0,a:0};for(const p of expectedParents){const family=pool.filter(e=>e.id.startsWith('unit-'+p.id+'-'));assert.equal(family.length,p.weight);measured[p.allele]+=family.length;familyMetrics.push({parent:p.id,inheritedAllele:p.allele,expectedWeight:p.weight,executedUnits:family.map(e=>e.id)});}
assert.deepEqual(measured,expectedMass);near(measured.A/pool.length,pNext);
const sorted=[...pool].sort((a,b)=>a.position[0]-b.position[0]);for(let i=0;i<sorted.length;i++){near(sorted[i].position[1],-.75);if(i)near(sorted[i].position[0]-sorted[i-1].position[0],.72);}
const denominator=points(get(end,'complete-denominator'));for(const e of pool){assert.ok(e.position[0]-.15>denominator[0][0]);assert.ok(e.position[0]+.15<denominator[2][0]);}
for(const p of expectedParents){const own=get(setup,'parent-'+p.id),lab=get(setup,'parent-label-'+p.id);const d=Math.hypot(lab.position[0]-own.position[0],lab.position[1]-own.position[1]);const nearestOther=Math.min(...expectedParents.filter(q=>q.id!==p.id).map(q=>Math.hypot(lab.position[0]-get(setup,'parent-'+q.id).position[0],lab.position[1]-get(setup,'parent-'+q.id).position[1])));assert.ok(d<nearestOther);grouping.push({label:lab.id,intended:own.id,ownDistance:d,nearestCompetingParent:nearestOther});}
for(const [id,allele] of [['A-weight','A'],['a-weight','a']]){const xs=expectedParents.filter(p=>p.allele===allele).map(p=>get(setup,'parent-'+p.id).position[0]);near(get(setup,id).position[0],xs.reduce((a,b)=>a+b)/xs.length);grouping.push({label:id,relation:'centered over own allele parent group',span:[Math.min(...xs),Math.max(...xs)]});}
const uniq=a=>[...new Map(a.map(x=>[JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k])=>k!=='time'))),x])).values()];
const report={source_sha256:sha,duration:c.duration,status:'Native subject checks only; visually uninspected',independentDerivation:{method:'partition equal parent mass, weight by chosen allele model, normalize total',input:model,expectedMass,total,pInitial,pNext,equalWeightControl:model.A*3/(model.A*3+model.a*3)},samples:961,relations:{familyMetrics,maxEndpointError,completeDenominatorUnits:pool.map(e=>e.id),uniformFinalUnitSpacing:.72,minUnitEdgeGap,minParentGlyphEnclosureClearance},exactCompiledText:targetText,labelGroupingChecks:grouping,labelStrokeCollisions:uniq(collisions),labelLabelOverlaps:uniq(labelOverlaps),controlOverlaps:uniq(controlOverlaps),endpointGlyphBounds:end.elements.filter(e=>e.geometry.kind==='latex').map(e=>({id:e.id,world:bounds(e)})),internalGlyphLayers:'No morph of formula or text is authored; each expression has one settled geometry. All connector morphs are geometry-only.',limits:'Native numerical geometry and glyph outlines are not visual acceptance. Source-bound browser stills and independent review pending.'};
report.relations.closestUnits=closestUnits;
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',c.duration]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:at(t)},null,2));
console.log(JSON.stringify({source_sha256:sha,duration:c.duration,total,pNext,maxEndpointError,minParentGlyphEnclosureClearance,minUnitEdgeGap,collisions:report.labelStrokeCollisions,labelOverlaps:report.labelLabelOverlaps,controlOverlaps:report.controlOverlaps},null,2));
console.log(JSON.stringify({closestUnits},null,2));
assert.equal(collisions.length,0);assert.equal(labelOverlaps.length,0);assert.equal(controlOverlaps.length,0);assert.ok(minUnitEdgeGap>=0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:c.duration,status:'Frozen for parent native capture; author visually uninspected',setup:[0,1.2],hardestInterior:[2.25,3.0,3.5,4.5],result:[5.55,6.4,8],closestApproaches:{parentGlyphOwnCircle:minParentGlyphEnclosureClearance,unitEdgeGap:minUnitEdgeGap,visibleRelations:['each connector routes from fixed parent lower circle edge to its own moving unit top edge','original allele labels and parent identities persist','A second units fill alternate slots in complete pool','complete bracket covers all sixteen equal units']},controls:{navigationY:[0,44],transportY:[640,720]},viewports:[[1280,720],[1530,1039]],request:'Capture actual native unchanged-engine current-source JPEG images with controls visible. Author will actually inspect every supplied image and save source-bound receipt before independent gate.'},null,2));
const request=JSON.parse(await fs.readFile(new URL('proof-review-request.json',dir),'utf8'));
request.hardestInterior.push(closestUnits.time);request.hardestInterior.sort((a,b)=>a-b);request.closestApproaches.units=closestUnits;
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify(request,null,2));
