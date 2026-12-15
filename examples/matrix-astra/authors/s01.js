export default function author(a) {
  const { C, I, R, SR, V, full, xy, mv, mul, rot, shear, pt, world,
    pose, play, until, motion, transform, fade, all, remove, F, line, dot, obj } = a;

  obj('panel', 'rectangle', {position:xy(1577.5,540),width:585/135,
    height:970/135,fill:'#11141C',stroke:C.muted,strokeWidth:1/135});
  const w = world('main', I, full, {opacity:0});
  play(all(w).map(h => h.animate({opacity:0})), 0);
  until(0.6);
  play([
    ...[w.grid,w.e1,w.e2,w.v,w.l1,w.l2,w.lv,w.origin].map(h=>h.animate({opacity:1})),
    w.axes.animate({opacity:0.4}), w.ghost.animate({opacity:0.18})
  ], 1.2);
  until(4);

  // These operator glyphs keep their anchors when the complete map is named.
  const Rlabel = F('map-R','R',1654,250,56,C.R,0);
  fade(Rlabel,1,0.5);
  until(5);
  const helpers = [];
  helpers.push(dot('s01-start',pt(w,V),C.v,5,0.8));
  let tracedR=0;
  transform(w,R,3,'rotate',(e,t)=>{
    while (tracedR < 27 && (tracedR+1)/28 <= e) {
      tracedR++;
      helpers.push(dot('s01-r-trace-'+tracedR,
        pt(w,mv(rot(tracedR/28*Math.PI/2),V)),C.v,2.25,0.78));
    }
    return [Rlabel.animate({scale:1+0.15*Math.sin(Math.PI*t)})];
  });
  const middle = pt(w,mv(R,V));
  const Rdot = dot('s01-rv-dot',middle,C.v,5,0);
  const Rvlabel = F('s01-rv-label','Rv',middle[0]-43,middle[1]-30,42,C.v,0);
  helpers.push(Rdot,Rvlabel);
  play([w.lv.animate({opacity:0}),Rdot.animate({opacity:1}),Rvlabel.animate({opacity:1})],0.6);
  until(10.2);

  const Slabel = F('map-S','S',1580,250,56,C.S,0);
  fade(Slabel,1,0.5);
  until(11);
  let tracedS=0;
  motion(3,(e,t)=>{
    const actions = pose(w,mul(shear(e),R));
    // Keep e1's label clear of the earlier example-vector arc.
    const tip=pt(w,mv(mul(shear(e),R),[1,0]));
    const dx=tip[0]-full.o[0],dy=tip[1]-full.o[1],length=Math.hypot(dx,dy);
    actions[3]=w.l1.moveTo(xy(tip[0]+26*dx/length+14,tip[1]+26*dy/length+15+50*e));
    while (tracedS < 18 && (tracedS+1)/19 <= e) {
      tracedS++;
      helpers.push(dot('s01-s-trace-'+tracedS,
        pt(w,mv(mul(shear(tracedS/19),R),V)),C.v,2.25,0.78));
    }
    return [...actions,Slabel.animate({scale:1+0.15*Math.sin(Math.PI*t)})];
  });
  const end = pt(w,mv(SR,V));
  const endLabel = F('s01-srv-label','S(Rv)',end[0]+66,end[1]-35,42,C.v,0);
  helpers.push(endLabel);
  play([endLabel.animate({opacity:1}),w.grid.animate({fill:C.SR,opacity:0.43})],0.5);
  until(17);

  // Two equal members of the horizontal family survive the composite unchanged
  // in straightness and parallelism; the stationary origin supplies the other cue.
  const parallel1 = line('s01-parallel-1',[75,705],[1205,705],C.SR,3,0);
  const parallel2 = line('s01-parallel-2',[75,850],[1205,850],C.SR,3,0);
  helpers.push(parallel1,parallel2);
  fade([parallel1,parallel2],0.9,0.5);
  until(18.5);
  const ring = obj('s01-origin-ring','circle',{position:xy(...full.o),
    radius:14/135,fill:'none',stroke:C.text,strokeWidth:2/135,opacity:0});
  helpers.push(ring);
  play([ring.animate({opacity:0.9,scale:1.7}),w.origin.animate({scale:1.65})],0.4);
  play([ring.animate({opacity:0,scale:2.3}),w.origin.animate({scale:1})],0.4);
  until(21);

  const formula = [
    F('map-v','v',1450,250,56,C.v,0),
    F('map-arrow','\\mapsto',1505,250,56,C.text,0),
    F('map-open','(',1619,250,56,C.text,0),
    F('map-v2','v',1698,250,56,C.v,0),
    F('map-close',')',1737,250,56,C.text,0)
  ];
  fade(formula,1,0.8);
  until(26);
  fade(helpers,0,0.7);
  remove(helpers);
  play(w.l1.moveTo(xy(775+26/Math.sqrt(2)+14,415-26/Math.sqrt(2)+15)),0.3);
  until(27);
  // Undo the two actions in reverse order, using genuine inverse shear/rotation.
  motion(0.9,(e)=>pose(w,mul(shear(1-e),R)));
  motion(1.2,(e)=>pose(w,rot((1-e)*Math.PI/2)));
  play([w.grid.animate({fill:C.grid,opacity:1}),w.lv.animate({opacity:1})],0.5);
  a.finish(32);
}
