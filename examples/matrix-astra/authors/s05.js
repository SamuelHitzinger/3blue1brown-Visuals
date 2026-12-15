export default function author(a) {
  const {C,I,R,S,SR,full,world,mul,shear,rot,xy,pose,play,until,
    motion,transform,fade,vfade,remove,F,arrow,get,matrix,finish}=a;
  const w=world('main',SR,full,{v:0});
  matrix('result-SR',SR,1660,500,50,'SR =',C.SR);
  const inputS=matrix('s04-input-S',S,1440,260,43,'',C.S);
  const inputR=matrix('s04-input-R',R,1740,260,43,'',C.R);
  const oldInputs=[...inputS.h,...inputR.h,...[
    's04-label-S','s04-label-R','s04-input-dot'].map(get)];

  // The accepted predecessor remains literally unchanged through the first hold.
  until(0.6);
  fade(oldInputs,0,0.7);
  remove(oldInputs);
  // Unwind the same construction before replaying it. Both inverses stay
  // nonsingular, and every grid/vector shares the same matrix at every sample.
  play(w.grid.animate({fill:C.grid,opacity:0.8}),0.4);
  motion(1.2,e=>pose(w,mul(shear(1-e),R)));
  motion(1.2,e=>pose(w,rot((1-e)*Math.PI/2)));
  vfade(w,1,0.7);

  const bigS=F('s05-large-S','S',1450,220,88,C.S,0);
  const bigR=F('s05-large-R','R',1580,220,88,C.R,0);
  const bigV=F('s05-large-v','v',1710,220,88,C.v,0);
  const sweep=arrow('s05-sweep',[1770,315],[1710,315],C.v,4.5,0);
  fade([bigS,bigR,bigV,sweep],1,0.8);
  until(7);
  // The arrow meets the rightmost operator before that operator acts.
  motion(1,e=>sweep.morphTo({kind:'arrow',points:[
    xy(1770,315),xy(1710-130*e,315)]}));
  // All emphasis is inside its corresponding geometric transformation.
  transform(w,R,3,'rotate',(e,t)=>[
    bigR.animate({scale:1+0.16*Math.sin(Math.PI*t)})
  ]);
  until(13);
  motion(1,e=>sweep.morphTo({kind:'arrow',points:[
    xy(1770,315),xy(1580-130*e,315)]}));
  transform(w,SR,3,'shear',(e,t)=>[
    bigS.animate({scale:1+0.16*Math.sin(Math.PI*t)})
  ]);
  play(w.grid.animate({fill:C.SR,opacity:0.43}),0.7);
  until(19.5);
  const marker=arrow('s05-order-marker',[1520,555],[1410,555],C.v,3.5,0);
  play([
    ...[bigS,bigR,bigV,sweep].map(h=>h.animate({opacity:0})),
    marker.animate({opacity:1})
  ],0.8);
  remove([bigS,bigR,bigV,sweep]);
  finish(24);
}
