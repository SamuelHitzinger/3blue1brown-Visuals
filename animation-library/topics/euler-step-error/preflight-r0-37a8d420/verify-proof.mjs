import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {morphOutline,outline} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex');
const c=await compileSource(source),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`),same=(a,b)=>{near(a[0],b[0]);near(a[1],b[1]);};
// Derive expectations from the defining differential equation, independently of authored endpoints.
const f=(x,y)=>y,step=(q,h)=>[q[0]+h,q[1]+h*f(...q)];
const initial=[0,1],coarse=step(initial,1/2),middle=step(initial,1/4),fine=step(middle,1/4),exact=[1/2,Math.exp(1/2)];
const px=q=>[260+1180*q[0],520-480*(q[1]-1)],value=q=>[(q[0]-260)/1180,1+(520-q[1])/480];
const center=e=>[640+e.position[0],360-e.position[1]];
const points=e=>{const q=e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry);assert.ok(q);return q.points.map(p=>[640+e.position[0]+p[0]*e.scale,360-e.position[1]-p[1]*e.scale]);};
const cache=new Map(),bounds=e=>{let b=cache.get(JSON.stringify(e.geometry));if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());b=[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))];cache.set(JSON.stringify(e.geometry),b);}const [x,y]=center(e),n=e.geometry.fontSize;return [x+b[0]*n,y-b[3]*n,x+b[2]*n,y-b[1]*n];};
const pbox=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
const pseg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
const crosses=(a,b,r)=>{let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<r[j]||a[j]>r[j+2])return false;}else{let x=(r[j]-a[j])/d,y=(r[j+2]-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;};
const segbox=(a,b,r)=>crosses(a,b,r)?0:Math.min(pbox(a,r),pbox(b,r),...[[r[0],r[1]],[r[0],r[3]],[r[2],r[1]],[r[2],r[3]]].map(p=>pseg(p,a,b)));
const intended={'y-name':'y','model':String.raw`y'=y,\qquad y(0)=1`,'x-name':'x','coarse-result':'1.5','coarse-h':'h=0.5','coarse-rise-text':String.raw`0.5\times1`,'first-h':'0.25','first-rise-text':String.raw`0.25\times1`,'midpoint-value':'y_1=1.25','second-slope':String.raw`\text{slope}=1.25`,'second-h':'0.25','second-rise-text':String.raw`0.25\times1.25`,'fine-result':'1.5625','exact-result':String.raw`e^{0.5}\approx1.6487`,'gap-positive':String.raw`\Delta>0`};
for(const y of [1,1.25,1.5,1.75])intended['y-value-'+y]=String(y);for(const x of [0,.25,.5])intended['x-value-'+x]=String(x);
const closest=new Map(),collisions=[],glyphPairs=[],samples=[],layers=[],envelopes=new Map();
const rec=(a,b,g,t)=>{const k=a+'|'+b,o=closest.get(k);if(!o||g<o.gap)closest.set(k,{label:a,object:b,gap:g,time:t});if(g<2)collisions.push({label:a,object:b,gap:g,time:t});};
for(let i=0;i<=960;i++){
 const t=i/120,frame=evaluateScene(c,t),get=id=>frame.elements.find(e=>e.id===id);near(frame.camera.height,720);same(frame.camera.target,[0,0]);
 if(t<.1){assert.equal(frame.elements.length,0);continue;}
 same(center(get('initial-point')),px(initial));same(center(get('coarse-end')),px(coarse));const ca=points(get('coarse-segment'));same(ca[0],px(initial));same(ca[1],px(coarse));
 for(const [seg,dot,run,rise,origin,target] of [['fine-first','fine-midpoint','first-run','first-rise',initial,middle],['fine-second','fine-end','second-run','second-rise',middle,fine]]){
  if(!get(seg))continue;const a=points(get(seg)),b=points(get(run)),d=points(get(rise)),current=value(a[1]);same(a[0],px(origin));same(a[1],center(get(dot)));same(b[0],a[0]);same(d[0],b[1]);same(d[1],a[1]);near(b[0][1],b[1][1]);near(d[0][0],d[1][0]);near(current[1]-origin[1],(current[0]-origin[0])*f(...origin));assert.ok(current[0]>=origin[0]-1e-9&&current[0]<=target[0]+1e-9);
 }
 if(t>=2.4)same(center(get('fine-midpoint')),px(middle));if(t>=4.3)same(center(get('fine-end')),px(fine));
 if(get('exact-curve')){for(const q of points(get('exact-curve'))){const [x,y]=value(q);near(y,Math.exp(x));}same(center(get('exact-end')),px(exact));const gap=points(get('remaining-gap'));near(gap[0][1],px(exact)[1]);near(gap[1][1],px(fine)[1]);near((gap[1][1]-gap[0][1])/480,exact[1]-fine[1]);}
 const labels=frame.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.05);
 for(const e of labels){assert.equal(e.geometry.tex,intended[e.id]);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));assert.ok(!e.morph,`Unexpected internal glyph morph ${e.id}`);const b=bounds(e);assert.ok(b[0]>20&&b[2]<1260&&b[1]>54&&b[3]<635,`Control/stage collision ${e.id} ${b}`);const old=envelopes.get(e.id);envelopes.set(e.id,old?[Math.min(old[0],b[0]),Math.min(old[1],b[1]),Math.max(old[2],b[2]),Math.max(old[3],b[3])]:b);
  for(const o of frame.elements.filter(o=>o.opacity>.05&&!o.id.startsWith('grid-'))){if(o.geometry.points&&o.stroke!=='none'&&o.strokeWidth>0){const p=points(o);for(let j=1;j<p.length;j++)rec(e.id,o.id,segbox(p[j-1],p[j],b)-o.strokeWidth/2,t);}if(o.geometry.kind==='circle')rec(e.id,o.id,pbox(center(o),b)-o.geometry.radius,t);}
 }
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){const u=bounds(labels[a]),v=bounds(labels[b]);if(u[0]<v[2]&&u[2]>v[0]&&u[1]<v[3]&&u[3]>v[1])glyphPairs.push({time:t,a:labels[a].id,b:labels[b].id});}
 if([120,228,324,438,546,612,780,960].includes(i)){samples.push({time:t,labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,bounds:bounds(e)}))});layers.push({time:t,labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,layerCount:1,morph:e.morph??null,opacity:e.opacity}))});}
}
near(c.duration,8);
const unique=[...new Map(collisions.map(q=>[q.label+'|'+q.object,q])).values()],nearest=[...closest.values()].sort((a,b)=>a.gap-b.gap).slice(0,30);
const grouping=[
 {labels:['coarse-result','fine-result','exact-result'],referents:['coarse-end','fine-end','exact-end'],check:'Separate y lanes 339,282,167, with monotone noncrossing leaders; values cannot be read as a single expression. Gap label occupies its own lane229, adjacent to bracket at883. Must verify rendered grouping.'},
 {labels:['midpoint-value','second-slope'],referents:['fine-midpoint','fine-second'],check:'midpoint leader approaches from upper left; slope label lies above second segment, disappears before exact curve enters. It does not label the original exact tangent.'},
 {labels:['first-h','second-h'],referents:['first-run','second-run'],check:'First run label remains at first interval center; second at second interval center, both .25. Their sum spans .5; equal horizontal lengths correspond to equal h, unequal rises encode recalculated slope.'}
];
const report={source_sha256:sha,status:unique.length||glyphPairs.length?'preflight requires repair':'native domain checks passed; rendered inspection pending',duration:c.duration,samples:961,derivation:{definition:'y next = y + h*f(x,y), f(x,y)=y',initial,coarse,middle,fine,exact,steps:{coarse:(.5/.5),fine:(.5/.25)},errors:{coarse:exact[1]-coarse[1],fine:exact[1]-fine[1]},secondSlope:f(...middle),originalExactSlopeAtQuarter:Math.exp(.25)},nativeRelations:['initial and coarse segment/end preserve exact identity','both growing Euler segments keep their actual slope at their own approximate anchor','moving run/rise components meet the current moving endpoints at every sample','two equal horizontal increments share exactly the coarse total interval','exact native path vertices are exp(x)','gap caps have the actual exact/fine ordinates at x=.5'],completeMeaning:{setup:'h=.5 and rise .5×1 label complete coarse construction',motion:'Short-step h/rise labels identify target operations during draw; growing partial segments are constructions, not a false complete equality.',result:'1.5,1.5625,e^.5 are y coordinates at one x=.5; Delta>0 names residual fine error.'},closestGlyphStrokeApproaches:nearest,labelStrokeCollisions:unique,labelLabelCollisions:glyphPairs,occupiedGlyphMotionEnvelopes:Object.fromEntries(envelopes),competingReferents:grouping,internalGlyphLayers:layers,criticalCompiledText:intended,sampledText:samples,limits:'No native browser image or playback inspected yet. Grid excluded from clearance as quiet scaffold. Numeric verification is not perceptual acceptance. No formula morph layers exist.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-setup',1],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:8,status:report.status,setup:[1],hardestInterior:[1.9,2.7,3.65,4.55],result:[5.1,6.5,8],viewports:[[1280,720],[1530,1039]],controls:{navigation:[0,44],transport:[640,720]},closestGlyphStrokeApproaches:nearest.slice(0,10),competingReferents:grouping,nativeRelations:report.nativeRelations,request:'Publish immutable snapshot; supply source-bound native JPG captures at setup, first-step interior, new slope, second-step interior, exact-reveal interior and result. Author will view every supplied image and save receipt before independent four-gate review. No full expansion yet.'},null,2));
console.log(JSON.stringify({sha,duration:c.duration,nearest:nearest.slice(0,12),collisions:unique,glyphPairs: [...new Map(glyphPairs.map(q=>[q.a+'|'+q.b,q])).values()]},null,2));
assert.equal(unique.length,0,'glyph/stroke collision');assert.equal(glyphPairs.length,0,'glyph/glyph collision');
