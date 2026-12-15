import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8');
const c=await compileSource(source,{}, {executionLimitMs:20000}),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const points=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>[e.position[0]+e.scale*v[0],e.position[1]+e.scale*v[1]]);};
const bounds=e=>{const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[e.position[0]+v[0]*e.geometry.fontSize,e.position[1]+v[1]*e.geometry.fontSize]);return [Math.min(...ps.map(v=>v[0])),Math.min(...ps.map(v=>v[1])),Math.max(...ps.map(v=>v[0])),Math.max(...ps.map(v=>v[1]))];};
function segmentBox(a,b,bb,pad=0){const box=[bb[0]-pad,bb[1]-pad,bb[2]+pad,bb[3]+pad];let lo=0,hi=1;for(let j=0;j<2;j++){let d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<box[j]||a[j]>box[j+2])return false;}else{let l=(box[j]-a[j])/d,h=(box[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
function ptSeg(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.min(1,Math.max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function distBox(a,b,bb){if(segmentBox(a,b,bb))return 0;const vs=[[bb[0],bb[1]],[bb[2],bb[1]],[bb[2],bb[3]],[bb[0],bb[3]]];return Math.min(...vs.map(p=>ptSeg(p,a,b)),...[a,b].map(p=>Math.hypot(Math.max(bb[0]-p[0],0,p[0]-bb[2]),Math.max(bb[1]-p[1],0,p[1]-bb[3]))));}
const intended={score:String.raw`f(x,y)=y-\frac12-\frac12a`,'activation-formula':String.raw`a=\max(0,x)`,'boundary-equation':String.raw`f=0:\quad y=\frac12+\frac12a`,'halve-operation':String.raw`\times\frac12`,'baseline-label':String.raw`\frac12`,'evaluated-score':String.raw`f=\animnum{y}-0.5-\frac12\cdot\animnum{a}=\animnum{f}`,'linear-y-label':String.raw`\text{linear }y`,'signed-score-name':String.raw`\text{signed vertical difference}`};
const errors={activation:0,weighted:0,scoreAtBoundary:0,transferLength:0,signedScore:0,rawY:0,linearYChange:0},collisionMap=new Map(),closest=new Map(),coVisible=[],sampled=[];
const sampleTimes=[0,4,6,8,12,16,17,19.25,20.75,22.5,28.5,31,36,39.6,41.7,43.2,46.2,47.7,49.2,52.6,56,58,58.5,61.5,63,64.5,67.9,71.3,75],signedSamples=[];
let checked=0,visibleInitial=0;
// Oracle: determine the positive branch by comparison, then solve the original
// score for its unique y-root. Neither the counters nor source constants are
// treated as an expected-value table. Decode selected x from feature geometry.
for(let i=0;i<=4500;i++){
 const t=i/60,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id),vis=f.elements.filter(e=>e.opacity>.01);
 if(i===0)visibleInitial=vis.length;
 const x=(get('selected-input').position[0]-1.5)/1.7,a=x>0?x:0,root=(1+a)/2;
 const ap=points(get('activation-original')),actualA=(ap[1][1]-ap[0][1])/1.3;
 errors.activation=Math.max(errors.activation,Math.abs(actualA-a));near(get('selected-x-value').geometry.numbers.x,x);
 for(const [id,tex]of Object.entries(intended)){const e=get(id);if(e){assert.equal(e.geometry.tex,tex);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));}}
 if(t>=19.5&&t<=22){const p=points(get('weighted-copy'));errors.transferLength=Math.max(errors.transferLength,Math.abs(Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])/1.3-1));}
 if(t>=23){const p=points(get('weighted-copy')),point=get('boundary-point').position;near((p[0][0]-1.5)/1.7,x);near((p[0][1]+1.8)/1.3,.5);errors.weighted=Math.max(errors.weighted,Math.abs((p[1][1]-p[0][1])/1.3-a/2));near(p[1][0],point[0]);near(p[1][1],point[1]);errors.scoreAtBoundary=Math.max(errors.scoreAtBoundary,Math.abs((point[1]+1.8)/1.3-.5-a/2));}
 if(t>=1&&t<=10){const p=get('boundary-point').position;near((p[1]+1.8)/1.3,root);near((p[0]-1.5)/1.7,x);}
 if(t>=8){const p=points(get('horizontal-piece'));near((p[0][0]-1.5)/1.7,-2);near((p[1][0]-1.5)/1.7,0);for(const q of p)near((q[1]+1.8)/1.3,.5);}
 if(t>=31){const p=points(get('sloped-piece'));near((p[0][0]-1.5)/1.7,2);near((p[1][0]-1.5)/1.7,0);for(const q of p){const xx=(q[0]-1.5)/1.7,yy=(q[1]+1.8)/1.3;near(yy,(1+xx)/2);}}
 if(get('test-point')?.opacity>.01){
   const tp=get('test-point').position,tx=(tp[0]-1.5)/1.7,y=(tp[1]+1.8)/1.3,ta=tx>0?tx:0,expected=y-.5-ta/2,p=points(get('signed-residual')),n=get('evaluated-score').geometry.numbers;
   near(tx,x);near(n.y,y);near(n.a,ta);errors.signedScore=Math.max(errors.signedScore,Math.abs(n.f-expected));
   near((p[0][0]-1.5)/1.7,tx);near((p[0][1]+1.8)/1.3,(1+ta)/2);near(p[1][0],tp[0]);near(p[1][1],tp[1]);near((p[1][1]-p[0][1])/1.3,expected);
   if(get('test-y-ordinate').opacity>.01){const yp=points(get('test-y-ordinate'));near(yp[0][1],-1.8);errors.rawY=Math.max(errors.rawY,Math.abs((yp[1][1]-yp[0][1])/1.3-y));near(yp[1][1],tp[1]);near(get('test-y-value').geometry.numbers.y,y);near(tx,2);near(ta,2);errors.linearYChange=Math.max(errors.linearYChange,Math.abs((expected-0)-(y-1.5)));}
   if(sampleTimes.some(v=>Math.abs(v-t)<1e-8))signedSamples.push({time:t,x:tx,y,activation:ta,expectedScore:expected,displayedScore:n.f,residualEndpoints:p,rawYVisible:get('test-y-ordinate').opacity>.01});
 }
 const labels=vis.filter(e=>e.geometry.kind==='latex'),strokes=vis.filter(e=>e.geometry.points&&!e.id.startsWith('grid-'));
 for(const e of labels){const box=bounds(e);assert.ok(box[0]>-7.11&&box[2]<7.11&&box[1]>-3.1&&box[3]<3.5,`control overlap ${e.id} ${box}`);for(const o of strokes){const ps=points(o);let d=Infinity;for(let j=1;j<ps.length;j++)d=Math.min(d,distBox(ps[j-1],ps[j],box)-o.strokeWidth/2);const key=e.id+'|'+o.id;if(!closest.has(key)||d<closest.get(key).clearance)closest.set(key,{label:e.id,stroke:o.id,time:t,clearance:d,pixels:d*90});if(d<.001)collisionMap.set(key,{label:e.id,stroke:o.id,time:t,clearance:d});}}
 for(let j=0;j<labels.length;j++)for(let k=j+1;k<labels.length;k++){const a=bounds(labels[j]),b=bounds(labels[k]);if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])collisionMap.set(labels[j].id+'|'+labels[k].id,{labels:[labels[j].id,labels[k].id],time:t});}
 if(sampleTimes.some(v=>Math.abs(v-t)<1e-8))sampled.push({time:t,input:x,activation:actualA,boundaryExpected:root,visibleLabels:labels.map(e=>({id:e.id,tex:e.geometry.tex,bounds:bounds(e)}))});
 if((t>=22&&t<=23)||(t>=52.2&&t<=53.1)||(t>=57.5&&t<=58.5)||(t>=67.5&&t<=68.4))coVisible.push({time:t,oldOperationOpacity:get('halve-operation')?.opacity,newBoundaryOpacity:get('boundary-equation')?.opacity,retainedActivationOpacity:get('activation-formula').opacity,testPointOpacity:get('test-point')?.opacity,evaluationOpacity:get('evaluated-score')?.opacity});
 checked++;
}
near(c.duration,75);assert.equal(visibleInitial,0);for(const e of Object.values(errors))assert.ok(e<1e-7);for(const [x,y,d]of [[-1,.8,.3],[-1,.2,-.3],[2,1.8,.3],[2,1.2,-.3]])near(y-.5-(x>0?x:0)/2,d);
const report={source_sha256:sha,duration:c.duration,sampleCount:checked,derivation:'From decoded selected x: a = x when x>0, else0. Solve0=y−1/2−a/2: y=(1+a)/2. Decode test(x,y), substitute in original score, and compare residual arrow endpoints and complete displayed expression. At fixedx2, independently check deltaf=deltay and retainedactivation2.',errors,initialVisible:visibleInitial,criticalCompiledText:intended,collisions:[...collisionMap.values()],closestApproaches:[...closest.values()].sort((a,b)=>a.clearance-b.clearance).slice(0,20),coVisibleOperationTransition:coVisible,signedSamples,samples:sampled,limits:'Native compiled state and native glyph outline bounds, not rendered-image or playback acceptance. No formula morph layers; numeric slots count in place. Author image inspection pending centralized capture.'};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t]of [['scene-initial',0],['scene-endpoint',c.duration]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
console.log(JSON.stringify({sha,duration:c.duration,errors,collisions:report.collisions,closest:report.closestApproaches.slice(0,5)},null,2));
assert.equal(report.collisions.length,0);
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source:'scene.js',source_sha256:sha,duration:c.duration,status:'source frozen; native relations verified; awaiting current-source rendered images and author inspection',setup:[0,4],hardestInterior:[6,12,17,20.75,22.5,28.5,41.7,47.7,63],transitions:[31,39.6,52.6,58,67.9],signedResults:[43.2,49.2,58.5,64.5],result:[36,71.3,75],viewports:[[1280,720],[1530,1039]],closestApproaches:report.closestApproaches.slice(0,8),coVisibleOwnership:'Halving label exits by19.5 before boundary equation22–23. Score and retained a definition remain complete. Test point/residual/numerical expression enter and exit together. Rawy/linear-y annotation shown only in positive-x experiment; fully exited before x relocation. No formula glyph morphs.',visibleRelations:['negative input zeroactivation and horizontal baseline','retained activation halves as copy and transfers unchanged','baseline attachment at same selectedx','weighted ordinate earns slope and continuous hinge','fixedx2 branch retainsa2 while rawy changes linearly and signed residual evaluates original score','negativebranch a0 yields signed tests aboutbaseline.5'],controls:'navigation y0–44, transport y640–720; all explanation inside; canonical stage uniformly fit to tall host',request:'Central native JPEG images and exact source/time receipts with controls visible. Prioritize all four signed holds, zero-score crossing47.7 and negative-test crossing63, transfer interior and canonical/tall endpoints. Author personally views every supplied full-scene image before independent gate.'},null,2));
