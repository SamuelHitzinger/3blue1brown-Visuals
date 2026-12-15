export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',rod:'#7EA8FF',strip:'#47D7C8',current:'#FFAC66',field:'#C7A0FF',force:'#F3D479',quiet:'#56617A'};
  const xy=(x,y)=>[x-640,360-y],P=p=>p.map(q=>xy(...q));
  const line=(id,p,col=C.ink,w=1.5,opacity=1)=>s.line(id,{points:P(p),stroke:col,strokeWidth:w,opacity});
  const arrow=(id,p,col=C.ink,w=2.5)=>s.arrow(id,{points:P(p),stroke:col,strokeWidth:w});
  const tex=(id,t,x,y,size=28,col=C.ink)=>s.latex(id,{tex:t,position:xy(x,y),fontSize:size,fill:col,stroke:'none'});
  const strip=(a,b)=>P([[a,480],[a,240],[b,240],[b,480]]),remove=(...es)=>es.forEach(e=>s.remove(e));
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.2);
  line('rail-top',[[180,240],[750,240]],C.ink,2.3);line('rail-bottom',[[180,480],[750,480]],C.ink,2.3);
  line('return-top',[[180,240],[180,320]],C.ink,2.3);line('return-bottom',[[180,400],[180,480]],C.ink,2.3);
  const resistor=line('resistor',[[180,320],[170,330],[190,340],[170,350],[190,360],[170,370],[190,380],[170,390],[180,400]],C.ink,2.3);
  tex('resistance','R',135,360,30);tex('model',String.raw`\text{one fixed }R;\ \text{negligible inductance}`,330,610,22);s.wait(2);
  // 2.2: establish the moving-boundary circuit before probing its charges.
  for(let x=240;x<=720;x+=80)for(const y of [280,420]){
    line('field-'+x+'-'+y+'-a',[[x-5,y-5],[x+5,y+5]],C.field,1.4,.48);
    line('field-'+x+'-'+y+'-b',[[x-5,y+5],[x+5,y-5]],C.field,1.4,.48);
  }
  tex('orientation',String.raw`\text{CCW positive},\quad\hat n\text{ out of page}`,330,80,23);
  tex('field-label',String.raw`B\text{ into page; uniform}`,310,185,25,C.field);
  const clock=s.latex('physical-clock',{tex:String.raw`\tau=\animnum{t}\,\mathrm{s}`,numbers:{t:0},numberFormat:{digits:1,decimals:1},position:xy(300,125),fontSize:27,fill:C.ink,stroke:'none'});
  const freeze0=tex('freeze-zero',String.raw`\text{Frozen inspection }(\tau=0)`,1000,90,23);
  const length=line('length-bracket',[[768,240],[780,240],[780,480],[768,480]],C.ink,1.1,.65),ell=tex('rod-length',String.raw`\ell`,805,360,31);
  const rod=line('rod',[[440,480],[440,240]],C.rod,6);
  const top=s.circle('junction-top',{position:xy(440,240),radius:5,fill:C.rod,stroke:'none'}),bottom=s.circle('junction-bottom',{position:xy(440,480),radius:5,fill:C.rod,stroke:'none'});
  const velocity=arrow('velocity',[[440,205],[525,205]],C.ink,2.3),velocityName=tex('velocity-label','v',482,177,28);
  s.wait(2);
  // 4.2: a positive test charge is fixed for a force-direction inspection.
  const charge=s.circle('positive-test-charge',{position:xy(440,360),radius:6,fill:C.force,stroke:'none'}),q=tex('positive-charge-label','q>0',380,360,26,C.force);
  const fq=arrow('charge-force',[[440,360],[440,359]],C.force,3.2),fqName=tex('charge-force-name',String.raw`F_q`,480,315,25,C.force);
  const vComp=tex('velocity-components',String.raw`\mathbf v=v\hat x,\quad v>0`,1000,165,28),bComp=tex('field-components',String.raw`\mathbf B=-B\hat z`,1000,240,28,C.field);
  const crossComp=tex('cross-components',String.raw`\mathbf v\times\mathbf B=+vB\hat y`,1000,350,28,C.force),forceLaw=tex('charge-force-law',String.raw`\mathbf F_q=q(\mathbf v\times\mathbf B)`,1000,453,29,C.force);
  s.play(fq.morphTo({kind:'arrow',points:P([[440,360],[440,290]])}),{duration:1,ease:'smooth'});s.wait(4);
  // 9.2: current arrows are directions, never moving carrier markers.
  remove(charge,q,fq,fqName);
  const ci=arrow('current-rod',[[440,393],[440,330]],C.current,3.2);
  tex('current-legend',String.raw`I:\ \text{schematic conventional direction}`,325,574,22,C.current);s.wait(1);
  arrow('current-top',[[320,240],[260,240]],C.current,3.2);s.wait(1);
  arrow('current-left',[[180,260],[180,308]],C.current,3.2);arrow('current-bottom',[[260,480],[320,480]],C.current,3.2);s.wait(1);
  // 12.2: a rightward rod produces positive CCW emf and conventional current.
  remove(vComp,bComp,crossComp,forceLaw);
  const emfEarly=tex('rod-emf-positive',String.raw`\mathcal E=B\ell v>0`,1000,350,31),iEarly=tex('current-early',String.raw`I=\frac{\mathcal E}{R}`,1000,453,31,C.current);s.wait(3);
  // 15.2: clear only annotations; keep the same physical objects.
  remove(emfEarly,iEarly);const speed=tex('speed-value',String.raw`v=1\,\mathrm{m/s}`,1010,230,25);s.wait(3);
  // 18.2–20.2: two seconds of physical motion, one-to-one with teaching time.
  remove(freeze0);
  const area=s.path('swept-strip',{points:strip(440,440),closed:true,fill:C.strip,stroke:'none',opacity:.22});
  for(let y=248;y<476;y+=20)line('start-boundary-'+y,[[440,y],[440,y+9]],C.quiet,1.5,.8);
  for(let i=1;i<=120;i++){
    const tau=i/60,x=440+120*tau;
    if(i===61)for(const y of [248,268,288,388,408,428,448,468])line('equal-time-boundary-'+y,[[560,y],[560,y+8]],C.strip,1.1,.55);
    s.play([rod.morphTo({kind:'line',points:P([[x,480],[x,240]])}),top.moveTo(xy(x,240)),bottom.moveTo(xy(x,480)),area.morphTo({kind:'path',points:strip(440,x),closed:true}),ci.morphTo({kind:'arrow',points:P([[x,393],[x,330]])}),velocity.morphTo({kind:'arrow',points:P([[x,205],[x+85,205]])}),velocityName.moveTo(xy(x+42,177)),clock.countTo({t:tau})],{duration:1/60,ease:'linear'});
  }
  remove(velocity,velocityName);
  const freeze2=tex('freeze-two',String.raw`\text{Frozen inspection }(\tau=2\,\mathrm{s})`,1000,90,23);
  line('displacement-bracket',[[440,502],[440,512],[680,512],[680,502]],C.strip,1.4);tex('displacement',String.raw`\Delta x=v\Delta t`,560,543,27,C.strip);
  tex('interval-first',String.raw`1\,\mathrm{s}`,500,460,21,C.strip);tex('interval-second',String.raw`1\,\mathrm{s}`,620,460,21,C.strip);
  const operand=tex('area-operand',String.raw`\ell\Delta x`,560,160,31,C.strip),areaLeader=line('area-leader',[[560,185],[560,231]],C.strip,1.3,.85);s.wait(4);
  // 24.2–26.2: the same area token becomes the factor in its signed flux.
  remove(areaLeader);s.play(operand.moveTo(xy(1060,160)),{duration:2,ease:'smooth'});tex('flux-prefix',String.raw`\Delta\Phi=-B`,914,160,31);s.wait(4);
  // 30.2: separate stable tokens permit later algebra without whole-formula replacement.
  const emfToken=tex('emf-token',String.raw`\mathcal E`,880,350,32),eqToken=tex('emf-equals','=',923,350,32),rateFraction=tex('rate-fraction',String.raw`-\frac{\Delta\Phi}{\Delta t}`,1035,350,32);s.wait(2);
  const rateMiddle=tex('rate-middle',String.raw`=B\ell\frac{\Delta x}{\Delta t}`,940,453,31),rateFinalEquals=tex('rate-final-equals','=',1045,453,31),emfMagnitude=tex('emf-magnitude',String.raw`B\ell v`,1120,453,31);
  const totalInterval=tex('interval-total',String.raw`\Delta t=2\,\mathrm{s}\quad\text{(same interval)}`,1000,550,24);s.wait(4);
  // 36.2: right-hand-rule field of the actual CCW current is out of the page.
  const inducedCircle=s.circle('induced-out-circle',{position:xy(280,355),radius:11,fill:'none',stroke:C.current,strokeWidth:1.6}),inducedDot=s.circle('induced-out-dot',{position:xy(280,355),radius:3,fill:C.current,stroke:'none'});
  const inducedName=tex('induced-field-name',String.raw`B_I\text{ out}`,352,355,25,C.current);s.wait(4);
  // 40.2: preserve E, =, and B ell v, carrying them to the force/power construction.
  remove(rateFraction,rateMiddle,rateFinalEquals,totalInterval,speed,inducedCircle,inducedDot,inducedName);
  tex('measured-interval',String.raw`\Delta t=2\,\mathrm{s}`,560,310,22,C.strip);
  s.play([emfToken.moveTo(xy(900,230)),eqToken.moveTo(xy(943,230)),emfMagnitude.moveTo(xy(1020,230))],{duration:2,ease:'smooth'});
  // 42.2: force on upward current is left; external force will balance it.
  remove(length,ell);
  tex('current-relation',String.raw`I=\frac{\mathcal E}{R}`,1000,310,30,C.current);
  const drag=arrow('magnetic-rod-force',[[680,360],[595,360]],C.force,3.3),dragName=tex('magnetic-force-name',String.raw`F_B`,620,390,26,C.force);
  tex('rod-force-vector',String.raw`\mathbf F_B=I\boldsymbol\ell\times\mathbf B`,1000,380,28,C.force);s.wait(4);
  // 46.2: equal opposing forces maintain prescribed constant rightward speed.
  const external=arrow('external-force',[[680,360],[765,360]],C.ink,3.3),externalName=tex('external-force-name',String.raw`F_{\rm ext}`,735,390,25);
  tex('rod-force-magnitude',String.raw`|F_B|=I\ell B`,1000,435,28,C.force);
  tex('external-balance',String.raw`F_{\rm ext}=I\ell B`,1000,485,28);s.wait(4);
  tex('mechanical-power',String.raw`P_{\rm mech}=F_{\rm ext}v`,1000,540,28);s.wait(2);
  // 52.2–54.2: .5 physical seconds shown over2 teaching seconds; clock is physical.
  remove(freeze2);for(let y=248;y<476;y+=20)if(y<348||y>408)line('measured-end-boundary-'+y,[[680,y],[680,y+9]],C.strip,1.3,.65);
  const workArea=s.path('work-strip',{points:strip(680,680),closed:true,fill:C.force,stroke:'none',opacity:.13});
  const workWidth=line('work-displacement-bracket',[[680,502],[680,512],[680,512],[680,502]],C.force,1.4);
  const workVelocity=arrow('work-velocity',[[680,205],[765,205]],C.ink,2.3),workVelocityName=tex('work-velocity-label','v',722,177,28);
  for(let i=1;i<=120;i++){
    const tau=2+.5*i/120,x=680+120*(tau-2);
    s.play([rod.morphTo({kind:'line',points:P([[x,480],[x,240]])}),top.moveTo(xy(x,240)),bottom.moveTo(xy(x,480)),ci.morphTo({kind:'arrow',points:P([[x,393],[x,330]])}),workArea.morphTo({kind:'path',points:strip(680,x),closed:true}),workWidth.morphTo({kind:'line',points:P([[680,502],[680,512],[x,512],[x,502]])}),drag.morphTo({kind:'arrow',points:P([[x,360],[x-85,360]])}),dragName.moveTo(xy(x-60,390)),external.morphTo({kind:'arrow',points:P([[x,360],[x+85,360]])}),externalName.moveTo(xy(x+55,390)),workVelocity.morphTo({kind:'arrow',points:P([[x,205],[x+85,205]])}),workVelocityName.moveTo(xy(x+42,177)),clock.countTo({t:tau})],{duration:2/120,ease:'linear'});
  }
  remove(workVelocity,workVelocityName);tex('freeze-final',String.raw`\text{Frozen inspection }(\tau=2.5\,\mathrm{s})`,1000,90,23);
  tex('work-displacement',String.raw`\delta x`,710,543,26,C.force);s.wait(4);
  // 58.2: applied-force power equals the electrical power of the same circuit.
  tex('power-chain',String.raw`=I(B\ell v)=I\mathcal E=I^2R`,1000,600,26);s.wait(4);
  tex('resistor-power',String.raw`P_R=I^2R`,320,355,28,C.current);tex('resistor-heat',String.raw`\text{heat}`,320,392,22,C.current);line('resistor-power-leader',[[240,355],[180,355]],C.current,1.2,.7);
  s.play(resistor.animate({stroke:C.current}),{duration:.8});s.wait(3.2);s.wait(6);
});
