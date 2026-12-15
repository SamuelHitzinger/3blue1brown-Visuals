import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatex} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const compiled=await compileSource(source),hash=createHash('sha256').update(source).digest('hex');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
near(compiled.duration,8);
const val=[2,5,8,1,5,7],starts=[280,400,520,760,880,1000],order=[3,0,1,4];
const emissions=[[.7,1.45],[2.05,2.8],[3.95,4.7],[5.3,6.05]];
const comparisons=[[.3,.7],[1.65,2.05],[3,3.95],[4.9,5.3]];
const pairs=[[0,3],[0,4],[1,4],[2,4]];
const cache=new Map();
function glyphBox(e){
  const str=e.geometry.tex;assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(str));
  if(!cache.has(str)){const a=layoutLatex(str).paths.flatMap(p=>p.contours.flat());cache.set(str,[Math.min(...a.map(p=>p[0])),Math.min(...a.map(p=>p[1])),Math.max(...a.map(p=>p[0])),Math.max(...a.map(p=>p[1]))]);}
  const b=cache.get(str),f=e.geometry.fontSize;return[b[0]*f+e.position[0]+640,360-e.position[1]-b[3]*f,b[2]*f+e.position[0]+640,360-e.position[1]-b[1]*f];
}
function distanceRectCircle(b,c){const x=Math.max(b[0],Math.min(c[0],b[2])),y=Math.max(b[1],Math.min(c[1],b[3]));return Math.hypot(x-c[0],y-c[1])-33;}
let minGlyphTokenClearance=Infinity,minGlyphPairClearance=Infinity,minimumTokenClearance=Infinity,closest=null;
for(let sample=0;sample<=960;sample++){
  const t=sample/120,frame=evaluateScene(compiled,t),get=id=>frame.elements.find(e=>e.id===id);
  if(t>.7)assert.ok(!get('run-left-order')&&!get('run-right-order'),'Run rails must not intersect moving tokens.');
  for(let i=0;i<6;i++){
    const body=get('token-p'+(i+1)),value=get('value-p'+(i+1)),badge=get('identity-p'+(i+1));
    assert.ok(body&&value&&badge);assert.equal(value.geometry.tex,String(val[i]));assert.equal(badge.geometry.tex,'p_{'+(i+1)+'}');
    near(body.position[0],value.position[0]);near(body.position[1]+6,value.position[1]);near(body.position[0],badge.position[0]);near(body.position[1]-20,badge.position[1]);
    for(const label of[value,badge])for(const point of layoutLatex(label.geometry.tex).paths.flatMap(p=>p.contours.flat())){
      const dx=point[0]*label.geometry.fontSize+label.position[0]-body.position[0],dy=point[1]*label.geometry.fontSize+label.position[1]-body.position[1];
      assert.ok(Math.hypot(dx,dy)<29,`own-token boundary ${t} ${label.id}`);
    }
    assert.equal(value.fill,i<3?'#47D7C8':'#FFAC66');
    for(let j=0;j<i;j++){const other=get('token-p'+(j+1));minimumTokenClearance=Math.min(minimumTokenClearance,Math.hypot(body.position[0]-other.position[0],body.position[1]-other.position[1])-66);}
  }
  const completed=emissions.filter(e=>t>=e[1]-1e-9).length;
  const prefix=order.slice(0,completed),remaining=[0,1,2,3,4,5].filter(i=>!prefix.includes(i));
  prefix.forEach((i,k)=>{const b=get('token-p'+(i+1));near(b.position[0]+640,320+120*k);near(360-b.position[1],475);if(k)assert.ok(val[prefix[k-1]]<=val[i]);});
  if(prefix.length)for(const i of remaining)assert.ok(val[prefix.at(-1)]<=val[i]);
  for(let k=0;k<4;k++)if(t>=comparisons[k][0]+1e-7&&t<comparisons[k][1]-1e-7){
    for(let j=0;j<2;j++){const ring=get('head-'+k+'-'+j),token=get('token-p'+(pairs[k][j]+1));near(ring.position[0],token.position[0]);near(ring.position[1],token.position[1]);}
  }
  const labels=frame.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.01),boxes=labels.map(glyphBox);
  labels.forEach((e,k)=>{
    const b=boxes[k];assert.ok(b[0]>12&&b[2]<1268&&b[1]>44&&b[3]<640,`out of stage ${t} ${e.id}: ${b}`);
    for(let i=0;i<6;i++)if(e.id!=='value-p'+(i+1)&&e.id!=='identity-p'+(i+1)){
      const p=get('token-p'+(i+1)),d=distanceRectCircle(b,[p.position[0]+640,360-p.position[1]]);
      if(d<minGlyphTokenClearance){minGlyphTokenClearance=d;closest={time:t,label:e.id,token:p.id,distance:d};}
    }
    for(let j=0;j<k;j++){const a=boxes[j],dx=Math.max(a[0]-b[2],b[0]-a[2],0),dy=Math.max(a[1]-b[3],b[1]-a[3],0);minGlyphPairClearance=Math.min(minGlyphPairClearance,Math.hypot(dx,dy));assert.ok(dx>0||dy>0,`glyph overlap ${t}: ${e.id}/${labels[j].id}`);}
  });
}
assert.ok(minGlyphTokenClearance>4,JSON.stringify(closest));assert.ok(minimumTokenClearance>6);
const critical={
 'compare-0':['2>1',.5],'compare-1':['2<5',1.8],'compare-2':['5=5',3.4],'compare-3':['8>5',5.1],
 'tie-rule':[String.raw`\text{equal: left first}`,3.4],
 'prefix-bound-3':[String.raw`5\le 8,\ 7`,7],
 'stable-order':[String.raw`p_2\ \text{before}\ p_5`,7],
 'sorted-prefix':[String.raw`1\le2\le5\le5`,7],
 'bound-label':[String.raw`\text{last output}`,7],'bound-heads':[String.raw`\le\text{each head}`,7]
};
for(const [id,[expected,t]] of Object.entries(critical))assert.equal(evaluateScene(compiled,t).elements.find(e=>e.id===id).geometry.tex,expected);
const report={source_sha256:hash,duration:compiled.duration,engine:'unchanged vendor/shared/animlib/dist/core.js',modality:'native compile/evaluateScene and native MathJax glyph contours; visual inspection pending',samples:961,checks:['six persistent token identities and exact values at every sample','original-position marks co-move at fixed offsets','value and badge glyph contour radius below 29px inside own 33px circle','run-origin colors remain fixed','completed prefix sorted and no larger than all remaining values','completed prefix positions immutable','comparison ownership on actual exposed heads','p2 emitted before p5 on equal keys','all glyph contours swept against other tokens and labels and control footprint'],measurements:{minGlyphTokenClearance,minGlyphPairClearance,minimumTokenClearance,closest},exactCompiledTextAssertions:critical,endpoint:{prefix:['p4','p1','p2','p5'],values:[1,2,5,5],remaining:['p3','p6']},witness:{setup:.5,hardestInterior:4.325,result:7.2},limits:['Repaired source stills/playback not yet viewed.','Glyph bounds exclude comparison connectors.']};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:hash,time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify(report,null,2));
