// Original coarse molecular schematic; teaching-time interpolation is not dynamics.
export default scene({mode:'3d',end:'hold',orbit:false,background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',dim:'#A5AEC2',A:'#7EA8FF',H:'#FFCA70',O:'#ED847C',dark:'#101828'};
  const A=[-3,0,0],H0=[-1.75,0,.15],O=[2,0,0],H1=[2.9,-.7,.2],Hf=[1.1,-.7,-.2];
  s.play(s.camera.animate({yaw:0,pitch:0,height:7.5,distance:20,perspective:1,target:[0,.25,0]}),{duration:0});
  const base=[];
  const sphere=(id,position,radius,fill)=>{const h=s.sphere(id,{position,radius,fill,stroke:'none',opacity:0});base.push(h);return h;};
  const atomLabel=(id,tex,position,radius)=>{const h=s.latex(id,{tex,position,billboard:true,billboardOffset:[0,0,radius+.025],fontSize:.29,fill:C.dark,stroke:'none',opacity:0});base.push(h);return h;};
  const screen=(id,tex,x,y,size,fill=C.ink)=>s.latex(id,{tex,position:[x-640,360-y,0],space:'screen',fontSize:size,fill,stroke:'none',opacity:0});
  const clip=(a,b,ra,rb)=>{const d=b.map((v,i)=>v-a[i]),L=Math.hypot(...d),u=d.map(v=>v/L);return[a.map((v,i)=>v+u[i]*ra),b.map((v,i)=>v-u[i]*rb)];};
  const bond=(id,a,b,ra,rb,color,opacity=0)=>s.line3D(id,{points:clip(a,b,ra,rb),stroke:color,strokeWidth:.085,opacity});
  sphere('acid-group',A,.58,C.A);atomLabel('atom-A-label',String.raw`\mathrm A`,A,.58);
  const proton=sphere('transferred-H',H0,.28,C.H),protonLabel=atomLabel('atom-transferred-H-label',String.raw`\mathrm H`,H0,.28);
  sphere('hydroxide-O',O,.46,C.O);atomLabel('atom-O-label',String.raw`\mathrm O`,O,.46);
  sphere('original-H',H1,.28,C.ink);atomLabel('atom-original-H-label',String.raw`\mathrm H`,H1,.28);
  const oldBond=bond('acid-H-bond',A,H0,.58,.28,C.A);
  const retainedBond=bond('original-O-H-bond',O,H1,.46,.28,C.ink);
  const newBond=bond('new-O-H-bond',O,H0,.46,.28,C.H);
  const selected=screen('selected-event',String.raw`\text{one selected proton transfer}`,370,106,29);
  const schematic=screen('schematic-note',String.raw`\text{schematic motion, not molecular dynamics}`,370,144,20,C.dim);
  const groupNote=screen('group-note',String.raw`\mathrm A:\ \text{unchanged acid group}`,330,248,24,C.A);
  const tracked=screen('tracked-note',String.raw`\text{follow this H}`,640,242,25,C.H);
  const leader=s.line('tracked-H-leader',{points:[[0,1.22,.15],H0.map((v,i)=>v+[0,.36,0][i])],stroke:C.H,strokeWidth:.015,opacity:0});
  const acid=screen('reactant-HA',String.raw`\mathrm{HA}`,352,499,40,C.A);
  const hydroxide=screen('reactant-OH',String.raw`\mathrm{OH}^{-}`,865,499,40);
  const abase=screen('product-A',String.raw`\mathrm A^{-}`,352,499,40,C.A);
  const water=screen('product-water',String.raw`\mathrm H_2\mathrm O`,835,499,40);
  const charge=screen('total-charge',String.raw`\text{net charge }-1`,1072,242,25,C.dim);
  const retained=screen('retained-bookkeeping',String.raw`\text{same A group, two H, one O}`,686,572,26,C.dim);
  s.play([...base.map(h=>h.fadeIn()),oldBond.fadeIn(),retainedBond.fadeIn(),selected.fadeIn(),schematic.fadeIn(),groupNote.fadeIn(),tracked.fadeIn(),leader.fadeIn(),acid.fadeIn(),hydroxide.fadeIn(),charge.fadeIn()],{duration:.6});
  s.wait(1.2);
  s.play([acid.fadeOut(),hydroxide.fadeOut()],{duration:.3});
  for(let i=1;i<=96;i++){
    const u=i/96,q=u*u*(3-2*u),p=H0.map((v,j)=>v+(Hf[j]-v)*q);
    p[1]+=.42*Math.sin(Math.PI*q);
    s.play([proton.moveTo(p),protonLabel.moveTo(p),
      oldBond.morphTo({kind:'line',points:clip(A,p,.58,.28)}),oldBond.animate({opacity:1-q}),
      newBond.morphTo({kind:'line',points:clip(O,p,.46,.28)}),newBond.animate({opacity:q}),
      leader.morphTo({kind:'line',points:[[0,1.22,.15],p.map((v,j)=>v+[0,.36,0][j])]})
    ],{duration:.025,ease:'linear'});
  }
  s.play([abase.fadeIn(),water.fadeIn(),retained.fadeIn()],{duration:.4});
  s.wait(2.9);
});
