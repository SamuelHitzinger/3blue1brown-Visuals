// Declarative 3D geometry. Coordinates/radii are numbers or Desmos LaTeX strings.
const copy=x=>structuredClone(x);
export const numberLatex=x=>String(x).replace(/e([+-]?\d+)$/i,(_,exponent)=>`\\cdot10^{${Number(exponent)}}`);
const scalar=x=>{if(typeof x==='number'&&Number.isFinite(x))return numberLatex(x);if(typeof x==='string'&&x.length&&x.length<10000)return x;throw Error('Coordinate/radius must be finite number or LaTeX string.');};
const xyz=v=>{if(!Array.isArray(v)||v.length!==3)throw Error('Expected XYZ triple.');return v.map(scalar);};
const vector=v=>'('+v.join(',')+')';
const idPattern=/^[A-Za-z0-9_-]{1,80}$/;
const variablePattern=/^[A-Za-z](?:_\{[A-Za-z0-9]+\})?$/;
const styles=['color','lineWidth','lineOpacity','pointSize','pointOpacity','surfaceOpacity','hidden'];
function rotate(p,rotation){if(!rotation)return p;const a=scalar(rotation.angle??'a'),b=scalar(rotation.tilt??0);const [x,y,z]=p;const X=`(${x})\\cos(${a})-(${y})\\sin(${a})`,Y=`(${x})\\sin(${a})+(${y})\\cos(${a})`;return [X,`(${Y})\\cos(${b})-(${z})\\sin(${b})`,`(${Y})\\sin(${b})+(${z})\\cos(${b})`];}
const elementStyles={H:['#dbe6ef',0.18],C:['#34465a',0.32],N:['#3777d5',0.31],O:['#df4c4c',0.30],S:['#e6bf37',0.36],P:['#e68a32',0.35],F:['#78bf65',0.28],Cl:['#48a562',0.35]};
export function moleculeObjects(m){
 if(!Array.isArray(m.atoms)||!m.atoms.length||m.atoms.length>2000)throw Error('Molecule requires 1–2000 atoms with supplied XYZ coordinates.');
 const atoms=new Map(),objects=[];
 for(const a of m.atoms){if(!idPattern.test(a.id)||atoms.has(a.id)||!Array.isArray(a.position)||a.position.length!==3||!a.position.every(Number.isFinite))throw Error('Invalid/duplicate atom id or coordinate.');atoms.set(a.id,a);const [color,radius]=elementStyles[a.element]||['#9e8bc5',0.32];objects.push({id:'atom-'+a.id,type:'sphere',center:a.position,radius:a.radius??radius,color:a.color??color});}
 for(const [i,b] of (m.bonds||[]).entries()){
  const a=atoms.get(b.from),c=atoms.get(b.to),order=b.order??1;if(!a||!c||a===c||![1,2,3].includes(order))throw Error('Invalid molecule bond.');
  const d=c.position.map((n,k)=>n-a.position[k]),norm=Math.hypot(...d);if(norm<1e-6)throw Error('Zero-length molecule bond.');
  const basis=Math.abs(d[2]/norm)<0.9?[0,0,1]:[0,1,0];const cross=[d[1]*basis[2]-d[2]*basis[1],d[2]*basis[0]-d[0]*basis[2],d[0]*basis[1]-d[1]*basis[0]],n=Math.hypot(...cross);
  for(let j=0;j<order;j++){const off=cross.map(x=>x/n*(j-(order-1)/2)*0.12);objects.push({id:`bond-${i}-${j}`,type:'segment',from:a.position.map((x,k)=>x+off[k]),to:c.position.map((x,k)=>x+off[k]),color:b.color||'#9daebc',lineWidth:b.width??1.4});}
 }
 return objects;
}
export function compileScene(input){
 const s=copy(input);if(!s||typeof s!=='object')throw Error('Scene object required.');
 if(s.recipe==='slider-crank'&&(!(s.parameters.c>0)||!(s.parameters.l>s.parameters.c)))throw Error('Connecting rod l must be longer than crank c > 0.');
 const objects=[...(s.objects||[]),...(s.molecule?moleculeObjects(s.molecule):[])];if(objects.length>5000)throw Error('Scene exceeds 5000 objects.');
 const expressions=[];const seen=new Set();
 for(const [name,value] of Object.entries(s.parameters||{})){if(!variablePattern.test(name)||['x','y','z','r'].includes(name)||!Number.isFinite(value))throw Error('Parameters require non-coordinate scalar LaTeX names and finite values; x/y/z/r are reserved.');expressions.push({id:'parameter:'+name,latex:`${name}=${numberLatex(value)}`});}
 for(const o of objects){
  if(!idPattern.test(o.id)||seen.has(o.id))throw Error('Invalid/duplicate scene object id.');seen.add(o.id);
  const style=Object.fromEntries(styles.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));const e={id:'object:'+o.id,...style};const transform=p=>rotate(xyz(p),o.rotation??s.rotation);
  if(o.type==='sphere'){const c=transform(o.center??[0,0,0]),r=scalar(o.radius??1);if(typeof o.radius==='number'&&o.radius<=0)throw Error('Sphere radius must be positive.');e.latex=['x','y','z'].map((v,i)=>`(${v}-(${c[i]}))^2`).join('+')+`=(${r})^2`;}
  else if(o.type==='point'){e.latex=vector(transform(o.position));}
  else if(o.type==='segment'){const a=transform(o.from),b=transform(o.to);e.latex=vector(a.map((x,i)=>`(1-t)(${x})+t(${b[i]})`));e.parametricDomain={min:'0',max:'1'};}
  else if(o.type==='curve'){e.latex=vector(transform(o.xyz));e.parametricDomain={min:scalar(o.domain?.min??0),max:scalar(o.domain?.max??'2\\pi')};}
  else if(o.type==='surface'){if(typeof o.latex!=='string')throw Error('Surface needs implicit LaTeX.');if(o.rotation||s.rotation)throw Error('Surface rotation must be expressed in its LaTeX.');e.latex=o.latex;}
  else throw Error('Object type must be sphere, point, segment, curve or surface.');
  expressions.push(e);
 }
 const extent=s.extent??5;if(!Number.isFinite(extent)||extent<=0)throw Error('Scene extent must be positive.');
 let bounds={xmin:-extent,xmax:extent,ymin:-extent,ymax:extent,zmin:-extent,zmax:extent};
 if(s.bounds){for(const axis of ['x','y','z'])if(!Number.isFinite(s.bounds[axis+'min'])||!Number.isFinite(s.bounds[axis+'max'])||s.bounds[axis+'max']<=s.bounds[axis+'min'])throw Error('Invalid XYZ bounds.');bounds=copy(s.bounds);}
 return {spec:s,expressions,bounds,objectCount:objects.length,parameterNames:Object.keys(s.parameters||{})};
}
export function mergeScene(current,patch={}){
 const s=copy(current);if(!s)throw Error('No structured scene to update.');
 if(patch.parameters)s.parameters={...s.parameters,...copy(patch.parameters)};
 if(patch.removeParameters)for(const name of patch.removeParameters)delete s.parameters?.[name];
 if(patch.objects){s.objects??=[];for(const o of patch.objects){const i=s.objects.findIndex(x=>x.id===o.id);if(i<0)s.objects.push(copy(o));else s.objects[i]={...s.objects[i],...copy(o)};}}
 if(patch.removeIds)s.objects=(s.objects||[]).filter(o=>!patch.removeIds.includes(o.id));
 for(const key of ['extent','bounds','rotation','molecule','recipe'])if(patch[key]!==undefined)s[key]=copy(patch[key]);
 if(patch.animation!==undefined)s.animation=patch.animation===null?null:{...s.animation,...copy(patch.animation)};
 return s;
}
export function makeRecipe(name){
 const s={recipe:name,parameters:{a:0},objects:[],animation:{variable:'a',speed:0.7},extent:1.5};
 if(name==='sphere'){
  s.rotation={angle:'a',tilt:0.45};const palette=['#29b6c9','#559ee8','#a17ee5','#ed6863','#edac43','#54bfa6'];
  for(let k=0;k<6;k++){const p=k*Math.PI/6;s.objects.push({id:'meridian-'+k,type:'curve',xyz:[`${numberLatex(Math.cos(p))}\\cos(t)`,`${numberLatex(Math.sin(p))}\\cos(t)`,'\\sin(t)'],color:palette[k],lineWidth:1.5});}
  for(let k=-2;k<=2;k++){const p=k*Math.PI/6;s.objects.push({id:'latitude-'+(k+2),type:'curve',xyz:[`${Math.cos(p)}\\cos(t)`,`${Math.cos(p)}\\sin(t)`,Math.sin(p)],color:'#8ca6ba',lineWidth:0.8});}
  s.objects.push({id:'marker',type:'sphere',center:[1,0,0],radius:0.065,color:'#ef6945'});
 }else if(name==='solar-system'){
  s.extent=14.6;s.animation.speed=0.4;s.objects.push({id:'sun',type:'sphere',center:[0,0,0],radius:1.1,color:'#ffb735'});
  const names=['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune'],radii=[2.05,3.1,4.25,5.45,7.15,9.15,11.15,13.2],periods=[0.241,0.615,1,1.881,11.86,29.46,84.01,164.8],sizes=[.16,.25,.27,.2,.65,.55,.4,.4],colors=['#b6b3ae','#e9ba78','#2f9cff','#e9754f','#d6a87b','#edcf8f','#77d9de','#5578e7'];
  names.forEach((id,i)=>{const r=radii[i],q=`(${1/periods[i]**.28}a+${i*2.2+.3})`,x=`${r}\\cos${q}`,y=`${r}\\sin${q}`;s.objects.push({id:'orbit-'+id,type:'curve',xyz:[`${r}\\cos(t)`,`${r}\\sin(t)`,0],color:colors[i],lineWidth:.3});s.objects.push({id,type:'sphere',center:[x,y,0],radius:sizes[i],color:colors[i]});if(id==='saturn')for(const [j,d]of[.8,.95,1.1].entries())s.objects.push({id:'saturn-ring-'+j,type:'curve',xyz:[`${x}+${d}\\cos(t)`,`${y}+${d*Math.cos(.48)}\\sin(t)`,`${d*Math.sin(.48)}\\sin(t)`],lineWidth:.5,color:'#c9ae78'});});
 }else if(name==='slider-crank'){
  s.extent=6;s.parameters={a:0,c:1.5,l:4};const c=['c\\cos(a)','c\\sin(a)',0],p=['c\\cos(a)+\\sqrt{l^2-c^2\\sin(a)^2}',0,0];
  s.objects=[{id:'pivot',type:'sphere',center:[0,0,0],radius:.18,color:'#526677'},{id:'crankpin',type:'sphere',center:c,radius:.2,color:'#eab14c'},{id:'piston',type:'sphere',center:p,radius:.35,color:'#288ebd'},{id:'crank',type:'segment',from:[0,0,0],to:c,color:'#eab14c',lineWidth:3},{id:'rod',type:'segment',from:c,to:p,color:'#587a8d',lineWidth:2.5},{id:'guide-top',type:'segment',from:[1,.55,0],to:[5.9,.55,0],color:'#8d9daa',lineWidth:1},{id:'guide-bottom',type:'segment',from:[1,-.55,0],to:[5.9,-.55,0],color:'#8d9daa',lineWidth:1},{id:'crank-path',type:'curve',xyz:['c\\cos(t)','c\\sin(t)',0],color:'#c5a871',lineWidth:.5}];
 }else if(['benzene','methane'].includes(name)){
  s.extent=name==='benzene'?3.2:2;s.rotation={angle:'a',tilt:.5};s.animation.speed=.4;s.molecule={atoms:[],bonds:[]};
  if(name==='benzene'){for(let i=0;i<6;i++){const a=i*Math.PI/3;s.molecule.atoms.push({id:'c'+i,element:'C',position:[1.4*Math.cos(a),1.4*Math.sin(a),0]},{id:'h'+i,element:'H',position:[2.4*Math.cos(a),2.4*Math.sin(a),0]});s.molecule.bonds.push({from:'c'+i,to:'c'+((i+1)%6),order:i%2?1:2},{from:'c'+i,to:'h'+i});}}
  else{s.molecule.atoms.push({id:'c',element:'C',position:[0,0,0]});[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].forEach((p,i)=>{s.molecule.atoms.push({id:'h'+i,element:'H',position:p.map(v=>v*.64)});s.molecule.bonds.push({from:'c',to:'h'+i});});}
 }else throw Error('Unknown recipe. Use sphere, solar-system, slider-crank, benzene or methane.');
 return s;
}
