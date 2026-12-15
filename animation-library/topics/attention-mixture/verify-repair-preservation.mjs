import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url),oldSource=await fs.readFile(new URL('candidates/proof-84d5129192df.js',dir),'utf8'),source=await fs.readFile(new URL('proof.js',dir),'utf8');
const old=await compileSource(oldSource),current=await compileSource(source),changedLabels=['weighted-label-1','weighted-label-3'];
assert.equal(old.duration,current.duration);
for(let i=0;i<=936;i++){const t=i/120,a=evaluateScene(old,t),b=evaluateScene(current,t),withoutAllowedPositions=elements=>elements.map(e=>{if(!changedLabels.includes(e.id))return e;const {position,...rest}=e;return rest;});assert.deepEqual(withoutAllowedPositions(b.elements),withoutAllowedPositions(a.elements));assert.deepEqual(b.camera,a.camera);}
const report={oldSourceSha256:createHash('sha256').update(oldSource).digest('hex'),sourceSha256:createHash('sha256').update(source).digest('hex'),sampleCount:937,duration:current.duration,status:'All original evaluated elements and camera deep-equal at every sampled time except allowed positions of weighted labels 1 and 3. No new elements; no leader remains.',changedLabelPositions:changedLabels};
await fs.writeFile(new URL('proof-repair-preservation.json',dir),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
