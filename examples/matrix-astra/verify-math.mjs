import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {SceneSequence} from '../../output/matrix-astra/vendor/frontend/animlib/dist/sequence.js';
const manifest=JSON.parse(await readFile(new URL('generated/manifest.json',import.meta.url),'utf8'));
const sequence=new SceneSequence({executionLimitMs:20000});
const sources=await Promise.all(manifest.map(async e=>({id:e.id,source:await readFile(new URL('generated/'+e.file,import.meta.url),'utf8')})));
const result=await sequence.submit({type:'load',scenes:sources});if(!result.ok)throw Error(JSON.stringify(result));
function pts(e){if(e.morph){const{from,to,progress:t}=e.morph;return from.points.map((p,i)=>p.map((v,j)=>v+(to.points[i][j]-v)*t));}return e.geometry.points;}
const report={status:'passed',pixel_tolerance:.08,scenes:[],notes:['Samples every encoded frame. For each visible example vector, checks v=1.5*e1+0.75*e2 using evaluated native geometry. Checks all visible basis vectors share their origin. Endpoint matrices separately asserted. Grid meshes and formula correctness receive perceptual review.']};
for(let i=0;i<manifest.length;i++){
 const scene=sequence.compiled[i],errors=[],checks={visible_vector_combination:0,shared_origin:0,commuting_matrices:0,transformed_shape_vertices:0};let maxError=0;
 for(let n=0;n<=Math.round(scene.duration*30);n++){
  const frame=sequence.frame(i,n/30),els=new Map(frame.elements.map(e=>[e.id,e]));
  for(const name of['main','other']){
   const e1=els.get(name+'-e1'),e2=els.get(name+'-e2'),v=els.get(name+'-v');if(!e1||!e2||e1.opacity<.001||e2.opacity<.001)continue;
   const a=pts(e1),b=pts(e2),o=a[0];if(!a||!b)continue;
   const oe=Math.hypot(o[0]-b[0][0],o[1]-b[0][1])*135;checks.shared_origin++;maxError=Math.max(maxError,oe);if(oe>.08)errors.push({time:n/30,object:name,issue:'origin',pixels:oe});
   if(i===6&&n/30>=9.2&&n/30<=13.5){
    const actual=[(a[1][0]-o[0])*135/105,(b[1][0]-o[0])*135/105,(a[1][1]-o[1])*135/105,(b[1][1]-o[1])*135/105];
    const err=Math.max(...actual.map((x,j)=>Math.abs(x-[0,-2,2,0][j])));checks.commuting_matrices++;
    if(err>1e-7)errors.push({time:n/30,object:name,issue:'commuting-2R',actual});
   }
   const shape=els.get(name==='main'?'s07-figure-SR':'s07-figure-RS');
   if(i===6&&shape&&shape.opacity>.01){
    const base=[[-1.25,-1.46],[-.4,-1.46],[-.4,-1.65],[.2,-1.3],[-.4,-.95],[-.4,-1.14],[-1.25,-1.14]];
    const vertices=shape.morph?shape.morph.from.vertices.map((p,k)=>p.map((x,j)=>x+(shape.morph.to.vertices[k][j]-x)*shape.morph.progress)):shape.geometry.vertices;
    for(let k=0;k<base.length;k++){
     const expected=o.map((x,j)=>x+base[k][0]*(a[1][j]-x)+base[k][1]*(b[1][j]-x));
     const err=Math.hypot(vertices[k][0]-expected[0],vertices[k][1]-expected[1])*135;
     checks.transformed_shape_vertices++;maxError=Math.max(maxError,err);
     if(err>.08)errors.push({time:n/30,object:shape.id,issue:'shape-shared-linear-map',vertex:k,pixels:err});
    }
   }
   if(v&&v.opacity>.01){const p=pts(v),expected=o.map((x,j)=>x+1.5*(a[1][j]-x)+.75*(b[1][j]-x)),err=Math.hypot(p[1][0]-expected[0],p[1][1]-expected[1])*135;checks.visible_vector_combination++;maxError=Math.max(maxError,err);if(err>.08)errors.push({time:n/30,object:name,issue:'linear-combination',pixels:err});}
  }
 }
 const endpoint=sequence.frame(i,scene.duration),endElements=new Map(endpoint.elements.map(e=>[e.id,e]));
 const expectedMain=i===0?[1,0,0,1]:[1,-1,1,0],unit=i>=5?105:145;
 const endpointChecks=[];
 for(const [name,expected] of [['main',expectedMain],...(i>=5?[['other',[0,-1,1,1]]]:[])]){
  const a=pts(endElements.get(name+'-e1')),b=pts(endElements.get(name+'-e2'));
  const actual=[(a[1][0]-a[0][0])*135/unit,(b[1][0]-b[0][0])*135/unit,(a[1][1]-a[0][1])*135/unit,(b[1][1]-b[0][1])*135/unit];
  const err=Math.max(...actual.map((v,j)=>Math.abs(v-expected[j])));
  endpointChecks.push({object:name,expected,actual,max_error:err});if(err>1e-7)errors.push({issue:'endpoint-matrix',object:name,expected,actual});
 }
 report.scenes.push({id:manifest[i].id,source_sha256:createHash('sha256').update(sources[i].source).digest('hex'),duration:scene.duration,checks,max_error_pixels:maxError,endpoint_matrices:endpointChecks,error_count:errors.length,errors:errors.slice(0,20)});
 console.log(JSON.stringify(report.scenes.at(-1)));if(errors.length)report.status='revise';
}
await writeFile(new URL('../../output/matrix-astra/math-verification.json',import.meta.url),JSON.stringify(report,null,2));sequence.dispose();if(report.status!=='passed')process.exitCode=1;
