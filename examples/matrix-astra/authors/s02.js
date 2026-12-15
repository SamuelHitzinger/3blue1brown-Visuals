export default function author(a) {
  const {C,I,R,SR,full,world,xy,pt,mv,rot,mul,shear,pose,play,until,
    motion,fade,vfade,remove,F,path,matrix,get,finish} = a;
  // Exact inherited endpoint: the original plane and the complete map formula.
  const w = world('main',I,full);
  const Rlabel=get('map-R'), Slabel=get('map-S');
  const helpers=[];
  until(0.8);
  vfade(w,0.18,0.7);
  until(3);

  // Fixed-topology paths grow along the actual circular tip trajectories.
  const arcPoints=(basis,e)=>Array.from({length:65},(_,j)=>
    pt(w,mv(rot(e*j/64*Math.PI/2),basis)));
  const arc1=path('s02-trail-r1',arcPoints([1,0],0),C.e1,2.3,0.64);
  const arc2=path('s02-trail-r2',arcPoints([0,1],0),C.e2,2.3,0.64);
  helpers.push(arc1,arc2);
  motion(4,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),
    arc1.morphTo({kind:'path',points:arcPoints([1,0],e).map(p=>xy(...p))}),
    arc2.morphTo({kind:'path',points:arcPoints([0,1],e).map(p=>xy(...p))}),
    Rlabel.animate({scale:1+0.13*Math.sin(Math.PI*t)})
  ]);

  // The final matrix's native cell objects first live beside the arrow tips.
  // Their later travel is the correspondence, without substitute endpoint glyphs.
  const result=matrix('result-SR',SR,1660,500,50,'SR =',C.SR,0);
  const brackets=result.h.slice(0,6), name=result.h[result.h.length-1];
  const redPositions=[[390,620],[468,620]];
  const greenPositions=[[850,470],[906,470]];
  play([
    result.cells[0].moveTo(xy(...greenPositions[0])),
    result.cells[2].moveTo(xy(...greenPositions[1])),
    result.cells[1].moveTo(xy(...redPositions[0])),
    result.cells[3].moveTo(xy(...redPositions[1]))
  ],0);
  const punctuation=(id,xs,y,color)=>[
    F(id+'-open','(',xs[0],y,50,color,0),
    F(id+'-comma',',',xs[1],y+15,50,color,0),
    F(id+'-close',')',xs[2],y,50,color,0)
  ];
  const redPunctuation=punctuation('s02-red-coordinate',[348,433,505],620,C.e2);
  const greenPunctuation=punctuation('s02-green-coordinate',[817,878,939],470,C.e1);
  const intermediate=F('s02-intermediate-e1','(0,1)',700,345,50,C.e1,0);
  helpers.push(intermediate,...redPunctuation,...greenPunctuation);
  fade([intermediate,...result.col2,...redPunctuation],1,0.6);
  until(10.3);
  fade(intermediate,0,0.4);
  until(11);

  const middle=pt(w,[0,1]);
  const shearTrail=path('s02-trail-s1',[middle,middle],C.e1,2.3,0.64);
  helpers.push(shearTrail);
  motion(4,(e,t)=>{
    const tip=pt(w,[e,1]);
    // e2=(-1,0) remains fixed for the entire shear; its unchanged digits pulse.
    const emphasis=t<0.4?0:Math.sin(Math.PI*(t-0.4)/0.6);
    return [
      ...pose(w,mul(shear(e),R)),
      shearTrail.morphTo({kind:'path',points:[xy(...middle),xy(...tip)]}),
      Slabel.animate({scale:1+0.13*Math.sin(Math.PI*t)}),
      ...[...result.col2,...redPunctuation].map(h=>h.animate({scale:1+0.13*emphasis}))
    ];
  });
  play([
    w.grid.animate({fill:C.SR,opacity:0.43}),
    ...[...result.col1,...greenPunctuation].map(h=>h.animate({opacity:1}))
  ],0.6);
  until(18);

  fade(brackets,1,0.6);
  until(19.4);
  play([
    result.cells[0].moveTo(xy(...result.positions[0])),
    result.cells[2].moveTo(xy(...result.positions[2])),
    ...greenPunctuation.map(h=>h.animate({opacity:0}))
  ],1.8);
  until(22);
  play([
    result.cells[1].moveTo(xy(...result.positions[1])),
    result.cells[3].moveTo(xy(...result.positions[3])),
    ...redPunctuation.map(h=>h.animate({opacity:0}))
  ],1.8);
  until(25.5);
  fade(name,1,0.8);
  until(28);
  fade(helpers,0,0.6);
  remove(helpers);
  finish(32);
}
