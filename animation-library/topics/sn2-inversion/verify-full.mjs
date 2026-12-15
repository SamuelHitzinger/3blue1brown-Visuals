import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {project,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8');
const compiled=await compileSource(source),hash=createHash('sha256').update(source).digest('hex');
const frame=t=>evaluateScene(compiled,t),near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const ids=['hydrogen','methyl-group','ethyl-group'];
const det=([a,b,c])=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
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
const initial=frame(0),last=frame(68);let maxLengthError=0,minFinalLabelGap=Infinity,minTextPairGap=Infinity,visibleLabelSamples=0;
const intendedTex={
 'opposite-side-note':String.fromCharCode(92)+'text{opposite the leaving group}',
 'frozen-instant-note':String.fromCharCode(92)+'text{frozen instant for inspection}'
};
for(const [id,tex] of Object.entries(intendedTex)){
 const actual=initial.elements.find(e=>e.id===id).geometry.tex;
 assert.equal(actual,tex,id+' compiled TeX must exactly match intended literal backslash command.');
 assert.equal(actual.charCodeAt(0),92);
}
for(const e of initial.elements.filter(e=>e.geometry.kind==='latex'))assert.ok(!/[\t\r\n]/.test(e.geometry.tex),e.id+' contains an accidental JavaScript control-character escape.');
const slash=String.fromCharCode(92);
let priorSource=source;
for(const suffix of ['text{opposite the leaving group}','text{frozen instant for inspection}'])priorSource=priorSource.replace(slash+slash+suffix,slash+suffix);
assert.equal(createHash('sha256').update(priorSource).digest('hex'),'c85536e04c901b3f9bcb72696ef6b590e2abd6e3adca096f57e161a0b3737c90','Correction 1 changes only two TeX source escapes.');
function linePoints(e){if(!e.morph)return e.geometry.points;const {from,to,progress}=e.morph;return from.points.map((p,i)=>p.map((v,j)=>v+(to.points[i][j]-v)*progress));}
near(compiled.duration,68);assert.ok(compiled.tracks.length<10000);
const overlapEvents=[];
for(let n=0;n<=1360;n++){
 const t=n/20,f=frame(t),get=id=>f.elements.find(e=>e.id===id);
 assert.deepEqual(get('carbon').position,[0,0,0]);assert.deepEqual(f.camera,initial.camera);
 for(const id of ids){
  const e=get(id),ghost=get('initial-'+id);
  maxLengthError=Math.max(maxLengthError,Math.abs(Math.hypot(...e.position)-2.55));
  near(Math.hypot(...e.position),2.55,.00012);
  assert.equal(e.fill,initial.elements.find(x=>x.id===id).fill);
  assert.deepEqual(ghost.position,initial.elements.find(x=>x.id===ghost.id).position);
  assert.deepEqual(get(id+'-label').position,e.position);
  const i=ids.indexOf(id),p=linePoints(get('retained-bond-'+i)),r=i===0?.22:.31;
  for(let j=0;j<3;j++){near(p[0][j],e.position[j]*.42/2.55);near(p[1][j],e.position[j]*(2.55-r)/2.55);}
 }
 for(const id of ['nucleophile','leaving-group']){near(get(id).position[1],0);near(get(id).position[2],0);}
 assert.ok(get('nucleophile').position[0]<0&&get('leaving-group').position[0]>0);
 const orderN=get('nu-bond-0').opacity,orderL=get('lg-bond-0').opacity;
 near(orderN+orderL,1);
 for(let i=1;i<6;i++){near(get('nu-bond-'+i).opacity,orderN);near(get('lg-bond-'+i).opacity,orderL);}
 for(const prefix of ['nu','lg'])for(let i=0;i<6;i++)for(const p of linePoints(get(prefix+'-bond-'+i))){near(p[1],0);near(p[2],0);assert.ok(prefix==='nu'?p[0]<0:p[0]>0);}
 if(t>26&&t<52){assert.ok(orderN>0&&orderL>0);assert.ok(orderN<1&&orderL<1);}
 if(t>=36&&t<=42){for(const id of ids)near(get(id).position[0],0);near(orderN,.5);near(orderL,.5);near(get('transition-label').opacity,1);near(get('transition-detail').opacity,1);}
 if(t>=36.4&&t<=41.6)near(get('frozen-instant-note').opacity,1);
 const text=f.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.001).map(e=>({id:e.id,b:glyphBounds(e,f.camera)}));
 for(const {id,b} of text){assert.ok(b.left>=30&&b.right<=1250&&b.top>=55&&b.bottom<=620,`${id} exceeds safe frame at ${t}: ${JSON.stringify(b)}`);visibleLabelSamples++;}
 for(let i=0;i<text.length;i++)for(let j=i+1;j<text.length;j++){
  const a=text[i],b=text[j],dx=Math.max(a.b.left-b.b.right,b.b.left-a.b.right),dy=Math.max(a.b.top-b.b.bottom,b.b.top-a.b.bottom),gap=Math.max(dx,dy);
  minTextPairGap=Math.min(minTextPairGap,gap);
  if(gap<0)overlapEvents.push({t,a:a.id,b:b.id,gap});
 }
 if(get('same-groups-note').opacity>.001)minFinalLabelGap=Math.min(minFinalLabelGap,glyphBounds(get('same-groups-note'),f.camera).left-glyphBounds(get('ethyl-group-label'),f.camera).right);
}
assert.deepEqual(overlapEvents,[],'Visible text boxes must not overlap.');
const snapshot=t=>{const f=frame(t),get=id=>f.elements.find(e=>e.id===id),orientation=det(ids.map(id=>get(id).position));return{time:t,orientation,signedTetrahedralVolume:orientation/6,groups:ids.map(id=>({id,position:get(id).position,fill:get(id).fill})),nu:get('nucleophile').position,lg:get('leaving-group').position,axialBondOrderProxy:[get('nu-bond-0').opacity,get('lg-bond-0').opacity]};};
const samples=[0,4,6,8,12,16,22,26,31,35,36,39,42,47,52,58,62,68].map(snapshot);
assert.ok(samples[0].orientation*samples.at(-1).orientation<0);
near(snapshot(39).orientation,0);
for(let i=0;i<3;i++){near(samples[0].groups[i].position[0],-.85);near(samples.at(-1).groups[i].position[0],.85);for(const j of [1,2])near(samples[0].groups[i].position[j],samples.at(-1).groups[i].position[j]);}
const tsA=frame(36),tsB=frame(42);
for(const id of [...ids,'carbon','nucleophile','leaving-group'])assert.deepEqual(tsA.elements.find(e=>e.id===id),tsB.elements.find(e=>e.id===id));
assert.deepEqual(frame(62).elements,last.elements);
for(const t of [0,68]){const f=frame(t),get=id=>f.elements.find(e=>e.id===id),four=[...ids.map(id=>get(id).position),get(t===0?'leaving-group':'nucleophile').position];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)near(four[i].reduce((v,x,k)=>v+x*four[j][k],0)/(Math.hypot(...four[i])*Math.hypot(...four[j])),-1/3);}
const seekOrder=[68,0,39,12,52,26,39,68];
const canonicalFrames=new Map([...new Set(seekOrder)].sort((a,b)=>a-b).map(t=>[t,frame(t)]));
for(const t of seekOrder)assert.deepEqual(frame(t),canonicalFrames.get(t));
const report={source_sha256:hash,duration:compiled.duration,objects:last.elements.length,tracks:compiled.tracks.length,audio:'none',modality:'Unmodified native compileSource/evaluateScene + native MathJax contours and camera projection. No author visual pass.',correction1:{failure:'Two single source backslashes were interpreted as JavaScript tab escapes. Exact evaluated TeX assertions now catch this.',intendedTex,geometryCameraTimingUnchanged:true,priorSourceSha256:'c85536e04c901b3f9bcb72696ef6b590e2abd6e3adca096f57e161a0b3737c90'},sampleCount:1361,samples,maxRetainedLengthError:maxLengthError,minFinalLabelGap,minTextPairGap,visibleLabelSamples,overlapEvents,checks:[
 'Corrected annotation payloads equal the intended TeX exactly, begin with character 92, and all LaTeX payloads are free of accidental JavaScript tab/newline control escapes. Reversing only these two escapes reproduces the rejected source hash.',
 'Carbon, camera, retained IDs/colors, initial reference coordinates remain fixed where specified across every sample.',
 'Retained center-to-group lengths stay 2.55 within measured interpolation tolerance; labels retain their exact group-center anchors.',
 'Executed retained-bond endpoints remain on the carbon-to-group vector with correct surface offsets; axial segments remain on the correct side and the x axis. Both tetrahedral endpoints have all six pairwise cosines equal to −1/3.',
 'Nu–C–LG stays collinear on x with Nu and LG on opposite sides.',
 'Six segments per axial bond share the same bond-order proxy; entering + departing proxy equals one at every sample. This is explanatory bookkeeping, not calculated quantum bond order.',
 'Both axial bonds remain partial throughout the exchange; no frame has five full bonds.',
 '36–42 seconds: retained groups and carbon exactly planar, two axial bond proxies exactly 0.5; no-intermediate qualifier is fully visible throughout, frozen-instant annotation fully visible 36.4–41.6.',
 'Signed tetrahedral volume changes sign with camera fixed; initial and final retained y/z coordinates match and x reverses.',
 'Every visible label contour bound stays within x30–1250, y55–620 at 1280×720; no visible label bounding boxes overlap.',
 'Exact settled end state at 62 and 68 seconds; deterministic evaluated seeks checked in out-of-order sequence.'
 ],seekOrder,visual_status:'unverified; independent full live review pending',chemistry:'One idealized concerted SN2 pathway; no charge/electron-flow glyphs, no R/S inference, no rate or reaction-condition prediction.'};
await fs.writeFile(new URL('scene-execution.json',dir),JSON.stringify(report,null,2));
await fs.writeFile(new URL('scene-initial-executed.json',dir),JSON.stringify(initial,null,2));
await fs.writeFile(new URL('scene-endpoint-executed.json',dir),JSON.stringify(last,null,2));
console.log(JSON.stringify({sha256:hash,duration:compiled.duration,objects:last.elements.length,tracks:compiled.tracks.length,maxRetainedLengthError:maxLengthError,minFinalLabelGap,minTextPairGap,visibleLabelSamples}));
