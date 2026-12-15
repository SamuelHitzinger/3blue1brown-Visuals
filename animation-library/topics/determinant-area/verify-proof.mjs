import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {morphOutline,outline} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex');
const c=await compileSource(source),L=260,X=180,Z=700,B=520,K=.7;
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const same=(a,b)=>{near(a[0],b[0]);near(a[1],b[1]);};
const pixel=e=>[e.position[0]+640,360-e.position[1]];
const ps=e=>{
 const shape=e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry);
 assert.ok(shape,`no native outline for ${e.id}`);
 return shape.points.map(p=>[640+e.position[0]+p[0]*e.scale,360-e.position[1]-p[1]*e.scale]);
};
const expect=(o,x,y,k)=>[o+L*(x+k*y),B-L*y];
const area=q=>Math.abs(q.reduce((v,p,i)=>{const n=q[(i+1)%q.length];return v+p[0]*n[1]-p[1]*n[0];},0)/2);
const texCache=new Map();
const bounds=e=>{
 const key=JSON.stringify(e.geometry);let b=texCache.get(key);
 if(!b){const points=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat());b=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];texCache.set(key,b);}
 const [x,y]=pixel(e),n=e.geometry.fontSize;return [x+b[0]*n,y-b[3]*n,x+b[2]*n,y-b[1]*n];
};
const pointBox=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
const pointSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
const crosses=(a,b,r)=>{let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<r[j]||a[j]>r[j+2])return false;}else{let x=(r[j]-a[j])/d,y=(r[j+2]-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;};
const segBox=(a,b,r)=>crosses(a,b,r)?0:Math.min(pointBox(a,r),pointBox(b,r),...[[r[0],r[1]],[r[0],r[3]],[r[2],r[1]],[r[2],r[3]]].map(p=>pointSeg(p,a,b)));
const intended={
 'input-basis-label-e1':'e_1','input-basis-label-e2':'e_2',
 'image-basis-label-e1':String.raw`S_s e_1`,'image-basis-label-e2':String.raw`S_s e_2`,
 'input-slice-length':'1','image-slice-length':'1','height-one':'1',
 'height-name':String.raw`\text{height}`,'input-unit-name':String.raw`\text{one area unit}`,
 'input-area':String.raw`\text{area}=1`,'image-area':String.raw`\text{area}=1\times1=1`,
 'shear-matrix':String.raw`S_s=\begin{pmatrix}1&s\\0&1\end{pmatrix}`,
 'current-s':String.raw`s=\animnum{s}`
};
const metrics={maxMapError:0,maxTileAreaError:0,maxAreaError:0,maxSliceWidthError:0,maxSliceIncidenceError:0,maxTilingIncidenceError:0,maxBasisVertexError:0};
const closest=new Map(),collisions=[],glyphPairs=[],samples=[];
const record=(label,object,gap,time)=>{const key=label+'|'+object,old=closest.get(key);if(!old||gap<old.clearancePixels)closest.set(key,{label,object,clearancePixels:gap,time});if(gap<2)collisions.push({label,object,gap,time});};
let inputSnapshot,ids;
for(let i=0;i<=960;i++){
 const t=i/120,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);
 near(f.camera.height,720);same(f.camera.target,[0,0]);
 if(t<.1){assert.equal(f.elements.length,0);continue;}
 const v=get('current-s').geometry.numbers.s;
 assert.ok(v>=0&&v<=K);
 if(t<=1.4)near(v,0);if(t>=4.6)near(v,K);
 const currIds=f.elements.filter(e=>e.id!=='image-area').map(e=>e.id).sort();
 if(!ids)ids=currIds;else assert.deepEqual(currIds,ids);
 const stable=f.elements.filter(e=>e.id.startsWith('input-')).map(e=>({...e,opacity:undefined}));
 if(!inputSnapshot)inputSnapshot=stable;else assert.deepEqual(stable,inputSnapshot);
 for(const name of ['input','image']){
  const o=name==='input'?X:Z,k=name==='input'?0:v,corners=[[0,0],[1,0],[1,1],[0,1]],outer=ps(get(name+'-unit-outline'));
  near(outer.length,4);corners.forEach((p,j)=>{const target=expect(o,...p,k),actual=outer[j];metrics.maxMapError=Math.max(metrics.maxMapError,Math.hypot(actual[0]-target[0],actual[1]-target[1]));same(actual,target);same(pixel(get(name+'-vertex-'+j)),target);});
  metrics.maxAreaError=Math.max(metrics.maxAreaError,Math.abs(area(outer)/L**2-1));
  const slice=ps(get(name+'-slice'));same(slice[0],expect(o,0,.5,k));same(slice[1],expect(o,1,.5,k));
  metrics.maxSliceWidthError=Math.max(metrics.maxSliceWidthError,Math.abs(Math.hypot(slice[1][0]-slice[0][0],slice[1][1]-slice[0][1])/L-1));
  for(let j=0;j<2;j++){same(pixel(get(name+'-slice-end-'+j)),slice[j]);const a=outer[j?1:0],b=outer[j?2:3];metrics.maxSliceIncidenceError=Math.max(metrics.maxSliceIncidenceError,pointSeg(slice[j],a,b));}
  same(pixel(get(name+'-slice-length')),[o+L*(.5+k*.5),373]);
  for(let j=1;j<8;j++)if(j!==4){const row=ps(get(name+'-row-'+j));same(row[0],expect(o,0,j/8,k));same(row[1],expect(o,1,j/8,k));near(row[1][0]-row[0][0],L);near(row[1][1],row[0][1]);}
  let sumArea=0;
  for(let r=0;r<4;r++)for(let col=0;col<4;col++){
   const tile=ps(get(name+'-tile-'+r+'-'+col)),q=[[col/4,r/4],[(col+1)/4,r/4],[(col+1)/4,(r+1)/4],[col/4,(r+1)/4]];
   q.forEach((p,j)=>same(tile[j],expect(o,...p,k)));sumArea+=area(tile);
   metrics.maxTileAreaError=Math.max(metrics.maxTileAreaError,Math.abs(area(tile)/L**2-1/16));
   if(col<3){const next=ps(get(name+'-tile-'+r+'-'+(col+1)));same(tile[1],next[0]);same(tile[2],next[3]);}
   if(r<3){const next=ps(get(name+'-tile-'+(r+1)+'-'+col));same(tile[3],next[0]);same(tile[2],next[1]);}
  }
  near(sumArea,L**2);
  for(const [axis,j] of [['e1',1],['e2',3]]){const b=ps(get(name+'-basis-'+axis));same(b[0],outer[0]);same(b[1],outer[j]);}
 }
 const common=ps(get('common-height'));same(common[0],[560,260]);same(common[1],[560,520]);
 near(Math.min(...ps(get('image-unit-outline')).map(p=>p[1])),common[0][1]);near(Math.max(...ps(get('image-unit-outline')).map(p=>p[1])),common[1][1]);
 const labels=f.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.05);
 for(const e of labels){assert.equal(e.geometry.tex,intended[e.id]);assert.ok(!/[\u0000-\u001f]/.test(e.geometry.tex));const b=bounds(e);assert.ok(b[0]>20&&b[2]<1260&&b[1]>54&&b[3]<630,`stage/control overlap ${e.id} at ${t}`);
  for(const o of f.elements.filter(o=>o.opacity>.05&&!o.id.startsWith('grid-'))){
   if(o.geometry.points&&o.stroke!=='none'&&o.strokeWidth>0){const q=ps(o),n=q.length+(o.geometry.closed?1:0);for(let j=1;j<n;j++){let gap=segBox(q[j-1],q[j%q.length],b)-o.strokeWidth/2;record(e.id,o.id,gap,t);}
    if(o.geometry.kind==='arrow'){const tip=q.at(-1);record(e.id,o.id+'-arrowhead',pointBox(tip,b)-o.strokeWidth*2.6,t);}
   }
   if(o.geometry.kind==='circle')record(e.id,o.id,pointBox(pixel(o),b)-o.geometry.radius,t);
  }
 }
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){
  const u=bounds(labels[a]),v=bounds(labels[b]);const overlap=u[0]<v[2]&&u[2]>v[0]&&u[1]<v[3]&&u[3]>v[1];if(overlap)glyphPairs.push({time:t,a:labels[a].id,b:labels[b].id});
 }
 if([120,168,360,552,600,648,960].includes(i))samples.push({time:t,s:v,imageArea:area(ps(get('image-unit-outline')))/L**2,sliceLength:(ps(get('image-slice'))[1][0]-ps(get('image-slice'))[0][0])/L,imageAreaLabelPresent:!!get('image-area'),labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,boundsPixels:bounds(e)}))});
}
near(c.duration,8);assert.equal(glyphPairs.length,0);
const nearest=[...closest.values()].sort((a,b)=>a.clearancePixels-b.clearancePixels).slice(0,24);
const uniqueCollisions=[...new Map(collisions.map(c=>[c.label+'|'+c.object,c])).values()];
const report={source_sha256:sha,status:uniqueCollisions.length?'native glyph clearance requires repair':'native checks passed; render inspection pending',duration:c.duration,sampleCount:961,engine:'unchanged native core.js, geometry.js morphOutline and latex.js layout',metrics,criticalCompiledText:intended,labelStrokeCollisions:uniqueCollisions,labelLabelCollisions:glyphPairs,closestGlyphStrokeApproaches:nearest,samples,visibleRelations:['each drawn horizontal slice terminates on both boundary edges and retains unit width','all sixteen image tiles cover the same figure without gaps; shared edges retain exact incidence','basis arrow tips equal their identified vertex positions','selected-slice dots equal the slice endpoints; local length glyph follows its midpoint','common height bracket spans both figures vertical extrema; it is not attached to the oblique basis','every image interior point uses the same current s as matrix readout, all input objects immutable'],displayMeaningAtBoundaries:{'1.4':'S_s is symbolic matrix family, numeric s=0; both width labels are actual horizontal lengths, height 1 is perpendicular extent','4.6':'numeric s=0.7; selected widths 1 and perpendicular height 1; no current image-area formula until geometric result has held','5.4 and 8':'area=1×1=1 uses current width and current height; input area unit remains visible'},limits:'No rendered quality claim. Numerical tests do not establish readable composition. Background grid lines excluded from text clearance because they are quiet global scaffold; all non-grid strokes, enclosing outlines, guides, arrowheads and endpoint dots included. Filled translucent area behind local length glyph is intentional. Current s is displayed rounded to two decimals.'};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
await fs.writeFile(new URL('proof-glyph-verification.json',dir),JSON.stringify({source_sha256:sha,criticalCompiledText:intended,closestGlyphStrokeApproaches:nearest,collisions:uniqueCollisions,labelLabelCollisions:glyphPairs,samples},null,2));
await fs.writeFile(new URL('proof-motion-verification.json',dir),JSON.stringify({source_sha256:sha,sampleRateHz:120,geometry:'native morphOutline, not idealized author points',metrics,inputIdentityChecks:true,imageIdentityChecks:true,visibleRelations:report.visibleRelations},null,2));
for(const [name,t] of [['proof-initial',0],['proof-setup',1],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
const request={source:'proof.js',source_sha256:sha,duration:8,status:'source frozen; native checks complete; author render inspection pending',setup:[1],hardestInterior:[1.4,3,4.6],result:[5.4,8],viewports:[[1280,720],[1530,1039]],closestGlyphStrokeApproaches:nearest.slice(0,8),visibleRelations:report.visibleRelations,request:'Supply native source-bound PNGs with navigation and transport visible. Author must view every supplied current-source image, save hash-bound receipt, and await independent proof acceptance before full expansion.'};
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify(request,null,2));
console.log(JSON.stringify({sha,duration:c.duration,metrics,nearest:nearest.slice(0,8),collisions:uniqueCollisions,glyphPairs},null,2));
assert.equal(uniqueCollisions.length,0);
