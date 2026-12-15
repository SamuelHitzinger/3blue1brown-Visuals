import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('scene.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),c=await compileSource(source);
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`),frame=t=>evaluateScene(c,t),get=(f,id)=>f.elements.find(e=>e.id===id);
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const shiftAt=t=>-150*smooth((t-32)/4)+100*smooth((t-38.8)/1.2)-150*smooth((t-58)/4);
const pts=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>[v[0]+e.position[0],v[1]+e.position[1]]);};
const cache=new Map(),bounds=e=>{const key=e.geometry.tex+'|'+e.geometry.fontSize;let b=cache.get(key);if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[v[0]*e.geometry.fontSize,v[1]*e.geometry.fontSize]);b=[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];cache.set(key,b);}return b.map((x,i)=>x+e.position[i%2]);};
function segmentBox(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const l=box[j]-pad,h=box[j+2]+pad,d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<l||a[j]>h)return false;}else{let x=(l-a[j])/d,y=(h-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;}
const complement={A:'U',U:'A',C:'G',G:'C'},base=e=>{const m=/^\\mathrm\{([AUCG])\}$/.exec(e.geometry.tex);assert.ok(m);return m[1];};
const expectedCodons=['GCU','UUU','GGU','AAA','UCU','GCC'];
const pairedRanges={gly:[12,38],lys:[21,65],ser:[47,70.001]},codonOf={gly:2,lys:3,ser:4};
const collisions=[],overlaps=[],samples=[],texts={};let minMargin=Infinity,closest={distance:Infinity},maxPairError=0,maxFrameError=0,maxAttachError=0;
const times=new Set(Array.from({length:2101},(_,k)=>k/30));for(const [a,b]of [[18,22],[24,28],[32,40],[44,48],[50,54],[58,62]])for(let i=Math.round(a*120);i<=Math.round(b*120);i++)times.add(i/120);
const witnessTimes=[0,1.4,3.5,5,7,12.6,16.5,19.5,21.6,24,25.5,26.99,27,28,32,34,36,38.4,39.4,40.5,45.5,47.6,50,51.5,52.99,53,54,58,60,62,65.5,70];witnessTimes.forEach(t=>times.add(t));
near(c.duration,70);assert.equal(frame(0).elements.length,0);
for(const t of [...times].sort((a,b)=>a-b)){
 const f=frame(t),E=id=>get(f,id);if(t<.2)continue;
 const xr=shiftAt(t);
 const critical={'triplet-meaning':String.raw`3\ \text{bases}=1\ \text{codon}`,'reading-direction':String.raw`5'\;\longrightarrow\;3'`,'teaching-time':String.raw`\text{not to time scale}`,'c-terminus':String.raw`\mathrm{C}`,'n-terminus':String.raw`\mathrm{N}`};
 for(const [id,tex]of Object.entries(critical))if(E(id))assert.equal(E(id).geometry.tex,tex);
 if(t>=10)for(const [site,x]of [['E',490],['P',640],['A',790]])near(E('site-'+site).position[0]+640,x+100*smooth((t-38.8)/1.2));
 for(let k=0;k<6;k++)for(let j=0;j<3;j++){const e=E(`codon-${k}-${j}`);assert.equal(base(e),expectedCodons[k][j]);maxFrameError=Math.max(maxFrameError,Math.abs(e.position[0]+640-(340+150*k+(j-1)*32+xr)));near(e.position[1],-154);}
 const rna=pts(E('mrna-backbone'));near(rna[1][0]-rna[0][0],930);near(E('mrna-three').position[0]-E('mrna-five').position[0],958);assert.equal(E('mrna-five').geometry.tex,"5'");assert.equal(E('mrna-three').geometry.tex,"3'");
 for(const [name,[a,b]]of Object.entries(pairedRanges))if(t>=a&&t<b){
  const left=E('anticodon-3-'+name),right=E('anticodon-5-'+name);assert.equal(left.geometry.tex,"3'");assert.equal(right.geometry.tex,"5'");assert.ok(left.position[0]<right.position[0]);
  for(let j=0;j<3;j++){const anti=E(`anticodon-${name}-${j}`),codon=E(`codon-${codonOf[name]}-${j}`),p=pts(E(`pair-${name}-${j}`));assert.equal(base(anti),complement[base(codon)],`${name} pairing at ${t}`);maxPairError=Math.max(maxPairError,Math.abs(anti.position[0]-codon.position[0]),Math.abs(p[0][0]-codon.position[0]));}
 }
 if(t>=10){
  for(const [name,index]of [['gly',2],['lys',3],['ser',4]])if(E('attachment-'+name)){const ap=pts(E('attachment-'+name)),bp=pts(E('trna-'+name)),rp=E('peptide-residue-'+index).position;near(ap[1][0],bp[0][0]);near(ap[1][1],bp[0][1]);near(ap[0][0],rp[0]);near(ap[0][1],rp[1]-14);}
  const owner=t<27?'gly':t<53?'lys':'ser',last=t<27?2:t<53?3:4,a=pts(E('attachment-'+owner)),trna=pts(E('trna-'+owner)),r=E('peptide-residue-'+last);
  maxAttachError=Math.max(maxAttachError,Math.hypot(a[1][0]-trna[0][0],a[1][1]-trna[0][1]),Math.abs(a[0][0]-r.position[0]),Math.abs(a[0][1]-r.position[1]+14));
  if(t>=27)assert.equal(E('attachment-gly'),undefined);if(t>=53)assert.equal(E('attachment-lys'),undefined);
  assert.equal(Boolean(E('peptide-bond-23')),t>=27);assert.equal(Boolean(E('peptide-bond-34')),t>=53);
  for(let k=0;k<=last;k++){const r=E('peptide-residue-'+k);assert.ok(r);assert.equal(r.fill,'#FFAC66');near(r.geometry.radius,14);}
  const r0=E('peptide-residue-0'),r1=E('peptide-residue-1'),r2=E('peptide-residue-2');near(r1.position[0]-r0.position[0],54);near(r1.position[1]-r0.position[1],20);near(r2.position[0]-r0.position[0],108);near(r2.position[1]-r0.position[1],-20);near(E('n-terminus').position[0]-r0.position[0],-25);near(E('n-terminus').position[1]-r0.position[1],-35);
  near(E('c-terminus').position[0]-r.position[0],-30);near(E('c-terminus').position[1]-r.position[1],-30);
  for(const [id,left,right] of [['peptide-bond-23',2,3],['peptide-bond-34',3,4]])if(E(id)){const p=pts(E(id)),l=E('peptide-residue-'+left),r=E('peptide-residue-'+right);near(p[0][0]-l.position[0],14);near(p[1][0]-r.position[0],-14);near(p[0][1],l.position[1]);near(p[1][1],r.position[1]);}
  for(const [id,l,r]of [['peptide-bond-01',0,1],['peptide-bond-12',1,2]]){const p=pts(E(id));for(const [q,k]of [[p[0],l],[p[1],r]]){const z=E('peptide-residue-'+k).position;assert.ok(Math.abs(Math.hypot(q[0]-z[0],q[1]-z[1])-14)<.5);}}
 }
 const live=f.elements.filter(e=>e.opacity>.01),labels=live.filter(e=>e.geometry.kind==='latex'),lines=live.filter(e=>e.geometry.points),circles=live.filter(e=>e.geometry.kind==='circle');
 for(const e of live){let b;if(e.geometry.kind==='latex')b=bounds(e);else if(e.geometry.points){const ps=pts(e),w=e.strokeWidth/2;b=[Math.min(...ps.map(p=>p[0]))-w,Math.min(...ps.map(p=>p[1]))-w,Math.max(...ps.map(p=>p[0]))+w,Math.max(...ps.map(p=>p[1]))+w];}else if(e.geometry.kind==='circle'){const r=e.geometry.radius;b=[e.position[0]-r,e.position[1]-r,e.position[0]+r,e.position[1]+r];}if(b){minMargin=Math.min(minMargin,b[0]+640,640-b[2],316-b[3],b[1]+280);assert.ok(b[0]>-640&&b[2]<640&&b[3]<316&&b[1]>-280,`stage/control bounds ${t} ${e.id} ${b}`);}}
 for(const e of labels){assert.ok(!e.morph,`internal glyph morph ${e.id}`);assert.ok(!/[\x00-\x1f]/.test(e.geometry.tex));if(texts[e.id])assert.equal(texts[e.id],e.geometry.tex);texts[e.id]=e.geometry.tex;const b=bounds(e);
  for(const o of lines){const p=pts(o);for(let j=1;j<p.length;j++){if(segmentBox(p[j-1],p[j],b,o.strokeWidth/2))collisions.push({time:t,label:e.id,stroke:o.id});if(t%1===0){let lo=0,hi=80;if(!segmentBox(p[j-1],p[j],b,hi))continue;for(let n=0;n<13;n++){const m=(lo+hi)/2;if(segmentBox(p[j-1],p[j],b,m))hi=m;else lo=m;}const d=hi-o.strokeWidth/2;if(d<closest.distance)closest={time:t,label:e.id,stroke:o.id,distance:d};}}}
  for(const o of circles){const p=o.position,dx=Math.max(b[0]-p[0],0,p[0]-b[2]),dy=Math.max(b[1]-p[1],0,p[1]-b[3]);if(Math.hypot(dx,dy)<o.geometry.radius)collisions.push({time:t,label:e.id,circle:o.id});}
 }
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=bounds(labels[i]),b=bounds(labels[j]);if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])overlaps.push({time:t,a:labels[i].id,b:labels[j].id});}
 if(witnessTimes.includes(t))samples.push({time:t,transcriptOffset:xr,peptideOwner:t<10?null:t<27?'gly':t<53?'lys':'ser',peptideLength:t<10?0:t<27?3:t<53?4:5,visibleIds:live.map(e=>e.id),internalGlyphLayers:labels.map(e=>({id:e.id,tex:e.geometry.tex,layers:1,morph:false}))});
}
near(maxPairError,0);near(maxFrameError,0);near(maxAttachError,0);
const end=frame(70);near(get(end,'codon-5-1').position[0],get(end,'site-A').position[0]);near(get(end,'anticodon-ser-1').position[0],get(end,'site-P').position[0]);assert.equal(get(end,'trna-gly'),undefined);assert.equal(get(end,'trna-lys'),undefined);near(get(end,'mrna-five').position[0]+640,30);
const dedup=a=>[...new Map(a.map(x=>{const k={...x};delete k.time;return[JSON.stringify(k),x];})).values()];
const report={sourceSha256:sha,duration:c.duration,status:'native verified only; awaiting actual-browser author inspection',sampleCount:times.size,checks:{independentCanonicalComplementOracle:true,antiparallelOrientation:true,intact18BaseTranscript:true,sixFixedTripletFrames:true,exact150pxShifts:true,coherent100pxReframe:true,twoExactAttachmentSwitches:true,fiveResidueIdentities:true,chainConnectivity:true,nTerminusRetained:true,cTerminusGrows:true,correctSiteOwnership:true,compiledTextImmutable:true,internalSingleGlyphLayers:true,occupiedControlBounds:true},metrics:{maxPairError,maxFrameError,maxAttachError,minMargin,closestGlyphStrokeApproach:closest},collisions:dedup(collisions),glyphOverlap:dedup(overlaps),compiledText:texts,witnesses:samples,limits:'Native geometry/text evidence only; not atomistic kinetics, not a visual/style pass. Canonical host fits tall viewport; actual tall/browser appearance pending.'};
await fs.writeFile(new URL('scene-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t]of[['scene-initial',0],['scene-endpoint',70]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:sha,time:t,executedFrame:frame(t)},null,2));
await fs.writeFile(new URL('scene-critical-states.json',dir),JSON.stringify({sourceSha256:sha,states:witnessTimes.map(time=>({time,frame:frame(time)}))},null,2));
const request={topic:'translation-frame',candidate:'scene',source:'scene.js',sourceSha256:sha,source_sha256:sha,duration:70,skillVersion:'v5',status:'frozen for native browser captures; visually uninspected full lesson',setup:[0,3.5,7,12.6],hardestInterior:[19.5,21.6,25.5,26.99,27,28,34,39.4,45.5,47.6,51.5,52.99,53,54,60],result:[36,62,70],viewports:[[1280,720],[1530,1039]],tallWitnesses:[25.5,51.5,70],controls:{navigation:[0,44],transport:[640,720]},closestGlyphStrokeApproach:closest,visibleRelations:['Actual triplet focus advances right along oriented intactmRNA','GGU/CCA,AAA/UUU,UCU/AGA canonical antiparallel pairing afterarrival','Original3peptide beads andN persist throughC-terminal residue4 and5 addition','Attachment ownership switchesGly→Lys at27s thenLys→Ser at53s before each translocation','Both one-codon shifts keep pairedRNA andtRNAs aligned; entireworld reframe preservesrelative geometry','FinalSer/chain inP,GCCemptyA,all18RNAbases/endlabels visible'],request:'Native source-bound JPEGs at representative setup/interior/exacttransfer-boundaries/reframe/end; every supplied image will be inspected by author. Independent full gates separate.'};
await fs.writeFile(new URL('scene-review-request.json',dir),JSON.stringify(request,null,2));
console.log(JSON.stringify({sha,duration:c.duration,samples:times.size,metrics:report.metrics,collisions:report.collisions,glyphOverlap:report.glyphOverlap},null,2));assert.equal(report.collisions.length,0);assert.equal(report.glyphOverlap.length,0);
