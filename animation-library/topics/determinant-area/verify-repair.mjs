import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),oldSource=await fs.readFile(new URL('candidates/scene-bb2077e1f227.js',dir),'utf8'),source=await fs.readFile(new URL('scene.js',dir),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex'),sha=hash(source),oldSha=hash(oldSource);
assert.equal(oldSha,'bb2077e1f227aa4486c45635538982736ba0edb50d20558d0ec7a6e4718d9410');
const before=await compileSource(oldSource),after=await compileSource(source);assert.equal(before.duration,76);assert.equal(after.duration,76);
const rounded=x=>Math.round(x*1e10)/1e10;
const shapeKey=paths=>JSON.stringify(paths.map(p=>p.contours.map(c=>c.map(p=>p.map(rounded)))).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
const glyphCache=new Map();
const layout=g=>{const key=JSON.stringify(g);if(!glyphCache.has(key))glyphCache.set(key,layoutLatexGeometry(g));return glyphCache.get(key);};
let checkedFrames=0,areaGlyphFrames=0;
for(let i=0;i<=9120;i++){
 const t=i/120,a=evaluateScene(before,t),b=evaluateScene(after,t);
 assert.deepEqual(a.camera,b.camera);
 assert.deepEqual(a.elements.filter(e=>e.id!=='image-area'),b.elements.filter(e=>e.id!=='image-area'),`unaffected state changed at${t}`);
 const oldArea=a.elements.find(e=>e.id==='image-area'),newArea=b.elements.find(e=>e.id==='image-area');
 assert.equal(!!oldArea,!!newArea);
 if(oldArea){assert.deepEqual(oldArea.position,newArea.position);assert.equal(oldArea.opacity,newArea.opacity);assert.deepEqual(oldArea.rotation,newArea.rotation);assert.equal(oldArea.scale,newArea.scale);
  if(t<67){assert.deepEqual(oldArea.geometry.numbers,newArea.geometry.numbers);assert.equal(shapeKey(layout(oldArea.geometry).paths),shapeKey(layout(newArea.geometry).paths),`pre-repair glyph changed at${t}`);areaGlyphFrames++;}
 }
 checkedFrames++;
}
const stable=['area','eq1','eq2','result'],reference=evaluateScene(after,66).elements.find(e=>e.id==='image-area'),stableShapes=Object.fromEntries(stable.map(p=>[p,shapeKey(layout(reference.geometry).paths.filter(q=>q.part===p))]));
const partBounds=(l,part)=>{const p=l.paths.filter(q=>q.part===part).flatMap(q=>q.contours.flat());return [Math.min(...p.map(v=>v[0]*28)),Math.min(...p.map(v=>v[1]*28)),Math.max(...p.map(v=>v[0]*28)),Math.max(...p.map(v=>v[1]*28))];};
const clearances=[],samples=[];
let maxConcurrentOperands=0,intraExpressionFrames=0;
for(let i=0;i<=1000;i++){
 const t=67+i/1000,e=evaluateScene(after,t).elements.find(e=>e.id==='image-area'),visible=new Map(),geometries=e.morph?[e.morph.from,e.morph.to]:[e.geometry];
 assert.deepEqual(e.position,reference.position);assert.equal(e.opacity,1);
 for(const g of geometries){const l=layout(g);assert.equal(g.numbers.A,1.5);for(const part of stable)assert.equal(shapeKey(l.paths.filter(q=>q.part===part)),stableShapes[part],`stable ${part} drifted at${t}`);}
 if(e.morph){const m=e.morph;for(const part of stable)assert.equal(m.map[part],part,`stable mapping missing ${part}`);
  for(const part of stable)visible.set(part,1);
  for(const p of layout(m.from).parts)if(!stable.includes(p))visible.set(p,1-m.progress);
  for(const p of layout(m.to).parts)if(!stable.includes(p))visible.set(p,m.progress);
 }else for(const p of layout(e.geometry).parts)visible.set(p,1);
 const operands=['product','magnitude'].filter(p=>(visible.get(p)??0)>1e-12);maxConcurrentOperands=Math.max(maxConcurrentOperands,operands.length);assert.ok(operands.length<=1,`double exposed operands at${t}`);
 for(const g of geometries){const l=layout(g),parts=[...l.parts].filter(p=>(visible.get(p)??0)>1e-12);for(let a=0;a<parts.length;a++)for(let b=a+1;b<parts.length;b++){const u=partBounds(l,parts[a]),v=partBounds(l,parts[b]);assert.ok(u[2]<=v[0]||v[2]<=u[0]||u[3]<=v[1]||v[3]<=u[1],`intra-expression part overlap${parts[a]}/${parts[b]} at${t}`);if(parts[a]==='eq1'&&['product','magnitude'].includes(parts[b]))clearances.push(v[0]-u[2]);}}
 if([0,200,499,500,501,800,1000].includes(i))samples.push({time:t,morphProgress:e.morph?.progress??null,visibleAlpha:Object.fromEntries(visible),display:'area and both equality signs and result1.50 remain at exact native glyph anchors; only middle operand visibility changes'});
 intraExpressionFrames++;
}
assert.equal(maxConcurrentOperands,1);
const report={source_sha256:sha,compared_source_sha256:oldSha,status:'repair native checks passed; fresh native images still required',duration:76,unaffectedStateComparison:{sampleCount:checkedFrames,sampleRateHz:120,allOtherElementsDeepEqual:true,cameraDeepEqual:true,imageAreaPositionOpacityScaleRotationUnchanged:true,pre67AreaGlyphFrames:areaGlyphFrames,pre67NativeGlyphContoursUnchanged:true},intraExpressionVerification:{interval:[67,68],sampleCount:intraExpressionFrames,sampleRateHz:1000,maxConcurrentOperands,stableParts:stable,stablePartsAtIdenticalNativeGlyphAnchors:true,unchangedResultValue:1.5,unmappedOperandDoubleExposure:false,partBoundingBoxOverlap:false,minOperandClearanceFromFirstEqualityPixels:Math.min(...clearances),samples},scope:'Only formula part tags and67–68 operand replacement changed. The source before67 draws identical area glyph contours despite additional semantic part tags. The original motion, material, values and76s duration remain identical.',limits:'Native glyph contours and timeline visibility checks, not rendered perceptual acceptance. Fresh source-bound native images and independent gate remain required.'};
await fs.writeFile(new URL('scene-repair-verification.json',dir),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
