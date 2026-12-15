import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const pts=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}const t=e.rotation[2],co=Math.cos(t),si=Math.sin(t);return p.map(v=>[e.position[0]+e.scale*(v[0]*co-v[1]*si),e.position[1]+e.scale*(v[0]*si+v[1]*co)]);};
const bounds=e=>{const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];};
const intended={field:String.raw`f(x,y)=x^2+2y^2`,'gradient-label':String.raw`\nabla f(p)=(2,4)`,'unit-label':String.raw`\|u\|=1`,'point-label':'p=(1,1)','local-model':String.raw`\text{local linear change}`,'projection-name':String.raw`\text{signed projection}`,'rise-name':String.raw`\text{signed rise}`,'run-label':'h=1'};
let maxNormError=0,maxProjectionError=0,maxRiseError=0,maxPerpendicularError=0,maxFiniteDifferenceError=0;const collisions=[],labels=[],signs=[];
function segmentBox(a,b,box,pad){let low=0,high=1;const bb=[box[0]-pad,box[1]-pad,box[2]+pad,box[3]+pad];for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<bb[j]||a[j]>bb[j+2])return false;}else{let l=(bb[j]-a[j])/d,h=(bb[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];low=Math.max(low,l);high=Math.min(high,h);if(low>high)return false;}}return true;}
for(let i=0;i<=936;i++){
 const t=i/120,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id),P=get('fixed-point').position;
 near(P[0],-3.6);near(P[1],-.5);near(get('gradient').geometry.points[1][0],-2.3);near(get('gradient').geometry.points[1][1],2.1);
 for(const [id,tex] of Object.entries(intended)){assert.equal(get(id).geometry.tex,tex);assert.ok(!/[\u0000-\u001f]/.test(tex));}
 const uP=pts(get('unit-direction')),u=[(uP[1][0]-uP[0][0])/.65,(uP[1][1]-uP[0][1])/.65],r=2*u[0]+4*u[1],proj=pts(get('projection'))[1],rise=pts(get('local-rise'))[1];
 maxNormError=Math.max(maxNormError,Math.abs(Math.hypot(...u)-1));maxProjectionError=Math.max(maxProjectionError,Math.hypot(proj[0]-P[0]-.65*r*u[0],proj[1]-P[1]-.65*r*u[1]));maxRiseError=Math.max(maxRiseError,Math.abs(rise[1]/.65-r));maxPerpendicularError=Math.max(maxPerpendicularError,Math.abs((-2.3-proj[0])*u[0]+(2.1-proj[1])*u[1]));
 const q=u[0]**2+2*u[1]**2;for(const h of [1,-1,.1,-.1,.001,-.001]){const actual=((1+h*u[0])**2+2*(1+h*u[1])**2-3)/h;maxFiniteDifferenceError=Math.max(maxFiniteDifferenceError,Math.abs(actual-r-h*q));}
 for(const e of f.elements.filter(e=>e.geometry.kind==='latex')){const b=bounds(e);assert.ok(b[0]>-7.11&&b[2]<7.11&&b[1]>-3.11&&b[3]<3.51,`control/stage overlap ${e.id}`);if(i===0)labels.push({id:e.id,boundsWorld:b,boundsPixels:[640+b[0]*90,360-b[3]*90,640+b[2]*90,360-b[1]*90]});for(const o of f.elements.filter(o=>o.geometry.points&&!o.id.startsWith('grid-'))){const ps=pts(o);if(ps.some((p,j)=>j>0&&segmentBox(ps[j-1],p,b,o.strokeWidth/2+.025)))collisions.push({time:t,label:e.id,object:o.id});}}
 if([0,420,756,936].includes(i))signs.push({time:t,rate:r,rise:rise[1]/.65});
}
near(c.duration,7.8);assert.ok(maxNormError<1e-12);assert.ok(maxProjectionError<.001);assert.ok(maxRiseError<.001);assert.ok(maxPerpendicularError<.001);assert.ok(maxFiniteDifferenceError<1e-9);
const initialLabels=evaluateScene(c,0).elements.filter(e=>e.geometry.kind==='latex');
for(let i=0;i<initialLabels.length;i++)for(let j=i+1;j<initialLabels.length;j++){const a=bounds(initialLabels[i]),b=bounds(initialLabels[j]);assert.ok(a[2]<b[0]||b[2]<a[0]||a[3]<b[1]||b[3]<a[1],`glyph overlap ${initialLabels[i].id}, ${initialLabels[j].id}`);}
for(const theta of [0,Math.atan2(4,2),Math.atan2(4,2)+Math.PI/2,Math.atan2(4,2)+Math.PI]){const ux=Math.cos(theta),uy=Math.sin(theta),r=2*ux+4*uy;let previous=Infinity;for(const h of [.5,.1,.02,.004]){const sec=((1+h*ux)**2+2*(1+h*uy)**2-3)/h,err=Math.abs(sec-r);assert.ok(err<previous);previous=err;}}
near((1-.2*2/Math.sqrt(5))**2+2*(1+.2/Math.sqrt(5))**2,3+1.2*.2**2);
const uniqueCollisions=[...new Map(collisions.map(v=>[v.label+'|'+v.object,v])).values()];
const report={source_sha256:sha,duration:c.duration,engine:'unchanged native dist/core.js plus native latex layout',status:uniqueCollisions.length?'needs label repairs':'native checks passed; visually uninspected',sampleCount:937,exactCompiledCriticalTextChecks:intended,metrics:{maxNormError,maxProjectionError,maxRiseError,maxPerpendicularError,maxFiniteDifferenceError},signedSamples:signs,glyphBounds:labels,labelStrokeCollisions:uniqueCollisions,limits:'Native projected glyph-bound checks and mathematical checks only. No native render inspected yet; awaiting centralized source-bound screenshot witness. Linear geometry interpolation error tolerances 0.001 world units.',reviewTimes:[0,1.65,2.25,3.5,5.4,7.8]};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',7.8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,metrics:report.metrics,collisions:uniqueCollisions},null,2));
assert.equal(uniqueCollisions.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:7.8,status:'render witness requested; source frozen; author has not inspected native render',setup:[0],hardestInterior:[1.65,2.25,3.5,5.4],result:[7.8],viewports:[[1280,720],[1530,1039]],request:'Native production-tab screenshots with navigation and seeker visible. Author will inspect images before independent live gate.'},null,2));
