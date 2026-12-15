import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),oldSource=await fs.readFile(new URL('candidates/scene-c5ff79224862.js',dir),'utf8'),newSource=await fs.readFile(new URL('scene.js',dir),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(oldSource.replace('position:xy(432,86)','position:xy(180,86)'),newSource,'Only physical-clock coordinate may change');
const old=await compileSource(oldSource),current=await compileSource(newSource);assert.equal(old.duration,current.duration);
let sampleCount=0;
for(let i=0;i<=8880;i++){const t=i/120,a=evaluateScene(old,t),b=evaluateScene(current,t),ca=a.elements.find(e=>e.id==='physical-clock'),cb=b.elements.find(e=>e.id==='physical-clock');if(ca){assert.deepEqual(ca.position,[-208,274,0]);assert.deepEqual(cb.position,[-460,274,0]);cb.position=ca.position;}assert.deepEqual(b,a,`Native frame changed beyond clock position at${t}`);sampleCount++;}
const report={priorSourceSha256:hash(oldSource),source_sha256:hash(newSource),status:'native equivalence passed',sampleCount,duration:current.duration,permittedChange:'physical-clock x432 to180, y86 unchanged;252px left in canonical stage',unchanged:'Every other complete evaluated frame property identical at120Hz: all object geometry/style/opacity/lifetimes, physical clock values, all timeline events, scene camera, arc coordinates, radii, phases, formula content and local s0 label.',sourceDiff:'Exactly one literal position replacement; no timing or scientific changes.',discovery:'Author current-source image inspection first identified clock/s0 association. Parent confirmed after author cue; original source and25-image receipt archived before repair.',limits:'Numerical equivalence does not establish the new label association visually; current-source native browser images still required.'};
await fs.writeFile(new URL('scene-clock-repair-equivalence.json',dir),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
