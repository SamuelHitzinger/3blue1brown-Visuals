import fs from 'node:fs/promises';import assert from 'node:assert/strict';import{createHash}from'node:crypto';
import{compileSource,evaluateScene}from'../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
const d=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',d),'utf8'),oldSource=await fs.readFile(new URL('candidates/scene-283efa5fb0cd.js',d),'utf8'),c=await compileSource(source),old=await compileSource(oldSource),sha=createHash('sha256').update(source).digest('hex');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const pts=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>v.map((x,j)=>x+e.position[j]));};
let ownershipChecks=0,equivalenceChecks=0;near(c.duration,old.duration);
for(let i=0;i<=7620;i++){
 const t=Math.min(c.duration,i/120+.000003),f=evaluateScene(c,t),o=evaluateScene(old,t),get=id=>f.elements.find(e=>e.id===id);
 for(const e of o.elements.filter(e=>!e.id.startsWith('base-')&&!e.id.startsWith('pair-'))){const n=get(e.id);assert.ok(n,e.id+' missing at '+t);for(let j=0;j<3;j++)near(e.position[j],n.position[j]);near(e.opacity,n.opacity);if(e.geometry.points){const p=pts(e),q=pts(n);assert.equal(p.length,q.length);for(let j=0;j<p.length;j++)for(let k=0;k<p[j].length;k++)near(p[j][k],q[j][k]);}equivalenceChecks++;}
 for(const [id,start,dir]of [['A',470,-1],['B',740,-1],['L',210,1]]){
   const active=get('active-'+id);if(!active)continue;const end=active.position[0]+640,ticks=f.elements.filter(e=>e.id.startsWith('base-'+id+'-')).map(e=>pts(e)[0][0]+640).sort((a,b)=>a-b);
   for(let k=0;k<ticks.length;k++){const x=ticks[k];near(x/20,Math.round(x/20));assert.ok(dir*(x-start)>0);assert.ok(dir*(end-x)>-1e-6,`tick ${id}/${x} revealed ahead of active end ${end} at ${t}`);if(k>0)near(x-ticks[k-1],20);const pair=get('pair-'+id+'-'+x);assert.ok(pair);near(pts(pair)[0][0]+640,x);ownershipChecks++;}
   const expected=[];for(let x=Math.ceil(Math.min(start,end)/20)*20;x<=Math.max(start,end)+1e-6;x+=20)if(dir*(x-start)>1e-6&&dir*(end-x)>=-1e-6)expected.push(x);
   assert.equal(ticks.length,expected.length,`missing crossed tick ${id} at ${t}`);
 }
}
const report={source_sha256:sha,predecessor_sha256:createHash('sha256').update(oldSource).digest('hex'),duration:c.duration,samples:7621,spacingPixels:20,ownershipChecks,equivalenceChecks,status:'pass',preserved:'All non-base/pair object positions, opacity, polyline geometry and duration equivalent to frozen r0 at120Hz; tolerance1e-6 canonical px.',tickRule:'All new-strand ticks lie on common20px lattice, keep fixed positions, appear only once reached by their owning active end; neighboring ticks differ by20px.',limits:'Native runtime checks only; repaired source still requires native-image inspection.'};
await fs.writeFile(new URL('scene-spacing-repair-verification.json',d),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
