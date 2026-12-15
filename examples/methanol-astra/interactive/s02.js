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
  const entry = a.reactants();
  const temporary = [];
  const keepTemporary = h => (temporary.push(h), h);
  const lab = (id, tex, p, size = .36, color = a.C.ink) =>
    keepTemporary(a.label('s02-' + id, tex, p, size, color, 0));
  const line = (id, p, q, color = a.C.muted, radius = .018) =>
    keepTemporary(a.bond('s02-' + id, p, q, 0, color, radius));
  const show = hs => hs.map(h => h.animate({ opacity: 1 }));
  const hide = hs => hs.map(h => h.animate({ opacity: 0 }));

  // Translate each molecular group rigidly. In particular, keep BOTH O2 rods.
  function translated(centers) {
    const p = { ...a.methanol(1, centers[0]).positions,
      ...a.methanol(2, centers[1]).positions };
    for (let j = 0; j < 3; j++) {
      p['O' + (3 + j * 2)] = a.add(centers[j + 2], [-.6, 0, 0]);
      p['O' + (4 + j * 2)] = a.add(centers[j + 2], [.6, 0, 0]);
    }
    return { positions: p, bonds: entry.bonds };
  }
  function inventoryActions(layout) {
    const p = layout.positions;
    const actions = a.moveAtoms(layout);
    entry.bonds.forEach(([u, v], i) => {
      if (i < 10) actions.push(a.get('r-bond-' + i).morphTo(a.rod(p[u], p[v])));
      else {
        actions.push(a.get('r-bond-' + i).morphTo(a.rod(a.add(p[u], [0, -.075, 0]), a.add(p[v], [0, -.075, 0]), .045)));
        actions.push(a.get('r-double-' + i).morphTo(a.rod(a.add(p[u], [0, .075, 0]), a.add(p[v], [0, .075, 0]), .045)));
      }
    });
    return actions;
  }

  // The first frame is exactly the accepted predecessor; no t=0 rewrites.
  a.until(.3);
  a.play(hide(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)), .7);
  const contact = lab('contact', '\\text{Contact alone is not enough}', [0, 4.15, 0], .42);
  const vapor = lab('vapor', '\\text{Methanol vapor + oxygen}', [0, 3.6, 0], .32, a.C.muted);
  const close = translated([[-2.6, 1.8, 0], [-2.6, -1.8, 0], [-.35, 2.65, 0], [2, .1, 1], [-.35, -2.5, 0]]);
  a.play([...inventoryActions(close), ...show([contact, vapor])], 2);
  const apart = translated([[-3.2, 1.8, 0], [-3.2, -1.8, 0], [.4, 2.65, 0], [2.3, .1, 1], [.4, -2.5, 0]]);
  a.play(inventoryActions(apart), 1);
  a.until(5);

  // Keep the real molecular inventory in the same world below the energy model.
  const lower = translated([[-6.6, -2.75, 0], [-3.3, -2.75, .3], [.5, -3, 0], [3.5, -3, 1], [6.5, -3, 0]]);
  a.play([...inventoryActions(lower), ...hide([contact, vapor])], 2);
  const curveY = x => .65 + 2.65 * Math.exp(-Math.pow((x + .35) / 1.65, 2)) - .35 * (x + 4.8) / 9.6;
  const point = x => [x, curveY(x), .18];
  const curve = [];
  for (let i = 0; i < 72; i++) {
    const x = -4.8 + 9.6 * i / 72, nx = -4.8 + 9.6 * (i + 1) / 72;
    curve.push(line('curve-' + i, point(x), point(nx), a.C.ink, .023));
  }
  const energyAxis = line('energy-axis', [-5.5, -.1, 0], [-5.5, 3.5, 0]);
  const progressAxis = line('progress-axis', [-5.5, -.1, 0], [5.4, -.1, 0]);
  const energy = lab('energy', '\\text{Energy}', [-5.5, 3.9, 0], .32);
  const progress = lab('progress', '\\text{Reaction progress}', [3.7, -.5, 0], .32);
  const schematic = lab('schematic', '\\text{Schematic barrier}', [-3.1, -.55, 0], .29, a.C.muted);
  const barrier = lab('barrier', '\\text{Activation barrier}', [1.8, 4.0, 0], .37);
  const leader = line('barrier-leader', [.1, 3.25, .05], [1.25, 3.7, .05], a.C.muted, .011);
  const marker = keepTemporary(a.obj('s02-energy-marker', 'sphere', {
    position: point(-4.8), radius: .13, fill: a.C.energy, stroke: 'none', opacity: 0,
  }));
  const barrierObjects = [...curve, energyAxis, progressAxis, energy, progress, schematic, barrier, leader, marker];
  a.play(show(barrierObjects), .7);
  // A low-energy attempt turns back before the top. The marker is an energy
  // diagram token, never an atom or a simulated molecular trajectory.
  function traverse(from, to, duration, steps = 24) {
    for (let i = 1; i <= steps; i++) a.play(marker.moveTo(point(from + (to - from) * i / steps)), duration / steps, 'linear');
  }
  traverse(-4.8, -2.15, 1.3);
  traverse(-2.15, -4.8, 1);
  const insufficient = lab('insufficient', '\\text{Insufficient energy}', [-3.35, 2.45, 0], .32, a.C.energy);
  a.play(show([insufficient]), .4);
  a.until(12);

  // Added energy is attached to the starting state, then the SAME marker crosses.
  const ignition = lab('ignition', '\\text{Ignition adds energy}', [-3.6, 4.65, 0], .37, a.C.energy);
  const pulse = [line('ignition-shaft', [-4.8, 1, .15], [-4.8, 3.6, .15], a.C.energy, .032),
    line('ignition-head-a', [-4.8, 3.6, .15], [-5.02, 3.28, .15], a.C.energy, .032),
    line('ignition-head-b', [-4.8, 3.6, .15], [-4.58, 3.28, .15], a.C.energy, .032)];
  a.play([...hide([insufficient]), ...show([ignition, ...pulse])], 1);
  traverse(-4.8, 4.8, 4, 64);
  a.until(19);
  a.play(hide([...barrierObjects, ignition, ...pulse]), 1);

  // These are named carbon-containing species in a network, not balanced
  // elementary reactions. The full atom inventory remains visibly untouched.
  const networkTitle = lab('network-title', '\\text{Selected carbon intermediates}', [0, 3.95, 0], .41);
  const networkLimit = lab('network-limit', '\\text{Radical partners and many steps omitted}', [0, -.15, 0], .33, a.C.muted);
  const radical = lab('radical-steps', '\\text{Oxidation proceeds through radical steps}', [0, 4.65, 0], .35);
  const formulas = ['\\mathrm{CH_3OH}', '\\mathrm{CH_2O}', '\\mathrm{HCO}^{\\bullet}', '\\mathrm{CO}', '\\mathrm{CO_2}'];
  const xs = [-5.9, -2.9, 0, 2.8, 5.55];
  const species = formulas.map((tex, i) => lab('species-' + i, tex, [xs[i], .75, 0], .48));
  const models = [[], [], [], [], []];
  function modelAtom(i, id, element, p) {
    models[i].push(keepTemporary(a.obj('s02-model-' + id, 'sphere', {
      position: p, radius: element === 'H' ? .17 : .28, fill: a.C[element], stroke: 'none', opacity: 0,
    })));
  }
  function modelBond(i, id, p, q, order = 1) {
    for (let j = 0; j < order; j++) {
      const delta = a.sub(q, p), normal = a.norm([-delta[1], delta[0], 0]);
      const offset = a.mul(normal, (j - (order - 1) / 2) * .12);
      models[i].push(line('model-bond-' + id + '-' + j, a.add(p, offset), a.add(q, offset), Color.GREY_B, .035));
    }
  }
  // Independent explanatory copies; no correspondence to the inventory atoms.
  // Formaldehyde is planar around carbon. CO and CO2 are linear.
  const fc = [-2.9, 2.15, 0], fo = [-2.9, 3.2, 0], fh1 = [-3.7, 1.68, 0], fh2 = [-2.1, 1.68, 0];
  modelAtom(1, 'formaldehyde-C', 'C', fc); modelAtom(1, 'formaldehyde-O', 'O', fo);
  modelAtom(1, 'formaldehyde-H1', 'H', fh1); modelAtom(1, 'formaldehyde-H2', 'H', fh2);
  modelBond(1, 'formaldehyde-CO', fc, fo, 2); modelBond(1, 'formaldehyde-CH1', fc, fh1); modelBond(1, 'formaldehyde-CH2', fc, fh2);
  const cc = [2.28, 2.25, 0], co = [3.32, 2.25, 0];
  modelAtom(3, 'carbon-monoxide-C', 'C', cc); modelAtom(3, 'carbon-monoxide-O', 'O', co);
  modelBond(3, 'carbon-monoxide-CO', cc, co, 3);
  const dc = [5.75, 2.25, 0], do1 = [4.7, 2.25, 0], do2 = [6.8, 2.25, 0];
  modelAtom(4, 'carbon-dioxide-C', 'C', dc); modelAtom(4, 'carbon-dioxide-O1', 'O', do1); modelAtom(4, 'carbon-dioxide-O2', 'O', do2);
  modelBond(4, 'carbon-dioxide-CO1', dc, do1, 2); modelBond(4, 'carbon-dioxide-CO2', dc, do2, 2);
  const arrows = [];
  for (let i = 0; i < 4; i++) {
    const left = xs[i] + (i === 0 ? 1.07 : .83), right = xs[i + 1] - .83;
    arrows.push([
      line('path-' + i, [left, .75, 0], [right, .75, 0], a.C.ink, .017),
      line('path-head-a-' + i, [right, .75, 0], [right - .15, .87, 0], a.C.ink, .017),
      line('path-head-b-' + i, [right, .75, 0], [right - .15, .63, 0], a.C.ink, .017),
    ]);
  }
  a.play(show([networkTitle, networkLimit, radical, species[0]]), 1);
  a.until(22);
  a.play(show([...arrows[0], species[1], ...models[1]]), 1);
  a.until(25);
  a.play(show([...arrows[1], species[2]]), 1);
  a.until(27);
  a.play(show([...arrows[2], species[3], ...models[3]]), 1);
  a.until(29);
  a.play(show([...arrows[3], species[4], ...models[4]]), 1);
  a.until(32);
  a.play(hide([networkTitle, networkLimit, radical, ...species, ...arrows.flat(), ...models.flat()]), 2);
  a.play([...inventoryActions(entry),
    a.s.camera.animate({ target: [0, 0, 0], height: 10.8, distance: 26, yaw: .12, pitch: .12, perspective: 1 }),
    ...show(['s01-fuel-count', 's01-oxygen-count', 's01-air', 's01-nitrogen-omitted'].map(a.get)),
  ], 4);
  a.finish(40);
}

export default scene({mode:"3d",orbit:false,end:"advance",background:Color.BLACK},s=>author(makeAPI(s,["C1","C1-symbol","O1","O1-symbol","H1","H1-symbol","H2","H2-symbol","H3","H3-symbol","H4","H4-symbol","r-bond-0","r-bond-1","r-bond-2","r-bond-3","r-bond-4","s01-methanol","s01-hydroxyl","s01-hydroxyl-leader","s01-tetrahedral","C2","C2-symbol","O2","O2-symbol","H5","H5-symbol","H6","H6-symbol","H7","H7-symbol","H8","H8-symbol","r-bond-5","r-bond-6","r-bond-7","r-bond-8","r-bond-9","O3","O3-symbol","O4","O4-symbol","r-bond-10","r-double-10","O5","O5-symbol","O6","O6-symbol","r-bond-11","r-double-11","O7","O7-symbol","O8","O8-symbol","r-bond-12","r-double-12","s01-fuel-count","s01-oxygen-count","s01-air","s01-nitrogen-omitted"])));
