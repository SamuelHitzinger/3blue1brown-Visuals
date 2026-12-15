import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compileSource} from '../../../output/methanol-astra/vendor/shared/animlib/dist/compiler.js';
import {evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/timeline.js';
const filename=process.argv[2]||'proof.js';
const source=await readFile(new URL(filename,import.meta.url),'utf8');
const compiled=await compileSource(source,{seed:1},{executionLimitMs:60000});
const failures=[],samples=[];
for(let t=0;t<=compiled.duration+.00001;t+=.025){
 const f=evaluateScene(compiled,Math.min(t,compiled.duration));
 const particles=f.elements.filter(e=>/^eligible-\d+$/.test(e.id));
 const counters=f.elements.filter(e=>/^count-/.test(e.id));
 const actualLeft=particles.filter(e=>e.position[0]<-1e-6).length;
 const atCenter=particles.some(e=>Math.abs(e.position[0])<=1e-6);
 const displayedLeft=counters.find(e=>e.id==='count-left').geometry.numbers.n;
 const displayedRight=counters.find(e=>e.id==='count-right').geometry.numbers.n;
 if(particles.length!==6||displayedLeft+displayedRight!==6)failures.push({t,kind:'inventory'});
 if(particles.some(e=>e.opacity<.99||e.fill!=='#7EA8FF'))failures.push({t,kind:'particle-identity-visibility'});
 if(!atCenter&&actualLeft!==displayedLeft)failures.push({t,kind:'count',actualLeft,displayedLeft});
 if(particles.some(e=>Math.abs(e.position[0])<.65&&Math.abs(e.position[1])>.16))failures.push({t,kind:'bilayer-crossing'});
 const excluded=f.elements.find(e=>e.id==='excluded-0');
 if(excluded.position[0]>-.99)failures.push({t,kind:'excluded-crossing'});
 if(filename==='scene.js'){
   for(const particle of particles){
     const tag=f.elements.find(e=>e.id==='identity-'+particle.id.split('-')[1]);
     if(tag.position.some((v,i)=>Math.abs(v-particle.position[i])>1e-7))failures.push({t,kind:'identity-tag-detached',id:particle.id});
     if(Math.abs(particle.position[0])<.65&&Math.abs(particle.position[1])+particle.geometry.radius>.25)failures.push({t,kind:'particle-body-pore-clearance',id:particle.id});
   }
   const gate=f.elements.find(e=>e.id==='gate');
   if(t<10&&particles.some(e=>Math.abs(e.position[0])<.20))failures.push({t,kind:'closed-gate-penetration'});
   if(t<12&&displayedLeft!==4)failures.push({t,kind:'crossing-before-opening'});
   for(const [id,n] of [['expected-left-rate',displayedLeft],['expected-right-rate',displayedRight]]){
     const rate=f.elements.find(e=>e.id===id);
     if(rate&&rate.opacity>.5&&Math.abs(rate.geometry.numbers.n-n)>1e-6)failures.push({t,kind:'visible-rate-count-mismatch',id,n,value:rate.geometry.numbers.n});
   }
   const lead=f.elements.find(e=>e.id==='excluded-leader');
   const end=lead.morph?lead.morph.from.points.at(-1).map((v,i)=>v+(lead.morph.to.points.at(-1)[i]-v)*lead.morph.progress):lead.geometry.points.at(-1);
   if(Math.abs(end[0]-excluded.position[0])>1e-6||Math.abs(end[1]-(excluded.position[1]-.47))>1e-6)failures.push({t,kind:'excluded-leader-detached'});
 }
 if(Math.abs(t-Math.round(t))<1e-5)samples.push({time:t,left:displayedLeft,right:displayedRight,positions:particles.map(e=>({id:e.id,position:e.position}))});
}
const endpoint=evaluateScene(compiled,compiled.duration);
const finalCounts=endpoint.elements.filter(e=>/^count-/.test(e.id)).map(e=>({id:e.id,n:e.geometry.numbers.n}));
const report={source:filename,source_sha256:createHash('sha256').update(source).digest('hex'),native_compiler:true,duration:compiled.duration,sampling_interval:.025,invariants:{eligible_population:6,counts_match_positions:true,no_bilayer_crossing:true,excluded_never_crosses:true,particle_identity_visibility:true,...(filename==='scene.js'?{closed_gate_blocks:true,visible_rates_match_population:true,excluded_leader_tracks:true,identity_tags_centered_throughout:true,particle_body_pore_clearance:true}: {})},status:failures.length?'failed':'passed',failures,final_counts:finalCounts,samples};
await writeFile(new URL(filename.replace('.js','-execution.json'),import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));if(failures.length)process.exitCode=1;
