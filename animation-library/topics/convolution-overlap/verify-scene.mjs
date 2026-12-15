import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {outline,morphOutline,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`),T=t=>350+80*t,O=x=>810+68*x,A=x=>Math.max(0,Math.min(3,x)-Math.max(0,x-2)),px=p=>[640+p[0],360-p[1]];
const pts=e=>(e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry)).points.map(p=>{const q=rotate([p[0]*e.scale,p[1]*e.scale,(p[2]??0)*e.scale],e.rotation);return [e.position[0]+q[0],e.position[1]+q[1]];});
const gBounds=(e,g)=>{const p=layoutLatexGeometry(g).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*g.fontSize,e.position[1]+v[1]*g.fontSize]);return [Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];};
const bounds=e=>{if(!e.morph)return gBounds(e,e.geometry);const a=gBounds(e,e.morph.from),b=gBounds(e,e.morph.to);return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];};
function hit(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j],min=box[j]-pad,max=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<min||a[j]>max)return false;}else{let l=(min-a[j])/d,h=(max-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
function gap(a,b,box){if(hit(a,b,box))return 0;let lo=0,hi=1000;for(let k=0;k<24;k++){const m=(lo+hi)/2;if(hit(a,b,box,m))hi=m;else lo=m;}return hi;}
const boxgap=(a,b)=>Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
const segdist=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],q=dx*dx+dy*dy,u=q?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/q)):0;return Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy);};
const exact={
 'f-definition':String.raw`f(\tau)=\begin{cases}1&0\le\tau\le3\\0&\text{otherwise}\end{cases}`,
 'h-definition':String.raw`h(u)=\begin{cases}1&0\le u\le2\\0&\text{otherwise}\end{cases}`,
 'original-tag-name':'u=0.5','reflection-operation':String.raw`\text{reflect about }\tau=0`,
 'translation-operation':String.raw`\text{translate by }x`,'product-name':String.raw`f(\tau)h(x-\tau)`,
 'area-measure':String.raw`\text{area}=1\times\animnum{w}=\animnum{a}`,'output-area-lhs':'y(x)=','tau-name':String.raw`\tau`,'output-x':'x'
};
const witnesses=[.8,6,7.5,9,12,13,14,15,16,20,20.5,21,23,25,28,31,32,33,35,37.5,40,42,43,43.5,44,46,48,49.2,49.4,49.7,50,52.5,57,61,66,69,75.999,76];
const times=[...new Set([...Array.from({length:4561},(_,i)=>i/60),...witnesses])].sort((a,b)=>a-b);
let maxSupportError=0,maxTagError=0,maxAreaError=0,maxOutputError=0,maxFeedError=0,maxTrailDistance=0,maxRigidError=0,minGlyph={distance:Infinity},minStroke={distance:Infinity};
const collisions=[],records=[];let internalMorphsChecked=0,checkedFrames=0;
near(c.duration,76);assert.equal(evaluateScene(c,0).elements.length,0);
for(const t of times){
 const f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);if(t<.2-1e-8)continue;checkedFrames++;
 for(const [id,tex] of Object.entries(exact)){const e=get(id);if(e)assert.equal(e.geometry.tex,tex,`compiled expression ${id} at${t}`);}
 for(const e of f.elements.filter(e=>e.geometry.kind==='latex'))assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));
 const fixed=pts(get('fixed-input')).map(px);near(Math.min(...fixed.map(p=>p[0])),350);near(Math.max(...fixed.map(p=>p[0])),590);near(Math.min(...fixed.map(p=>p[1])),170);
 if(get('original-kernel')){const q=pts(get('original-kernel')).map(px);near(q[0][0],900);near(q[2][0],1060);near(px(get('original-tag').position)[0],940);}
 const kernel=get('moving-kernel');
 if(kernel){const p=pts(kernel).map(px),tag=get('kernel-tag');if(tag){const q=px(tag.position);maxTagError=Math.max(maxTagError,Math.abs(q[0]-(p[1][0]+.25*(p[2][0]-p[1][0]))),Math.abs(q[1]-p[1][1]));if(get('tag-tau-value')){near(q[1],170);const value=get('tag-tau-value').geometry.numbers.t;near(q[0],T(value));near(px(get('tag-tau-value').position)[0],q[0]);const guide=pts(get('tag-projection')).map(px);near(guide[0][0],q[0]);near(guide[1][0],q[0]);}}
  if(t>=21-1e-8){const x=get('output-x-value').geometry.numbers.x;maxSupportError=Math.max(maxSupportError,Math.abs(Math.min(...p.map(q=>q[0]))-T(x-2)),Math.abs(Math.max(...p.map(q=>q[0]))-T(x)));if(tag)near((px(tag.position)[0]-350)/80,x-.5);}
 }
 if(t>=33-1e-8){const x=get('output-x-value').geometry.numbers.x,a=A(x);near(get('area-measure').geometry.numbers.w,a);near(get('area-measure').geometry.numbers.a,a);
  if(get('product-area')){const p=pts(get('product-area')).map(px),l=Math.max(0,x-2),r=Math.min(3,x);near(Math.min(...p.map(q=>q[0])),T(l));near(Math.max(...p.map(q=>q[0])),T(r));const area=(Math.max(...p.map(q=>q[0]))-Math.min(...p.map(q=>q[0])))/80;maxAreaError=Math.max(maxAreaError,Math.abs(area-a));const w=pts(get('overlap-width')).map(px);near(w[0][0],T(l));near(w.at(-1)[0],T(r));for(const [id,z] of [['overlap-left-guide',l],['overlap-right-guide',r]]){const q=pts(get(id)).map(px);near(q[0][0],T(z));near(q[1][0],T(z));}}
 }
 if(t>=42-1e-8&&t<44-1e-8){const p=pts(get('output-ordinate'));maxRigidError=Math.max(maxRigidError,Math.abs(Math.hypot(p.at(-1)[0]-p[0][0],p.at(-1)[1]-p[0][1])-40));}
 if(t>=44-1e-8){const x=get('output-x-value').geometry.numbers.x,a=A(x),p=pts(get('output-ordinate')).map(px),d=px(get('output-sample').position);near(p[0][0],O(x));near(p[0][1],590);near(p.at(-1)[0],O(x));near(d[0],O(x));maxOutputError=Math.max(maxOutputError,Math.abs((590-d[1])/80-a),Math.abs(d[1]-p.at(-1)[1]));
  const tr=pts(get('output-trail')).map(px),distance=Math.min(...tr.slice(1).map((q,i)=>segdist(d,tr[i],q)));maxTrailDistance=Math.max(maxTrailDistance,distance);
  if(get('area-to-output')){const feed=pts(get('area-to-output')).map(px),l=Math.max(0,x-2),r=Math.min(3,x);near(feed[0][0],T((l+r)/2));near(feed[0][1],393);maxFeedError=Math.max(maxFeedError,Math.hypot(feed.at(-1)[0]-d[0],feed.at(-1)[1]-d[1]));}
  const rhs=get('output-area-relation'),lhs=get('output-area-lhs');near(lhs.position[0],873.2286-640);near(lhs.position[1],360-321.2482);
  if(t<49.4-1e-8)assert.equal(rhs.geometry.tex,String.raw`\text{area}`);else assert.equal(rhs.geometry.tex,String.raw`\int_{-\infty}^{\infty}f(\tau)h(x-\tau)\,d\tau`);
  assert.ok(!rhs.morph,'No old/new RHS double exposure is allowed');
  //All visible settled RHS operands share lhs baseline; invisible relocation at49.4 is excluded.
  if(rhs.opacity>.01){const lb=360-lhs.position[1]-layoutLatexGeometry(lhs.geometry).baseline*28,rb=360-rhs.position[1]-layoutLatexGeometry(rhs.geometry).baseline*28;near(lb,rb,1e-5);}
 }
 if(t>=69-1e-8){for(const id of ['product-area','overlap-width','overlap-left-guide','overlap-right-guide','area-to-output'])assert.ok(!get(id));near(get('output-x-value').geometry.numbers.x,5);}
 const labels=f.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.01),boxes=labels.map(e=>({e,b:bounds(e)}));
 for(const e of labels)if(e.morph){internalMorphsChecked++;assert.ok(e.morph.progress===0||e.morph.progress===1,'Visible internal TeX interpolation must be explicitly reviewed');}
 for(let j=0;j<boxes.length;j++){const {e,b}=boxes[j];assert.ok(b[0]>-635&&b[2]<635&&b[1]>-267&&b[3]<308,`stage/control violation ${e.id} at${t}`);
  for(let k=j+1;k<boxes.length;k++){const d=boxgap(b,boxes[k].b);if(d<minGlyph.distance)minGlyph={time:t,a:e.id,b:boxes[k].e.id,distance:d};if(d<1)collisions.push({time:t,label:e.id,object:boxes[k].e.id,kind:'label-label'});}
  for(const o of f.elements.filter(e=>e.geometry.points&&e.stroke!=='none'&&e.opacity>.01)){const p=pts(o);for(let k=1;k<p.length;k++){const d=gap(p[k-1],p[k],b)-o.strokeWidth/2;if(d<minStroke.distance)minStroke={time:t,label:e.id,stroke:o.id,distance:d};if(d<2)collisions.push({time:t,label:e.id,object:o.id,kind:'label-stroke',distance:d});}}
 }
 if(witnesses.includes(t))records.push({time:t,x:get('output-x-value')?.geometry.numbers.x,tagTau:get('tag-tau-value')?.geometry.numbers.t,area:get('area-measure')?.geometry.numbers.a,output:get('output-sample')?px(get('output-sample').position):null,rhs:get('output-area-relation')?{tex:get('output-area-relation').geometry.tex,opacity:get('output-area-relation').opacity}:null});
}
const unique=[...new Map(collisions.map(v=>[v.kind+'|'+v.label+'|'+v.object,v])).values()];
const metrics={maxSupportError,maxTagError,maxAreaError,maxOutputError,maxFeedError,maxTrailDistance,maxRigidError};for(const v of Object.values(metrics))assert.ok(v<1e-7);
const report={source_sha256:sha,duration:c.duration,engine:'unchanged actual native animlib compile/evaluate/morphOutline/MathJax layout',framesChecked:checkedFrames,metrics,criticalCompiledText:exact,finalRhs:String.raw`\int_{-\infty}^{\infty}f(\tau)h(x-\tau)\,d\tau`,closestGlyphApproach:minGlyph,closestGlyphStrokeApproach:minStroke,collisions:unique,internalMorphChecks:{visibleInternalMorphSamples:internalMorphsChecked,rhsOldNewOverlap:'No animated TeX morph for RHS; fade out old operand, hidden instantaneous swap, fade in new. Stable lhs/equals remain separate. Both visible operands align to the same native MathJax baseline.',provenance:'Orchestrator supplied cross-scene risk cue before full preflight; no claim of independent defect detection.'},visibleRelations:['f support stays0..3','original h reference and u0.5 tag remain through reflection','same tag is always one quarter of directed kernel top edge from u0 endpoint','reflection sends tagged tau0.5 to−0.5 and reverses endpoint order','translation keeps tau=x−0.5 and kernel support[x−2,x]','current product rectangle is exact support intersection at height1','product width and current area equality agree','initial copied width keeps length40px and becomes true ordinate','sample lies on retained output trace; ordinate endpoint and feed endpoint coincide','whole-real-line integral binds tau, x remains output parameter','zero-role area/feed guides removed at finalzero'],semanticConstructionWindows:[{range:[6,9],meaning:'Copy placement, not a current tau mapping assertion.'},{range:[12,16],meaning:'Reflection about tau0 is an operation under construction; current tagged tau readout is measured.'},{range:[42,44],meaning:'A copied width moves into place; current output sample begins only when settled.'},{range:[49,50],meaning:'RHS notation changes sequentially, no two visible operands; stable lhs/equals remain.'}],witnessStates:records,status:unique.length?'native layout repairs required':'native checks pass; current full source visually uninspected',limits:'Native numerical and occupied-outline checks only. No full-source rendered image or playback inspected yet.'};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['scene-initial',0],['scene-established',.8],['scene-reflected',16],['scene-translated',25],['scene-zero-product',35],['scene-endpoint',76]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,framesChecked:checkedFrames,metrics,minGlyph,minStroke,collisions:unique},null,2));assert.equal(unique.length,0);
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source:'scene.js',source_sha256:sha,duration:76,status:'full source frozen; native PNGs requested; visually uninspected; no full acceptance',setup:[.8,9],hardestInterior:[13,14,15,16,20.5,23,28,35,37.5,43.5,44,49.2,49.7,50,52.5,57,61,66,69],result:[75.999],viewports:[[1280,720],[1530,1039]],closestGlyphApproach:minGlyph,closestGlyphStrokeApproach:minStroke,visibleRelations:report.visibleRelations,request:'Source-bound native PNGs with controls; include reflected/translated tagged point, whole expressions, sequential area→integral notation and exact support/area/output relation. Author must inspect every supplied current-source image before independent full gate.'},null,2));
