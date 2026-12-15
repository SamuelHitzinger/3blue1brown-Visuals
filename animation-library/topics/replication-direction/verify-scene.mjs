import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),c=await compileSource(source),cache=new Map();
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const pts=e=>{let p=e.geometry.points;if(e.morph){let m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>[e.position[0]+v[0],e.position[1]+v[1]]);};
const bounds=e=>{const key=e.geometry.tex+'|'+e.geometry.fontSize;let b=cache.get(key);if(!b){const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>v.map(x=>x*e.geometry.fontSize));b=[Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];cache.set(key,b);}return b.map((v,i)=>v+e.position[i%2]);};
function hits(a,b,box,pad){let lo=0,hi=1;const bb=[box[0]-pad,box[1]-pad,box[2]+pad,box[3]+pad];for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<bb[j]||a[j]>bb[j+2])return false;}else{let l=(bb[j]-a[j])/d,h=(bb[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
const intended={'template-upper-5':String.raw`5^{\prime}`,'template-upper-3':String.raw`3^{\prime}`,'template-lower-3':String.raw`3^{\prime}`,'template-lower-5':String.raw`5^{\prime}`,'antiparallel':String.raw`\text{opposite }5^{\prime}\!/3^{\prime}\text{ orientations}`,'addition-note':String.raw`\text{add at }3^{\prime}`,'start-note':String.raw`\text{RNA supplies a }3^{\prime}\text{ end}`,'reading-name':String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,'reading-name-lower':String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,'new-start':String.raw`\text{new RNA start}`,'lagging-name':String.raw`\text{lagging fragments}`,'leading-name':String.raw`\text{leading strand}`};
for(const id of ['A','B','L'])Object.assign(intended,{['three-'+id]:String.raw`3^{\prime}`,['five-'+id]:String.raw`5^{\prime}`,['primer-name-'+id]:String.raw`\text{RNA}`});
const expectedIds=new Set(),seenText=new Set(),collisions=new Map(),labelOverlaps=new Map(),witnessTimes=[3,8,9.8,12,16,21,24,28,34.4,40,43,45,47,52.2,56.5,63.5],witnessStates=[];
let closest={distance:Infinity},incidenceChecks=0,labelBoundsChecks=0,previousFork=690,previousLength={A:0,B:0,L:0};
const gap=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
for(let i=0;i<=3810;i++){
 const t=i/60,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);
 if(t<.2){assert.equal(f.elements.length,0);continue;}
 const forkX=get('fork').position[0]+640;assert.ok(forkX>=previousFork-1e-7);previousFork=forkX;
 for(const id of ['template-upper','template-lower']){const p=pts(get(id));near(p[0][0]+640,140);near(p[1][0]+640,forkX-100);near(p[2][0]+640,forkX);near(p[3][0]+640,1150);near(p[0][1],id.endsWith('upper')?120:-120);near(p[1][1],p[0][1]);}
 for(const [id,txt]of Object.entries(intended)){if(get(id)){assert.equal(get(id).geometry.tex,txt);assert.ok(!/[\u0000-\u001f]/.test(txt));seenText.add(id);}}
 for(const [id,start,dir,y,labelY]of [['A',505,-1,285,327],['B',775,-1,285,327],['L',175,1,435,395]]){
   const primer=get('primer-'+id);if(!primer)continue;expectedIds.add('primer-'+id);expectedIds.add('active-'+id);expectedIds.add('three-'+id);
   const p=pts(primer);near(p[0][0]+640,start);near(p[1][0]+640,start+35*dir);near(p[0][1],360-y);
   let end=start+35*dir;
   for(let k=0;k<100;k++){const e=get('added-'+id+'-'+k);if(!e)break;expectedIds.add(e.id);const q=pts(e);near(q[0][0]+640,end);near(q[0][1],360-y);near(q[1][1],360-y);assert.ok(dir*(q[1][0]-q[0][0])>=-1e-7);end=q[1][0]+640;incidenceChecks++;}
   near(get('active-'+id).position[0]+640,end);near(get('active-'+id).position[1],360-y);near(get('three-'+id).position[0]+640,end);near(get('three-'+id).position[1],360-labelY);
   const length=Math.abs(end-(start+35*dir));assert.ok(length>=previousLength[id]-1e-7);previousLength[id]=length;
   if(id==='B')assert.ok(start<forkX-100,'new primer only on exposed fixed upper template');
   if(id==='L'&&t>=29.7)near(end,forkX-140);
 }
 for(const id of expectedIds)assert.ok(get(id),'persistent identity '+id);
 if(get('addition-leader')){const end=pts(get('addition-leader')).at(-1);near(end[0],get('active-A').position[0]);near(end[1],get('active-A').position[1]);}
 if(get('reading-arrow'))assert.ok(pts(get('reading-arrow'))[1][0]<pts(get('reading-arrow'))[0][0]);if(get('reading-arrow-lower'))assert.ok(pts(get('reading-arrow-lower'))[1][0]>pts(get('reading-arrow-lower'))[0][0]);
 const visible=f.elements.filter(e=>e.opacity>.03),labels=visible.filter(e=>e.geometry.kind==='latex').map(e=>({e,b:bounds(e)})),strokes=visible.filter(e=>e.geometry.points||e.geometry.kind==='circle').map(e=>({e,ps:e.geometry.points?pts(e):Array.from({length:33},(_,k)=>[e.position[0]+e.geometry.radius*Math.cos(k*Math.PI/16),e.position[1]+e.geometry.radius*Math.sin(k*Math.PI/16)])}));
 for(const {e,b}of labels){labelBoundsChecks++;assert.ok(b[0]>-630&&b[2]<630&&b[1]>-275&&b[3]<305,'controls '+e.id);for(const {e:o,ps}of strokes)for(let k=1;k<ps.length;k++){if(hits(ps[k-1],ps[k],b,o.strokeWidth/2+2))collisions.set(e.id+'|'+o.id,{time:t,label:e.id,object:o.id});for(let z=0;z<=4;z++){const p=ps[k-1].map((v,j)=>v+(ps[k][j]-v)*z/4),d=gap(p,b)-o.strokeWidth/2;if(d<closest.distance)closest={distance:d,time:t,label:e.id,object:o.id};}}}
 for(let j=0;j<labels.length;j++)for(let k=j+1;k<labels.length;k++){const a=labels[j].b,b=labels[k].b;if(a[0]<b[2]+2&&a[2]+2>b[0]&&a[1]<b[3]+2&&a[3]+2>b[1])labelOverlaps.set(labels[j].e.id+'|'+labels[k].e.id,{time:t,a:labels[j].e.id,b:labels[k].e.id});}
}
for(const id of Object.keys(intended))assert.ok(seenText.has(id),'critical label not seen '+id);
near(c.duration,63.5);near(previousFork,1070);near(previousLength.A,190);near(previousLength.B,190);near(previousLength.L,720);
for(const time of witnessTimes){const f=evaluateScene(c,time);witnessStates.push({time,fork:f.elements.find(e=>e.id==='fork').position,labels:f.elements.filter(e=>e.geometry.kind==='latex').map(e=>({id:e.id,tex:e.geometry.tex,boundsWorld:bounds(e)}))});}
const report={source_sha256:sha,duration:c.duration,engine:'unchanged native core.js and latex.js',sampleCount:3811,incidenceChecks,labelBoundsChecks,status:collisions.size||labelOverlaps.size?'native layout defects found':'native subject checks pass; visually uninspected',criticalCompiledText:intended,persistentIdentities:[...expectedIds],closestGlyphStrokeApproach:closest,strokeCollisions:[...collisions.values()],labelOverlaps:[...labelOverlaps.values()],witnessStates,visibleRelations:['all nucleotide-backbone additions begin at prior active 3-prime end','RNA 5-prime starts and all completed DNA pieces stay fixed','both antiparallel exposed templates stay fixed while fork opening advances','leading active end advances with the fork at fixed schematic offset during opening','new RNA primer B appears only after its template site has become exposed','lagging A and B grow chemically 5-prime to 3-prime away from fork movement'],limits:'60 Hz native geometry and actual glyph outline sweeps; no rendered-media inspection yet. Teaching intervals and spatial distances do not encode physical rates.'};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,time]of [['scene-initial',0],['scene-setup',3],['scene-endpoint',63.5]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time,frame:evaluateScene(c,time)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,closest,strokeCollisions:report.strokeCollisions,labelOverlaps:report.labelOverlaps,incidenceChecks},null,2));
assert.equal(collisions.size,0);assert.equal(labelOverlaps.size,0);
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source:'scene.js',source_sha256:sha,duration:c.duration,topic:'replication-direction',skillVersion:'v3',status:'source frozen; native image inspection requested',setup:[3,8],hardestInterior:[9.8,16,24,34.4,43,45,52.2],result:[63.5],closestGlyphStrokeApproach:closest,visibleRelations:report.visibleRelations,viewports:[[1280,720],[1530,1039]],request:'Native current-source setup, addition, leading-growth, opening/new-primer, fragment-growth and result images, with controls. Author inspection precedes independent full gate.'},null,2));

