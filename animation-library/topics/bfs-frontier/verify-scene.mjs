import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {outline,morphOutline,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`),V=['S','a','b','c','d','t'],E=[['S','a'],['S','b'],['a','c'],['b','c'],['c','d'],['b','t'],['d','t']],key=(u,v)=>[u,v].sort().join('-');
const adj=Object.fromEntries(V.map(v=>[v,[]]));for(const [u,v] of E){adj[u].push(v);adj[v].push(u);}
let reachable=new Set(['S']);const dist={S:0},walkSets=[['S']];for(let k=1;k<=6;k++){reachable=new Set([...reachable].flatMap(v=>adj[v]));walkSets.push([...reachable].sort());for(const v of reachable)if(dist[v]===undefined)dist[v]=k;}
const allowedParents=Object.fromEntries(V.filter(v=>v!=='S').map(v=>[v,adj[v].filter(u=>dist[u]+1===dist[v])]));
const frame=t=>evaluateScene(c,t),find=(f,id)=>f.elements.find(e=>e.id===id),est=frame(1),P=Object.fromEntries(V.map(v=>[v,find(est,'node-'+v).position]));
const nearest=p=>V.map(v=>({v,d:Math.hypot(p[0]-P[v][0],p[1]-P[v][1])})).sort((a,b)=>a.d-b.d)[0].v;
const pts=e=>{const o=e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry);if(!o)return [];return o.points.map(p=>rotate(p.map(v=>v*e.scale),e.rotation).map((v,i)=>v+e.position[i]));};
const relation=e=>{const p=pts(e);return [nearest(p[0]),nearest(p.at(-1))];};
const onEdge=(p,u,v)=>{const a=P[u],b=P[v],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),cross=(p[0]-a[0])*dy-(p[1]-a[1])*dx,k=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(l*l);near(cross,0);assert.ok(k>0&&k<1);return Math.min(k,1-k)*l;};
const scans=c.tracks.filter(t=>t.action.ids?.[0]?.startsWith('offer-')&&t.action.properties?.position).map(t=>{const id=t.action.ids[0],start=t.from[id].position,end=t.action.properties.position,u=nearest(start),v=nearest(end);assert.ok(adj[u].includes(v));near(onEdge(start,u,v),.34);near(onEdge(end,u,v),.34);return {id,start:t.start,end:t.start+t.duration,u,v};});
assert.deepEqual(scans.map(x=>[x.u,x.v]),[['S','a'],['S','b'],['a','S'],['a','c'],['b','S'],['b','c'],['b','t'],['c','d'],['t','d']]);
const expectedDiscovery={S:6,a:11.4,b:13.8,c:26,t:39,d:47};
const assertExhausted=(time,layers)=>{const checked=scans.filter(x=>x.end<=time+1e-7);for(const v of V.filter(v=>dist[v]<=layers))assert.deepEqual([...new Set(checked.filter(x=>x.u===v).map(x=>x.v))].sort(),[...adj[v]].sort());return checked;};
assertExhausted(18,0);assertExhausted(43,1);
assert.equal(find(frame(18),'seen-t'),undefined);assert.equal(find(frame(43),'seen-d'),undefined);
for(const [time,target,lower] of [[18,'t',2],[43,'d',3]]){assert.equal(Math.min(...V.filter(v=>!find(frame(time),'seen-'+v)).map(v=>dist[v])),lower);for(let k=0;k<lower;k++)assert.ok(!walkSets[k].includes(target));}
const glyphCache=new Map();const bounds=e=>{const k=JSON.stringify(e.geometry);let q=glyphCache.get(k);if(!q){q=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());glyphCache.set(k,q);}q=q.map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...q.map(v=>v[0])),Math.min(...q.map(v=>v[1])),Math.max(...q.map(v=>v[0])),Math.max(...q.map(v=>v[1]))];};
function hit(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j],min=box[j]-pad,max=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<min||a[j]>max)return false;}else{let l=(min-a[j])/d,h=(max-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
function gap(a,b,box){if(hit(a,b,box))return 0;let lo=0,hi=20;for(let k=0;k<25;k++){const m=(lo+hi)/2;if(hit(a,b,box,m))hi=m;else lo=m;}return hi;}
const boxgap=(a,b)=>Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
const critical={
 'edge-count-model':String.raw`\text{count edges, not drawn length}`,'short-edge-one':'1','long-edge-one':'1','seen-name':String.raw`\text{seen}`,'frontier-name':String.raw`\text{frontier}`,'unseen-name':String.raw`\text{gray: unseen}`,
 'parent-a-text':String.raw`\operatorname{parent}(a)=S`,'root-exhausted':String.raw`\text{all neighbors checked}`,'one-edge-complete':String.raw`\text{every 1-edge endpoint}`,'t-lower-bound':String.raw`\text{at least }2\ \text{edges}`,
 'parent-c-text':String.raw`\operatorname{parent}(c)=a`,'reject-c-text':String.raw`\text{seen: keep parent}`,'parent-t-text':String.raw`\operatorname{parent}(t)=b`,'one-frontier-exhausted':String.raw`\text{all 1-edge vertices expanded}`,
 'd-lower-bound':String.raw`\text{at least }3\ \text{edges}`,'parent-d-text':String.raw`\operatorname{parent}(d)=c`,'route-result':String.raw`S\to b\to t:\quad 2\ \text{edges}`,'alternate-result':String.raw`S\to a\to c\to d\to t:\quad 4\ \text{edges}`,
 'layer-0':String.raw`0\ \text{edges}`,'layer-1':String.raw`1\ \text{edge}`,'layer-2':String.raw`2\ \text{edges}`,'layer-3':String.raw`3\ \text{edges}`,'fewest-edges':String.raw`\text{fewest edges}`};
let minGlyphGap={distance:Infinity},minStrokeGap={distance:Infinity};const collisions=[],chosen={},compiledText={},states=[];
const requested=[0,.3,3,8,11,12,14,16,20,22.5,25,27,30.5,32,35,37,38,40,44,46,47.5,49,50.5,52,54,56.5,58,60.75,63,65,67,68,74,78];
const times=[...new Set([...Array.from({length:2341},(_,i)=>i/30),...requested,...[6,10,11.4,12.4,13.8,15,18,22,23,24,26,29,30,31,33,37,39,43,45,47,48,50,51,53,55,55.5,57.5,60,61.5,62,63.5,64,65.5,66,67.5,71].flatMap(t=>[t-.001,t,t+.001])])].sort((a,b)=>a-b);
near(c.duration,78);assert.equal(frame(0).elements.length,0);assert.equal(c.options.audio,undefined);
for(const time of times){
 const f=frame(time),get=id=>find(f,id);if(time<.2)continue;
 const visible=f.elements.filter(e=>e.opacity>.01);
 assert.deepEqual(f.elements.filter(e=>e.id.startsWith('node-')).map(e=>e.id.slice(5)).sort(),[...V].sort());
 const actualEdges=f.elements.filter(e=>e.id.startsWith('edge-')&&e.geometry.kind==='line');assert.equal(actualEdges.length,7);assert.deepEqual(actualEdges.map(e=>key(...relation(e))).sort(),E.map(e=>key(...e)).sort());
 for(const v of V){const p=get('node-'+v).position;near(p[0],P[v][0]);near(p[1],P[v][1]);assert.equal(get('vertex-'+v).geometry.tex,v);}
 for(const e of actualEdges)for(const p of pts(e))near(onEdge(p,...relation(e)),.34);
 for(const e of f.elements.filter(e=>e.id.startsWith('parent-')&&e.geometry.kind==='arrow')){const [v,u]=relation(e);assert.ok(allowedParents[v].includes(u));for(const p of pts(e))near(onEdge(p,v,u),.34);if(chosen[v])assert.equal(chosen[v],u);else chosen[v]=u;assert.ok(time>=expectedDiscovery[v]-1e-7);}
 for(const v of V){const seen=!!get('seen-'+v);assert.equal(seen,time>=expectedDiscovery[v]-1e-8,`seen status ${v}@${time}`);}
 for(const scan of scans){const e=get(scan.id);if(e)assert.ok(onEdge(e.position,scan.u,scan.v)>=.34-1e-7);}
 // True finite segments: partial traversal endpoints stay on their actual edges.
 for(const e of f.elements.filter(e=>/^(route|alternate)-/.test(e.id)&&e.geometry.kind==='line')){const pair=e.id.split('-').slice(1);assert.ok(adj[pair[0]].includes(pair[1]));for(const p of pts(e))assert.ok(onEdge(p,...pair)>=.34-1e-7);}
 if(time>=33&&time<37){assert.deepEqual(relation(get('parent-c')),['c','a']);assert.ok(get('reject-c-1'));assert.equal(get('seen-t'),undefined);}
 if(time>=37)assert.equal(get('reject-c-text'),undefined);
 if(time>=50&&time<51){assert.deepEqual(relation(get('parent-d')),['d','c']);assert.ok(get('reject-d-1'));}
 const labels=visible.filter(e=>e.geometry.kind==='latex'),boxes=labels.map(e=>({e,b:bounds(e)}));
 for(const {e,b} of boxes){assert.ok(!e.morph,`unexpected internal glyph layers ${e.id}`);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));if(critical[e.id]){assert.equal(e.geometry.tex,critical[e.id]);compiledText[e.id]=e.geometry.tex;}assert.ok(b[0]>-7.08&&b[2]<7.08&&b[1]>-3.08&&b[3]<3.5,`stage/control overlap ${e.id}: ${b}`);
  for(const o of visible.filter(e=>e.stroke!=='none'&&e.strokeWidth>0)){let q=pts(o);if(o.geometry.kind==='circle'&&q.length)q=[...q,q[0]];for(let j=1;j<q.length;j++){const d=gap(q[j-1],q[j],b)-o.strokeWidth/2;if(d<minStrokeGap.distance)minStrokeGap={time,label:e.id,stroke:o.id,distance:d,pixels:d*90};if(d<0)collisions.push({time,label:e.id,stroke:o.id,clearance:d});}}
 }
 for(let j=0;j<boxes.length;j++)for(let k=j+1;k<boxes.length;k++){const d=boxgap(boxes[j].b,boxes[k].b);if(d<minGlyphGap.distance)minGlyphGap={time,a:boxes[j].e.id,b:boxes[k].e.id,distance:d,pixels:d*90};if(d===0)collisions.push({time,a:boxes[j].e.id,b:boxes[k].e.id});}
 if(requested.includes(time))states.push({time,seen:V.filter(v=>get('seen-'+v)),parents:Object.fromEntries(f.elements.filter(e=>e.id.startsWith('parent-')&&e.geometry.kind==='arrow').map(relation)),labels:boxes.map(({e,b})=>({id:e.id,tex:e.geometry.tex,bounds:b,internalMorph:null}))});
}
assert.deepEqual(chosen,{a:'S',b:'S',c:'a',t:'b',d:'c'});const back=['t'];while(back.at(-1)!=='S')back.push(chosen[back.at(-1)]);assert.equal(back.length-1,dist.t);
const end=frame(78),route=end.elements.filter(e=>e.id.startsWith('route-')&&e.geometry.kind==='line'),alternative=end.elements.filter(e=>e.id.startsWith('alternate-')&&e.geometry.kind==='line');
assert.deepEqual(route.map(relation),[['t','b'],['b','S']]);assert.deepEqual(alternative.map(relation),[['S','a'],['a','c'],['c','d'],['d','t']]);assert.equal(route.length,dist.t);assert.equal(alternative.length,4);
const ordinalChecks=[];
for(let i=1;i<=alternative.length;i++){
 const e=find(end,'alternate-count-'+i),parsed=e.geometry.tex.match(/^\\text\{step \}(\d+)$/);
 assert.ok(parsed,`explicit step meaning missing: ${e.geometry.tex}`);assert.equal(Number(parsed[1]),i);
 const pair=relation(alternative[i-1]);assert.ok(adj[pair[0]].includes(pair[1]));
 ordinalChecks.push({id:e.id,compiledText:e.geometry.tex,ordinal:Number(parsed[1]),actualEdge:pair,bounds:bounds(e)});compiledText[e.id]=e.geometry.tex;
}
// Complete displayed path semantics independently parsed from current compiled TeX.
for(const [id,expectedPath] of [['route-result',['S','b','t']],['alternate-result',['S','a','c','d','t']]]){const tex=find(end,id).geometry.tex,side=tex.split(':')[0].split('\\to').map(x=>x.trim());assert.deepEqual(side,expectedPath);for(let i=1;i<side.length;i++)assert.ok(adj[side[i-1]].includes(side[i]));assert.equal(Number(tex.match(/quad (\d+)/)[1]),side.length-1);}
const unique=[...new Map(collisions.map(x=>[`${x.label||x.a}|${x.stroke||x.b}`,x])).values()];
const report={source_sha256:sha,duration:c.duration,sampleCount:times.length,engine:'unchanged native animlib compiler/evaluator/finite geometry/MathJax glyph outlines',independentSubjectOracle:{walkSets,distances:dist,allowedParents},actualExecutedScans:scans,exhaustion:{at18:'All S adjacency entries actually scanned; t absent in length0/1 walk sets and not seen.',at43:'All S,a,b adjacency entries actually scanned; d absent in length0/1/2 walk sets and not seen. Minimum distance of any remaining unseen vertex is3.'},actualParents:chosen,backwardRoute:back,displayedPathSemantics:'Parsed both compiled path expressions, checked each adjacent pair against original graph and asserted displayed edge count equals path vertex count minus1.',criticalCompiledText:compiledText,annotationOwnership:['Seen/frontier/unseen roles introduced locally before discovery layer labels','Initial both1 marks denote one edge despite unequal finite geometric lengths','Root exhaustion and every-one-edge-endpoint note precede t discovery','c parent equation co-visible with orange duplicate note; both identify c and original parent','Duplicate c annotation and full leader removed before b-t operation','Lower-bound label removed when settled exact discovery/parent label appears','Saved-parent equations remain immutable during teal recovery and orange alternative','No LaTeX morph objects or overlapping internal old/new glyph layers'],closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,collisions:unique,inspectedNativeStates:states,controls:{canonical:[1280,720],navigation:[0,44],transport:[640,720],host:[1530,1039],space:'all graph and labels in world space; uniform host fit',fullscreen:'unverified'},status:unique.length?'native geometry bounds require repair':'native subject and bounds checks pass; visually uninspected',limits:'Native data is not perceptual acceptance. Current-source native captures and independent full gate required.'};
report.explicitTraversalOrdinalChecks=ordinalChecks;
report.annotationOwnership.push('Alternative local labels explicitly say step1 through step4; ordinal checked against actual finite traversal order, not an edge weight.');
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['scene-initial',0],['scene-established',1],['scene-endpoint',78]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:frame(t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,samples:times.length,dist,chosen,closestGlyph:minGlyphGap,closestStroke:minStrokeGap,collisions:unique},null,2));assert.equal(unique.length,0);
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source:'scene.js',source_sha256:sha,duration:78,status:'repair source frozen; native captures requested; author visually uninspected for this repair',repair:'author-full-01 explicit traversal step labels; all other scene state preserved',setup:[3],hardestInterior:[63,65,67],result:[68,74,78],tall:[78],closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,viewports:[[1280,720],[1530,1039]],controls:report.controls,visibleRelations:report.annotationOwnership,request:'Fresh native JPEGs canonical3 unchanged context,63,65,67,68,74,78 plus tall78 and any new closest affected approach. Author will inspect every supplied current-source image before replacing working receipt. Original candidate/receipt preserved.'},null,2));
