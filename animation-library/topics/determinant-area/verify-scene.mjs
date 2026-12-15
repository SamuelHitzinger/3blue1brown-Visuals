import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
import {morphOutline,outline} from '../../../output/methanol-astra/vendor/shared/animlib/dist/geometry.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex');
const c=await compileSource(source),L=220,X=120,Z=710,B=520;
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const same=(a,b)=>{near(a[0],b[0]);near(a[1],b[1]);};
const pixel=e=>[640+e.position[0],360-e.position[1]];
const transform=(e,p)=>{const a=e.rotation[2],co=Math.cos(a),si=Math.sin(a);return [640+e.position[0]+e.scale*(p[0]*co-p[1]*si),360-e.position[1]-e.scale*(p[0]*si+p[1]*co)];};
const points=e=>{
 if(e.geometry.kind==='mesh'){
  let v=e.geometry.vertices;if(e.morph){const m=e.morph;v=m.from.vertices.map((p,i)=>p.map((x,j)=>x+(m.to.vertices[i][j]-x)*m.progress));}return v.map(p=>transform(e,p));
 }
 const q=e.morph?morphOutline(e.morph.from,e.morph.to,e.morph.progress):outline(e.geometry);assert.ok(q,e.id);return q.points.map(p=>transform(e,p));
};
const expected=(o,x,y,a,k)=>[o+L*(a*x+k*y),B-L*y];
const signedArea=q=>-q.reduce((v,p,i)=>{const n=q[(i+1)%q.length];return v+p[0]*n[1]-p[1]*n[0];},0)/2;
const cache=new Map();
const geomBounds=g=>{const key=JSON.stringify(g);if(cache.has(key))return cache.get(key);const q=layoutLatexGeometry(g).paths.flatMap(p=>p.contours.flat()),r=[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];cache.set(key,r);return r;};
const bounds=e=>{
 const gs=e.morph&&e.geometry.kind==='latex'?[e.morph.from,e.morph.to]:[e.geometry],all=gs.map(g=>{const b=geomBounds(g),[x,y]=pixel(e),f=g.fontSize;return [x+b[0]*f,y-b[3]*f,x+b[2]*f,y-b[1]*f];});
 return [Math.min(...all.map(b=>b[0])),Math.min(...all.map(b=>b[1])),Math.max(...all.map(b=>b[2])),Math.max(...all.map(b=>b[3]))];
};
const pointBox=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));
const pointSeg=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],den=x*x+y*y,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/den)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);};
const crosses=(a,b,r)=>{let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<r[j]||a[j]>r[j+2])return false;}else{let x=(r[j]-a[j])/d,y=(r[j+2]-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;};
const segBox=(a,b,r)=>crosses(a,b,r)?0:Math.min(pointBox(a,r),pointBox(b,r),...[[r[0],r[1]],[r[0],r[3]],[r[2],r[1]],[r[2],r[3]]].map(p=>pointSeg(p,a,b)));
const fixedText={
 'input-basis-label-e1':'e_1','input-basis-label-e2':'e_2','image-basis-label-e1':String.raw`M e_1`,'image-basis-label-e2':String.raw`M e_2`,
 'input-slice-length':'1','image-slice-length':String.raw`\animnum{w}`,'height-one':'1','height-name':String.raw`\text{height}`,
 'input-unit-name':String.raw`\text{one area unit}`,'input-area':String.raw`\text{area}=1`,'coordinate-map':String.raw`M(x,y)=(ax+sy,y)`,
 'current-matrix':String.raw`M=\begin{pmatrix}\animnum{a}&\animnum{s}\\0&1\end{pmatrix}`,'signed-determinant':String.raw`\det M=\animnum{d}`,
 'orientation-sign-positive':'+','orientation-sign-negative':'-'
};
const areaBefore=String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\animpart{product}{\animnum{w}\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`;
const areaGap=String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`;
const areaAfter=String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\rlap{\kern0.95em\animpart{magnitude}{|\det M|}}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`;
const metrics={maxVertexMapError:0,maxMeshMapError:0,maxSignedAreaError:0,maxSliceWidthError:0,maxSliceIncidenceError:0,maxTileSumError:0,maxSingularDistance:0,maxBasisIncidenceError:0};
const closest=new Map(),collisions=new Map(),glyphCollisions=new Map(),samples=[],witnessTimes=[4,8,12.4,15.4,18,25,28,35,40,44.8,48.8,49,50,52,52.2,56.2,60.4,61,67.2,67.5,67.8,68,76];
const record=(label,object,gap,time)=>{const key=label+'|'+object,old=closest.get(key);if(!old||gap<old.clearancePixels)closest.set(key,{label,object,clearancePixels:gap,time});if(gap<2&&!collisions.has(key))collisions.set(key,{label,object,gap,time});};
let stableInput,stableIds;
for(let i=0;i<=9120;i++){
 const t=i/120,f=evaluateScene(c,t),get=id=>f.elements.find(e=>e.id===id);near(f.camera.height,720);same(f.camera.target,[0,0]);
 if(t<.1){assert.equal(f.elements.length,0);continue;}
 const a=get('current-matrix').geometry.numbers.a,k=get('current-matrix').geometry.numbers.s;
 assert.ok(a>=-1.500000001&&a<=1.500000001);assert.ok(k>=0&&k<=.700000001);
 const currentInput=f.elements.filter(e=>e.id.startsWith('input-')).map(e=>({...e,opacity:undefined}));
 if(!stableInput)stableInput=currentInput;else assert.deepEqual(currentInput,stableInput);
 const materialIds=f.elements.filter(e=>/^(input|image)-(tile|row|slice|vertex|basis|edge)/.test(e.id)).map(e=>e.id).sort();
 if(!stableIds)stableIds=materialIds;else assert.deepEqual(materialIds,stableIds);
 for(const name of ['input','image']){
  const o=name==='input'?X:Z,v=name==='input'?1:a,shear=name==='input'?0:k;
  const cornerParam=[[0,0],[1,0],[1,1],[0,1]],vtx=cornerParam.map((p,j)=>{const actual=pixel(get(name+'-vertex-'+j)),want=expected(o,...p,v,shear);metrics.maxVertexMapError=Math.max(metrics.maxVertexMapError,Math.hypot(actual[0]-want[0],actual[1]-want[1]));same(actual,want);return actual;});
  metrics.maxSignedAreaError=Math.max(metrics.maxSignedAreaError,Math.abs(signedArea(vtx)/L**2-v));
  if(name==='image'){
   for(const [edge,from,to] of [['bottom',0,1],['right',1,2],['top',3,2],['left',0,3]]){const q=points(get('image-edge-'+edge));same(q[0],vtx[from]);same(q[1],vtx[to]);}
  }else points(get('input-unit-outline')).forEach((p,j)=>same(p,vtx[j]));
  for(const [basis,j] of [['e1',1],['e2',3]]){const q=points(get(name+'-basis-'+basis));same(q[0],vtx[0]);same(q[1],vtx[j]);metrics.maxBasisIncidenceError=Math.max(metrics.maxBasisIncidenceError,Math.hypot(q[0][0]-vtx[0][0],q[0][1]-vtx[0][1]),Math.hypot(q[1][0]-vtx[j][0],q[1][1]-vtx[j][1]));}
  const slice=points(get(name+'-slice'));same(slice[0],expected(o,0,.5,v,shear));same(slice[1],expected(o,1,.5,v,shear));
  metrics.maxSliceWidthError=Math.max(metrics.maxSliceWidthError,Math.abs(Math.hypot(slice[1][0]-slice[0][0],slice[1][1]-slice[0][1])/L-Math.abs(v)));
  for(let j=0;j<2;j++){same(pixel(get(name+'-slice-end-'+j)),slice[j]);metrics.maxSliceIncidenceError=Math.max(metrics.maxSliceIncidenceError,pointSeg(slice[j],vtx[j?1:0],vtx[j?2:3]));}
  for(let j=1;j<6;j++)if(j!==3){const q=points(get(name+'-row-'+j));same(q[0],expected(o,0,j/6,v,shear));same(q[1],expected(o,1,j/6,v,shear));near(q[1][1],q[0][1]);}
  let sum=0;
  for(let r=0;r<4;r++)for(let col=0;col<4;col++){
   const tile=points(get(name+'-tile-'+r+'-'+col)),q=[[col/4,r/4],[(col+1)/4,r/4],[(col+1)/4,(r+1)/4],[col/4,(r+1)/4]];
   q.forEach((p,j)=>{const want=expected(o,...p,v,shear);metrics.maxMeshMapError=Math.max(metrics.maxMeshMapError,Math.hypot(tile[j][0]-want[0],tile[j][1]-want[1]));same(tile[j],want);});
   near(signedArea(tile)/L**2,v/16);sum+=signedArea(tile)/L**2;
   if(col<3){const next=points(get(name+'-tile-'+r+'-'+(col+1)));same(tile[1],next[0]);same(tile[2],next[3]);}
   if(r<3){const next=points(get(name+'-tile-'+(r+1)+'-'+col));same(tile[3],next[0]);same(tile[2],next[1]);}
   if(name==='image'&&t>=49&&t<=52)for(const p of tile)metrics.maxSingularDistance=Math.max(metrics.maxSingularDistance,pointSeg(p,vtx[0],vtx[3]));
  }
  metrics.maxTileSumError=Math.max(metrics.maxTileSumError,Math.abs(sum-v));
 }
 near(get('image-slice-length').geometry.numbers.w,Math.abs(a));
 if(get('image-area')){
  const e=get('image-area');near(e.geometry.numbers.A,Math.abs(a));if(e.geometry.numbers.w!==undefined)near(e.geometry.numbers.w,Math.abs(a));
  same(pixel(e),[Z+L*(a+k)/2-150,597]);
 }
 if(get('signed-determinant'))near(get('signed-determinant').geometry.numbers.d,a);
 if(t>=49&&t<=52){near(a,0);near(signedArea([0,1,2,3].map(j=>pixel(get('image-vertex-'+j)))),0);}
 if(t>52)assert.ok(a<=0);if(t>=60.4)near(a,-1.5);
 for(const polarity of ['positive','negative']){
  const arc=get('orientation-'+polarity);if(arc&&arc.opacity>.01){assert.ok(polarity==='positive'?a>0:a<0);const q=points(arc),u=points(get('image-basis-e1')),v=points(get('image-basis-e2'));near(pointSeg(q[0],...u),0);near(pointSeg(q.at(-1),...v),0);const angles=q.map(p=>Math.atan2(B-p[1],p[0]-Z));for(let j=1;j<angles.length;j++)assert.ok(polarity==='positive'?angles[j]>=angles[j-1]-1e-10:angles[j]<=angles[j-1]+1e-10);}
 }
 const labels=f.elements.filter(e=>e.geometry.kind==='latex'&&e.opacity>.05);
 for(const e of labels){
  const expectedTex=e.id==='image-area'?(t>=68?areaAfter:t>=67.5?areaGap:areaBefore):fixedText[e.id];assert.equal(e.geometry.tex,expectedTex,`text ${e.id} at ${t}`);
  for(const g of e.morph?[e.morph.from,e.morph.to]:[e.geometry]){assert.ok(!/[\u0000-\u001f]/.test(g.tex));if(e.id==='image-area')assert.ok([areaBefore,areaGap,areaAfter].includes(g.tex));}
  const b=bounds(e);assert.ok(b[0]>20&&b[2]<1260&&b[1]>54&&b[3]<630,`stage/control overlap ${e.id} at ${t}: ${b}`);
  for(const o of f.elements.filter(o=>o.opacity>.05&&!o.id.startsWith('grid-'))){
   if(o.geometry.points&&o.stroke!=='none'&&o.strokeWidth>0&&o.scale>1e-9){const q=points(o),n=q.length+(o.geometry.closed?1:0);for(let j=1;j<n;j++)record(e.id,o.id,segBox(q[j-1],q[j%q.length],b)-o.strokeWidth*o.scale/2,t);if(o.geometry.kind==='arrow')record(e.id,o.id+'-arrowhead',pointBox(q.at(-1),b)-o.strokeWidth*2.6*o.scale,t);}
   if(o.geometry.kind==='circle')record(e.id,o.id,pointBox(pixel(o),b)-o.geometry.radius*o.scale,t);
  }
 }
 for(let a=0;a<labels.length;a++)for(let b=a+1;b<labels.length;b++){const u=bounds(labels[a]),v=bounds(labels[b]);if(u[0]<v[2]&&u[2]>v[0]&&u[1]<v[3]&&u[3]>v[1]){const key=labels[a].id+'|'+labels[b].id;if(!glyphCollisions.has(key))glyphCollisions.set(key,{time:t,a:labels[a].id,b:labels[b].id});}}
 if(witnessTimes.some(v=>Math.abs(v-t)<1e-8))samples.push({time:t,a,s:k,area:Math.abs(a),determinant:a,imageVertices:[0,1,2,3].map(j=>pixel(get('image-vertex-'+j))),slice:points(get('image-slice')),labels:labels.map(e=>({id:e.id,tex:e.geometry.tex,numbers:e.geometry.numbers,boundsPixels:bounds(e)}))});
}
near(c.duration,76);assert.ok(metrics.maxSingularDistance<1e-8);
const nearest=[...closest.values()].sort((a,b)=>a.clearancePixels-b.clearancePixels).slice(0,36),issues=[...collisions.values()],glyphIssues=[...glyphCollisions.values()];
const relations=['all material vertices and all sixteen mesh tiles follow current M_(a,s) with native vertex interpolation, including zero and reflection','four image outline edges connect the actual current corners without outline rematching','selected and scaffold slice endpoints remain on image boundary edges; their current unsigned lengths equal |a|','each basis arrow tip meets its identified current corner; zero first basis is actually length zero','common tiled region collapses into one line for49–52s, with every tile having exactly zero area','counterclockwise and clockwise order arcs start on the current first basis and end on the current second basis, and are absent at singularity','numeric matrix, area factors, area result and signed determinant agree with the same actual current geometry'];
const report={source_sha256:sha,duration:76,status:issues.length||glyphIssues.length?'native label repair needed':'native checks passed; fresh render inspection pending',sampleRateHz:120,sampleCount:9121,metrics,criticalCompiledText:{...fixedText,imageAreaBefore:areaBefore,imageAreaGap:areaGap,imageAreaAfter:areaAfter},closestGlyphStrokeApproaches:nearest,labelStrokeCollisions:issues,labelLabelCollisions:glyphIssues,visibleRelations:relations,samples,combinedDisplayMeaning:{shear:'All horizontal widths remain1 with unchanged height1; area expression only appears after the operation.',scale:'Both current width factor and area result equal positive a; matrix and material interpolate together.',singular:'a=0, selected slice is a point, filled tiles are collinear, M e1 has zero length, area=0×1=0 and det M=0.',negative:'Width and area are |a|; the determinant is a<0. Clockwise ordered-basis arc establishes the sign convention.',final:'Area, both equal signs and the unchanged1.50 result keep exact glyph anchors. The old product fades out before the new magnitude appears, with only the reserved operand slot briefly empty at67.5. The settled expression is area=|det M|=1.50 beside det M=−1.50.'},limits:'Native state and native glyph geometry only. No repaired-source native images or playback inspected by author yet. Quiet global grid excluded from glyph collision checks; every other stroke/guide/enclosing outline, arrowhead and endpoint dot included. Translucent material behind local glyphs is intentional. Displayed numbers round to two decimals. Additional intra-expression and unchanged-state checks are in scene-repair-verification.json.'};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
await fs.writeFile(new URL('scene-glyph-verification.json',dir),JSON.stringify({source_sha256:sha,criticalCompiledText:report.criticalCompiledText,closestGlyphStrokeApproaches:nearest,collisions:issues,labelLabelCollisions:glyphIssues,samples},null,2));
await fs.writeFile(new URL('scene-motion-verification.json',dir),JSON.stringify({source_sha256:sha,sampleRateHz:120,sampleCount:9121,metrics,visibleRelations:relations,zeroScaleRotation:'Horizontal primitive rotation switches only at52s while every affected scale is exactly zero; actual transformed endpoints verified through all samples.'},null,2));
for(const [name,t] of [['scene-initial',0],['scene-setup',8],['scene-singular',50],['scene-endpoint',76]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({source_sha256:sha,time:t,frame:evaluateScene(c,t)},null,2));
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify({source:'scene.js',source_sha256:sha,duration:76,revision:'r1',repairs:['DA-R0-01 / DET-FULL-R0-01'],status:'source frozen after native checks; repaired-source render inspection pending',setup:[8],hardestInterior:[25,35,50,56.2,61,67.2,67.5,67.8],result:[68,76],viewports:[[1280,720],[1530,1039]],closestGlyphStrokeApproaches:nearest.slice(0,10),visibleRelations:relations,request:'Supply current-source native PNGs with controls, especially67.2/67.5/67.8/68 plus setup8, singular50, context61 and endpoint76/tall76. Author will inspect EVERY supplied current image and save repaired-source receipt before independent full gate.'},null,2));
console.log(JSON.stringify({sha,duration:c.duration,metrics,closest:nearest.slice(0,12),issues,glyphIssues},null,2));
assert.equal(issues.length,0);assert.equal(glyphIssues.length,0);
