// Integrated native timeline. Atom IDs are the spring host's persistent handles.
export default scene({mode:'3d',orbit:true,end:'hold',background:Color.BLACK},s=>{
  const fuel=s.select('fuel',{label:'Fuel',default:'methanol',options:['methanol','ethanol','methane']});
  const labels=s.toggle('labels',{label:'Atom labels',default:true});
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const R={C:.43,O:.41,H:.27}, colors={C:Color.BLUE,O:Color.RED,H:Color.WHITE};
  const spec={methanol:{C:2,H:8,O:8,nFuel:2,nO2:3,nWater:4,formula:'2\\,\\mathrm{CH_3OH}+3\\,\\mathrm{O_2}',products:'2\\,\\mathrm{CO_2}+4\\,\\mathrm{H_2O}',single:'\\mathrm{CH_3OH}'},
    ethanol:{C:2,H:6,O:7,nFuel:1,nO2:3,nWater:3,formula:'\\mathrm{C_2H_5OH}+3\\,\\mathrm{O_2}',products:'2\\,\\mathrm{CO_2}+3\\,\\mathrm{H_2O}',single:'\\mathrm{C_2H_5OH}'},
    methane:{C:1,H:4,O:4,nFuel:1,nO2:2,nWater:2,formula:'\\mathrm{CH_4}+2\\,\\mathrm{O_2}',products:'\\mathrm{CO_2}+2\\,\\mathrm{H_2O}',single:'\\mathrm{CH_4}'}}[fuel];
  const single={p:{},b:[]}, react={p:{},b:[]}, product={p:{},b:[]};
  function put(m,id,p){m.p[id]=p;}
  function edge(m,a,b,n=1){m.b.push([a,b,n]);}
  if(fuel==='methanol'){
    const xyz=[[-.0503,.6685,0],[-.0503,-.7585,0],[-1.0807,1.0417,0],[.465,1.0417,.8924],[.465,1.0417,-.8924],[.8544,-1.0677,0]];
    ['C1','O1','H1','H2','H3','H4'].forEach((id,i)=>put(single,id,xyz[i]));
    [['C1','O1'],['C1','H1'],['C1','H2'],['C1','H3'],['O1','H4']].forEach(e=>edge(single,...e));
  }else if(fuel==='methane'){
    put(single,'C1',[0,0,0]);
    [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].forEach((v,i)=>{put(single,'H'+(i+1),mul(unit(v),1.09));edge(single,'C1','H'+(i+1));});
  }else{
    // Ideal tetrahedra sharing a C-C axis. Ethanol includes its terminal O-H bond.
    put(single,'C1',[-.77,0,0]);put(single,'C2',[.77,0,0]);edge(single,'C1','C2');
    const transverse=Math.sqrt(8/9);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3, v=[-1/3,transverse*Math.cos(a),transverse*Math.sin(a)];
      put(single,'H'+(i+1),add(single.p.C1,mul(v,1.09)));edge(single,'C1','H'+(i+1));
    }
    const right=[0,1,2].map(i=>[1/3,transverse*Math.cos(i*2*Math.PI/3+Math.PI/3),transverse*Math.sin(i*2*Math.PI/3+Math.PI/3)]);
    put(single,'O1',add(single.p.C2,mul(right[0],1.43)));edge(single,'C2','O1');
    ['H4','H5'].forEach((id,i)=>{put(single,id,add(single.p.C2,mul(right[i+1],1.09)));edge(single,'C2',id);});
    const back=mul(right[0],-1), perp=unit(cross(back,[0,0,1])), angle=108.5*Math.PI/180;
    put(single,'H6',add(single.p.O1,mul(add(mul(back,Math.cos(angle)),mul(perp,Math.sin(angle))),.96)));edge(single,'O1','H6');
  }
  for(let n=0;n<spec.nFuel;n++){
    const center=spec.nFuel===2?[-3.65,1.9-n*3.8,0]:[-3.25,0,0];
    const rename=id=>id[0]+(Number(id.slice(1))+n*({C:1,O:1,H:4}[id[0]]));
    for(const[id,p]of Object.entries(single.p))put(react,rename(id),add(p,center));
    single.b.forEach(([a,b,k])=>edge(react,rename(a),rename(b),k));
  }
  const fuelO=fuel==='methanol'?2:fuel==='ethanol'?1:0;
  for(let i=0;i<spec.nO2;i++){
    const y=(spec.nO2-1)*1.4-i*2.8, a='O'+(fuelO+i*2+1),b='O'+(fuelO+i*2+2);
    put(react,a,[3.6-.6,y,.15]);put(react,b,[3.6+.6,y,.15]);edge(react,a,b,2);
  }
  for(let i=0;i<spec.C;i++){
    const y=spec.C===1?0:1.9-i*3.8,c='C'+(i+1),a='O'+(i*2+1),b='O'+(i*2+2);
    put(product,c,[-3.6,y,0]);put(product,a,[-4.76,y,0]);put(product,b,[-2.44,y,0]);edge(product,c,a,2);edge(product,c,b,2);
  }
  const half=104.5*Math.PI/360, wx=.96*Math.sin(half),wy=.96*Math.cos(half);
  for(let i=0;i<spec.nWater;i++){
    const center=spec.nWater===2?[3.35,1.7-i*3.4,0]:[1.65+(i%2)*3.05,1.55-Math.floor(i/2)*3.65,0];
    const o='O'+(2*spec.C+i+1),a='H'+(i*2+1),b='H'+(i*2+2);
    put(product,o,center);put(product,a,add(center,[-wx,wy,0]));put(product,b,add(center,[wx,wy,0]));edge(product,o,a);edge(product,o,b);
  }
  s.play(s.camera.animate({target:[0,.7,0],height:11.8,distance:32,yaw:.18,pitch:.10,perspective:1}),{duration:0});
  const atoms={},glyphs={},rods={}, allIds=Object.keys(react.p);
  const initial={...react.p,...single.p};
  for(const id of allIds){
    const visible=id in single.p?1:0,el=id[0],position=initial[id];
    atoms[id]=s.sphere('atom-'+id,{position,radius:R[el],fill:colors[el],stroke:Color.NONE,opacity:visible});
    if(labels)glyphs[id]=s.latex('label-'+id,{tex:'\\mathrm{'+el+'}',position,fontSize:el==='H'?.24:.30,fill:el==='H'?Color.GREY_D:Color.GREY_E,stroke:Color.NONE,billboard:true,billboardOffset:[0,0,R[el]+.025],opacity:visible});
  }
  function rodPoints(a,b,k,n,p){
    const u=unit(sub(p[b],p[a])), side=unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[0,1,0]));
    const off=n===2?(k===0?-.11:.11):0,d=mul(side,off);
    return [add(add(p[a],d),mul(u,Math.sqrt(R[a[0]]**2-off**2))),add(add(p[b],d),mul(u,-Math.sqrt(R[b[0]]**2-off**2)))];
  }
  function keys(layout){return layout.b.flatMap(([a,b,n])=>Array.from({length:n},(_,k)=>({id:'bond__'+a+'__'+b+'__'+k,a,b,k,n})));}
  const rk=keys(react),pk=keys(product),sk=keys(single), startKeys=new Set(sk.map(e=>e.id));
  for(const e of [...rk,...pk])if(!rods[e.id]){
    const m=rk.some(x=>x.id===e.id)?initial:product.p;
    rods[e.id]=s.line3D(e.id,{points:rodPoints(e.a,e.b,e.k,e.n,m),stroke:Color.GREY_B,strokeWidth:e.n===2?.08:.12,opacity:startKeys.has(e.id)?1:0});
  }
  // Measured native glyph left extents keep actual ink at a stable 32px inset.
  const formulaExtents={methanol:[56.5182,106.614,95.364,212.74245],ethanol:[63.9387,102.9765,95.364,209.4687],methane:[30.5422,73.509,85.179,173.94345]}[fuel];
  const leftExtents={'formula-fuel':formulaExtents[0],'formula-reactants':formulaExtents[1],'formula-products':formulaExtents[2],'formula-balanced':formulaExtents[3],
    'guide-fuel':fuel==='methane'?113.71:184.08,'guide-inventory':231.5815,'guide-schematic':226.8125,'guide-products':212.9387,'guide-energy':241.965};
  function note(id,tex,y,size=23,opacity=0,color=Color.WHITE){return s.latex(id,{tex,position:[32+leftExtents[id],y,0],viewportOffset:[-.5,.5],space:'screen',fontSize:size,fill:color,stroke:Color.NONE,opacity});}
  const title=note('formula-fuel',spec.single,-35,34,1);
  const inventory=note('formula-reactants',spec.formula,-35,30);
  const result=note('formula-products',spec.products,-35,30);
  const equation=note('formula-balanced',spec.formula+'\\longrightarrow'+spec.products,-35,27);
  const intro=note('guide-fuel',fuel==='methane'?'\\text{Four bonds around carbon}':'\\text{Carbon bonds and the hydroxyl O-H group}',-75,20,0,Color.GREY_B);
  const air=note('guide-inventory','\\text{Complete combustion: oxygen from air; nitrogen omitted}',-75,19,0,Color.GREY_B);
  const schematic=note('guide-schematic','\\text{Schematic atom rearrangement; not a reaction pathway}',-75,19,0,Color.GREY_B);
  const settled=note('guide-products','\\text{Same atoms; new bonds. Linear CO}_2\\text{ and bent water}',-75,19,0,Color.GREY_B);
  const energy=note('guide-energy','\\text{Bond formation releases more energy than bond breaking costs}',-75,18,0,Color.GREY_B);
  const play=(a,d)=>s.play(a,{duration:d,ease:'smooth'});
  const move=(id,p)=>[atoms[id].moveTo(p),...(glyphs[id]?[glyphs[id].moveTo(p)]:[])];
  const fade=(id,o)=>[atoms[id].animate({opacity:o}),...(glyphs[id]?[glyphs[id].animate({opacity:o})]:[])];
  s.wait(5);
  play(intro.fadeIn(),1);
  s.wait(9);
  play(intro.fadeOut(),3);
  play(title.fadeOut(),1);
  play([...allIds.flatMap(id=>move(id,react.p[id])),...rk.map(e=>rods[e.id].morphTo({kind:'line',points:rodPoints(e.a,e.b,e.k,e.n,react.p)})),...allIds.flatMap(id=>fade(id,1)),...rk.map(e=>rods[e.id].animate({opacity:1})),inventory.fadeIn(),air.fadeIn()],7);
  s.wait(22); // 48: the whole balanced inventory is held before the operation.
  play([air.fadeOut(),inventory.fadeOut()],1);
  play([schematic.fadeIn(),...rk.map(e=>rods[e.id].fadeOut())],5);
  // Depth separation keeps display atoms from passing through one another.
  // Sort initial depth so off-plane tetrahedral hydrogens never exchange lanes.
  const depthOrder=allIds.slice().sort((a,b)=>react.p[a][2]-react.p[b][2]);
  const lanes={};depthOrder.forEach((id,i)=>lanes[id]=(i-(allIds.length-1)/2)*.95);
  play(allIds.flatMap(id=>move(id,[react.p[id][0],react.p[id][1],lanes[id]])),4);
  play(allIds.flatMap(id=>move(id,[product.p[id][0],product.p[id][1],lanes[id]])),8);
  play(allIds.flatMap(id=>move(id,product.p[id])),4);
  // At 70s atoms have arrived, but labels wait until all product bonds are present.
  play(pk.map(e=>rods[e.id].morphTo({kind:'line',points:rodPoints(e.a,e.b,e.k,e.n,product.p)})),0);
  play(pk.map(e=>rods[e.id].animate({opacity:1,strokeWidth:e.n===2?.08:.12})),6);
  play([schematic.fadeOut()],.5);
  play([result.fadeIn(),settled.fadeIn()],.5);
  s.wait(17); // 94
  play([settled.fadeOut(),result.fadeOut()],1);
  const rays=[[-6.0,1.7,-7.4,2.4],[-6,-1.6,-7.4,-2.3],[6.0,1.7,7.4,2.4],[6,-1.6,7.4,-2.3]].map((v,i)=>s.arrow3D('energy-out-'+i,{points:[[v[0],v[1],0],[v[2],v[3],0]],stroke:Color.ORANGE,strokeWidth:.06,opacity:0}));
  play([equation.fadeIn(),energy.fadeIn(),...rays.map(r=>r.fadeIn())],3);
  s.wait(3);
  play(rays.map(r=>r.fadeOut()),3);
  s.wait(16);
});
