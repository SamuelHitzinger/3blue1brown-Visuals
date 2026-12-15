import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compileSource} from '../../../output/methanol-astra/vendor/shared/animlib/dist/compiler.js';
import {evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/timeline.js';
const filename=process.argv[2]||'proof.js';
const source=await readFile(new URL(filename,import.meta.url),'utf8');
const c=await compileSource(source,{seed:1},{executionLimitMs:60000});
const full=filename==='scene.js';
const samples=(full?[0,5,8,12,17,21,27,31,35,39,43,47,51,55,61,68]:[0,1,2.5,4,c.duration]).map(t=>{const f=evaluateScene(c,t);return {time:t,elements:f.elements.length,scalars:f.elements.filter(e=>/^number[012]$/.test(e.id)).map(e=>({id:e.id,numbers:e.geometry.numbers,position:e.position})),frame:f};});
const checks=[];let maxLossError=0;
const pts=e=>!e.morph?e.geometry.points:e.morph.from.points.map((p,i)=>p.map((v,j)=>v+(e.morph.to.points[i][j]-v)*e.morph.progress));
if(full){
  const times=[12,20,23,32,36,43,49,51,58,60,68];
  for(const [a,b] of [[25,32],[52,58]])for(let t=a;t<=b+.001;t+=.05)times.push(Math.min(t,b));
  for(const t of times){
    const elements=evaluateScene(c,t).elements,by=id=>elements.find(e=>e.id===id),num=i=>by('number'+i).geometry.numbers.v;
    const w=num(0),z=num(1),a=num(2),r=3-a,failures=[];
    if(Math.abs(z-(2*w-1))>1e-9||Math.abs(a-z)>1e-9||z<=0)failures.push('forward mapping');
    for(let i=0;i<3;i++){const p=pts(by('scalar'+i));if(Math.abs((p[1][1]-p[0][1])/1.35-num(i))>1e-9)failures.push('scalar length '+i);}
    if(by('residual-number')&&Math.abs(by('residual-number').geometry.numbers.r-r)>1e-9)failures.push('residual');
    if(by('loss-number')){
      const error=Math.abs(by('loss-number').geometry.numbers.v-r*r/2);maxLossError=Math.max(maxLossError,error);if(error>.000023)failures.push('loss interpolation tolerance');
      const square=pts(by('loss-square'));if(Math.abs((square[1][0]-square[0][0])/1.35-r)>1e-9)failures.push('square side');
    }
    if(by('dw')){
      const length=id=>{const p=pts(by(id));return p[1][1]-p[0][1];};
      if(Math.abs(length('dw')-length('dz-copy1'))>1e-9||Math.abs(length('dw')-length('dz-copy2'))>1e-9)failures.push('duplicated increments');
    }
    checks.push({time:t,w,z,a,residual:r,failures});
  }
}
const report={file:filename,sha256:createHash('sha256').update(source).digest('hex'),duration:c.duration,tracks:c.tracks.length,native_compiler:true,checks,status:checks.every(c=>!c.failures.length)?'passed':'failed',max_loss_interpolation_error:maxLossError,loss_tolerance:.000023,analytic_derivative_at_initial:-4,gradient_step:{eta:.1,w:1.4,z:1.8,a:1.8,residual:1.2,loss:.72},samples};
await writeFile(new URL(filename.replace('.js','-execution.json'),import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({file:report.file,sha256:report.sha256,duration:c.duration,tracks:c.tracks.length,status:report.status,checks:checks.length,max_loss_interpolation_error:maxLossError,failures:checks.filter(c=>c.failures.length)}));
if(report.status!=='passed')process.exitCode=1;
