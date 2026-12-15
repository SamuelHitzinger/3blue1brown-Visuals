export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',rod:'#7EA8FF',strip:'#47D7C8',current:'#FFAC66',field:'#C7A0FF',quiet:'#56617A'};
  const xy=(x,y)=>[x-640,360-y],P=p=>p.map(q=>xy(...q));
  const line=(id,p,col=C.ink,w=1.5,opacity=1)=>s.line(id,{points:P(p),stroke:col,strokeWidth:w,opacity});
  const arrow=(id,p,col=C.ink,w=2.5)=>s.arrow(id,{points:P(p),stroke:col,strokeWidth:w});
  const tex=(id,t,x,y,size=28,col=C.ink)=>s.latex(id,{tex:t,position:xy(x,y),fontSize:size,fill:col,stroke:'none'});
  const stripPoints=x=>P([[440,480],[440,240],[x,240],[x,480]]);
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.2);
  // Uniform stationary field: crosses have fixed spacing, no carrier trajectories.
  for(let x=240;x<=720;x+=80)for(const y of [280,420]){
    line('field-'+x+'-'+y+'-a',[[x-5,y-5],[x+5,y+5]],C.field,1.4,.48);
    line('field-'+x+'-'+y+'-b',[[x-5,y+5],[x+5,y-5]],C.field,1.4,.48);
  }
  tex('orientation',String.raw`\text{CCW positive},\quad\hat n\text{ out of page}`,330,80,23);
  tex('field-label',String.raw`B\text{ into page; uniform}`,310,185,25,C.field);
  const clock= s.latex('physical-clock',{tex:String.raw`\tau=\animnum{t}\,\mathrm{s}`,numbers:{t:0},numberFormat:{digits:1,decimals:1},position:xy(300,125),fontSize:27,fill:C.ink,stroke:'none'});
  line('rail-top',[[180,240],[750,240]],C.ink,2.3);
  line('rail-bottom',[[180,480],[750,480]],C.ink,2.3);
  line('return-top',[[180,240],[180,320]],C.ink,2.3);
  line('return-bottom',[[180,400],[180,480]],C.ink,2.3);
  line('resistor',[[180,320],[170,330],[190,340],[170,350],[190,360],[170,370],[190,380],[170,390],[180,400]],C.ink,2.3);
  tex('resistance','R',135,360,30);
  line('length-bracket',[[768,240],[780,240],[780,480],[768,480]],C.ink,1.1,.65);
  tex('rod-length',String.raw`\ell`,805,360,31);
  tex('current-legend',String.raw`I:\ \text{schematic conventional direction}`,325,574,22,C.current);
  tex('model',String.raw`\text{one fixed }R;\ \text{negligible inductance}`,330,610,22);
  tex('speed-value',String.raw`v=1\,\mathrm{m/s}`,1010,230,25);
  const area=s.path('swept-strip',{points:stripPoints(440),closed:true,fill:C.strip,stroke:'none',opacity:.22});
  const rod=line('rod',[[440,480],[440,240]],C.rod,6);
  const top=s.circle('junction-top',{position:xy(440,240),radius:5,fill:C.rod,stroke:'none'});
  const bottom=s.circle('junction-bottom',{position:xy(440,480),radius:5,fill:C.rod,stroke:'none'});
  const ci=arrow('current-rod',[[440,393],[440,330]],C.current,3.2);
  arrow('current-top',[[320,240],[260,240]],C.current,3.2);
  arrow('current-bottom',[[260,480],[320,480]],C.current,3.2);
  const velocity=arrow('velocity',[[440,205],[525,205]],C.ink,2.3);
  const velocityName=tex('velocity-label','v',482,177,28);
  s.wait(1);
  // Two equal one-second physical intervals. Teaching holds are outside this span.
  for(let i=1;i<=120;i++){
    const elapsed=i/60,x=440+120*elapsed;
    if(i===1)for(let y=248;y<476;y+=20)line('start-boundary-'+y,[[440,y],[440,y+9]],C.quiet,1.5,.8);
    if(i===61){
      for(const y of [248,268,288,308,388,408,428,448,468])line('equal-time-boundary-'+y,[[560,y],[560,y+8]],C.strip,1.1,.55);
    }
    s.play([rod.morphTo({kind:'line',points:P([[x,480],[x,240]])}),top.moveTo(xy(x,240)),bottom.moveTo(xy(x,480)),area.morphTo({kind:'path',points:stripPoints(x),closed:true}),ci.morphTo({kind:'arrow',points:P([[x,393],[x,330]])}),velocity.morphTo({kind:'arrow',points:P([[x,205],[x+85,205]])}),velocityName.moveTo(xy(x+42,177)),clock.countTo({t:elapsed})],{duration:1/60,ease:'linear'});
  }
  s.remove(velocity);s.remove(velocityName);
  tex('freeze',String.raw`\text{Frozen inspection }(\tau=2\,\mathrm{s})`,1000,90,23);
  line('displacement-bracket',[[440,502],[440,512],[680,512],[680,502]],C.strip,1.4);
  tex('displacement',String.raw`\Delta x=v\Delta t`,560,543,27,C.strip);
  tex('interval-first',String.raw`1\,\mathrm{s}`,500,460,21,C.strip);
  tex('interval-second',String.raw`1\,\mathrm{s}`,620,460,21,C.strip);
  const operand=tex('area-operand',String.raw`\ell\Delta x`,560,160,31,C.strip);
  const areaLeader=line('area-leader',[[560,185],[560,231]],C.strip,1.3,.85);
  s.wait(.4);
  // Carry the same measured-area operand through clear space above the circuit.
  s.remove(areaLeader);
  s.play(operand.moveTo(xy(1060,160)),{duration:1,ease:'smooth'});
  tex('flux-prefix',String.raw`\Delta\Phi=-B`,914,160,31);
  s.wait(.6);
  const rate=tex('emf-rate',String.raw`\mathcal E=-\frac{\Delta\Phi}{\Delta t}`,1000,350,32);
  s.play(rate.fadeIn(),{duration:.3});
  const result=tex('emf-result',String.raw`=B\ell\frac{\Delta x}{\Delta t}=B\ell v`,1000,453,31);
  s.play(result.fadeIn(),{duration:.3});
  tex('interval-total',String.raw`\Delta t=2\,\mathrm{s}\quad\text{(same interval)}`,1000,550,24);
  s.wait(2);
});
