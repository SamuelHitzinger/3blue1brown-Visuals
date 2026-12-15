export default function author(a) {
  const {C,I,R,S,SR,RS,left,right,world,mul,mv,rot,shear,xy,pt,pose,
    play,until,motion,fade,remove,F,obj,get,matrix,finish}=a;
  const w=world('main',SR,left,{v:0});
  const other=world('other',RS,right,{v:0});
  const resultSR=matrix('result-SR',SR,1660,330,50,'SR =',C.SR);
  const resultRS=matrix('result-RS',RS,1660,600,50,'RS =',C.RS);
  const names=[get('s06-name-SR'),get('s06-name-RS')];
  const neqL=get('s06-neq-SR'),neq=get('s06-neq'),neqR=get('s06-neq-RS');
  const resultObjects=[...resultSR.h,...resultRS.h];
  const scale=k=>[k,0,0,k];

  // Every inherited native handle is untouched at t=0.
  until(.6);
  play([
    ...resultObjects.map(h=>h.animate({opacity:.16})),
    ...[...names,neqL,neq,neqR].map(h=>h.animate({opacity:0})),
    w.grid.animate({fill:C.grid,opacity:.7}),
    other.grid.animate({fill:C.grid,opacity:.7})
  ],.6);
  // Undo each actual composition in reverse order, avoiding singular resets.
  motion(.5,e=>[
    ...pose(w,mul(shear(1-e),R)),
    ...pose(other,mul(rot((1-e)*Math.PI/2),S))
  ]);
  motion(.5,e=>[
    ...pose(w,rot((1-e)*Math.PI/2)),...pose(other,shear(1-e))
  ]);
  const uniform=matrix('s07-uniform',[2,0,0,2],1660,140,38,'2I =',C.text,0);
  const lScale=F('s07-left-scale','2I',302,108,44,C.text,0);
  const lR=F('s07-left-R','R',377,108,44,C.R,0);
  const rR=F('s07-right-R','R',898,108,44,C.R,0);
  const rScale=F('s07-right-scale','2I',973,108,44,C.text,0);
  const ops=[lScale,lR,rR,rScale];
  fade([...uniform.h,...ops],1,.6);
  until(3);
  // Left first rotates; right first doubles. Both clocks share exact maps.
  motion(2,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),...pose(other,scale(1+e)),
    lR.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rScale.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(6.5);
  motion(2,(e,t)=>[
    ...pose(w,mul(scale(1+e),R)),...pose(other,mul(rot(e*Math.PI/2),scale(2))),
    lScale.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rR.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  const commute=F('s07-commute','(2I)R = R(2I)',1580,850,45,C.text,0);
  play([
    commute.animate({opacity:1}),
    ...[w.grid,other.grid].map(h=>h.animate({fill:C.text,opacity:.65})),
    ...[w.e1,w.e2,other.e1,other.e2].map(h=>h.animate({strokeWidth:8/135}))
  ],.7);
  until(10.7);
  play([
    ...[w.grid,other.grid].map(h=>h.animate({opacity:.42})),
    ...[w.e1,w.e2,other.e1,other.e2].map(h=>h.animate({strokeWidth:6/135}))
  ],.5);
  until(13.5);

  // Return to the running pair after holding the commuting counterexample.
  fade([...uniform.h,...ops,commute],0,.5);
  remove([...uniform.h,...ops,commute]);
  motion(.8,e=>{
    const M=mul(rot((1-e)*Math.PI/2),scale(2-e));
    return [...pose(w,M),...pose(other,M)];
  });
  const lS=F('s07-replay-left-S','S',305,157,36,C.S,0);
  const lRotation=F('s07-replay-left-R','R',360,157,36,C.R,0);
  const rRotation=F('s07-replay-right-R','R',910,157,36,C.R,0);
  const rS=F('s07-replay-right-S','S',965,157,36,C.S,0);
  const replayOps=[lS,lRotation,rRotation,rS];
  play([
    ...[...names,...replayOps].map(h=>h.animate({opacity:1})),
    w.grid.animate({fill:C.grid,opacity:.7}),
    other.grid.animate({fill:C.grid,opacity:.7})
  ],.5);
  until(15.5);
  motion(1.5,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),...pose(other,shear(e)),
    lRotation.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rS.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(17.5);
  motion(1.5,(e,t)=>[
    ...pose(w,mul(shear(e),R)),...pose(other,mul(rot(e*Math.PI/2),S)),
    lS.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rRotation.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  play([
    w.grid.animate({fill:C.SR,opacity:.43}),
    other.grid.animate({fill:C.RS,opacity:.48}),
    ...resultObjects.map(h=>h.animate({opacity:1})),
    ...replayOps.map(h=>h.animate({opacity:0}))
  ],.6);
  until(21.1);
  // The general statement replaces only the two operands; inequality stays put.
  play([
    neqL.morphTo({kind:'latex',tex:'AB',fontSize:57/135},{map:{}}),
    neqR.morphTo({kind:'latex',tex:'BA',fontSize:57/135},{map:{}}),
    neqL.animate({fill:C.text,opacity:1}),neq.animate({opacity:1}),
    neqR.animate({fill:C.text,opacity:1})
  ],.6);
  const general=F('s07-in-general','\\text{(in general)}',1580,925,32,C.text,0);
  fade(general,1,.5);
  until(23.8);

  // Make room for a material shape without abandoning the mathematical world.
  play([
    w.grid.animate({opacity:.22}),other.grid.animate({opacity:.25}),
    w.axes.animate({opacity:.25}),other.axes.animate({opacity:.25}),
    w.ghost.animate({opacity:.1}),other.ghost.animate({opacity:.1})
  ],.4);
  motion(.4,e=>[
    ...pose(w,mul(shear(1-e),R)),
    ...pose(other,mul(rot((1-e)*Math.PI/2),S))
  ]);
  motion(.4,e=>[
    ...pose(w,rot((1-e)*Math.PI/2)),...pose(other,shear(1-e))
  ]);
  // Offset belongs to the input vector, so it is transformed with every vertex.
  const base=[[-.65,-.16],[.2,-.16],[.2,-.35],[.8,0],[.2,.35],[.2,.16],[-.65,.16]]
    .map(p=>[p[0]-.6,p[1]-1.3]);
  const triangles=[[0,1,5],[0,5,6],[2,3,4]];
  const shapeGeometry=(plane,M)=>({kind:'mesh',vertices:base.map(p=>xy(...pt(plane,mv(M,p)))),triangles});
  const shapeL=obj('s07-figure-SR','mesh',{...shapeGeometry(w,I),fill:C.SR,stroke:'none',opacity:0});
  const shapeR=obj('s07-figure-RS','mesh',{...shapeGeometry(other,I),fill:C.RS,stroke:'none',opacity:0});
  fade([shapeL,shapeR,...replayOps],1,.6);
  until(26.5);
  function shapes(M,N) {
    return [...pose(w,M),...pose(other,N),
      shapeL.morphTo(shapeGeometry(w,M)),shapeR.morphTo(shapeGeometry(other,N))];
  }
  motion(1.4,(e,t)=>[
    ...shapes(rot(e*Math.PI/2),shear(e)),
    lRotation.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rS.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(28.5);
  motion(1.4,(e,t)=>[
    ...shapes(mul(shear(e),R),mul(rot(e*Math.PI/2),S)),
    lS.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rRotation.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  fade(replayOps,0,.5);
  remove(replayOps);
  // Final unchanged hold is 5.6 seconds; only core worlds, figures and results.
  finish(36);
}
