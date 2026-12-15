export default function author(a) {
  const {C,I,R,S,SR,RS,full,left,right,world,mul,rot,shear,xy,pose,
    play,until,motion,fade,all,remove,F,line,obj,get,matrix,meshGrid,finish}=a;
  const w=world('main',SR,full,{v:1});
  const resultSR=matrix('result-SR',SR,1660,500,50,'SR =',C.SR);
  const obsolete=[get('s04-column-rule'),get('s05-order-marker')];

  // Preserve the accepted predecessor literally, then undo its two maps.
  until(0.6);
  fade([w.v,w.lv,...obsolete],0,0.6);
  w.vectorOpacity=0;
  remove(obsolete);
  play(w.grid.animate({fill:C.grid,opacity:0.8}),0.3);
  motion(1.2,e=>pose(w,mul(shear(1-e),R)));
  motion(1.2,e=>pose(w,rot((1-e)*Math.PI/2)));

  // Main remains the same world. The ghost, clipping rectangle, origin and
  // basis all follow the continuously changing layout, including its scale.
  motion(1.6,e=>{
    const layout={
      o:full.o.map((x,i)=>x+(left.o[i]-x)*e),
      unit:full.unit+(left.unit-full.unit)*e,
      bounds:full.bounds.map((x,i)=>x+(left.bounds[i]-x)*e)
    };
    return [
      ...pose(w,I,layout),
      ...resultSR.h.slice(0,6).map(h=>h.moveTo([0,170*e/135])),
      ...resultSR.cells.map((h,i)=>h.moveTo(xy(1660+(i%2?50:-50),500+(i>1?36:-36)-170*e))),
      resultSR.h[10].moveTo(xy(1470,500-170*e))
    ];
  });

  // Creation is native-timestamped, well after the unchanged first frame.
  const other=world('other',I,right,{v:0,opacity:0});
  play(all(other).map(h=>h.animate({opacity:0})),0);
  const nameL=F('s06-name-SR','SR',335,108,46,C.SR,0);
  const nameR=F('s06-name-RS','RS',940,108,46,C.RS,0);
  const lS=F('s06-left-S','S',305,157,36,C.S,0);
  const lR=F('s06-left-R','R',360,157,36,C.R,0);
  const rR=F('s06-right-R','R',910,157,36,C.R,0);
  const rS=F('s06-right-S','S',965,157,36,C.S,0);
  const operators=[lS,lR,rR,rS];
  play([
    ...[other.e1,other.e2,other.l1,other.l2,other.origin,nameL,nameR,...operators].map(h=>h.animate({opacity:1})),
    other.grid.animate({opacity:0.8}),other.axes.animate({opacity:0.4}),
    other.ghost.animate({opacity:0.18})
  ],0.7);
  until(7);

  // Same clock, opposite order: both intermediate matrices are exact maps.
  motion(3,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),...pose(other,shear(e)),
    lR.animate({scale:1+0.25*Math.sin(Math.PI*t)}),
    rS.animate({scale:1+0.25*Math.sin(Math.PI*t)})
  ]);
  until(11.5);
  motion(3,(e,t)=>[
    ...pose(w,mul(shear(e),R)),...pose(other,mul(rot(e*Math.PI/2),S)),
    lS.animate({scale:1+0.25*Math.sin(Math.PI*t)}),
    rR.animate({scale:1+0.25*Math.sin(Math.PI*t)})
  ]);
  const coordinates=[
    F('s06-tip-L1','(1,1)',452,402,34,C.e1,0),
    F('s06-tip-L2','(-1,0)',210,625,34,C.e2,0),
    F('s06-tip-R1','(0,1)',1015,485,34,C.e1,0),
    F('s06-tip-R2','(-1,1)',780,491,34,C.e2,0)
  ];
  play([
    w.grid.animate({fill:C.SR,opacity:0.43}),
    other.grid.animate({fill:C.RS,opacity:0.48}),
    ...coordinates.map(h=>h.animate({opacity:1})),
    ...operators.map(h=>h.animate({opacity:0}))
  ],0.7);
  remove(operators);
  until(17);

  // Translate the actual final RS mesh, retaining its scale and shape.
  const overlay=obj('s06-overlay','mesh',{
    ...meshGrid(other,RS,2.2),fill:C.RS,stroke:'none',opacity:0
  });
  fade(overlay,0.72,0.4);
  play(overlay.moveTo([-605/135,0]),1.8);
  until(21);
  fade([overlay,...coordinates],0,0.6);
  remove([overlay,...coordinates]);

  // Only now does the panel record the reversed composition's columns.
  const resultRS=matrix('result-RS',RS,1660,600,50,'RS =',C.RS,0);
  fade([...resultRS.h.slice(0,6),resultRS.h[10]],1,0.5);
  function brackets(id,x,y,color) {
    return [
      line(id+'-l',[x-34,y-58],[x-34,y+58],color,2.6,0),
      line(id+'-lt',[x-34,y-58],[x-24,y-58],color,2.6,0),
      line(id+'-lb',[x-34,y+58],[x-24,y+58],color,2.6,0),
      line(id+'-r',[x+34,y-58],[x+34,y+58],color,2.6,0),
      line(id+'-rt',[x+24,y-58],[x+34,y-58],color,2.6,0),
      line(id+'-rb',[x+24,y+58],[x+34,y+58],color,2.6,0)
    ];
  }
  function transfer(k) {
    const prefix='s06-c'+k,color=k?C.e2:C.e1;
    const inputValues=k?[1,1]:[1,0],outputValues=k?[-1,1]:[0,1];
    const op=F(prefix+'-R','R',1378,760,44,C.R,0);
    const eq=F(prefix+'-eq','=',1568,760,43,C.text,0);
    const input=inputValues.map((v,j)=>F(prefix+'-in'+j,String(v),1475,760+(j?31:-31),43,color,0));
    const output=outputValues.map((v,j)=>F(prefix+'-out'+j,String(v),1680,760+(j?31:-31),43,color,0));
    const ib=brackets(prefix+'-ib',1475,760,color);
    const ob=brackets(prefix+'-ob',1680,760,color);
    fade([op,...input,...ib],1,0.4);
    play(op.animate({scale:1.16}),0.3);
    play([
      op.animate({scale:1}),
      ...[eq,...output,...ob].map(h=>h.animate({opacity:1})),
      (k?other.e2:other.e1).animate({strokeWidth:8/135})
    ],0.4);
    until(a.now()+1.5);
    play([
      ...output.map((h,j)=>h.moveTo(xy(k?1710:1610,j?636:564))),
      ...ob.map(h=>h.animate({opacity:0})),
      (k?other.e2:other.e1).animate({strokeWidth:6/135})
    ],0.9);
    play([
      ...output.map(h=>h.animate({opacity:0})),
      ...(k?resultRS.col2:resultRS.col1).map(h=>h.animate({opacity:1}))
    ],0.2);
    const helpers=[op,eq,...input,...output,...ib,...ob];
    fade(helpers,0,0.4);
    remove(helpers);
  }
  transfer(0);
  transfer(1);
  until(31.5);
  const neqSR=F('s06-neq-SR','SR',1480,850,57,C.SR,0);
  const neq=F('s06-neq','\\ne',1580,850,57,C.text,0);
  const neqRS=F('s06-neq-RS','RS',1680,850,57,C.RS,0);
  fade([neqSR,neq,neqRS],1,0.7);
  finish(38);
}
