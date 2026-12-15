import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const sha=createHash('sha256').update(source).digest('hex'),compiled=await compileSource(source);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const domainCode=source.match(/const all=[\s\S]*?const middle=[^;]*;/)[0];
const model=JSON.parse(vm.runInNewContext(domainCode+'JSON.stringify({all,middle})'));
const oracle=[];for(const a of [0,1])for(const b of [0,1])for(const c of [0,1])for(const d of [0,1])oracle.push([a,b,c,d].join(''));
assert.deepEqual(model.all.map(a=>a.bits.join('')),oracle);
const counts=Array.from({length:5},(_,k)=>model.all.filter(a=>a.bits.reduce((v,b)=>v+b,0)===k).length);
assert.deepEqual(counts,[1,4,6,4,1]);assert.equal(new Set(oracle).size,16);
const stems=model.middle.map(a=>'assignment-'+a.bits.join(''));
assert.equal(new Set(stems).size,6);
const palette=['#47D7C8','#FFAC66','#7EA8FF','#C7A0FF'];
const intended={'enumeration-label':String.raw`\text{classifying assignments}`,'same-class-label':String.raw`\text{same macrostate}`,'class-counts':String.raw`n_L=2,\quad n_R=2`,'source-left':'L','source-right':'R','class-left':'L','class-right':'R','multiplicity':String.raw`\Omega(n_L=2)=6`};
for(const stem of stems)for(let i=0;i<4;i++)intended[stem+'-'+i+'-identity']='ABCD'[i];
const position=e=>[e.position[0]+1280*e.viewportOffset[0],e.position[1]+720*e.viewportOffset[1]];
const glyphCache=new Map();
function bounds(e){
 let points=glyphCache.get(e.geometry.tex+'|'+e.geometry.fontSize);
 if(!points){points=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(p=>p.map(v=>v*e.geometry.fontSize));glyphCache.set(e.geometry.tex+'|'+e.geometry.fontSize,points);}
 const p=position(e);return [p[0]+Math.min(...points.map(p=>p[0])),p[1]+Math.min(...points.map(p=>p[1])),p[0]+Math.max(...points.map(p=>p[0])),p[1]+Math.max(...points.map(p=>p[1]))];
}
function edges(e){
 const p=position(e),g=e.geometry;
 if(g.points)return g.points.slice(1).map((b,j)=>[g.points[j].map((v,k)=>v+p[k]),b.map((v,k)=>v+p[k])]);
 if(g.kind==='rectangle'){const x=p[0],y=p[1],w=g.width/2,h=g.height/2;return [[[x-w,y-h],[x+w,y-h]],[[x+w,y-h],[x+w,y+h]],[[x+w,y+h],[x-w,y+h]],[[x-w,y+h],[x-w,y-h]]];}
 return [];
}
function segmentDistance(a,b,p){const dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy);}
function segmentBoxDistance(a,b,q){
 let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<q[j]||a[j]>q[j+2]){lo=1;hi=0;break;}}else{let l=(q[j]-a[j])/d,h=(q[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);}}
 if(lo<=hi)return 0;
 const corners=[[q[0],q[1]],[q[0],q[3]],[q[2],q[1]],[q[2],q[3]]];
 const pd=p=>Math.hypot(Math.max(q[0]-p[0],0,p[0]-q[2]),Math.max(q[1]-p[1],0,p[1]-q[3]));
 return Math.min(pd(a),pd(b),...corners.map(p=>segmentDistance(a,b,p)));
}
function circleBoxClearance(e,b){const p=position(e),r=e.geometry.radius;const far=Math.max(...[[b[0],b[1]],[b[0],b[3]],[b[2],b[1]],[b[2],b[3]]].map(q=>Math.hypot(q[0]-p[0],q[1]-p[1]))),close=Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));return far<r?r-far-e.strokeWidth/2:close-r-e.strokeWidth/2;}
let closest={pixels:Infinity},minStageMargin=Infinity;const arrivals=[],snapshots=[];
for(let f=0;f<=960;f++){
 const t=f/120,frame=evaluateScene(compiled,t),get=id=>frame.elements.find(e=>e.id===id),visible=frame.elements.filter(e=>e.opacity>0.001);
 if(t===0)assert.equal(visible.length,0);
 if(t>=.4){
  const drawn=[];
  for(let j=0;j<6;j++){
   const stem=stems[j],box=get(stem+'-compartments'),p=position(box),divider=get(stem+'-divider');
   near(divider.viewportOffset[0],box.viewportOffset[0]);near(divider.geometry.points[0][0]+1280*divider.viewportOffset[0],p[0]);
   const bits=[];
   for(let i=0;i<4;i++){
    const dot=get(stem+'-'+i+'-particle'),label=get(stem+'-'+i+'-identity');
    assert.equal(dot.stroke,palette[i]);assert.equal(label.fill,palette[i]);near(position(dot)[0],position(label)[0]);near(position(dot)[1],position(label)[1]);
    near(dot.viewportOffset[0],box.viewportOffset[0]);near(position(dot)[1],p[1]);
    bits.push(position(dot)[0]<p[0]?1:0);
    assert.ok(Math.abs(position(dot)[0]-p[0])+dot.geometry.radius<200);
   }
   assert.deepEqual(bits,model.middle[j].bits);assert.equal(bits.reduce((a,b)=>a+b,0),2);drawn.push(bits.join(''));
  }
  assert.equal(new Set(drawn).size,6);
  const done=stems.filter(stem=>Math.abs(position(get(stem+'-compartments'))[0]-260)<1e-8).length;
  const spine=frame.elements.filter(e=>e.id.startsWith('class-bracket-spine-'));
  assert.ok(spine.length<=1,'obsolete bracket retained');
  const bracketCount=spine.length?Number(spine[0].id.split('-').at(-1))+1:0;
  if(bracketCount!==done){assert.equal(done,bracketCount+1);near(t,1.85+.8*bracketCount);}
  if(bracketCount){const pts=edges(spine[0])[0];near(pts[0][1],360-186);near(pts[1][1],360-(215+65*(bracketCount-1)+29));}
 }
 for(const e of visible.filter(e=>e.geometry.kind==='latex')){
  assert.equal(e.geometry.tex,intended[e.id]);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));const b=bounds(e);
  const margin=Math.min(b[0]+640,640-b[2],316-b[3],b[1]+280);minStageMargin=Math.min(minStageMargin,margin);assert.ok(margin>0,`stage/controls: ${e.id}`);
  for(const stroke of visible.filter(e=>e.stroke!=='none')){
   const distance=stroke.geometry.kind==='circle'?circleBoxClearance(stroke,b):Math.min(Infinity,...edges(stroke).map(([a,c])=>segmentBoxDistance(a,c,b)-stroke.strokeWidth/2));
   if(distance<closest.pixels)closest={pixels:distance,time:t,label:e.id,stroke:stroke.id};
   assert.ok(distance>0,`glyph/stroke overlap ${t}: ${e.id} / ${stroke.id} ${distance}`);
  }
 }
 const labels=visible.filter(e=>e.geometry.kind==='latex');
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){const p=bounds(labels[a]),q=bounds(labels[b]);assert.ok(p[2]<q[0]||q[2]<p[0]||p[3]<q[1]||q[3]<p[1],`glyph overlap at ${t}`);}
}
for(let j=0;j<6;j++){const time=1.85+.8*j,frame=evaluateScene(compiled,time+1e-7);arrivals.push({time,assignment:model.middle[j].bits.join(''),classMembers:frame.elements.filter(e=>e.id.endsWith('-compartments')&&Math.abs(position(e)[0]-260)<1e-8).length});assert.equal(arrivals.at(-1).classMembers,j+1);}
near(compiled.duration,8);
const witnesses=[0,.4,1.525,2.325,3.925,5.525,6,8];
for(const time of witnesses){const frame=evaluateScene(compiled,time);snapshots.push({time,assignments:frame.elements.filter(e=>e.id.endsWith('-compartments')).map(e=>({id:e.id,centerPixels:[640+position(e)[0],360-position(e)[1]]}))});}
const report={source_sha256:sha,status:'native subject and bounds checks passed; visually uninspected',duration:compiled.duration,sampleCount:961,engine:'unchanged dist/core.js compileSource/evaluateScene and native latex layout',domainEnumeration:{method:'execute exact source all/middle declarations separately, compare with independent Cartesian-product oracle; proof runtime checks all six drawn assignments',all:model.all,binomialCounts:counts,equiprobableModelProbabilities:counts.map(n=>n/16)},drawnAssignmentIds:stems,arrivals,exactCompiledText:intended,closestGlyphStroke:closest,minStageMargin,snapshots,visibleRelationChecks:['each identity glyph remains centered inside its own color circle','each assignment has exactly two whole identity circles on each side of its own moving divider','assignment bit identity persists through rigid transfer','one common bracket spans exactly the arrived prefix; superseded brackets are removed','six distinct rows each present once; earned multiplicity appears only after all six arrive'],limits:'No native image or playback inspected. CPU compiled geometry and subject checks do not certify rendered readability or style. Full 16-state enumeration is source-domain checked, while only the six-member proof class is native-visible.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(compiled,t)},null,2));
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:compiled.duration,status:'source frozen; native images requested; author inspection pending',setup:[0,.4],hardestInterior:[1.525,2.325,3.925,5.525],result:[6,8],closestGlyphStroke:closest,viewports:[[1280,720],[1530,1039]],selectedVisibleRelations:report.visibleRelationChecks,request:'Capture native source-bound stage with navigation and seeker, then return images to author for actual inspection. Browser infrastructure unavailable at author dispatch. Do not count this as visually reviewed.'},null,2));
console.log(JSON.stringify({source_sha256:sha,duration:compiled.duration,counts,closest,minStageMargin,status:report.status},null,2));
