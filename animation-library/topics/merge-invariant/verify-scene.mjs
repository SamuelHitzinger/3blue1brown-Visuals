import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatex} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8');
const compiled=await compileSource(source),hash=createHash('sha256').update(source).digest('hex');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
near(compiled.duration,74);
const val=[2,5,8,1,5,7],starts=[280,400,520,760,880,1000],order=[3,0,1,4,5,2];
const emissions=[[21,23],[29,31],[38,40],[46,48],[54,56],[62,64]];
const comparisons=[[18,21],[26,29],[34,38],[43,46],[51,54],[59,62]];
const pairs=[[0,3],[0,4],[1,4],[2,4],[2,5],[2]];
const cache=new Map();
function glyphBox(e){
  const str=e.geometry.tex;assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(str));
  if(!cache.has(str)){const a=layoutLatex(str).paths.flatMap(p=>p.contours.flat());cache.set(str,[Math.min(...a.map(p=>p[0])),Math.min(...a.map(p=>p[1])),Math.max(...a.map(p=>p[0])),Math.max(...a.map(p=>p[1]))]);}
  const b=cache.get(str),f=e.geometry.fontSize;return[b[0]*f+e.position[0]+640,360-e.position[1]-b[3]*f,b[2]*f+e.position[0]+640,360-e.position[1]-b[1]*f];
}
function distanceRectCircle(b,c){const x=Math.max(b[0],Math.min(c[0],b[2])),y=Math.max(b[1],Math.min(c[1],b[3]));return Math.hypot(x-c[0],y-c[1])-33;}
let minGlyphTokenClearance=Infinity,minGlyphPairClearance=Infinity,minimumTokenClearance=Infinity,closest=null;
for(let sample=0;sample<=8880;sample++){
  const t=sample/120,frame=evaluateScene(compiled,t),get=id=>frame.elements.find(e=>e.id===id);
  assert.ok(!get('run-left-order')&&!get('run-right-order'),'Full scene omits crossing run rails.');
  for(let i=0;i<6;i++){
    const body=get('token-p'+(i+1)),value=get('value-p'+(i+1)),badge=get('identity-p'+(i+1));
    assert.ok(body&&value&&badge);assert.equal(value.geometry.tex,String(val[i]));assert.equal(badge.geometry.tex,'p_{'+(i+1)+'}');
    near(body.position[0],value.position[0]);near(body.position[1]+6,value.position[1]);near(body.position[0],badge.position[0]);near(body.position[1]-20,badge.position[1]);
    for(const label of[value,badge])for(const point of layoutLatex(label.geometry.tex).paths.flatMap(p=>p.contours.flat())){
      const dx=point[0]*label.geometry.fontSize+label.position[0]-body.position[0],dy=point[1]*label.geometry.fontSize+label.position[1]-body.position[1];
      assert.ok(Math.hypot(dx,dy)<29,`own-token boundary ${t} ${label.id}`);
    }
    assert.equal(value.fill,i<3?'#47D7C8':'#FFAC66');
    const originalValue=get('original-value-p'+(i+1)),originalBadge=get('original-identity-p'+(i+1));
    assert.equal(originalValue.geometry.tex,String(val[i]));assert.equal(originalBadge.geometry.tex,'p_{'+(i+1)+'}');
    near(originalValue.position[0]+640,340+120*i);near(360-originalValue.position[1],84);
    near(originalBadge.position[0]+640,340+120*i);near(360-originalBadge.position[1],110);
    for(let j=0;j<i;j++){const other=get('token-p'+(j+1));minimumTokenClearance=Math.min(minimumTokenClearance,Math.hypot(body.position[0]-other.position[0],body.position[1]-other.position[1])-66);}
  }
  const completed=emissions.filter(e=>t>=e[1]-1e-9).length;
  const prefix=order.slice(0,completed),remaining=[0,1,2,3,4,5].filter(i=>!prefix.includes(i));
  prefix.forEach((i,k)=>{const b=get('token-p'+(i+1));near(b.position[0]+640,320+120*k);near(360-b.position[1],475);if(k)assert.ok(val[prefix[k-1]]<=val[i]);});
  if(prefix.length)for(const i of remaining)assert.ok(val[prefix.at(-1)]<=val[i]);
  for(let k=0;k<6;k++)if(t>=comparisons[k][0]+1e-7&&t<comparisons[k][1]-1e-7){
    const actualHeads=[remaining.find(i=>i<3),remaining.find(i=>i>=3)].filter(i=>i!==undefined);
    assert.deepEqual(pairs[k],actualHeads);
    if(actualHeads.length===1)assert.ok(!frame.elements.some(e=>e.id.startsWith('compare-link-'+k+'-')),'Exhausted-state single head must not retain a two-head comparison connector.');
    const minimum=Math.min(...remaining.map(i=>val[i]));assert.equal(val[order[k]],minimum);
    if(actualHeads.length===2&&val[actualHeads[0]]===val[actualHeads[1]])assert.equal(order[k],actualHeads[0]);
    for(let j=0;j<pairs[k].length;j++){const ring=get('head-'+k+'-'+j),token=get('token-p'+(pairs[k][j]+1));near(ring.position[0],token.position[0]);near(ring.position[1],token.position[1]);}
  }
  const labels=frame.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.01),boxes=labels.map(glyphBox);
  labels.forEach((e,k)=>{
    const b=boxes[k];assert.ok(b[0]>12&&b[2]<1268&&b[1]>44&&b[3]<640,`out of stage ${t} ${e.id}: ${b}`);
    for(let i=0;i<6;i++)if(!e.id.endsWith('-p'+(i+1))){
      const p=get('token-p'+(i+1)),d=distanceRectCircle(b,[p.position[0]+640,360-p.position[1]]);
      if(d<minGlyphTokenClearance){minGlyphTokenClearance=d;closest={time:t,label:e.id,token:p.id,distance:d};}
    }
    for(let j=0;j<k;j++){if(e.id.match(/-p[1-6]$/)?.[0] && e.id.match(/-p[1-6]$/)[0]===labels[j].id.match(/-p[1-6]$/)?.[0])continue;const a=boxes[j],dx=Math.max(a[0]-b[2],b[0]-a[2],0),dy=Math.max(a[1]-b[3],b[1]-a[3],0);minGlyphPairClearance=Math.min(minGlyphPairClearance,Math.hypot(dx,dy));assert.ok(dx>0||dy>0,`glyph overlap ${t}: ${e.id}/${labels[j].id}`);}
  });
}
assert.ok(minGlyphTokenClearance>4,JSON.stringify(closest));assert.ok(minimumTokenClearance>6);
const critical={
 'compare-0':['2>1',19],'compare-1':['2<5',27],'compare-2':['5=5',36],'compare-3':['8>5',44],'compare-4':['8>7',52],
 'tie-rule':[String.raw`\text{equal keys: take left }p_2\text{ first}`,36],
 'prefix-bound-4':[String.raw`7\le 8`,57],
 'stable-order':[String.raw`p_2\ \text{before}\ p_5`,70],
 'sorted-prefix-5':[String.raw`1\le2\le5\le5\le7\le8`,70],
 'head-left-bound':[String.raw`2\le 5,\ 8`,12],
 'head-right-bound':[String.raw`1\le 5,\ 7`,12],
 'buried-reason':[String.raw`\text{Nothing behind a head can be smaller.}`,12],
 'head-suffices':[String.raw`\text{So compare only the two heads.}`,16],
 'compare-5':[String.raw`\text{right run empty}`,60],
 'remaining-rule':[String.raw`\text{Only }8\text{ remains; append it.}`,60],
 'merge-node':[String.raw`\text{merge}`,70]
};
for(const [id,[expected,t]] of Object.entries(critical))assert.equal(evaluateScene(compiled,t).elements.find(e=>e.id===id).geometry.tex,expected);
const report={source_sha256:hash,duration:compiled.duration,engine:'unchanged vendor/shared/animlib/dist/core.js',modality:'native compile/evaluateScene and native MathJax glyph contours; visual inspection pending',samples:8881,checks:['six persistent token identities and exact values at every sample','original-position marks co-move at fixed offsets','value and badge glyph contour radius below 29px inside own 33px circle','run-origin colors remain fixed','completed prefix sorted and no larger than all remaining values','completed prefix positions immutable','comparison ownership on actual exposed heads','p2 emitted before p5 on equal keys','all glyph contours swept against other tokens and labels and control footprint'],measurements:{minGlyphTokenClearance,minGlyphPairClearance,minimumTokenClearance,closest},exactCompiledTextAssertions:critical,endpoint:{prefix:['p4','p1','p2','p5','p6','p3'],values:[1,2,5,5,7,8],remaining:[]},witness:{setup:1,split:7,headReason:16,hardestInterior:29.65,tie:36,tieFlight:39,exhausted:60,lastFlight:63,result:72},limits:['Repaired source stills/playback not yet viewed.','Glyph bounds exclude comparison connectors.']};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['scene-initial',0],['scene-endpoint',74]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:hash,time:t,frame:evaluateScene(compiled,t)},null,2));
console.log(JSON.stringify(report,null,2));
