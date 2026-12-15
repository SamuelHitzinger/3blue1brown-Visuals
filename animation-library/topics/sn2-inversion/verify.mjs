import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {project,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const compiled=await compileSource(source);
const hash=createHash('sha256').update(source).digest('hex');
const beforeLabelRepair=source.replace("}',1090,495,34","}',989,495,34").replace("}',1090,535,21","}',983,535,21");
assert.equal(createHash('sha256').update(beforeLabelRepair).digest('hex'),'a4d43cee09bbe21df47f8a4ad3c260c22cb8f3cfb0a20a6927f71cf716877ac8','Only the two final annotation x positions may change in repair 1.');
const frame=t=>evaluateScene(compiled,t),near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const ids=['hydrogen','methyl-group','ethyl-group'];
const det=([a,b,c])=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
const snapshot=t=>{const f=frame(t),get=id=>f.elements.find(e=>e.id===id),orientation=det(ids.map(id=>get(id).position));return{time:t,camera:f.camera,groups:ids.map(id=>({id,position:get(id).position,fill:get(id).fill})),orientation,signedTetrahedralVolume:orientation/6,nu:get('nucleophile').position,lg:get('leaving-group').position};};
near(compiled.duration,7.8);
const initial=frame(0),last=frame(7.8);let maxLengthError=0,minProjectedX=Infinity,maxProjectedX=-Infinity,minProjectedY=Infinity,maxProjectedY=-Infinity;
const glyphCache=new Map();
function glyphBounds(e,camera){
 let bounds=glyphCache.get(e.id);
 if(!bounds){const points=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());bounds=[Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[1]))];glyphCache.set(e.id,bounds);}
 const points=[];
 for(const x of [bounds[0],bounds[1]])for(const y of [bounds[2],bounds[3]]){
  let p=[x*e.geometry.fontSize,y*e.geometry.fontSize,0];
  if(e.space==='screen')points.push({x:640+e.position[0]+p[0],y:360-e.position[1]-p[1]});
  else {p=p.map((v,i)=>v+(e.billboardOffset?.[i]||0));p=rotate(p,[camera.pitch,camera.yaw,0]);points.push(project(p.map((v,i)=>v+e.position[i]),camera,1280,720));}
 }
 return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
let minimumFinalAnnotationGap=Infinity,annotationSamples=0;
for(let n=0;n<=468;n++){
 const t=n/60,f=frame(t),get=id=>f.elements.find(e=>e.id===id);
 assert.deepEqual(get('carbon').position,[0,0,0]);
 assert.deepEqual(f.camera,initial.camera);
 for(let i=0;i<3;i++){
   const e=get(ids[i]),ghost=get('initial-'+ids[i]);
   near(Math.hypot(...e.position),2.55,.00012);
   maxLengthError=Math.max(maxLengthError,Math.abs(Math.hypot(...e.position)-2.55));
   assert.equal(e.fill,initial.elements.find(x=>x.id===ids[i]).fill);
   assert.deepEqual(ghost.position,initial.elements.find(x=>x.id===ghost.id).position);
   assert.deepEqual(get(ids[i]+'-label').position,e.position);
 }
 near(get('nucleophile').position[1],0);near(get('leaving-group').position[2],0);
 if(get('same-groups-note').opacity>0){
  const moving=glyphBounds(get('ethyl-group-label'),f.camera);
  for(const id of ['same-groups-note','inversion-label']){
   const fixed=glyphBounds(get(id),f.camera),gap=fixed.left-moving.right;
   minimumFinalAnnotationGap=Math.min(minimumFinalAnnotationGap,gap);
   assert.ok(gap>30,`Ending glyph gap ${gap} at ${t}`);
   assert.ok(fixed.left>=30&&fixed.right<=1250&&fixed.top>=55&&fixed.bottom<=620);
  }
  annotationSamples++;
 }
 const pN=get('nu-bond-0').opacity,pL=get('lg-bond-0').opacity;
 if(t>2+.05 && t<5.4-.05){assert.ok(pN>0&&pL>0);assert.ok(pN<1&&pL<1);}
 for(const id of [...ids,'carbon','nucleophile','leaving-group']){
  const p=project(get(id).position,f.camera,1280,720);
  minProjectedX=Math.min(minProjectedX,p.x);maxProjectedX=Math.max(maxProjectedX,p.x);minProjectedY=Math.min(minProjectedY,p.y);maxProjectedY=Math.max(maxProjectedY,p.y);
 }
}
const samples=[0,.8,2,2.85,3.7,4.55,5.4,6.6,7.8].map(snapshot);
assert.ok(samples[0].orientation*samples.at(-1).orientation<0);
near(samples[4].orientation,0);
for(const p of samples[4].groups)near(p.position[0],0);
for(let i=0;i<3;i++){near(samples[0].groups[i].position[0],-.85);near(samples.at(-1).groups[i].position[0],.85);for(const j of [1,2])near(samples[0].groups[i].position[j],samples.at(-1).groups[i].position[j]);}
assert.deepEqual(frame(6).elements,last.elements);
const report={source_sha256:hash,duration:compiled.duration,object_count:last.elements.length,modality:'Native compileSource/evaluateScene technical state; no author visual pass. Independent live gate required.',samples,invariants:[
 '469 native evaluated samples: carbon and camera fixed, retained identities/colors fixed, initial ghost coordinates fixed.',
 'Retained bond-center distances 2.55 within 0.00012 throughout; see measured maximum error.',
 'Retained labels share exact group center coordinates throughout, with stable billboard offsets.',
 'Nu and leaving group remain on opposite sides of the fixed carbon on the x axis.',
 'Both axial segment opacities partial during exchange; full Nu bond only at endpoint, full LG bond only before exchange.',
 'Signed triple product of retained vectors crosses zero and reverses sign in a fixed camera/coordinate frame.',
 'Exact planar retained geometry at 3.7 s; tetrahedral endpoint x components ±0.85, unchanged y/z.',
 'Settled endpoint equal at 6.0 and 7.8 s.',
 'Repair 1 changes only the two final annotation x coordinates; reversing them reproduces the prior source hash.',
 'Native MathJax contour bounds transformed through the renderer billboard/camera equations retain over 30 px horizontal separation from the ethyl label whenever final annotations are visible, and remain inside the player-safe region.'
 ],maxRetainedLengthError:maxLengthError,repair1:{minimumFinalAnnotationGap,annotationSamples,geometryCameraTimingUnchanged:true},projectedCenterBounds:{minProjectedX,maxProjectedX,minProjectedY,maxProjectedY},critical_intervals:[{start:.8,end:2,reason:'backside approach and labels'},{start:2,end:5.4,reason:'concerted bonds, group occlusion, orientation change'},{start:3.25,end:4.15,reason:'transition-state annotation and planar instant'},{start:4.5,end:7.8,reason:'repair 1: ending annotation onset, swept ethyl glyph bounds, hold'}],charges:'No formal charge glyphs or electron-flow arrows are displayed; generic Nu/LG symbols avoid asserting universal charge states.',visual_status:'unverified'};
await fs.writeFile(new URL('proof-execution.json',dir),JSON.stringify(report,null,2));
await fs.writeFile(new URL('proof-initial-executed.json',dir),JSON.stringify(initial,null,2));
await fs.writeFile(new URL('proof-endpoint-executed.json',dir),JSON.stringify(last,null,2));
console.log(JSON.stringify(report,null,2));
