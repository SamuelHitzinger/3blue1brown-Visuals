import{readFile,writeFile}from'node:fs/promises';
import{createHash}from'node:crypto';
import{SceneSequence}from'../../output/methanol-astra/vendor/shared/animlib/dist/sequence.js';
const root=new URL('./',import.meta.url),out=new URL('../../output/methanol-astra/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('generated/manifest.json',root),'utf8'));
const sources=await Promise.all(manifest.map(async e=>({id:e.id,source:await readFile(new URL('generated/'+e.file,root),'utf8')})));
const seq=new SceneSequence({executionLimitMs:60000});const result=await seq.submit({type:'load',scenes:sources});if(!result.ok)throw Error(JSON.stringify(result));
const expected=['C1','C2',...Array.from({length:8},(_,i)=>'H'+(i+1)),...Array.from({length:8},(_,i)=>'O'+(i+1))].sort();
const records=[],failures=[];
function check(test,value,details){records.push({test,passed:value,details});if(!value)failures.push(test);}
function atoms(f){return f.elements.filter(e=>/^[CHO]\d+$/.test(e.id));}
for(let i=0;i<seq.compiled.length;i++){
 const end=seq.frame(i,seq.compiled[i].duration);const aa=atoms(end);
 check(manifest[i].id+' endpoint atom IDs',JSON.stringify(aa.map(e=>e.id).sort())===JSON.stringify(expected),aa.map(e=>e.id));
 check(manifest[i].id+' actual sphere geometry',aa.every(e=>e.geometry.kind==='sphere'),aa.length);
 check(manifest[i].id+' 40 second duration',Math.abs(seq.compiled[i].duration-40)<1e-7,seq.compiled[i].duration);
 if(i>0){let samples=0,ok=true,colors=true;for(let t=0;t<=40;t+=.25){const f=seq.frame(i,t),a=atoms(f);ok&&=JSON.stringify(a.map(e=>e.id).sort())===JSON.stringify(expected);colors&&=a.every(e=>e.fill===({C:'#58C4DD',H:'#F0F2F8',O:'#FC6255'})[e.id[0]]);samples++;}check(manifest[i].id+' continuous identity inventory',ok,{sample_interval:.25,samples});check(manifest[i].id+' stable element color meanings',colors,{samples});}
}
if(seq.compiled.length>=2){const first=atoms(seq.frame(0,40)),second=Object.fromEntries(atoms(seq.frame(1,40)).map(e=>[e.id,e]));check('s02 restores original global inventory geometry',first.every(e=>e.position.every((x,k)=>Math.abs(x-second[e.id].position[k])<1e-7)),{tolerance:1e-7});}
if(seq.compiled.length===3){
 const end=seq.frame(2,40);const byId=Object.fromEntries(atoms(end).map(e=>[e.id,e.position]));
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const angle=(a,b,c)=>{const u=a.map((v,i)=>v-b[i]),v=c.map((x,i)=>x-b[i]);return Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0)/(Math.hypot(...u)*Math.hypot(...v)))))*180/Math.PI;};
 const waters=Array.from({length:4},(_,i)=>({O:'O'+(i+5),H1:'H'+(i*2+1),H2:'H'+(i*2+2)}));
 const wa=waters.map(m=>angle(byId[m.H1],byId[m.O],byId[m.H2]));
 check('four bent waters ~104.5 deg',wa.every(x=>Math.abs(x-104.5)<.3),wa);
 const ca=[angle(byId.O1,byId.C1,byId.O2),angle(byId.O3,byId.C2,byId.O4)];check('two linear carbon dioxide molecules',ca.every(x=>Math.abs(x-180)<.001),ca);
 check('all 18 atoms remain visible at final endpoint',atoms(end).every(e=>e.opacity>.99),atoms(end).map(e=>({id:e.id,opacity:e.opacity})));
 check('old reactant bonds hidden at product endpoint',end.elements.filter(e=>/^r-(bond|double)-/.test(e.id)).every(e=>e.opacity<.001),{threshold:.001});
 const expectedBonds=[['C1','O1',2],['C1','O2',2],['C2','O3',2],['C2','O4',2],...waters.flatMap(m=>[[m.O,m.H1,1],[m.O,m.H2,1]])];
 const meshes=end.elements.filter(e=>e.opacity>.99&&e.geometry.kind==='mesh'&&e.geometry.vertices?.length===24);
 const midpoint=vs=>[0,1,2].map(k=>vs.reduce((sum,v)=>sum+(v[k]??0),0)/vs.length);
 const rods=meshes.map(e=>({id:e.id,p:midpoint(e.geometry.vertices.slice(0,12)),q:midpoint(e.geometry.vertices.slice(12))}));
 const match=expectedBonds.map(([u,v,order])=>({atoms:[u,v],expected_rods:order,actual_rods:rods.filter(r=>(dist(r.p,byId[u])<.18&&dist(r.q,byId[v])<.18)||(dist(r.p,byId[v])<.18&&dist(r.q,byId[u])<.18)).length}));
 check('product connectivity and double-bond rod count',match.every(b=>b.actual_rods===b.expected_rods),match);
}
const report={status:failures.length?'failed':'passed',complete:seq.compiled.length===3,source_hashes:sources.map(s=>({id:s.id,sha256:createHash('sha256').update(s.source).digest('hex')})),balanced_equation:'2 CH3OH + 3 O2 -> 2 CO2 + 4 H2O(g)',inventory:{C:2,H:8,O:8,total:18},scope:'Complete-combustion stoichiometric schematic; no claim of elementary collision, dynamics simulation, unique isotope routing, or complete mechanism.',records,failures};
await writeFile(new URL('chemistry-verification.json',out),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));seq.dispose();if(failures.length)process.exit(1);
