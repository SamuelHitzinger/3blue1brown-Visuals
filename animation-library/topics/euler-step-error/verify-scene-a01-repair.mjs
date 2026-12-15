import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),hash=b=>createHash('sha256').update(b).digest('hex');
const before=await fs.readFile(new URL('candidates/scene-6326c309ed58.js',dir),'utf8'),after=await fs.readFile(new URL('scene.js',dir),'utf8');
assert.equal(hash(before),'6326c309ed588d0803f97f71addb487151609e9e3f736f9e9f6c3d69ab054dfc');
const expected=before.replace('hide(ts);show(.5);s.wait(1.5);','hide(ts,ty);show(.5);s.wait(1.5);').replace('hide(tr,tv,th,ty);show(3);','hide(tr,tv,th);show(3);');
assert.equal(after,expected,'Only the two approved third-rise opacity scheduling edits are allowed');
const a=await compileSource(before),b=await compileSource(after);assert.equal(a.duration,b.duration);
const allowed='third-rise-text';let changedSamples=0,maxOpacityDifference=0,maxConcurrentOpacityProduct=0;const sampleTimes=[];
for(let i=0;i<=9120;i++){
 const t=i/120,old=evaluateScene(a,t),now=evaluateScene(b,t),oe=old.elements.find(e=>e.id===allowed),ne=now.elements.find(e=>e.id===allowed);
 assert.equal(!!oe,!!ne);const fourth=now.elements.find(e=>e.id==='fourth-rise-text');
 if(ne){assert.equal(ne.geometry.tex,String.raw`0.25\times1.5625`);const diff=Math.abs(oe.opacity-ne.opacity);if(diff>1e-12){changedSamples++;assert.ok(t>42&&t<47);maxOpacityDifference=Math.max(maxOpacityDifference,diff);}if(t>=42.5)assert.ok(ne.opacity<1e-10);}
 if(fourth){assert.equal(fourth.geometry.tex,String.raw`0.25\times1.953125`);maxConcurrentOpacityProduct=Math.max(maxConcurrentOpacityProduct,ne.opacity*fourth.opacity);assert.ok(!(ne.opacity>1e-10&&fourth.opacity>1e-10),'Outgoing and incoming rise expressions coexist');}
 // Mask exactly one approved property; every other frame field must be byte-equivalent.
 const normalized=frame=>({...frame,elements:frame.elements.map(e=>e.id===allowed?{...e,opacity:0}:e)});
 assert.equal(JSON.stringify(normalized(now)),JSON.stringify(normalized(old)),`Unapproved native state difference at${t}`);
 if(t<=42||t>=47)assert.equal(JSON.stringify(now),JSON.stringify(old),`Outside approved opacity interval${t}`);
 if([42,42.25,42.5,43,44,44.25,44.5,44.75,45,45.5,46,47,48,76].some(w=>Math.abs(w-t)<1e-7))sampleTimes.push({time:t,oldThirdOpacity:oe?.opacity??null,newThirdOpacity:ne?.opacity??null,fourthOpacity:fourth?.opacity??null,thirdTex:ne?.geometry.tex??null,fourthTex:fourth?.geometry.tex??null});
}
assert.equal(maxConcurrentOpacityProduct,0);assert.ok(changedSamples>0);
const oldLines=before.split('\n'),newLines=after.split('\n');assert.equal(oldLines.length,newLines.length);const changedLines=[];for(let i=0;i<oldLines.length;i++)if(oldLines[i]!==newLines[i])changedLines.push({line:i+1,before:oldLines[i],after:newLines[i]});assert.equal(changedLines.length,2);
const diff=['--- candidates/scene-6326c309ed58.js','+++ scene.js',...changedLines.flatMap(q=>[`@@ -${q.line},1 +${q.line},1 @@`,'-'+q.before,'+'+q.after])].join('\n')+'\n';
await fs.writeFile(new URL('scene-a01-repair.diff',dir),diff);
const report={baseline_sha256:hash(before),source_sha256:hash(after),status:'dense native equivalence and A01 noncoexistence passed; fresh image inspection pending',duration:b.duration,sampleRateHz:120,samples:9121,allowedDifference:{element:allowed,property:'opacity',interval:[42,47],change:'exit moves from44–47 to42–42.5 within existing reading transition'},changedSamples,maxOpacityDifference,maxConcurrentOpacityProduct,everyOtherExecutedFieldIdentical:true,allExecutedFieldsIdenticalOutsideApprovedInterval:true,sourceDiffLines:changedLines.map(q=>q.line),exactDiff:'scene-a01-repair.diff',samplesAtTransitions:sampleTimes,semantics:'Third target rise0.25×1.5625 fully visible before42; exits42–42.5. New fourth target rise0.25×1.953125 begins44. The1.5s intervening absence is between two separate local annotations, not an incomplete equation slot. Settled fourth expression unchanged.',provenance:{A01:'Author visual inspection origin; parent confirmed after initially underweighting.',A02:'Parent judged numerical leader crossings nonblocking because thin colored leaders reach their own highlighted points. No leader repair performed; dense equivalence proves them unchanged.'},limits:'Native equivalence is not fresh visual acceptance; prior6326 screenshots cannot certify repaired annotation timing.'};
await fs.writeFile(new URL('scene-a01-repair-verification.json',dir),JSON.stringify(report,null,2));
const request=JSON.parse(await fs.readFile(new URL('scene-review-request.json',dir),'utf8'));
request.status='A01 annotation repair frozen; full native and dense preservation checks passed; current-source images pending';request.repair={baseline_sha256:hash(before),issue:'A01 only',report:'scene-a01-repair-verification.json',diff:'scene-a01-repair.diff',unmodifiedNonblockingConcern:'A02 leaders'};request.setup=[43];request.hardestInterior=[42.25,44,44.25,44.5,44.75,45,45.5,46];request.result=[47,48,76];request.tallCaptures=[45.5];request.request='Capture fresh immutable7793 repair at42.25 new actual exit transition,43,44,44.25,44.5,44.75,45,45.5,46,47,48,76 and tall45.5. Author must inspect all current-source images; independent parent gates required. Geometry/duration/settled semantics/A02 leaders are executed-state equivalent to6326 except approved third-rise opacity schedule.';
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify(request,null,2));
console.log(JSON.stringify({sha:hash(after),duration:b.duration,samples:9121,changedSamples,maxConcurrentOpacityProduct,allOtherStateIdentical:true,sourceDiffLines:changedLines.map(q=>q.line)},null,2));
