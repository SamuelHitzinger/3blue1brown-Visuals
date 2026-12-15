import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8');
const compiled=await compileSource(source);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function points(e){
  let p=e.geometry.points;
  if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}
  return p.map(v=>[v[0]+e.position[0],v[1]+e.position[1]]);
}
function dAt(t){return t<=6?-2.6:t<=14?-2.6+2.05*(t-6)/8:t<=33?-.55:t<=43?-.55+.55*(t-33)/10:t<=49?0:t<=61?1.8*(t-49)/12:1.8;}
let sumError=0,analyticError=0,endpointError=0,maxFixedXError=0,replicaEndpointError=0,minOrangeLabelWaveClearance=Infinity;
const inspectedTimes=[0,2,3,6,10,14,15,17,18,19,20,21,22,25,26,27,28,29,30,33,38,43,44,49,54,58,61,68];
const denseTimes=Array.from({length:2041},(_,i)=>i/30);
for(const time of denseTimes){
  const frame=evaluateScene(compiled,time),get=id=>frame.elements.find(e=>e.id===id);
  const frozenTime=get('physical-time-hold');
  assert.equal(frozenTime.geometry.tex,String.raw`\text{physical time frozen}`);
  assert.ok(!/[\u0000-\u001f]/.test(frozenTime.geometry.tex),'TeX payload contains control characters');
  near(frozenTime.position[0],3.25);near(frozenTime.position[1],2.68);
  const frozen=(time<6)||(time>=14&&time<33)||(time>=43&&time<49)||(time>=61);
  near(frozenTime.opacity,frozen?.7:0);
  const a=points(get('component-a')),b=points(get('component-b')),r=points(get('resultant'));
  const d=dAt(time),f=x=>1.5*Math.exp(-((x/1.4)**2));
  for(let j=0;j<a.length;j++){
    sumError=Math.max(sumError,Math.abs(r[j][1]-a[j][1]-b[j][1]));
    analyticError=Math.max(analyticError,Math.abs(a[j][1]-f(a[j][0]-d)),Math.abs(b[j][1]+f(b[j][0]+d)));
  }
  const dot=get('material-dot');
  maxFixedXError=Math.max(maxFixedXError,Math.abs(dot.position[0]-.8));
  endpointError=Math.max(endpointError,Math.abs(dot.position[1]-r[34][1]));
  if(time>=14){
    const pa=points(get('ordinate-a')),pb=points(get('ordinate-b')),bLabel=get('b-label'),bLead=points(get('b-leader'));
    maxFixedXError=Math.max(maxFixedXError,...pa.map(p=>Math.abs(p[0]-.8)),...pb.map(p=>Math.abs(p[0]-.8)));
    near(bLabel.position[0],2.25);near(bLabel.position[1],-1.9);
    near(bLead[0][1],(pb[0][1]+pb[1][1])/2);
    for(const curve of [a,b,r])for(const p of curve)minOrangeLabelWaveClearance=Math.min(minOrangeLabelWaveClearance,p[1]-(-1.9+.25)-.043/2);
    if(time>=20){near(pa[1][1],pb[0][1]);near(pb[1][1],dot.position[1]);}
  }
  if(time>=25){
    for(const [i,x] of [-1.8,-.8,1.8].entries()){
      const p=points(get('sample-a-'+i)),q=points(get('sample-b-'+i)),dot=get('sample-dot-'+i);
      for(const v of [...p,...q])near(v[0],x);
      near(dot.position[0],x);
      const idx=Math.round((x+6)/.2);
      replicaEndpointError=Math.max(replicaEndpointError,Math.abs(dot.position[1]-r[idx][1]));
      if(time>=28){near(p[1][1],q[0][1]);near(q[1][1],dot.position[1]);}
    }
  }
  if(time>=43 && time<=49)for(const p of r)near(p[1],0);
}
near(compiled.duration,68);near(sumError,0);near(endpointError,0);near(maxFixedXError,0);near(replicaEndpointError,0);assert.ok(analyticError<.005);assert.ok(minOrangeLabelWaveClearance>.12);
// All sampled states reconstruct without dependence on seeking order.
for(const time of [68,19,54,0,43,28,14,61])assert.deepEqual(evaluateScene(compiled,time),evaluateScene(compiled,time));
const hash=createHash('sha256').update(source).digest('hex');
const beforeSource=await fs.readFile(new URL('candidates/scene-b408ba3260fb.js',dir),'utf8');
const before=await compileSource(beforeSource);
for(const time of inspectedTimes){
  const oldFrame=evaluateScene(before,time),newFrame=evaluateScene(compiled,time);
  newFrame.elements=newFrame.elements.filter(e=>e.id!=='physical-time-hold');
  assert.deepEqual(newFrame,oldFrame,'Correction changed existing geometry/timing at '+time);
}
const freezeAnnotation={text:'physical time frozen',compiledTex:String.raw`\text{physical time frozen}`,visibleIntervals:[[0,6],[14,33],[43,49],[61,68]],hiddenDuringPropagation:[[6,14],[33,43],[49,61]],conservativePixelBounds:{left:779.5,right:1085.5,top:102.6,bottom:135},check:'exact compiled TeX and no control characters verified at all 2041 samples; visibility matches frozen physical parameter',preservedExistingFrames:{baseline:'b408ba3260fba768046e3523ec5d45792efdba2c6826741db5f053512220a430',sampleCount:inspectedTimes.length,method:'Deep equality of native evaluated frames excluding only the new annotation'}};
const report={source_sha256:hash,duration:compiled.duration,engine:'unchanged vendor animlib dist/core.js; default compile budget',modality:'native compilation and evaluateScene; no visual self-pass',sampleCount:denseTimes.length,freezeAnnotation,tolerance:{sum:1e-8,fixedX:1e-8,endpoint:1e-8,analyticTranslation:.005},measured:{sumError,analyticError,endpointError,maxFixedXError,replicaEndpointError,minOrangeLabelWaveClearanceWorld:minOrangeLabelWaveClearance,minOrangeLabelWaveClearancePx:minOrangeLabelWaveClearance*90},sampling:{spatialStep:.2,temporalKeyframeStep:.5,nativeInterpolation:'linear between analytically computed keyframes; resultant interpolation preserves exact sum'},inspectedNativeTimes:inspectedTimes,tracks:compiled.tracks.length,claims:['fixed material x throughout','all 61 resultant coordinates equal component sum','all four pointwise chain endpoints lie on resultant after addition','exact cancellation at d=0','opposite-sign Gaussian packets preserve identity and translation direction','no energy or velocity claim','physical-time freezes visibly qualified']};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['scene-initial',0],['scene-endpoint',68]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:hash,time:t,frame:evaluateScene(compiled,t)},null,2));
const criticalIntervals=[[2,3],[6,14],[14,20],[25,30],[33,43],[43,49],[49,61],[61,68]];
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source_sha256:hash,source:'scene.js',duration:68,criticalIntervals,freezeAnnotation,reviewStatus:'pending independent live gate',viewport:[1280,720],controls:{nav:[0,44],transport:[640,720]},inheritedProof:'d73ab8698bce9724a3748347aa0514f8b8e926595c788464f2da5393f34c40b7',checks:['physical time frozen qualifier appears at0–6,14–33,43–49,61–68 and clears during propagation','single medium and fixed material point before approach','readability of assumptions with initial packet direction','retained original plus head-to-tail copy at18–20','same operation on three more x values at25–30','all endpoints trace one white resultant','cancellation hold with opposite contributions retained','departing sign and direction continuity','orange reserved glyph envelope and moving leader; no new replica/label collisions','normal-speed motion plus reverse/forward seeking and settled endpoint']},null,2));
console.log(JSON.stringify(report,null,2));
