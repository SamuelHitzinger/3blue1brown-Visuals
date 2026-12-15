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
  const r = a.reactants(), p = a.products();
  const show = hs => hs.map(h => h.animate({ opacity: 1 }));
  const hide = hs => hs.map(h => h.animate({ opacity: 0 }));
  const lab = (id, tex, pos, size = .36, color = a.C.ink) => a.label('s03-' + id, tex, pos, size, color, 0);
  const line = (id, from, to, color = a.C.muted, radius = .018) => a.bond('s03-' + id, from, to, 0, color, radius);

  // Replay supplies the accepted predecessor. Never rewrite its first frame.
  a.until(.3);
  a.play(hide(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)), .7);
  const complete = lab('complete', '\\text{Complete combustion}', [0, 4.45, 0], .43);
  const schematic = lab('accounting', '\\text{Atom accounting: schematic, not one collision}', [0, -4.1, 0], .34);
  const invariant = [
    lab('count-c', '\\mathrm{C}:2', [-2.1, -4.7, 0], .36, a.C.C),
    lab('count-h', '\\mathrm{H}:8', [0, -4.7, 0], .36, a.C.H),
    lab('count-o', '\\mathrm{O}:8', [2.1, -4.7, 0], .36, a.C.O),
  ];
  a.play(show([complete, schematic, ...invariant]), .8);
  a.until(4.2);
  const oldBonds = r.bonds.map((_, i) => a.get('r-bond-' + i));
  for (let i = 10; i < 13; i++) oldBonds.push(a.get('r-double-' + i));
  a.play(hide(oldBonds), .8);

  // The accepted proof's operation, expanded to an eight-second reading pace.
  // Only the original spheres move. Their element color and opacity never change.
  a.play(a.moveAtoms(p), 8);
  const productBonds = [];
  const bondDefinitions = [];
  p.bonds.forEach(([u, v], i) => {
    const offsets = i < 4 ? [[0, -.075, 0], [0, .075, 0]] : [[0, 0, 0]];
    offsets.forEach((offset, j) => {
      const radius = i < 4 ? .045 : .075;
      const h = a.bond('s03-product-bond-' + i + '-' + j,
        a.add(p.positions[u], offset), a.add(p.positions[v], offset), 0, Color.GREY_B, radius);
      productBonds.push(h); bondDefinitions.push({ h, u, v, offset, radius });
    });
  });
  const co2 = lab('co2-count', '2\\,\\mathrm{CO_2}', [-4, 3.5, 0], .5);
  const water = lab('water-count', '4\\,\\mathrm{H_2O(g)}', [3.8, 3.5, 0], .5);
  const linear = lab('linear', '\\text{linear}', [-4, .9, 0], .32, a.C.muted);
  const bent = lab('bent', '\\text{bent}', [3.8, .9, 0], .32, a.C.muted);
  a.play([...show([...productBonds, co2, water, linear, bent]), ...hide([complete])], 1);
  a.until(16);
  // Formula records the already visible inventory, with two local group labels.
  const equation = lab('balanced-equation', '2\\,\\mathrm{CH_3OH}+3\\,\\mathrm{O_2}\\;\\longrightarrow\\;2\\,\\mathrm{CO_2}+4\\,\\mathrm{H_2O(g)}', [0, 4.6, 0], .47);
  a.play(show([equation]), 1);
  a.until(20);

  // Rigid molecular translations make space for a related construction above.
  // CO2 bond lengths and each water's approximately 105-degree angle stay fixed.
  const lower = { positions: {}, bonds: p.bonds };
  for (const [id, pos] of Object.entries(p.positions)) {
    let offset;
    if (id === 'C1' || id === 'O1' || id === 'O2') offset = [-1, -3.55, 0];
    else if (id === 'C2' || id === 'O3' || id === 'O4') offset = [-1, -1.25, 0];
    else {
      const index = id[0] === 'O' ? Number(id.slice(1)) - 5 : Math.floor((Number(id.slice(1)) - 1) / 2);
      offset = [-.6, index < 2 ? -3.5 : -1.5, 0];
    }
    lower.positions[id] = a.add(pos, offset);
  }
  a.play([
    ...a.moveAtoms(lower),
    ...bondDefinitions.map(({ h, u, v, offset, radius }) => h.morphTo(a.rod(a.add(lower.positions[u], offset), a.add(lower.positions[v], offset), radius))),
    co2.moveTo([-5, -.35, 0]), water.moveTo([3.2, .05, 0]),
    ...hide([equation, schematic, ...invariant, linear, bent]),
  ], 2);

  // This is a bond-energy ledger, not an all-bonds-broken reaction trajectory.
  const qualifier = lab('ledger-qualifier', '\\text{Qualitative bond-energy bookkeeping}', [0, 4.7, 0], .36);
  const y0 = 2.2, yHigh = 3.85, yLow = .45;
  const initial = line('initial-level', [-3.1, y0, 0], [5.0, y0, 0]);
  const high = line('high-level', [-2.5, yHigh, 0], [.5, yHigh, 0]);
  const final = line('final-level', [.0, yLow, 0], [5.0, yLow, 0]);
  const startLabel = lab('initial-label', '\\text{initial}', [-3.85, y0, 0], .29, a.C.muted);
  const endLabel = lab('final-label', '\\text{final}', [-.8, yLow, 0], .29, a.C.muted);
  const cost = [lab('cost-a', '\\text{Breaking bonds}', [-4.8, 3.35, 0], .35), lab('cost-b', '\\text{costs energy}', [-4.8, 2.88, 0], .35, a.C.energy)];
  const release = [lab('release-a', '\\text{Forming bonds}', [2.5, 3.65, 0], .35), lab('release-b', '\\text{releases more}', [2.5, 3.18, 0], .35, a.C.energy)];
  const netLabel = [lab('net-a', '\\text{Energy to}', [6.2, 1.55, 0], .35, a.C.energy), lab('net-b', '\\text{surroundings}', [6.2, 1.08, 0], .35, a.C.energy)];
  const marker = a.obj('s03-energy-token', 'sphere', { position: [-2.5, y0, .08], radius: .105, fill: a.C.energy, stroke: 'none', opacity: 0 });
  function arrow(id, x, from, to) {
    const sign = Math.sign(to - from), tip = from + sign * .025;
    return { x, from, to, sign,
      shaft: line(id + '-shaft', [x, from, .05], [x, tip, .05], a.C.energy, .032),
      ha: line(id + '-head-a', [x, tip, .05], [x - .16, tip - sign * .24, .05], a.C.energy, .032),
      hb: line(id + '-head-b', [x, tip, .05], [x + .16, tip - sign * .24, .05], a.C.energy, .032),
    };
  }
  function grow(q, duration, follow = false) {
    const n = 36;
    for (let i = 1; i <= n; i++) {
      const y = q.from + (q.to - q.from) * i / n;
      const actions = [q.shaft.morphTo(a.rod([q.x, q.from, .05], [q.x, y, .05], .032)),
        q.ha.morphTo(a.rod([q.x, y, .05], [q.x - .16, y - q.sign * .24, .05], .032)),
        q.hb.morphTo(a.rod([q.x, y, .05], [q.x + .16, y - q.sign * .24, .05], .032))];
      if (follow) actions.push(marker.moveTo([q.x, y, .08]));
      a.play(actions, duration / n, 'linear');
    }
  }
  const up = arrow('cost', -2.5, y0, yHigh);
  const down = arrow('release', .5, yHigh, yLow);
  const net = arrow('net', 4.6, y0, yLow);
  const parts = q => [q.shaft, q.ha, q.hb];
  a.play(show([qualifier, initial, startLabel, marker, ...cost, ...parts(up)]), 1);
  grow(up, 3, true);
  a.play(show([high]), .3);
  a.until(27);
  a.play([marker.moveTo([.5, yHigh, .08]), ...show([...release, ...parts(down)])], .5);
  grow(down, 4, true);
  a.play(show([final, endLabel]), .5);
  a.until(33);
  a.play(show([...parts(net), ...netLabel]), .5);
  grow(net, 1.5);
  // The net arrow measures the leftover downward change against the same start.
  // Keep the earned product structures and the unequal ledger through the end.
  a.finish(40);
}

