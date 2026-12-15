import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),compiled=await compileSource(source);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const xy=(x,y)=>[x-640,360-y];
const bounds=e=>{const ps=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(p=>p.map((v,i)=>e.position[i]+v*e.geometry.fontSize));return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];};
const points=e=>e.geometry.points.map(p=>p.map((v,i)=>v+e.position[i]));
function segmentBox(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j],mn=box[j]-pad,mx=box[j+2]+pad;if(Math.abs(d)<1e-12){if(a[j]<mn||a[j]>mx)return false;}else{let l=(mn-a[j])/d,h=(mx-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);if(lo>hi)return false;}}return true;}
const intended={model:String.raw`A\rightleftharpoons B\quad\text{closed, well-mixed first-order model}`,'reference-name':String.raw`\text{Reference: }8A,\ 4B`,'rate-name':String.raw`\text{mean conversion rates}`,'forward-k':String.raw`A\to B:\quad k_A=0.5\,\mathrm{s}^{-1}`,'reverse-k':String.raw`B\to A:\quad k_B=1\,\mathrm{s}^{-1}`,'forward-total':String.raw`8\times0.5=4\,\mathrm{s}^{-1}`,'reverse-total':String.raw`4\times1=4\,\mathrm{s}^{-1}`,'current-count':String.raw`\text{Current tally: }\animnum{a}A+\animnum{b}B=12`};
const collisions=[],glyphs=[],states=[],max={lengthError:0,positionError:0,joinError:0};let minGlyphGap=Infinity,closest=null,closestStroke=null;
function boxSegmentDistance(a,b,box){if(segmentBox(a,b,box))return 0;const pointBox=p=>Math.hypot(Math.max(box[0]-p[0],0,p[0]-box[2]),Math.max(box[1]-p[1],0,p[1]-box[3])),pointSegment=p=>{const d=b.map((v,i)=>v-a[i]),u=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2)));return Math.hypot(p[0]-a[0]-u*d[0],p[1]-a[1]-u*d[1]);};return Math.min(pointBox(a),pointBox(b),...[[box[0],box[1]],[box[0],box[3]],[box[2],box[1]],[box[2],box[3]]].map(pointSegment));}
for(let n=0;n<=960;n++){
 const t=n/120,frame=evaluateScene(compiled,t),get=id=>frame.elements.find(e=>e.id===id);
 const expectedA=t<5.05?8:t<5.72?7:t<6.53?8:9;
 let A=0,B=0;
 for(let i=0;i<12;i++){
  const p=get('particle-'+i),isA=i<8,j=isA?i:i-8,initial=xy(160+j*(isA?70:140),isA?237:412);
  assert.ok(p);near(p.position[0],initial[0]);near(p.position[1],initial[1]);
  if(p.fill==='#47D7C8')A++;else if(p.fill==='#FFAC66')B++;else assert.fail(`invalid chemical state ${p.fill}`);
  const segment=get('contribution-'+i),ps=points(segment),L=isA?40:80;
  max.lengthError=Math.max(max.lengthError,Math.abs(Math.hypot(ps[1][0]-ps[0][0],ps[1][1]-ps[0][1])-L));
  if(t<=1.3){const own=points(get('owner-'+i));near(own[0][0],p.position[0]);near(own[1][0],(ps[0][0]+ps[1][0])/2);near(own[1][1]-4,ps[0][1]);}
  if(t>=3.2){const wanted=xy(140+j*L,isA?322:497);max.positionError=Math.max(max.positionError,Math.hypot(ps[0][0]-wanted[0],ps[0][1]-wanted[1]));if(j>0){const prev=points(get('contribution-'+(i-1)));max.joinError=Math.max(max.joinError,Math.hypot(ps[0][0]-prev[1][0],ps[0][1]-prev[1][1]));}}
 }
 near(A,expectedA);near(A+B,12);
 const count=get('current-count');near(count.geometry.numbers.a,A);near(count.geometry.numbers.b,B);
 for(const [id,text] of Object.entries(intended)){const e=get(id);if(e)assert.equal(e.geometry.tex,text);}
 const labels=frame.elements.filter(e=>e.opacity>.01&&e.geometry.kind==='latex').map(e=>({e,b:bounds(e)}));
 for(const {e,b} of labels){
  assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex),e.id+' control char');assert.ok(b[0]>-620&&b[2]<620&&b[1]>-270&&b[3]<309,e.id+' stage/control overlap');
  if(n===48||n===600||n===960)glyphs.push({time:t,id:e.id,tex:e.geometry.tex,boundsPixels:[640+b[0],360-b[3],640+b[2],360-b[1]]});
  for(const other of frame.elements.filter(o=>o.opacity>.01&&o.geometry.points)){
   const ps=points(other);for(let k=1;k<ps.length;k++){const gap=boxSegmentDistance(ps[k-1],ps[k],b)-other.strokeWidth/2;if(!closestStroke||gap<closestStroke.gap)closestStroke={time:t,label:e.id,stroke:other.id,gap};if(segmentBox(ps[k-1],ps[k],b,other.strokeWidth/2+2))collisions.push({time:t,label:e.id,object:other.id});}
  }
  for(const p of frame.elements.filter(o=>o.opacity>.01&&o.id.startsWith('particle-'))){const r=p.geometry.radius*p.scale+p.strokeWidth/2,dx=Math.max(b[0]-p.position[0],0,p.position[0]-b[2]),dy=Math.max(b[1]-p.position[1],0,p.position[1]-b[3]);if(Math.hypot(dx,dy)<r+2)collisions.push({time:t,label:e.id,object:p.id});}
 }
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=labels[i].b,b=labels[j].b,dx=Math.max(a[0]-b[2],b[0]-a[2],0),dy=Math.max(a[1]-b[3],b[1]-a[3],0),gap=Math.hypot(dx,dy);if(gap<minGlyphGap){minGlyphGap=gap;closest={time:t,labels:[labels[i].e.id,labels[j].e.id],gap};}if(gap===0)collisions.push({time:t,label:labels[i].e.id,object:labels[j].e.id});}
 if([0,48,156,180,282,384,420,552,606,650,687,760,784,888,960].includes(n))states.push({time:t,current:{A,B,total:A+B,conditionalRates:[.5*A,B]},reference:{A:8,B:4,meanRates:[4,4]},displayedNumbers:count.geometry.numbers});
}
near(compiled.duration,8);near(max.lengthError,0);near(max.positionError,0);near(max.joinError,0);
const unique=[...new Map(collisions.map(c=>[c.label+'|'+c.object,c])).values()];
const report={source_sha256:sha,duration:compiled.duration,status:unique.length?'native clearance defects':'native subject/text/incidence checks passed; visually uninspected',sampleCount:961,engine:'unchanged animlib dist/core.js and native LaTeX geometry',metrics:max,closestGlyphPair:closest,closestGlyphStroke:closestStroke,compiledCriticalText:intended,glyphBounds:glyphs,collisions:unique,witnessStates:states,visibleRelations:['Each source segment midpoint belongs to exactly one particle through its leader at setup.','Every segment retains its length and identity during translation.','Eight40px contributions and four80px contributions meet without gaps at two common endpoints.','Colors and current count update at three separate instantaneous events; reference equations retain explicit8/4 scope.'],limits:'Source/native-state/glyph checks only; no raster or playback inspected. Event timings illustrative and not stochastic samples or measurements.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-setup',.4],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify({sha,duration:compiled.duration,metrics:max,closest,collisions:unique},null,2));
assert.equal(unique.length,0);
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source:'proof.js',source_sha256:sha,duration:8,status:'source frozen; native images requested; visually uninspected',setup:[.4,1.3],hardestInterior:[2.35,3.2,4.6,5.16,5.82,6.64],result:[7.4,8],closestGlyphApproach:closest,closestGlyphStrokeApproach:closestStroke,viewports:[[1280,720],[1530,1039]],request:'Capture source-bound native player PNGs with navigation and seeker. Inspect all action boundaries including reference/current distinction; author will view every supplied PNG before independent proof gate.'},null,2));
