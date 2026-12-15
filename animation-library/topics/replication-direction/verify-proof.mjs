import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),c=await compileSource(source);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const pts=e=>{let p=e.geometry.points;if(e.morph){let m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>[e.position[0]+v[0],e.position[1]+v[1]]);};
const bounds=e=>{const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];};
function hits(a,b,box,pad){let lo=0,hi=1;const bb=[box[0]-pad,box[1]-pad,box[2]+pad,box[3]+pad];for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<bb[j]||a[j]>bb[j+2])return false;}else{let l=(bb[j]-a[j])/d,h=(bb[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
const intended={'template-upper-5':String.raw`5^{\prime}`,'template-upper-3':String.raw`3^{\prime}`,'template-lower-3':String.raw`3^{\prime}`,'template-lower-5':String.raw`5^{\prime}`,'reading-name':String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,'synthesis-name':String.raw`\text{DNA synthesis}`,'fork-name':String.raw`\text{fork opens}`};
for(const id of ['A','B'])Object.assign(intended,{['three-'+id]:String.raw`3^{\prime}`,['five-'+id]:String.raw`5^{\prime}`,['synthesis-name-'+id]:String.raw`5^{\prime}\!\to3^{\prime}`,['primer-name-'+id]:String.raw`\text{RNA}`});
const collisions=[],labelOverlaps=[],snapshots=[],persistent=['template-upper','template-lower','fork','primer-A','primer-B','dna-seed-A','dna-seed-B','active-A','active-B','three-A','three-B'];let checks=0,closest={distance:Infinity};
function gapPointBox(p,b){return Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));}
for(let i=0;i<=912;i++){
 const t=i/120,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);
 if(t<.2){assert.equal(f.elements.length,0);continue;}
 for(const id of persistent)assert.ok(get(id),`identity ${id} at ${t}`);
 for(const [id,txt] of Object.entries(intended)){assert.equal(get(id).geometry.tex,txt);assert.ok(!/[\u0000-\u001f]/.test(txt));}
 const progress=Math.max(0,Math.min(16,(t-1.4)/.3)),forkX=890+progress*180/16;near(get('fork').position[0]+640,forkX);
 const top=pts(get('template-upper')),bottom=pts(get('template-lower'));near(top[0][0]+640,140);near(top[0][1],120);near(top[1][1],120);near(bottom[0][1],-120);
 near(top[2][0]+640,forkX);near(bottom[2][0]+640,forkX);near(top[3][0]+640,1150);near(bottom[3][0]+640,1150);
 for(const [id,initial,start,offset] of [['A',440,505,0],['B',710,775,8]]){
   const u=Math.max(0,Math.min(8,progress-offset)),end=initial-20*u,active=get('active-'+id),label=get('three-'+id);near(active.position[0]+640,end);near(active.position[1],75);near(label.position[0],active.position[0]);near(label.position[1],33);near(pts(get('primer-'+id))[0][0]+640,start);near(pts(get('dna-seed-'+id))[1][0]+640,initial);
   let terminal=initial;for(let k=0;k<8;k++){const e=get('added-'+id+'-'+k);if(!e)continue;const p=pts(e);near(p[0][0]+640,initial-20*k);near(p[0][1],75);near(p[1][1],75);assert.ok(p[1][0]<=p[0][0]+1e-8);terminal=p[1][0]+640;if(k>0)near(pts(get('added-'+id+'-'+(k-1)))[1][0],p[0][0]);checks++;}near(terminal,end);
   assert.ok(start>end);assert.ok(pts(get('synthesis-arrow-'+id))[1][0]<pts(get('synthesis-arrow-'+id))[0][0]);
 }
 assert.ok(pts(get('reading-arrow'))[1][0]<pts(get('reading-arrow'))[0][0]);assert.ok(pts(get('fork-motion'))[1][0]>pts(get('fork-motion'))[0][0]);
 const visible=f.elements.filter(e=>e.opacity>.03),labels=visible.filter(e=>e.geometry.kind==='latex');
 for(const e of labels){const b=bounds(e);assert.ok(b[0]>-630&&b[2]<630&&b[1]>-270&&b[3]<305,`stage/control ${e.id}`);
   for(const o of visible.filter(e=>e.geometry.points||e.geometry.kind==='circle')){let ps=o.geometry.points?pts(o):Array.from({length:65},(_,k)=>[o.position[0]+o.geometry.radius*Math.cos(k*Math.PI/32),o.position[1]+o.geometry.radius*Math.sin(k*Math.PI/32)]);for(let k=1;k<ps.length;k++){if(hits(ps[k-1],ps[k],b,o.strokeWidth/2+2))collisions.push({t,label:e.id,object:o.id});for(let z=0;z<=8;z++){const p=ps[k-1].map((v,j)=>v+(ps[k][j]-v)*z/8),d=gapPointBox(p,b)-o.strokeWidth/2;if(d<closest.distance)closest={distance:d,time:t,label:e.id,object:o.id};}}}
 }
 for(let j=0;j<labels.length;j++)for(let k=j+1;k<labels.length;k++){const a=bounds(labels[j]),b=bounds(labels[k]);if(a[0]<b[2]+2&&a[2]+2>b[0]&&a[1]<b[3]+2&&a[3]+2>b[1])labelOverlaps.push({t,a:labels[j].id,b:labels[k].id});}
 if([132,330,618,912].includes(i))snapshots.push({time:t,forkX,activeA:get('active-A').position,activeB:get('active-B').position,labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,boundsWorld:bounds(e)}))});
}
near(c.duration,7.6);
const unique=a=>[...new Map(a.map(x=>[(x.label||x.a)+'|'+(x.object||x.b),x])).values()];
const report={source_sha256:sha,engine:'actual unchanged dist/core.js and dist/latex.js',duration:c.duration,status:'native subject verification executed; visual inspection pending',sampleCount:913,chemicalAndIncidenceChecks:checks,persistentIdentities:persistent,exactCriticalText:intended,visibleRelations:['template polarity fixed; exposed span stays fixed','new backbone segment starts at prior 3′ end and terminal tracks active 3′ circle','3′ label tracks same end at constant 42 px offset','RNA primer 5′ start is invariant','local DNA growth and template reading point left; fork movement points right'],closestGlyphStrokeApproach:closest,strokeCollisions:unique(collisions),labelOverlaps:unique(labelOverlaps),witnessStates:snapshots,limits:'Finite 120 Hz native state and outline sweeps; source-bound still inspection remains required. No physical rates, enzyme bodies or motion trajectories claimed.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,time]of [['proof-initial',0],['proof-setup',1.1],['proof-endpoint',7.6]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time,frame:evaluateScene(c,time)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,closest,collisions:unique(collisions),labelOverlaps:unique(labelOverlaps)},null,2));
assert.equal(collisions.length,0);assert.equal(labelOverlaps.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:c.duration,status:'frozen; requesting native stills; author inspection pending',topic:'replication-direction',skillVersion:'v3',setup:[1.1],hardestInterior:[2.75,5.15],result:[7.6],closestGlyphStrokeApproach:closest,viewports:[[1280,720],[1530,1039]],visibleRelations:report.visibleRelations,request:'Capture native source-bound setup/interior/result with controls visible; author must inspect each supplied image before parent gate.'},null,2));
