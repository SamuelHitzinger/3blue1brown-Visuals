export default function author(a) {
  const {C,I,R,SR,V,full,world,xy,pt,mv,mul,lerp,rot,shear,pose,play,
    until,motion,fade,remove,F,dot,obj,get,finish} = a;
  // Native inheritance from the accepted s02 endpoint; no initial-frame edits.
  const w=world('main',SR,full,{v:0.18});
  const lhsV=get('map-v'), equals=get('map-arrow');
  const rhsS=get('map-S'), rhsR=get('map-R');
  const glyph=tex=>({kind:'latex',tex,fontSize:56/135});
  until(0.8);

  // The right side stays anchored. Only the input and mapping sign move;
  // the new product syntax grows around the same input v.
  const lhsOpen=F('def-open','(',1348,250,56,C.text,0);
  const lhsS=F('def-S','S',1386,250,56,C.S,0);
  const lhsR=F('def-R','R',1430,250,56,C.R,0);
  const lhsClose=F('def-close',')',1462,250,56,C.text,0);
  play([
    lhsV.moveTo(xy(1490,250)),
    equals.moveTo(xy(1530,250)),equals.morphTo(glyph('='),{map:{}}),
    ...[lhsOpen,lhsS,lhsR,lhsClose].map(h=>h.animate({opacity:1}))
  ],1.4);
  until(3.2);

  // A visible rewind restores the common input. Every arrow and grid line
  // shares the same instantaneous matrix, including during this reset.
  motion(2.2,e=>[
    ...pose(w,lerp(SR,I,e)),
    w.v.animate({opacity:0.18+0.82*e}),
    w.lv.animate({opacity:0.18+0.82*e}),
    w.grid.animate({opacity:0.43+0.25*e})
  ]);
  w.vectorOpacity=1;
  fade([w.l1,w.l2],0,0.5);
  until(6.5);

  const smooth=t=>t*t*t*(10-15*t+6*t*t);
  // The small moving dot is the temporary copy: it has no arrowhead that
  // could be mistaken for a second head on the actual vector.
  const route=t=>{
    if(t<=0.425)return mv(rot(smooth(t/0.425)*Math.PI/2),V);
    if(t<=0.575)return mv(R,V);
    return mv(mul(shear(smooth((t-0.575)/0.425)),R),V);
  };
  const copy=dot('s03-copy',pt(w,V),C.v,6,0.95);
  // Trail dots sample geometric progress, so the Rv pause does not stack
  // many identical dots. They stay on the exact rotation/shear trajectory.
  const samples=[];
  for(let j=1;j<=25;j++){
    const q=j/25;
    samples.push({phase:0.425*q,p:mv(rot(q*Math.PI/2),V),stage:'R',q});
  }
  for(let j=1;j<=15;j++){
    const q=j/15;
    samples.push({phase:0.575+0.425*q,p:mv(mul(shear(q),R),V),stage:'S',q});
  }
  const trail=samples.map((p,j)=>dot('s03-trail-'+j,pt(w,p.p),C.v,2.6,0));
  const rv=pt(w,mv(R,V));
  const rvLabel=F('s03-rv','Rv',rv[0]-37,rv[1]-38,42,C.v,0);
  const helpers=[copy,...trail,rvLabel];
  const revealed=new Set();
  let rvVisible=false;
  motion(8,(e,t)=>{
    const rotationProgress=smooth(Math.min(1,t/0.425));
    const shearProgress=smooth(Math.max(0,(t-0.575)/0.425));
    const reveals=[];
    for(let j=0;j<samples.length;j++){
      const reached=samples[j].stage==='R'?rotationProgress>=samples[j].q:
        t>0.575&&shearProgress>=samples[j].q;
      if(reached&&!revealed.has(j)){
        reveals.push(trail[j].animate({opacity:0.64}));
        revealed.add(j);
      }
    }
    const showRv=t>=0.425&&t<=0.575;
    if(showRv!==rvVisible){
      reveals.push(rvLabel.animate({opacity:showRv?1:0}));
      rvVisible=showRv;
    }
    return [
      ...pose(w,lerp(I,SR,e)),
      w.grid.animate({opacity:0.68-0.25*e}),
      copy.moveTo(xy(...pt(w,route(t)))),...reveals,
      rhsR.animate({scale:1+0.10*Math.sin(Math.PI*Math.min(1,t/0.425))}),
      rhsS.animate({scale:1+0.10*Math.sin(Math.PI*Math.max(0,(t-0.575)/0.425))})
    ];
  });

  // Both routes end at SRv=(.75,1.5). A single ring marks that agreement.
  const ring=obj('s03-agreement','circle',{
    position:xy(...pt(w,mv(SR,V))),radius:10/135,
    fill:'none',stroke:C.v,strokeWidth:3/135,opacity:1
  });
  helpers.push(ring);
  play([ring.animate({scale:2.8,opacity:0}),copy.animate({opacity:0})],0.9);
  until(16.7);
  fade(helpers,0,0.7);
  remove(helpers);
  fade([w.l1,w.l2],1,0.6);
  until(19);

  // Four individual letter correspondences, with all syntax, v glyphs,
  // and the concrete SR matrix retaining their exact anchors and colors.
  play([
    lhsS.morphTo(glyph('B'),{map:{}}),rhsS.morphTo(glyph('B'),{map:{}}),
    lhsR.morphTo(glyph('A'),{map:{}}),rhsR.morphTo(glyph('A'),{map:{}})
  ],1.4);
  finish(26);
}
