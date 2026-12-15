import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileSource,evaluateScene} from '../../../output/methanol-astra/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const dir=new URL('./',import.meta.url),source=await fs.readFile(new URL('proof.js',dir),'utf8'),sha=createHash('sha256').update(source).digest('hex'),c=await compileSource(source);
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const pts=e=>{let p=e.geometry.points;if(e.morph){const m=e.morph;p=m.from.points.map((v,i)=>v.map((x,j)=>x+(m.to.points[i][j]-x)*m.progress));}return p.map(v=>[e.position[0]+v[0],e.position[1]+v[1]]);};
const boundCache=new Map();
const bounds=e=>{const key=e.geometry.tex+'|'+e.geometry.fontSize;let b=boundCache.get(key);if(!b){const p=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()).map(v=>[v[0]*e.geometry.fontSize,v[1]*e.geometry.fontSize]);b=[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];boundCache.set(key,b);}return b.map((x,i)=>x+e.position[i%2]);};
function segmentBox(a,b,box,pad=0){let lo=0,hi=1;for(let j=0;j<2;j++){const l=box[j]-pad,h=box[j+2]+pad,d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<l||a[j]>h)return false;}else{let x=(l-a[j])/d,y=(h-a[j])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return true;}
const collisions=[],glyphOverlap=[],witnesses=[],textChecks={};let maxPairError=0,maxSpacingError=0,maxAttachmentError=0,minimumStageMargin=Infinity,minApproach={distance:Infinity};
const frame=t=>evaluateScene(c,t),f0=frame(1),get=(f,id)=>f.elements.find(e=>e.id===id);
// Oracle depends on canonical RNA complementarity and displayed orientation,
// not the anticodon sequence supplied by the author.
const complementaryBase={A:'U',U:'A',C:'G',G:'C'};
const base=e=>{const m=/^\\mathrm\{([AUCG])\}$/.exec(e.geometry.tex);assert.ok(m,`not an RNA base: ${e.id}`);return m[1];};
const checkComplementarity=f=>{
 const E=id=>get(f,id);
 assert.equal(E('mrna-five').geometry.tex,"5'");assert.equal(E('mrna-three').geometry.tex,"3'");assert.ok(E('mrna-five').position[0]<E('mrna-three').position[0]);
 for(const [name,codon] of [['gly',2],['lys',3]]){
  assert.equal(E('anticodon-3-'+name).geometry.tex,"3'");assert.equal(E('anticodon-5-'+name).geometry.tex,"5'");assert.ok(E('anticodon-3-'+name).position[0]<E('anticodon-5-'+name).position[0]);
  for(let j=0;j<3;j++){const a=E(`anticodon-${name}-${j}`),m=E(`codon-${codon}-${j}`);near(a.position[0],m.position[0]);assert.equal(base(a),complementaryBase[base(m)],`${name} pair ${j}: codon ${base(m)} must pair with ${complementaryBase[base(m)]}`);}
 }
};
near(c.duration,8);assert.equal(frame(0).elements.length,0);
for(let k=0;k<=960;k++){
 const t=k/120,f=frame(t);if(t<.15)continue;
 const E=id=>get(f,id),dx=E('codon-0-0').position[0]-get(f0,'codon-0-0').position[0];
 for(let n=0;n<5;n++)for(let j=0;j<3;j++){const e=E(`codon-${n}-${j}`),orig=get(f0,e.id);near(e.position[0]-orig.position[0],dx);near(e.position[1],orig.position[1]);assert.equal(e.geometry.tex,orig.geometry.tex);if(j<2)maxSpacingError=Math.max(maxSpacingError,Math.abs(E(`codon-${n}-${j+1}`).position[0]-e.position[0]-32));}
 checkComplementarity(f);
 for(const [name,codon] of [['gly',2],['lys',3]])for(let j=0;j<3;j++){const a=E(`anticodon-${name}-${j}`),b=E(`codon-${codon}-${j}`),pair=pts(E(`pair-${name}-${j}`));maxPairError=Math.max(maxPairError,Math.abs(a.position[0]-b.position[0]),Math.abs(pair[0][0]-b.position[0]));}
 const old=E('attachment-gly'),bond=E('peptide-bond-23');assert.equal(Boolean(old),t<2.9-1e-10);assert.equal(Boolean(bond),t>=2.9-1e-10);
 const gly=pts(E('trna-gly')),lys=pts(E('trna-lys')),a=pts(E('attachment-lys'));maxAttachmentError=Math.max(maxAttachmentError,Math.hypot(a[1][0]-lys[0][0],a[1][1]-lys[0][1]));
 if(old){const op=pts(old),bead=E('peptide-residue-2');maxAttachmentError=Math.max(maxAttachmentError,Math.hypot(op[1][0]-gly[0][0],op[1][1]-gly[0][1]),Math.abs(op[0][0]-bead.position[0]),Math.abs(op[0][1]-bead.position[1]+14));}
 else {const bp=pts(bond),bead=E('peptide-residue-2'),incoming=E('incoming-lys-residue');near(bp[0][0]-bead.position[0],12);near(bp[0][1]-bead.position[1],-7);near(bp[1][0]-incoming.position[0],-12);near(bp[1][1]-incoming.position[1],7);}
 for(let n=0;n<3;n++){const a=E('peptide-residue-'+n),b=E('peptide-residue-0'),a0=get(f0,a.id),b0=get(f0,b.id);near(a.position[0]-b.position[0],a0.position[0]-b0.position[0]);near(a.position[1]-b.position[1],a0.position[1]-b0.position[1]);assert.equal(a.fill,'#FFAC66');}
 const labels=f.elements.filter(e=>e.opacity>.01&&e.geometry.kind==='latex'),lines=f.elements.filter(e=>e.opacity>.01&&e.geometry.points);
 for(const e of labels){assert.ok(!e.morph,`unexpected internal glyph morph ${e.id}`);assert.ok(!/[\x00-\x1f]/.test(e.geometry.tex));textChecks[e.id]=e.geometry.tex;const b=bounds(e);minimumStageMargin=Math.min(minimumStageMargin,b[0]+640,640-b[2],316-b[3],b[1]+280);assert.ok(b[0]>-640&&b[2]<640&&b[3]<316&&b[1]>-280,`bounds ${t} ${e.id} ${b}`);
  for(const o of lines){const p=pts(o);for(let j=1;j<p.length;j++){if(segmentBox(p[j-1],p[j],b,o.strokeWidth/2))collisions.push({t,label:e.id,line:o.id});let lo=0,hi=100;if(!segmentBox(p[j-1],p[j],b,hi))continue;for(let z=0;z<14;z++){const m=(lo+hi)/2;if(segmentBox(p[j-1],p[j],b,m))hi=m;else lo=m;}const distance=hi-o.strokeWidth/2;if(distance<minApproach.distance)minApproach={time:t,label:e.id,stroke:o.id,distance};}}
  for(const o of f.elements.filter(o=>o.geometry.kind==='circle'&&o.opacity>.01)){const p=o.position,dx=Math.max(b[0]-p[0],0,p[0]-b[2]),dy=Math.max(b[1]-p[1],0,p[1]-b[3]);if(Math.hypot(dx,dy)<o.geometry.radius)collisions.push({t,label:e.id,circle:o.id});}
 }
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=bounds(labels[i]),b=bounds(labels[j]);if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])glyphOverlap.push({t,a:labels[i].id,b:labels[j].id});}
 if([.7,1.5,2.2,2.89,2.9,3.4,4.2,5,5.8,8].some(v=>Math.abs(t-v)<1e-6))witnesses.push({time:t,mrnaShift:dx,owner:old?'Gly':'Lys',peptideLength:old?3:4,glyAnticodonX:E('anticodon-gly-1').position[0]+640,lysAnticodonX:E('anticodon-lys-1').position[0]+640,internalGlyphLayers:labels.map(e=>({id:e.id,tex:e.geometry.tex,layers:1,morph:false}))});
}
near(maxPairError,0);near(maxSpacingError,0);near(maxAttachmentError,0);
const end=frame(8);near(get(end,'codon-4-1').position[0]+640,890);near(get(end,'anticodon-lys-1').position[0]+640,700);near(get(end,'anticodon-gly-1').position[0]+640,510);
const dedup=a=>[...new Map(a.map(x=>[JSON.stringify({...x,t:0}),x])).values()];
const r0Sha='9e10322f2843964908895f6b75e212bcaa74665c23daecaf0e7de3a3a89b3b71';
const r0Source=await fs.readFile(new URL('r0-'+r0Sha+'/proof.js',dir),'utf8');
assert.equal(source,r0Source.replace("[700,'gly','CCU',C.gly]","[700,'gly','CCA',C.gly]"),'repair exceeded single-base source change');
const r0=await compileSource(r0Source);
assert.throws(()=>checkComplementarity(evaluateScene(r0,1.5)),/gly pair 2: codon U must pair with A/);
for(let k=0;k<=960;k++){
 const before=evaluateScene(r0,k/120),after=frame(k/120),changed=get(before,'anticodon-gly-2');
 if(changed){assert.equal(changed.geometry.tex,String.raw`\mathrm{U}`);changed.geometry.tex=String.raw`\mathrm{A}`;}
 assert.deepEqual(after,before,`unaffected state changed at ${k/120}`);
}
const report={sourceSha256:sha,duration:c.duration,status:'native only; visually uninspected',sampleCount:961,checks:{intactMRNA:true,fixedTripletFrame:true,antiparallelPairing:true,exactOneCodonShift:true,uniquePeptideIdentity:true,exactOwnershipSwitch:true,selectedAttachmentIncidence:true,immutableCompiledText:true,noInternalGlyphCrossfade:true},metrics:{maxPairError,maxSpacingError,maxAttachmentError,minimumStageMargin,closestGlyphStrokeApproach:minApproach},compiledText:textChecks,collisions:dedup(collisions),glyphOverlap:dedup(glyphOverlap),witnesses,limits:'Geometry is schematic, not atomistic. Numerical evidence does not certify rendered meaning, pacing or style. Native browser witnesses pending.'};
report.checks.independentCanonicalRNAComplementarity=true;
report.repair={previousSourceSha256:r0Sha,trigger:'production source preflight before author image inspection',mutation:'anticodon-gly-2 U to A only',originalRejectedByNewOracle:true,unchangedNativeFramesExceptAllowedLetter:961,allOtherPropertiesUnchanged:true};
await fs.writeFile(new URL('proof-subject-verification.json',dir),JSON.stringify(report,null,2));
for(const [name,t] of [['proof-initial',0],['proof-endpoint',8]])await fs.writeFile(new URL(name+'.json',dir),JSON.stringify({sourceSha256:sha,time:t,executedFrame:frame(t)},null,2));
await fs.writeFile(new URL('proof-review-request.json',dir),JSON.stringify({topic:'translation-frame',candidate:'proof',source:'proof.js',sourceSha256:sha,source_sha256:sha,duration:8,skillVersion:'v5',status:'source frozen; native browser captures requested; no author rendered receipt yet',setup:[0,.7,1.5],hardestInterior:[2.2,2.89,2.9,3.4,5],result:[5.8,8],closestGlyphStrokeApproach:minApproach,visibleRelations:['GGU/CCA and AAA/UUU antiparallel three-position pairing persists during translation','chain identity and donor attachment while acceptor arm bends','old attachment vanishes exactly as new peptide bond appears; incoming amino-acid linkage remains','mRNA and both tRNAs move exactly190px, unchanged ribosome exposes UCU at A'],viewports:[[1280,720],[1530,1039]],controls:{navigation:[0,44],transport:[640,720]},internalGlyphLayers:'Every live LaTeX object checked at120Hz: single immutable layer; no text/formula morph.',request:'Actual native browser JPGs of setup, interior transfer, attachment change, interior translocation and result; author must view every supplied image.'},null,2));
console.log(JSON.stringify({sha,metrics:report.metrics,collisions:report.collisions,glyphOverlap:report.glyphOverlap},null,2));assert.equal(report.collisions.length,0);assert.equal(report.glyphOverlap.length,0);
