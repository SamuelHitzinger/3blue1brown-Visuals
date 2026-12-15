import{readFile,writeFile}from'node:fs/promises';
import{SceneSequence}from'../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/sequence.js';
const proof=process.argv.includes('--proof');
const source=await readFile(new URL(proof?'proof.js':'scene.js',import.meta.url),'utf8');
const seq=new SceneSequence({executionLimitMs:10000});
const result=await seq.submit({type:'load',scenes:[{id:'sine',source}]});
if(!result.ok)throw Error(JSON.stringify(result));
const close=(a,b)=>{if(Math.abs(a-b)>1e-5)throw Error(`${a} != ${b}`);};
const q=t=>t*t*t*(10-15*t+6*t*t);
for(const requested of [2,2.25,2.5,3,3.5,3.9,4,5.2,7.9]){
 const t=Math.round(requested*30)/30;
 const frame=seq.frame(0,t),dot=frame.elements.find(e=>e.id.startsWith('doubled-point-'));
 close(dot.position[0],Math.PI/2);close(dot.position[1],1+q(Math.min(1,(t-2)/2)));
 const line=frame.elements.find(e=>e.id.startsWith('ordinate-copy-'));
 close(line.geometry.points[1][1]-line.geometry.points[0][1],1);
 const original=frame.elements.find(e=>e.id==='original-sine');
 for(let j=0;j<original.geometry.vertices.length;j+=2){const a=original.geometry.vertices[j],b=original.geometry.vertices[j+1],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;close(y,Math.sin(x));}
}
const report={status:'passed',mode:proof?'8-second proof':'30-second film',fixed_x_during_ordinate_copy:true,copied_height_preserved:true,original_sine_geometry_verified:true,duration:seq.compiled[0].duration};
if(!proof){
 const frame=seq.frame(0,29.9),wave=frame.elements.find(e=>e.id==='reflected-sine');
 if(!wave)throw Error('Missing final reflected sine.');
 for(let j=0;j<wave.geometry.vertices.length;j+=2){const a=wave.geometry.vertices[j],b=wave.geometry.vertices[j+1],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;close(y,-2*Math.sin(x));}
 report.final_function='y = -2 sin x';report.final_curve_verified=true;
}
const out=new URL(proof?'../../output/sine-retry/proof/math-verification.json':'../../output/sine-retry/math-verification.json',import.meta.url);
await writeFile(out,JSON.stringify(report,null,2));console.log(JSON.stringify(report));seq.dispose();
