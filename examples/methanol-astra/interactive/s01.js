// Domain geometry helpers; compilation, interpolation, glyphs and rasterization use current native animlib.
function makeAPI(s,inherited){
 const C={bg:Color.BLACK,ink:Color.WHITE,muted:Color.GREY,C:Color.BLUE,O:Color.RED,H:Color.WHITE,energy:Color.ORANGE};
 const ids=new Set(inherited),handles={};let time=0;
 const get=id=>handles[id]||(handles[id]=s.previous.get(id));
 function obj(id,kind,props){if(ids.has(id))return get(id);const h=s[kind](id,props);ids.add(id);handles[id]=h;return h;}
 function play(a,d=1,ease='smooth'){s.play(Array.isArray(a)?a.flat():a,{duration:d,ease});time+=d;}
 function until(t){if(t<time-1e-6)throw Error('Timeline backwards '+time+' -> '+t);s.wait(Math.max(0,t-time));time=t;}
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(len(a)||1));
 function rod(a,b,r=.075){const u=norm(sub(b,a)),v=norm(cross(u,Math.abs(u[1])<.9?[0,1,0]:[1,0,0])),w=cross(u,v),vertices=[],triangles=[];for(const p of[a,b])for(let j=0;j<12;j++){const th=j*Math.PI/6;vertices.push(add(p,add(mul(v,r*Math.cos(th)),mul(w,r*Math.sin(th)))));}for(let j=0;j<12;j++){let k=(j+1)%12;triangles.push([j,k,j+12],[k,k+12,j+12]);}return{kind:'mesh',vertices,triangles};}
 function atom(id,el,p,opacity=1){const radius=el==='H'?.27:el==='O'?.41:.43;const h=obj(id,'sphere',{position:p,radius,fill:C[el],stroke:'none',opacity});obj(id+'-symbol','latex',{tex:'\\mathrm{'+el+'}',position:p,fontSize:.3,fill:el==='H'?Color.GREY_D:Color.GREY_E,stroke:'none',billboard:true,billboardOffset:[0,0,radius+.025],opacity});return h;}
 function atomMove(id,p){return[get(id).moveTo(p),get(id+'-symbol').moveTo(p)];}
 function atomFade(id,o){return[get(id).animate({opacity:o}),get(id+'-symbol').animate({opacity:o})];}
 function bond(id,a,b,opacity=1,color=Color.GREY_B,r=.075){return obj(id,'mesh',{...rod(a,b,r),fill:color,stroke:'none',opacity});}
 function label(id,tex,p,size=.48,color=C.ink,opacity=1){return obj(id,'latex',{tex,position:p,fontSize:size,fill:color,stroke:'none',billboard:true,opacity});}
 function screen(id,tex,x,y,size=38,color=C.ink,opacity=1){return obj(id,'latex',{tex,position:[x,y,0],space:'screen',fontSize:size,fill:color,stroke:'none',opacity});}
 function fade(h,o,d=.7){play((Array.isArray(h)?h:[h]).map(x=>x.animate({opacity:o})),d);}
 const raw=[[-.0503,.6685,0],[-.0503,-.7585,0],[-1.0807,1.0417,0],[.465,1.0417,.8924],[.465,1.0417,-.8924],[.8544,-1.0677,0]];
 function methanol(n,center=[0,0,0]){const keys=n===1?['C1','O1','H1','H2','H3','H4']:['C2','O2','H5','H6','H7','H8'];const positions={};keys.forEach((id,i)=>positions[id]=add(raw[i],center));const bonds=[[keys[0],keys[1]],[keys[0],keys[2]],[keys[0],keys[3]],[keys[0],keys[4]],[keys[1],keys[5]]];return{positions,bonds};}
 function reactants(){const a=methanol(1,[-4.2,2,0]),b=methanol(2,[-4.2,-2,0]);const positions={...a.positions,...b.positions};const bonds=[...a.bonds,...b.bonds];for(let i=0;i<3;i++){const x=3.9,y=3-i*3,z=i===1?1:0;positions['O'+(3+i*2)]=[x-.6,y,z];positions['O'+(4+i*2)]=[x+.6,y,z];bonds.push(['O'+(3+i*2),'O'+(4+i*2)]);}return{positions,bonds};}
 function products(){const positions={},bonds=[];for(let i=0;i<2;i++){const c='C'+(i+1),o1='O'+(i*2+1),o2='O'+(i*2+2),y=2.25-i*4.5;positions[c]=[-4,y,0];positions[o1]=[-5.16,y,0];positions[o2]=[-2.84,y,0];bonds.push([c,o1],[c,o2]);}for(let i=0;i<4;i++){let o='O'+(i+5),h1='H'+(i*2+1),h2='H'+(i*2+2),center=[2.1+(i%2)*3.4,2.1-Math.floor(i/2)*4.2,(i%2)*.35];positions[o]=center;positions[h1]=add(center,[-.759,.588,0]);positions[h2]=add(center,[.759,.588,0]);bonds.push([o,h1],[o,h2]);}return{positions,bonds};}
 function makeInventory(layout=reactants(),opacity=1,prefix='r'){for(const[id,p]of Object.entries(layout.positions))atom(id,id[0],p,opacity);layout.bonds.forEach((pair,i)=>bond(prefix+'-bond-'+i,layout.positions[pair[0]],layout.positions[pair[1]],opacity));}
 function layoutActions(layout,prefix='r'){const a=[];for(const[id,p]of Object.entries(layout.positions))a.push(...atomMove(id,p));layout.bonds.forEach((pair,i)=>a.push(get(prefix+'-bond-'+i).morphTo(rod(layout.positions[pair[0]],layout.positions[pair[1]]))));return a;}
 function moveAtoms(layout){return Object.entries(layout.positions).flatMap(([id,p])=>atomMove(id,p));}
 function remove(h){for(const x of(Array.isArray(h)?h:[h])){s.remove(x);ids.delete(x.id);delete handles[x.id];}}
 function finish(d){until(d);for(const id of ids)s.keep(get(id));}
 return{s,C,get,obj,play,until,add,sub,mul,len,norm,rod,atom,atomMove,atomFade,bond,label,screen,fade,methanol,reactants,products,makeInventory,layoutActions,moveAtoms,remove,finish,ids,now:()=>time};
}

