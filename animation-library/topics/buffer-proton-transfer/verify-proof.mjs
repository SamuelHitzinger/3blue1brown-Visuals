import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {project,outline,morphOutline} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),c=await compileSource(source);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} versus ${b}`),dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const at=t=>evaluateScene(c,t),get=(f,id)=>f.elements.find(e=>e.id===id);
const ids=['acid-group','transferred-H','hydroxide-O','original-H'];
// Chemistry oracle from definitions, independent of displayed literals.
const initialSpecies=[{A:1,H:1,O:0,q:0},{A:0,H:1,O:1,q:-1}],finalSpecies=[{A:1,H:0,O:0,q:-1},{A:0,H:2,O:1,q:0}];
const total=ss=>Object.fromEntries(['A','H','O','q'].map(k=>[k,ss.reduce((n,s)=>n+s[k],0)]));assert.deepEqual(total(initialSpecies),total(finalSpecies));
const amounts=[10,10,1],after=[amounts[0]-amounts[2],amounts[1]+amounts[2]],ratio=after[1]/after[0],shift=Math.log10(ratio);assert.ok(shift>0&&shift<.1);
const map={ 'atom-A-label':String.raw`\mathrm A`,'atom-transferred-H-label':String.raw`\mathrm H`,'atom-O-label':String.raw`\mathrm O`,'atom-original-H-label':String.raw`\mathrm H`,'reactant-HA':String.raw`\mathrm{HA}`,'reactant-OH':String.raw`\mathrm{OH}^{-}`,'product-A':String.raw`\mathrm A^{-}`,'product-water':String.raw`\mathrm H_2\mathrm O`,'total-charge':String.raw`\text{net charge }-1`,'retained-bookkeeping':String.raw`\text{same A group, two H, one O}`};
const point=(p,f)=>{const q=project(p,f.camera,1280,720);assert.ok(q.visible&&Number.isFinite(q.x)&&Number.isFinite(q.y));return[q.x,q.y];};
const pts=(e,f)=>(e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry)).points.map(p=>point(p.map((v,i)=>v+e.position[i]),f));
const box=(e,f)=>{assert.ok(!e.morph,'No internal glyph crossfades allowed by this proof design');const off=e.billboardOffset??[0,0,0],ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(p=>{const v=[e.position[0]+p[0]*e.geometry.fontSize+off[0],e.position[1]+p[1]*e.geometry.fontSize+off[1],e.position[2]+off[2]];return e.space==='screen'?[640+v[0],360-v[1]]:point(v,f);});return[Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];};
const boxgap=(a,b)=>Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
function hit(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j],l=box[j]-pad,h=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<l||a[j]>h)return false;}else{let x=(l-a[j])/d,y=(h-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;}
function gap(a,b,box){if(hit(a,b,box))return 0;let lo=0,hi=1000;for(let k=0;k<28;k++){const m=(lo+hi)/2;if(hit(a,b,box,m))hi=m;else lo=m;}return hi;}
near(c.duration,7.8);assert.equal(c.options.audio,undefined);assert.equal(c.options.orbit,false);assert.equal(at(0).elements.filter(e=>e.opacity>.00001).length,0);
const setup=at(1),end=at(c.duration),startPositions=Object.fromEntries(ids.map(id=>[id,get(setup,id).position]));
let minGlyph={distance:Infinity},minStroke={distance:Infinity},maxSurfaceError=0;const conflicts=[],layers=[],samples=[];
for(let k=0;k<=936;k++){
 const time=k/120,f=at(time),visible=f.elements.filter(e=>e.opacity>.01),labels=visible.filter(e=>e.geometry.kind==='latex');
 assert.deepEqual(f.elements.filter(e=>e.geometry.kind==='sphere').map(e=>e.id).sort(),[...ids].sort());
 for(const id of ids){const e=get(f,id);assert.ok(e.position.every(Number.isFinite));assert.ok(e.geometry.radius>0);if(id!=='transferred-H')assert.deepEqual(e.position,startPositions[id]);}
 assert.deepEqual(get(f,'transferred-H').position,get(f,'atom-transferred-H-label').position);
 for(const [id,tex]of Object.entries(map)){assert.equal(get(f,id).geometry.tex,tex);assert.ok(!/[\u0000-\u001f]/.test(tex));}
 if(time>2.1&&time<4.5){near(get(f,'reactant-HA').opacity,0);near(get(f,'reactant-OH').opacity,0);near(get(f,'product-A').opacity,0);near(get(f,'product-water').opacity,0);}
 for(const [id,a,b,ra,rb]of [['acid-H-bond','acid-group','transferred-H',.58,.28],['new-O-H-bond','hydroxide-O','transferred-H',.46,.28],['original-O-H-bond','hydroxide-O','original-H',.46,.28]]){
  const e=get(f,id),p=(e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry)).points;
  maxSurfaceError=Math.max(maxSurfaceError,Math.abs(dist(p[0],get(f,a).position)-ra),Math.abs(dist(p.at(-1),get(f,b).position)-rb));
  assert.ok(p.flat().every(Number.isFinite));
 }
 const bs=labels.map(e=>({e,b:box(e,f)}));
 for(const {e,b}of bs){assert.ok(b[0]>25&&b[2]<1255&&b[1]>65&&b[3]<625,`stage/control ${time} ${e.id}`);
  for(const o of visible.filter(v=>v.geometry.points)){
   const ps=pts(o,f),p=project(o.geometry.points[0],f.camera,1280,720),pad=o.strokeWidth*p.scale/2;
   for(let j=1;j<ps.length;j++){const d=gap(ps[j-1],ps[j],b)-pad;if(d<minStroke.distance)minStroke={distance:d,time,label:e.id,stroke:o.id};if(d<0)conflicts.push({time,label:e.id,stroke:o.id});}
  }
 }
 for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const d=boxgap(bs[i].b,bs[j].b);if(d<minGlyph.distance)minGlyph={distance:d,time,labels:[bs[i].e.id,bs[j].e.id]};if(d===0)conflicts.push({time,labels:[bs[i].e.id,bs[j].e.id]});}
 if([120,234,252,324,396,480,552,588,936].includes(k)){samples.push({time,atoms:ids.map(id=>({id,position:get(f,id).position})),bonds:['acid-H-bond','original-O-H-bond','new-O-H-bond'].map(id=>({id,opacity:get(f,id).opacity})),visibleText:labels.map(e=>({id:e.id,tex:e.geometry.tex,opacity:e.opacity,bounds:box(e,f)}))});layers.push({time,internalLatexMorphs:labels.filter(e=>e.morph).length});}
}
near(get(end,'acid-H-bond').opacity,0);near(get(end,'new-O-H-bond').opacity,1);near(get(end,'original-O-H-bond').opacity,1);assert.ok(dist(get(end,'transferred-H').position,get(end,'hydroxide-O').position)<dist(get(end,'transferred-H').position,get(end,'acid-group').position));
const report={sourceSha256:sha,duration:c.duration,engine:'unchanged native animlib dist core/geometry/latex',sampleCount:937,chemicalDerivation:{initialSpecies,finalSpecies,conserved:total(initialSpecies),amounts,after,ratio,shift},ids,compiledCriticalText:map,metrics:{maxSurfaceError,minGlyph,minStroke},conflicts,internalGlyphLayers:layers,samples,localAssociation:'Group-note directly above blue A; HA and A− share local lower anchor with no co-visibility. OH− and water occupy the O/H group region, with no old/new co-visibility. Gold follow-H leader endpoint follows same H at a radius gap; atom glyphs overlay their own spheres intentionally. Total-charge label describes the whole selected system. Native bounds do not certify perceived grouping; image inspection pending.',limits:'No native images or playback inspected yet; no numerical check is a perceptual verdict.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,time]of [['proof-initial',0],['proof-setup',1],['proof-endpoint',c.duration]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:sha,time,executedFrame:at(time)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,maxSurfaceError,minGlyph,minStroke,conflicts:conflicts.slice(0,8),conflictCount:conflicts.length},null,2));
assert.ok(maxSurfaceError<.002);assert.equal(conflicts.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',sourceSha256:sha,duration:c.duration,status:'frozen; native images requested; author visually uninspected',setup:[1],hardestInterior:[1.95,2.7,3.3,4,4.6],result:[5.8,7.8],viewports:[[1280,720],[1530,1039]],controls:{navigation:[0,44],transport:[640,720]},closestApproaches:{minGlyph,minStroke},requestedRelations:'Stable selected H and glyph; fading old bond and emerging O−H bond; unchanged A/O/original-H; no wrong species labels during transfer; result local A−/water and net−1; source/time-bound JPEG native player stills with controls. Full expansion waits for independent four-part gate.'},null,2));
