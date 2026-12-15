import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const compiled=await compileSource(source);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function points(e){
  let p=e.geometry.points;
  if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}
  return p.map(v=>[v[0]+e.position[0],v[1]+e.position[1]]);
}
function dAt(t){return t<=2?-.55:t<=3.2?-.55+.55*(t-2)/1.2:t<=4.4?0:t<=6.4?1.8*(t-4.4)/2:1.8;}
let sumError=0,analyticError=0,endpointError=0,maxFixedXError=0,minOrangeLabelWaveClearance=Infinity;
for(let i=0;i<=480;i++){
  const time=i/60,frame=evaluateScene(compiled,time),get=id=>frame.elements.find(e=>e.id===id);
  const a=points(get('component-a')),b=points(get('component-b')),r=points(get('resultant'));
  const d=dAt(time),f=x=>1.5*Math.exp(-((x/1.4)**2));
  for(let j=0;j<a.length;j++){
    sumError=Math.max(sumError,Math.abs(r[j][1]-a[j][1]-b[j][1]));
    analyticError=Math.max(analyticError,Math.abs(a[j][1]-f(a[j][0]-d)),Math.abs(b[j][1]+f(b[j][0]+d)));
  }
  const dot=get('material-dot'),pa=points(get('ordinate-a')),pb=points(get('ordinate-b'));
  const bLabel=get('b-label'),bLead=points(get('b-leader'));
  near(bLabel.position[0],2.25);near(bLabel.position[1],-1.9);
  near(bLead[0][1],(pb[0][1]+pb[1][1])/2);
  // Conservative glyph envelope: 0.6 wide x 0.5 high world units.
  // All three complete moving curves are bounded below by -1.5.
  const labelTop=bLabel.position[1]+.25;
  for(const curve of [a,b,r])for(const p of curve)
    minOrangeLabelWaveClearance=Math.min(minOrangeLabelWaveClearance,p[1]-labelTop-.043/2);
  maxFixedXError=Math.max(maxFixedXError,Math.abs(dot.position[0]-.8),...pa.map(p=>Math.abs(p[0]-.8)),...pb.map(p=>Math.abs(p[0]-.8)));
  const j=68;
  endpointError=Math.max(endpointError,Math.abs(dot.position[1]-r[j][1]));
  if(time>=1.6){near(pa[1][1],pb[0][1]);near(pb[1][1],dot.position[1]);}
  if(time>=3.2 && time<=4.4)for(const p of r)near(p[1],0);
}
near(compiled.duration,8);near(sumError,0);near(endpointError,0);near(maxFixedXError,0);assert.ok(analyticError<.001);assert.ok(minOrangeLabelWaveClearance>.12);
const times=[0,.8,1.2,1.6,2,2.6,3.2,3.8,4.4,4.9,5.4,5.9,6.4,8];
const report={source_sha256:createHash('sha256').update(source).digest('hex'),duration:compiled.duration,engine:'unchanged vendor animlib dist/core.js',modality:'native compilation and evaluateScene only; no visual self-pass',sampleCount:481,tolerance:{sum:1e-8,fixedX:1e-8,endpoint:1e-8,analyticTranslation:.001},measured:{sumError,analyticError,endpointError,maxFixedXError,minOrangeLabelWaveClearanceWorld:minOrangeLabelWaveClearance,minOrangeLabelWaveClearancePx:minOrangeLabelWaveClearance*90},labelEnvelope:{center:[2.25,-1.9],width:.6,height:.5,scope:'conservative occupied glyph envelope versus all three entire moving curves; pending live glyph inspection'},criticalIntervals:[[.8,1.6],[2,3.2],[3.2,4.4],[4.4,6.4]],inspectedNativeTimes:times,tracks:compiled.tracks.length};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:report.source_sha256,time:t,frame:evaluateScene(compiled,t)},null,2));
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({source_sha256:report.source_sha256,source:'proof.js',duration:8,criticalIntervals:report.criticalIntervals,reviewStatus:'pending independent live gate',viewport:[1280,720],controls:{nav:[0,44],transport:[640,720]},checks:['head-to-tail copy','same fixed material x through overlap','white line flat at exact cancellation','readable component labels at close approaches','departing packets retain signs and travel direction']},null,2));
console.log(JSON.stringify(report,null,2));
