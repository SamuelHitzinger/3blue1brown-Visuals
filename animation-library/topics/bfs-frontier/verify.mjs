import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {outline,morphOutline,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const vertices=['S','a','b','c','d','t'],edges=[['S','a'],['S','b'],['a','c'],['b','c'],['c','d'],['b','t'],['d','t']];
const adj=Object.fromEntries(vertices.map(v=>[v,[]]));for(const [u,v] of edges){adj[u].push(v);adj[v].push(u);}
// Definition-based oracle: enumerate reachable sets of exactly k-edge walks.
let reach=new Set(['S']);const distances={S:0},walkSets=[['S']];
for(let k=1;k<=6;k++){reach=new Set([...reach].flatMap(u=>adj[u]));walkSets.push([...reach].sort());for(const v of reach)if(distances[v]===undefined)distances[v]=k;}
const allowedParents=Object.fromEntries(vertices.filter(v=>v!=='S').map(v=>[v,adj[v].filter(u=>distances[u]+1===distances[v])]));
const pts=e=>{const o=e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry);if(!o)return [];return o.points.map(p=>{const q=rotate(p.map(v=>v*e.scale),e.rotation);return q.map((v,i)=>v+e.position[i]);});};
const bounds=e=>{const q=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...q.map(v=>v[0])),Math.min(...q.map(v=>v[1])),Math.max(...q.map(v=>v[0])),Math.max(...q.map(v=>v[1]))];};
function hit(a,b,box,pad=0){let low=0,high=1;for(let j=0;j<2;j++){const d=b[j]-a[j],lo=box[j]-pad,hi=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<lo||a[j]>hi)return false;}else{let l=(lo-a[j])/d,h=(hi-a[j])/d;if(l>h)[l,h]=[h,l];low=Math.max(low,l);high=Math.min(high,h);if(low>high)return false;}}return true;}
function gap(a,b,box){if(hit(a,b,box))return 0;let lo=0,hi=20;for(let k=0;k<28;k++){const m=(lo+hi)/2;if(hit(a,b,box,m))hi=m;else lo=m;}return hi;}
const boxgap=(a,b)=>Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
const key=(u,v)=>[u,v].sort().join('-');
const frameAt=t=>evaluateScene(c,t),find=(f,id)=>f.elements.find(e=>e.id===id);
const f0=frameAt(0),end=frameAt(8),est=frameAt(.65),P=Object.fromEntries(vertices.map(v=>[v,find(est,'node-'+v).position]));
const relation=e=>{const q=pts(e);return [q[0],q.at(-1)].map(p=>vertices.map(v=>({v,d:Math.hypot(p[0]-P[v][0],p[1]-P[v][1])})).sort((a,b)=>a.d-b.d)[0].v);};
const onEdge=(p,u,v)=>{const a=P[u],b=P[v],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),cross=(p[0]-a[0])*dy-(p[1]-a[1])*dx,dot=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(l*l);near(cross,0);assert.ok(dot>0&&dot<1);return Math.min(dot,1-dot)*l;};
near(c.duration,8);assert.equal(f0.elements.length,0);near(f0.camera.height,8);assert.equal(c.options.audio,undefined);
const expectedText={'layer-0':String.raw`0\ \text{edges}`,'layer-1':String.raw`1\ \text{edge}`,'layer-2':String.raw`2\ \text{edges}`,'parent-c-text':String.raw`\operatorname{parent}(c)=a`,'parent-t-text':String.raw`\operatorname{parent}(t)=b`,'reject-text':String.raw`\text{seen: keep parent}`,'route-result':String.raw`S\to b\to t:\quad 2\ \text{edges}`};
const discoveries={S:.2,a:1.3,b:1.3,c:2.35,t:4.6},chosen={},collisions=[];let minGlyphGap={distance:Infinity},minStrokeGap={distance:Infinity};const annotationGroups=[],criticalText={},pulseSamples=[];
for(let i=24;i<=960;i++){
 const time=i/120,f=frameAt(time),visible=f.elements.filter(e=>e.opacity>.01),get=id=>find(f,id);
 assert.deepEqual(f.elements.filter(e=>e.id.startsWith('node-')).map(e=>e.id.slice(5)).sort(),[...vertices].sort());
 const actualEdges=f.elements.filter(e=>e.id.startsWith('edge-'));assert.equal(actualEdges.length,7);
 assert.deepEqual(actualEdges.map(e=>key(...relation(e))).sort(),edges.map(e=>key(...e)).sort());
 for(const v of vertices){const p=get('node-'+v).position;near(p[0],P[v][0]);near(p[1],P[v][1]);assert.equal(get('vertex-'+v).geometry.tex,v);}
 for(const e of actualEdges){const [u,v]=relation(e);for(const p of pts(e))near(onEdge(p,u,v),.34);}
 for(const e of f.elements.filter(e=>e.id.startsWith('parent-')&&e.geometry.kind==='arrow')){
  const [v,u]=relation(e);assert.ok(allowedParents[v].includes(u));assert.equal(e.id,'parent-'+v);
  for(const p of pts(e))near(onEdge(p,v,u),.34);
  if(chosen[v])assert.equal(u,chosen[v],`parent reassignment ${v}`);else chosen[v]=u;
  assert.ok(time>=discoveries[v]-1e-9);
 }
 // Read actual discovery marker identities against independent distance layer ordering.
 const seen=f.elements.filter(e=>e.id.startsWith('seen-')).map(e=>e.id.slice(5));
 for(const v of seen){assert.ok(time>=discoveries[v]-1e-9);if(distances[v]===2)for(const prev of vertices.filter(x=>distances[x]<2))assert.ok(seen.includes(prev));}
 if(time>=3.3-1e-8&&time<3.9-1e-8){assert.equal(relation(get('parent-c'))[1],'a');assert.ok(get('reject-1'));assert.ok(!get('parent-t'));assert.equal(seen.filter(v=>v==='c').length,1);}
 for(const e of visible.filter(e=>e.id.startsWith('offer-'))){const parts=e.id.split('-'),u=parts[1],v=parts[2];const clearance=onEdge(e.position,u,v);assert.ok(clearance>=.34-1e-8);if(i%12===0)pulseSamples.push({time,id:e.id,position:e.position});}
 const labels=visible.filter(e=>e.geometry.kind==='latex'),boxes=labels.map(e=>({e,b:bounds(e)}));
 for(const {e,b} of boxes){assert.ok(!e.morph,'No hidden outgoing/incoming glyph layer expected');assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));if(expectedText[e.id]){assert.equal(e.geometry.tex,expectedText[e.id]);criticalText[e.id]=e.geometry.tex;}
  assert.ok(b[0]>-7.08&&b[2]<7.08&&b[1]>-3.08&&b[3]<3.5,`control bounds ${e.id}: ${b}`);
  for(const o of visible.filter(e=>e.stroke!=='none'&&e.strokeWidth>0)){
   let q=pts(o);if(['circle','rectangle'].includes(o.geometry.kind)&&q.length)q=[...q,q[0]];
   for(let j=1;j<q.length;j++){const d=gap(q[j-1],q[j],b)-o.strokeWidth/2;if(d<minStrokeGap.distance)minStrokeGap={time,label:e.id,stroke:o.id,distance:d,pixels:d*90};if(d<0)collisions.push({time,label:e.id,stroke:o.id});}
  }
 }
 for(let j=0;j<boxes.length;j++)for(let k=j+1;k<boxes.length;k++){const d=boxgap(boxes[j].b,boxes[k].b);if(d<minGlyphGap.distance)minGlyphGap={time,a:boxes[j].e.id,b:boxes[k].e.id,distance:d,pixels:d*90};if(d===0)collisions.push({time,a:boxes[j].e.id,b:boxes[k].e.id});}
 if([396,432,467,468,600,684,768,960].includes(i))annotationGroups.push({time,labels:boxes.map(({e,b})=>({id:e.id,tex:e.geometry.tex,bounds:b,opacity:e.opacity})),glyphLayers:labels.map(e=>({id:e.id,kind:e.geometry.kind,morph:null}))});
}
assert.equal(chosen.c,'a');assert.equal(chosen.t,'b');assert.equal(chosen.b,'S');
const back=['t'];while(back.at(-1)!=='S'){back.push(chosen[back.at(-1)]);assert.ok(back.length<7);}assert.equal(back.length-1,distances.t);assert.ok(!walkSets[0].includes('t')&&!walkSets[1].includes('t'));
const route=end.elements.filter(e=>e.id.startsWith('route-')&&e.geometry.kind==='line');assert.deepEqual(route.map(relation),back.slice(0,-1).map((v,i)=>[v,back[i+1]]));for(const e of route)for(const p of pts(e))near(onEdge(p,...relation(e)),.34);
// The duplicate is tested during forward motion, while c's original parent persists.
for(const t of [2.7,3,3.29,3.3,3.6,3.89,4,8])assert.deepEqual(relation(find(frameAt(t),'parent-c')),['c','a']);
const uniq=[...new Map(collisions.map(v=>[`${v.label||v.a}|${v.stroke||v.b}`,v])).values()];
const reviewTimes=[.65,1.3,2,2.5,3,3.6,4.25,4.8,5.35,6.05,8];
const report={source_sha256:sha,duration:c.duration,engine:'unchanged actual animlib dist native compiler/evaluator/geometry/MathJax glyph layout',sampleCount:937,independentOracle:{method:'exact-k-edge walk reachability from fixed undirected task graph; first reached k determines distance',walkSets,distances,allowedParents},executedParents:chosen,executedBackwardPath:back,criticalCompiledText:criticalText,visibleRelations:['Exactly six stationary vertex identities and seven fixed undirected edges','All shorter-distance vertices seen before t discovery','One c, first parent a preserved through b-c offer and rejection','Same current a,b frontier retained until t discovery','Parent arrow finite endpoints match child and predecessor, reversing discovery direction','Recovered teal trace lies on retained t-b and b-S parent links','Orange discovery pulse ends outside glyph enclosure; duration carries no cost'],annotationOwnership:{duplicate:'Orange seen: keep parent is connected specifically to c; blue parent(c)=a remains visible and describes the retained state, not a second operation.',transition:'Duplicate note and its entire leader removed at3.9 before the b-t offer begins.',result:'Blue saved-parent labels coexist with teal recovered route; their roles remain distinct.',layerMeaning:'Layer labels refer to the aligned vertices; graph drawing distance is not a metric.'},closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,annotationGroups,pulseSamples,collisions:uniq,controls:{canonical:[1280,720],navigation:[0,44],transport:[640,720],host:[1530,1039],fit:'uniform, world labels',playbackAndSeeking:'unobserved; request native host check',fullscreen:'unverified'},status:uniq.length?'native bounds need repair':'native subject checks passed; visually uninspected',limits:'No screenshots or playback inspected. Native numbers are not visual acceptance. Full lesson minimality/exhaustion pacing remains gated.',reviewTimes};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-established',.65],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:frameAt(t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,distances,chosen,back,minGlyphGap,minStrokeGap,collisions:uniq},null,2));assert.equal(uniq.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:c.duration,status:'source frozen; native JPEG captures requested; author visually uninspected',setup:[.65,1.3],hardestInterior:[2,2.5,3,3.6,4.25,4.8,5.35,6.05],result:[8],closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,visibleRelations:report.visibleRelations,viewports:[[1280,720],[1530,1039]],controls:report.controls,request:'Native source-bound JPEGs with navigation and seeker visible. Author will personally view every supplied current-source image, then write MD/JSON inspection receipt. Parent separate four-part proof gate required before full expansion.'},null,2));
