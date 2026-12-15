import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {outline,morphOutline,rotate} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),c=await compileSource(source),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const pts=e=>(e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry)).points.map(p=>{const q=rotate([p[0]*e.scale,p[1]*e.scale,(p[2]??0)*e.scale],e.rotation);return [e.position[0]+q[0],e.position[1]+q[1]];});
const px=p=>[640+p[0],360-p[1]],T=t=>350+80*t,O=x=>810+68*x,A=x=>Math.max(0,Math.min(3,x)-Math.max(0,x-2));
const bounds=e=>{const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];};
const boxgap=(a,b)=>Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
function hit(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j],min=box[j]-pad,max=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<min||a[j]>max)return false;}else{let l=(min-a[j])/d,h=(max-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
function gap(a,b,box){if(hit(a,b,box))return 0;let lo=0,hi=1000;for(let k=0;k<24;k++){let m=(lo+hi)/2;if(hit(a,b,box,m))hi=m;else lo=m;}return hi;}
const expected={
 'f-definition':String.raw`f(\tau)=\begin{cases}1&0\le\tau\le3\\0&\text{otherwise}\end{cases}`,
 'h-definition':String.raw`h(u)=\begin{cases}1&0\le u\le2\\0&\text{otherwise}\end{cases}`,
 'kernel-name':String.raw`h(x-\tau)`,'product-name':String.raw`f(\tau)h(x-\tau)`,
 'area-measure':String.raw`\text{area}=1\times\animnum{w}=\animnum{a}`,
 'output-area-relation':String.raw`y(x)=\int_{-\infty}^{\infty} f(\tau)h(x-\tau)\,d\tau`,
 'output-x-value':String.raw`x=\animnum{x}`,'tau-name':String.raw`\tau`,'output-x':'x','output-name':'y(x)'
};
let maxAreaError=0,maxOutputError=0,maxSupportError=0,maxFeedError=0,maxRigidLengthError=0,minGlyphGap={distance:Infinity},minStrokeGap={distance:Infinity};
const collisions=[],snapshots=[],witness=[.2,.8,1.35,1.525,1.7,2.65,3.6,4.25,5.45,6.3,7.8];
near(c.duration,7.8);assert.equal(evaluateScene(c,0).elements.length,0);
for(let i=24;i<=936;i++){
 const t=i/120,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id),x=get('output-x-value').geometry.numbers.x,a=A(x),l=Math.max(0,x-2),r=Math.min(3,x);
 for(const [id,tex] of Object.entries(expected)){assert.equal(get(id).geometry.tex,tex);assert.ok(!/[\u0000-\u001f]/.test(tex));}
 const fp=pts(get('fixed-input')).map(px),kp=pts(get('moving-kernel')).map(px);
 near(fp[0][0],T(0));near(fp[1][1],170);near(fp[2][0],T(3));
 maxSupportError=Math.max(maxSupportError,Math.abs(kp[0][0]-T(x-2)),Math.abs(kp[2][0]-T(x)));
 near(get('area-measure').geometry.numbers.w,a);near(get('area-measure').geometry.numbers.a,a);
 if(t<6.3-1e-9){
   const ap=pts(get('product-area')).map(px),wp=pts(get('overlap-width')).map(px);
   near(ap[0][0],T(l));near(ap[2][0],T(r));near(ap[0][1],390);near(ap[1][1],310);
   const actual=(ap[2][0]-ap[0][0])*(ap[0][1]-ap[1][1])/6400;
   maxAreaError=Math.max(maxAreaError,Math.abs(actual-a));near(wp[0][0],T(l));near(wp.at(-1)[0],T(r));
   for(const [id,u] of [['overlap-left-guide',l],['overlap-right-guide',r]]){const p=pts(get(id)).map(px);near(p[0][0],T(u));near(p.at(-1)[0],T(u));}
 }
 if(t>=1-1e-9&&t<1.7-1e-9){const p=pts(get('output-ordinate'));maxRigidLengthError=Math.max(maxRigidLengthError,Math.abs(Math.hypot(p.at(-1)[0]-p[0][0],p.at(-1)[1]-p[0][1])-40));}
 if(t>=1.7-1e-9){
   const p=pts(get('output-ordinate')).map(px),d=px(get('output-sample').position);
   near(p[0][0],O(x));near(p[0][1],590);near(p.at(-1)[0],O(x));
   maxOutputError=Math.max(maxOutputError,Math.abs((590-p.at(-1)[1])/80-a));near(d[0],O(x));near(d[1],590-80*a);
   const q=pts(get('output-trail')).map(px).at(-1);near(q[0],d[0]);near(q[1],d[1]);
   if(t<6.3-1e-9){const feed=pts(get('area-to-output')).map(px);near(feed[0][0],T((l+r)/2));near(feed[0][1],393);maxFeedError=Math.max(maxFeedError,Math.hypot(feed.at(-1)[0]-d[0],feed.at(-1)[1]-d[1]));}
 }
 const labels=f.elements.filter(e=>e.geometry.kind==='latex'),boxes=labels.map(e=>({e,b:bounds(e)}));
 for(let j=0;j<boxes.length;j++){
   const {e,b}=boxes[j];assert.ok(b[0]>-635&&b[2]<635&&b[1]>-267&&b[3]<308,`stage/control violation ${e.id}: ${b}`);
   for(let k=j+1;k<boxes.length;k++){const v=boxgap(b,boxes[k].b);if(v<minGlyphGap.distance)minGlyphGap={time:t,a:e.id,b:boxes[k].e.id,distance:v};if(v<1)collisions.push({time:t,label:e.id,object:boxes[k].e.id,kind:'label-label'});}
   for(const o of f.elements.filter(e=>e.geometry.points&&e.stroke!=='none')){
     const ps=pts(o);for(let k=1;k<ps.length;k++){
       const clearance=gap(ps[k-1],ps[k],b)-o.strokeWidth/2;
       if(clearance<minStrokeGap.distance)minStrokeGap={time:t,label:e.id,stroke:o.id,distance:clearance};
       if(clearance<2)collisions.push({time:t,label:e.id,object:o.id,kind:'label-stroke',clearance});
     }
   }
 }
}
for(const t of witness){const f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);snapshots.push({time:t,x:get('output-x-value').geometry.numbers.x,area:get('area-measure').geometry.numbers.a,output:get('output-sample')?px(get('output-sample').position):null});}
for(const v of [maxAreaError,maxOutputError,maxSupportError,maxFeedError,maxRigidLengthError])assert.ok(v<1e-7);
const unique=[...new Map(collisions.map(v=>[v.kind+'|'+v.label+'|'+v.object,v])).values()];
const report={source_sha256:sha,duration:c.duration,engine:'unchanged actual animlib dist compileSource/evaluateScene, morphOutline, layoutLatexGeometry',sampleCount:913,criticalText:expected,metrics:{maxAreaError,maxOutputError,maxSupportError,maxFeedError,maxRigidLengthError},visibleRelations:['fixed f support remains [0,3]','h(x-tau) support is [x-2,x]','product edges meet actual intersection coordinates','unit-height product width equals geometric area','initial copied width rotates rigidly into the same persistent output ordinate','after transfer, ordinate top, output sample and trail endpoint coincide','area connector starts at current product midpoint and ends at current output sample','zero-overlap geometry and role-expired guides/connector are removed'],semantics:{construction:[1,1.7],constructionMeaning:'The moving segment is a copied measured width, not yet an output ordinate. Output sample is created only after exact placement.',settled:'area = 1 × current width = current area, and y(x) equals that area at every plotted sample',argumentMapping:'u=x-tau; fixed tau axis, output x distinct; full lesson must earn reflection using tagged coordinate'},closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,collisions:unique,witness:snapshots,status:unique.length?'native bounds need repair':'native subject checks pass; visually uninspected',limits:'Numerical/native outline bounds do not establish perceived legibility, style or motion quality. Awaiting native source-bound captures.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-established',.8],['proof-endpoint',7.8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,metrics:report.metrics,closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,collisions:unique},null,2));
assert.equal(unique.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:7.8,status:'source frozen; native captures requested; author visually uninspected',setup:[.2,.8],hardestInterior:[1.35,1.525,1.7,2.65,3.6,4.25,5.45,6.3],result:[7.8],closestGlyphApproach:minGlyphGap,closestGlyphStrokeApproach:minStrokeGap,viewports:[[1280,720],[1530,1039]],visibleRelations:report.visibleRelations,request:'Native source-bound PNGs with controls. Author will inspect every provided current-source image and write receipt before independent gate. Do not expand full lesson yet.'},null,2));