function author(a) {
  const single = a.methanol(1);
  const reactants = a.reactants();
  a.play(a.s.camera.animate({ target: [0, 0, 0], height: 5.5, distance: 20,
    yaw: .55, pitch: .12, perspective: 1 }), 0);
  a.makeInventory(single, 0, 'r');
  const formula = a.label('s01-methanol', '\\mathrm{CH_3OH}', [0, -1.85, 0], .5, a.C.ink, 0);
  a.play([
    ...Object.keys(single.positions).flatMap(id => a.atomFade(id, 1)),
    ...single.bonds.map((_, i) => a.get('r-bond-' + i).animate({ opacity: 1 })),
    formula.animate({ opacity: 1 }),
  ], 1.5);
  a.until(3);

  // Name the visible O-H group where it sits on this molecule.
  const hydroxyl = a.label('s01-hydroxyl', '\\text{hydroxyl }\\mathrm{O{-}H}', [2.35, -.9, 0], .3, a.C.ink, 0);
  const leader = a.bond('s01-hydroxyl-leader', [.65, -.77, .15], [1.25, -.9, .15], 0, a.C.muted, .012);
  a.play([hydroxyl.animate({ opacity: 1 }), leader.animate({ opacity: 1 })], .7);
  a.until(9);
  a.play([hydroxyl.animate({ opacity: 0 }), leader.animate({ opacity: 0 })], 1);

  // The off-plane pair of carbon-bound hydrogens exchanges front/back order.
  const depth = a.label('s01-tetrahedral', '\\text{Four bonds around C}', [3.2, .75, 0], .3, a.C.ink, 0);
  a.play([depth.animate({ opacity: 1 }), a.s.camera.animate({ yaw: -.72, pitch: .24 })], 7);
  a.until(19);
  a.play([depth.animate({ opacity: 0 }), formula.animate({ opacity: 0 })], 1);

  // Move the same first molecule as a rigid unit; widen to receive the inventory.
  const firstTarget = a.methanol(1, [-4.2, 2, 0]);
  a.play([...a.layoutActions(firstTarget, 'r'),
    a.s.camera.animate({ target: [0, 0, 0], height: 10.8, distance: 26,
      yaw: .12, pitch: .12, perspective: 1 }),
  ], 4);

  const second = a.methanol(2, [-4.2, -2, 0]);
  for (const [id, pos] of Object.entries(second.positions)) a.atom(id, id[0], pos, 0);
  second.bonds.forEach(([u, v], i) => a.bond('r-bond-' + (i + 5), second.positions[u], second.positions[v], 0));
  a.play([
    ...Object.keys(second.positions).flatMap(id => a.atomFade(id, 1)),
    ...second.bonds.map((_, i) => a.get('r-bond-' + (i + 5)).animate({ opacity: 1 })),
  ], 1.5);
  a.until(26);

  for (let i = 10; i < 13; i++) {
    const [u, v] = reactants.bonds[i];
    a.atom(u, 'O', reactants.positions[u], 0);
    a.atom(v, 'O', reactants.positions[v], 0);
    const lower = [0, -.075, 0], upper = [0, .075, 0];
    const lo = a.bond('r-bond-' + i, a.add(reactants.positions[u], lower), a.add(reactants.positions[v], lower), 0, Color.GREY_B, .045);
    const hi = a.bond('r-double-' + i, a.add(reactants.positions[u], upper), a.add(reactants.positions[v], upper), 0, Color.GREY_B, .045);
    a.play([...a.atomFade(u, 1), ...a.atomFade(v, 1), lo.animate({ opacity: 1 }), hi.animate({ opacity: 1 })], 1);
    if (i < 12) a.until(a.now() + .5);
  }
  a.until(31);
  const fuelCount = a.label('s01-fuel-count', '2\\,\\mathrm{CH_3OH}', [-4.2, 4.05, 0], .5, a.C.ink, 0);
  const oxygenCount = a.label('s01-oxygen-count', '3\\,\\mathrm{O_2}', [3.9, 4.05, 0], .5, a.C.ink, 0);
  a.play([fuelCount.animate({ opacity: 1 }), oxygenCount.animate({ opacity: 1 })], 1);
  a.until(34);
  const air = a.label('s01-air', '\\text{Reactive oxygen from air}', [3.9, -4.15, 0], .32, a.C.ink, 0);
  const omitted = a.label('s01-nitrogen-omitted', '\\mathrm{N_2}\\text{ omitted}', [3.9, -4.65, 0], .28, a.C.muted, 0);
  a.play([air.animate({ opacity: 1 }), omitted.animate({ opacity: 1 })], 1);
  a.finish(40);
}

export default scene({mode:"3d",orbit:false,end:"advance",background:Color.BLACK},s=>author(makeAPI(s,[])));
