import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const dir=new URL('./',import.meta.url);
const kind=process.argv[2]||'proof';
const source=await fs.readFile(new URL(kind+'.js',dir),'utf8');
const scene=await compileSource(source);
const times=kind==='proof'?[0,1,1.75,2.5,3,3.75,4.5,5,7]:[0,5,8.75,14.75,19,23,25.5,29,34,37,40.5,44,50,60,68];
const frames=times.map(time=>({time,frame:evaluateScene(scene,time)}));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function endpoints(e){
  let points=e.geometry.points;
  if(e.morph){const m=e.morph;points=m.from.points.map((p,i)=>p.map((v,j)=>v+(m.to.points[i][j]-v)*m.progress));}
  return points.map(p=>[p[0]+e.position[0],p[1]+e.position[1]]);
}
const smooth=t=>t*t*(3-2*t);
const invariants=[];
if(kind==='scene'){
  near(scene.duration,68);
  for(let t=0;t<=68;t+=.25){
    const e=evaluateScene(scene,t).elements.find(x=>x.id==='original-v');
    assert.deepEqual(endpoints(e),[[0,0],[2,1]]);
  }
  invariants.push('Original vector endpoints invariant across all 273 quarter-second samples.');
  for(let i=0;i<=60;i++){
    const p=i/60,t=24+3*p;
    const e=evaluateScene(scene,t).elements.find(x=>x.id==='moving-e2');
    const [a,b]=endpoints(e);
    near(a[0],0);near(a[1],0);near(b[0],smooth(p));near(b[1],1);
  }
  invariants.push('61 samples verify orange endpoint A_t e2=(smooth(t),1), with fixed origin.');
  for(let i=0;i<=60;i++){
    const p=i/60,t=39+3*p;
    const frame=evaluateScene(scene,t),e=frame.elements.find(x=>x.id==='moving-e2'),label=frame.elements.find(x=>x.id==='moving-label');
    const [a,b]=endpoints(e);
    near(a[0],2*smooth(p));near(a[1],0);near(b[0]-a[0],1);near(b[1]-a[1],1);
    near(label.position[0]-a[0],1.05);near(label.position[1]-a[1],.35);
  }
  invariants.push('61 samples verify translated Ae2 displacement=(1,1), fixed label offset=(1.05,.35).');
  const end=evaluateScene(scene,68),find=id=>end.elements.find(x=>x.id===id);
  assert.deepEqual(endpoints(find('first-unit')),[[0,0],[1,0]]);
  assert.deepEqual(endpoints(find('second-unit')),[[1,0],[2,0]]);
  assert.deepEqual(endpoints(find('moving-e2')),[[2,0],[3,1]]);
  assert.deepEqual(endpoints(find('result')),[[0,0],[3,1]]);
  invariants.push('Final head-to-tail chain 0→(1,0)→(2,0)→(3,1) equals resultant.');
}
const report={source_sha256:createHash('sha256').update(source).digest('hex'),duration:scene.duration,object_count:frames.at(-1).frame.elements.length,modality:'Native compile and evaluated state only. Visual review not performed by author.',invariants,times:frames.map(x=>x.time),frames};
await fs.writeFile(new URL(kind+'-compile.json',dir),JSON.stringify(report,null,2));
console.log(JSON.stringify({source_sha256:report.source_sha256,duration:report.duration,objects:report.object_count}));