export default scene({mode:"3d",orbit:false,end:"advance",background:Color.BLACK},s=>author(makeAPI(s,["C1","C1-symbol","O1","O1-symbol","H1","H1-symbol","H2","H2-symbol","H3","H3-symbol","H4","H4-symbol","r-bond-0","r-bond-1","r-bond-2","r-bond-3","r-bond-4","s01-methanol","s01-hydroxyl","s01-hydroxyl-leader","s01-tetrahedral","C2","C2-symbol","O2","O2-symbol","H5","H5-symbol","H6","H6-symbol","H7","H7-symbol","H8","H8-symbol","r-bond-5","r-bond-6","r-bond-7","r-bond-8","r-bond-9","O3","O3-symbol","O4","O4-symbol","r-bond-10","r-double-10","O5","O5-symbol","O6","O6-symbol","r-bond-11","r-double-11","O7","O7-symbol","O8","O8-symbol","r-bond-12","r-double-12","s01-fuel-count","s01-oxygen-count","s01-air","s01-nitrogen-omitted","s02-contact","s02-vapor","s02-curve-0","s02-curve-1","s02-curve-2","s02-curve-3","s02-curve-4","s02-curve-5","s02-curve-6","s02-curve-7","s02-curve-8","s02-curve-9","s02-curve-10","s02-curve-11","s02-curve-12","s02-curve-13","s02-curve-14","s02-curve-15","s02-curve-16","s02-curve-17","s02-curve-18","s02-curve-19","s02-curve-20","s02-curve-21","s02-curve-22","s02-curve-23","s02-curve-24","s02-curve-25","s02-curve-26","s02-curve-27","s02-curve-28","s02-curve-29","s02-curve-30","s02-curve-31","s02-curve-32","s02-curve-33","s02-curve-34","s02-curve-35","s02-curve-36","s02-curve-37","s02-curve-38","s02-curve-39","s02-curve-40","s02-curve-41","s02-curve-42","s02-curve-43","s02-curve-44","s02-curve-45","s02-curve-46","s02-curve-47","s02-curve-48","s02-curve-49","s02-curve-50","s02-curve-51","s02-curve-52","s02-curve-53","s02-curve-54","s02-curve-55","s02-curve-56","s02-curve-57","s02-curve-58","s02-curve-59","s02-curve-60","s02-curve-61","s02-curve-62","s02-curve-63","s02-curve-64","s02-curve-65","s02-curve-66","s02-curve-67","s02-curve-68","s02-curve-69","s02-curve-70","s02-curve-71","s02-energy-axis","s02-progress-axis","s02-energy","s02-progress","s02-schematic","s02-barrier","s02-barrier-leader","s02-energy-marker","s02-insufficient","s02-ignition","s02-ignition-shaft","s02-ignition-head-a","s02-ignition-head-b","s02-network-title","s02-network-limit","s02-radical-steps","s02-species-0","s02-species-1","s02-species-2","s02-species-3","s02-species-4","s02-model-formaldehyde-C","s02-model-formaldehyde-O","s02-model-formaldehyde-H1","s02-model-formaldehyde-H2","s02-model-bond-formaldehyde-CO-0","s02-model-bond-formaldehyde-CO-1","s02-model-bond-formaldehyde-CH1-0","s02-model-bond-formaldehyde-CH2-0","s02-model-carbon-monoxide-C","s02-model-carbon-monoxide-O","s02-model-bond-carbon-monoxide-CO-0","s02-model-bond-carbon-monoxide-CO-1","s02-model-bond-carbon-monoxide-CO-2","s02-model-carbon-dioxide-C","s02-model-carbon-dioxide-O1","s02-model-carbon-dioxide-O2","s02-model-bond-carbon-dioxide-CO1-0","s02-model-bond-carbon-dioxide-CO1-1","s02-model-bond-carbon-dioxide-CO2-0","s02-model-bond-carbon-dioxide-CO2-1","s02-path-0","s02-path-head-a-0","s02-path-head-b-0","s02-path-1","s02-path-head-a-1","s02-path-head-b-1","s02-path-2","s02-path-head-a-2","s02-path-head-b-2","s02-path-3","s02-path-head-a-3","s02-path-head-b-3"])));
