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

  let clock=0;
  const play=(actions,duration,ease='smooth')=>{s.play(actions,{duration,ease});clock+=duration;};
  const until=time=>{if(time<clock-1e-7)throw Error('cue order');s.wait(Math.max(0,time-clock));clock=time;};
  const hide=hs=>hs.map(h=>h.fadeOut()),show=hs=>hs.map(h=>h.fadeIn());
  const pairGroup=s.sphere('initial-conjugate-group',{position:O,radius:.58,fill:C.A,stroke:'none',opacity:0});
  const pairAtom=s.latex('initial-conjugate-A',{tex:String.raw`mathrm A`,position:O,billboard:true,billboardOffset:[0,0,.605],fontSize:.29,fill:C.dark,stroke:'none',opacity:0});
  const pairName=screen('initial-conjugate-name',String.raw`mathrm A^{-}`,835,499,40,C.A);
  const pairContext=screen('buffer-pair-context',String.raw`	ext{a weak acid and its conjugate base}`,480,106,30);
  const pairReserve=screen('buffer-pair-reserve',String.raw`	ext{a buffer contains appreciable amounts of both}`,490,154,25,C.dim);
  const weak=screen('weak-acid-name',String.raw`	ext{weak acid}`,352,548,24,C.dim);
  const conjugate=screen('conjugate-name',String.raw`	ext{conjugate base}`,835,548,24,C.dim);
  play(show([...base.slice(0,4),oldBond,acid,pairGroup,pairAtom,pairName,pairContext,pairReserve,weak,conjugate,groupNote]),.8);
  until(7.5);
  play(hide([pairGroup,pairAtom,pairName,pairContext,pairReserve,weak,conjugate]),.5);
  // The background conjugate group has left before this selected-system zoom.
  play(show([...base.slice(4),retainedBond,hydroxide,selected,schematic,tracked,leader,charge]),.6);
  until(12);
  play(hide([acid,hydroxide]),.3);
  for(let i=1;i<=96;i++){
    const u=i/96,q=u*u*(3-2*u),p=H0.map((v,j)=>v+(Hf[j]-v)*q);p[1]+=.42*Math.sin(Math.PI*q);
    play([proton.moveTo(p),protonLabel.moveTo(p),oldBond.morphTo({kind:'line',points:clip(A,p,.58,.28)}),oldBond.animate({opacity:1-q}),newBond.morphTo({kind:'line',points:clip(O,p,.46,.28)}),newBond.animate({opacity:q}),leader.morphTo({kind:'line',points:[[0,1.22,.15],p.map((v,j)=>v+[0,.36,0][j])]})],.025,'linear');
  }
  play(show([abase,water,retained]),.4);
  until(20);
  play(hide([selected,schematic,groupNote,tracked,leader,charge,retained]),.5);
  const switchTitle=screen('representation-switch',String.raw`	ext{Now change representation: amounts}`,485,108,29);
  const switchNote=screen('representation-disclosure',String.raw`	ext{molecular drawings are not millimole counts}`,485,151,24,C.dim);
  play(show([switchTitle,switchNote]),.6);until(23.5);
  play(hide([...base,newBond,retainedBond,abase,water]),.8);
  const T='#47D7C8',xHA=300,xA=580,y0=525,w=90,unit=20;
  const bar=(id,x,n,fill)=>s.rectangle(id,{space:'screen',position:[x-640,360-y0+n*unit/2,0],width:w,height:n*unit,fill,stroke:'none',opacity:0});
  const haBar=bar('amount-HA-core',xHA,9,C.A),aBar=bar('amount-A-core',xA,10,C.A);
  const slice=s.rectangle('converted-amount-slice',{space:'screen',position:[xHA-640,360-335,0],width:w,height:unit,fill:C.A,stroke:'none',opacity:0});
  const haName=screen('amount-HA-name',String.raw`mathrm{HA}`,xHA,568,35,C.A);
  const aName=screen('amount-A-name',String.raw`mathrm A^{-}`,xA,568,35,C.A);
  const countHA=screen('initial-HA-amount',String.raw`10 mathrm{mmol}`,xHA,291,30);
  const countA=screen('initial-A-amount',String.raw`10 mathrm{mmol}`,xA,291,30);
  const total=screen('amount-total',String.raw`n(mathrm{HA})+n(mathrm A^-)=20 mathrm{mmol}`,968,588,24,C.dim);
  const title=screen('amount-model-title',String.raw`	ext{amount model}quad(mathrm{mmol})`,345,106,29);
  const initialRatio=screen('initial-equal-ratio',String.raw`rac{n(mathrm A^-)}{n(mathrm{HA})}=rac{10}{10}=1`,985,345,31);
  const initialPH=screen('initial-pH',String.raw`	ext{initial pH}approxmathrm pK_a`,985,438,30);
  play(hide([switchTitle,switchNote]),.35);
  play(show([haBar,aBar,slice,haName,aName,countHA,countA,total,title,initialRatio,initialPH]),.35);
  until(29.5);
  const added=screen('added-OH-amount',String.raw`	ext{add }1 mathrm{mmol OH}^{-}`,455,194,30,C.H);
  const oneToOne=screen('one-to-one',String.raw`	ext{one HA becomes one A}^{-}`,458,239,25,C.dim);
  play(show([added,oneToOne]),.5);until(33.5);
  play(hide([countHA,countA,initialRatio,initialPH,oneToOne]),.5);
  const converting=screen('converting-amount',String.raw`1 mathrm{mmol} 	ext{being converted}`,455,194,27,T);
  play([added.fadeOut(),slice.animate({fill:T})],.4);
  play(show([converting]),.4);
  // A-containing amount is9 HA +10 A +1 being converted throughout transit.
  for(let i=1;i<=120;i++){const u=i/120,q=u*u*(3-2*u),x=xHA+(xA-xHA)*q,y=335-20*q-85*Math.sin(Math.PI*q);play(slice.moveTo([x-640,360-y,0]),.025,'linear');}
  const finalHA=screen('final-HA-amount',String.raw`approx9 mathrm{mmol}`,xHA,310,30);
  const finalA=screen('final-A-amount',String.raw`approx11 mathrm{mmol}`,xA,271,30);
  const approximate=screen('stoichiometric-assumption',String.raw`	ext{after neutralization; small equilibrium shifts neglected}`,590,153,22,C.dim);
  const addedHistory=screen('added-OH-history',String.raw`1 mathrm{mmol OH}^{-} 	ext{added}`,984,212,24,C.H);
  play(hide([converting]),.25);
  play(show([finalHA,finalA,approximate,addedHistory]),.35);
  until(43);
  const commonV=screen('common-volume',String.raw`	ext{same final solution volume }V`,993,286,24,C.dim);
  const volumeRatio=screen('volume-ratio',String.raw`rac{[mathrm A^-]}{[mathrm{HA}]}approxrac{11/V}{9/V}`,993,366,34);
  play(show([commonV,volumeRatio]),.5);until(47);
  play(hide([volumeRatio]),.35);
  const ratio=screen('remaining-ratio',String.raw`rac{[mathrm A^-]}{[mathrm{HA}]}approxrac{11}{9}`,993,366,34);
  const cancels=screen('volume-cancels',String.raw`V 	ext{cancels}`,1140,430,23,C.dim);
  play(show([ratio,cancels]),.35);until(51);
  play(hide([commonV,cancels,approximate]),.4);
  const assumptions=screen('pH-assumptions',String.raw`	ext{dilute solution; activities}approx	ext{concentrations}`,590,153,22,C.dim);
  const equilibrium=screen('small-adjustment-note',String.raw`	ext{small equilibrium adjustment}`,985,272,23,C.dim);
  const phLeft=screen('pH-stable-lhs',String.raw`mathrm{pH}-mathrm pK_aapprox`,876,469,29);
  const log=screen('pH-log-operand',String.raw`log_{10}(11/9)`,1080,469,31);
  play(show([assumptions,equilibrium,phLeft,log]),.6);until(56.5);
  play(hide([log]),.35);
  const shift=screen('pH-shift',String.raw`0.087`,1080,469,34,T);
  play(show([shift]),.35);
  const change=screen('positive-change',String.raw`	ext{a small increase from the equal-ratio buffer}`,934,529,22,T);
  play(show([change]),.4);until(63);
  play(hide([addedHistory]),.4);
  const finite=screen('finite-reserve',String.raw`	ext{finite HA reserve}`,286,238,24,T);
  const bracket=s.line('reserve-bracket',{space:'screen',points:[[-405,15],[-420,15],[-420,-165],[-405,-165]],stroke:T,strokeWidth:1.6,opacity:0});
  const continued=screen('further-base',String.raw`	ext{more OH}^{-} 	ext{consumes more HA}`,455,194,25);
  const depleted=screen('depletion-limit',String.raw`	ext{as HA is depleted, pH resistance fails}`,950,212,23,C.dim);
  play(show([finite,bracket,continued,depleted]),.6);
  until(78);
});
