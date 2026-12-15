export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',grad:'#C7A0FF',u:'#47D7C8',rate:'#FFAC66',actual:'#7EA8FF',grid:'#405875'};
  const k=.65,P=[-3.6,-.5],G=[P[0]+2*k,P[1]+4*k],Q=[1.25,0],a=Math.atan2(4,2),start=a-Math.PI/4;
  const line=(id,points,c=C.ink,w=.014,o=1)=>s.line(id,{points,stroke:c,strokeWidth:w,opacity:o});
  const arrow=(id,points,c,w=.04)=>s.arrow(id,{points,stroke:c,strokeWidth:w});
  const label=(id,tex,position,c=C.ink,fontSize=.29)=>s.latex(id,{tex,position,fill:c,stroke:'none',fontSize});
  const at=(t)=>{const u=[Math.cos(t),Math.sin(t)],r=2*u[0]+4*u[1];return {u,r,F:[P[0]+k*r*u[0],P[1]+k*r*u[1]],U:[P[0]+k*u[0],P[1]+k*u[1]],R:[3.25,k*r]};};
  const v=at(start);
  const support=b=>[Math.min(-1.1,k*b.r-.2),Math.max(1.1,k*b.r+.2)].map(d=>[P[0]+d*b.u[0],P[1]+d*b.u[1]]);
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  for(let x=-7;x<=7;x+=.5)line('grid-x-'+x,[[x,-4],[x,4]],C.grid,.007,.14);
  for(let y=-4;y<=4;y+=.5)line('grid-y-'+y,[[-7.2,y],[7.2,y]],C.grid,.007,.14);
  const ellipse=Array.from({length:121},(_,i)=>{const t=i*Math.PI/60;return [-4.25+k*Math.sqrt(3)*Math.cos(t),-1.15+k*Math.sqrt(1.5)*Math.sin(t)];});
  s.path('level-three',{points:ellipse,stroke:C.ink,strokeWidth:.016,opacity:.36});
  label('field',String.raw`f(x,y)=x^2+2y^2`,[-4.2,3.05],C.ink,.34);
  label('level-label','f=3',[-5.8,-1.9],C.ink,.25);
  line('level-leader',[[-5.4,-1.78],[-5.12,-1.62]],C.ink,.012,.5);
  const gradient=arrow('gradient',[P,G],C.grad,.075);
  const gradientLabel=label('gradient-label',String.raw`\nabla f(p)=(2,4)`,[-1.65,2.75],C.grad,.31);
  const axis=line('direction-axis',support(v),C.u,.014,.28);
  const projection=arrow('projection',[P,v.F],C.rate,.038);
  const drop=line('perpendicular-drop',[G,v.F],C.grad,.018,.7);
  const foot=s.circle('projection-foot',{position:v.F,radius:.052,fill:C.rate,stroke:'none'});
  const unit=arrow('unit-direction',[[0,0],[k,0]],C.u,.045);
  s.play([unit.moveTo(P),unit.rotateTo([0,0,start])],{duration:0});
  s.circle('fixed-point',{position:P,radius:.067,fill:C.ink,stroke:'none'});
  label('point-label','p=(1,1)',[-3.6,-2.55],C.ink,.29);
  line('point-leader',[[-3.6,-2.28],[-3.6,-1.13],[P[0],P[1]-.1]],C.ink,.01,.35);
  label('unit-label',String.raw`\|u\|=1`,[-5.85,1.2],C.u,.29);
  const uLeader=line('unit-leader',[[-5.3,1.05],[-4.9,.9],v.U],C.u,.012,.55);
  const projectionName=label('projection-name',String.raw`\text{signed projection}`,[-.5,1.98],C.rate,.23);
  const projectionValue=s.latex('projection-value',{tex:String.raw`\animnum{r}`,numbers:{r:v.r},numberFormat:{digits:1,decimals:2},position:[-.5,1.55],fontSize:.34,fill:C.rate,stroke:'none'});
  const projectionLead=line('projection-leader',[[-.95,1.4],[-1.35,1.05],v.F],C.rate,.012,.6);
  const modelLabel=label('local-model',String.raw`\text{local linear change}`, [3.65,3.3],C.ink,.31);
  line('h-axis',[[.05,0],[3.7,0]],C.ink,.014,.42);
  line('local-height-axis',[[1.25,-2.94],[1.25,2.94]],C.ink,.012,.24);
  const zeroLabel=label('local-zero','0',[.93,-.25],C.ink,.23);
  label('h-label','h',[4.3,.2],C.ink,.27);
  const runLabel=label('run-label',String.raw`h=1`,[4.45,-.46],C.u,.27);
  const runLead=line('run-leader',[[3.25,-.12],[3.65,-.35],[4.05,-.35]],C.u,.012,.55);
  const unitRun=arrow('unit-run',[Q,[3.25,0]],C.u,.028);
  const local=line('local-line',[[Q[0]-.2,-k*v.r*.1],Q,v.R],C.ink,.035);
  const rise=arrow('local-rise',[[3.25,0],v.R],C.rate,.055);
  const localPoint=s.circle('local-end',{position:v.R,radius:.048,fill:C.rate,stroke:'none'});
  s.circle('local-origin',{position:Q,radius:.048,fill:C.ink,stroke:'none'});
  const riseName=label('rise-name',String.raw`\text{signed rise}`, [5.2,1.98],C.rate,.24);
  const riseValue=s.latex('rise-value',{tex:String.raw`\animnum{r}`,numbers:{r:v.r},numberFormat:{digits:1,decimals:2},position:[5.2,1.55],fontSize:.34,fill:C.rate,stroke:'none'});
  const riseLead=line('rise-leader',[[4.7,1.4],[4.1,1.05],v.R],C.rate,.012,.6);
  const turn=(from,to,duration)=>{const n=Math.round(duration*15);for(let i=1;i<=n;i++){const t=from+(to-from)*i/n,b=at(t);s.play([
    unit.rotateTo([0,0,t]),axis.morphTo({kind:'line',points:support(b)}),
    projection.morphTo({kind:'arrow',points:[P,b.F]}),drop.morphTo({kind:'line',points:[G,b.F]}),foot.moveTo(b.F),
    uLeader.morphTo({kind:'line',points:[[-5.3,1.05],[-4.9,.9],b.U]}),projectionLead.morphTo({kind:'line',points:[[-.95,1.4],[-1.35,1.05],b.F]}),
    local.morphTo({kind:'line',points:[[Q[0]-.2,-k*b.r*.1],Q,b.R]}),rise.morphTo({kind:'arrow',points:[[3.25,0],b.R]}),localPoint.moveTo(b.R),
    riseLead.morphTo({kind:'line',points:[[4.7,1.4],[4.1,1.05],b.R]}),projectionValue.countTo({r:b.r}),riseValue.countTo({r:b.r})
  ],{duration:duration/n,ease:'linear'});}};
  // 0–36: the direction is fixed. The blue point measures the ACTUAL field.
  // White secants extend to h=1, making their slopes directly comparable.
  const hidden=[gradient,gradientLabel,projection,drop,foot,projectionName,projectionValue,projectionLead,modelLabel,zeroLabel,runLabel,runLead,unitRun,rise,localPoint,riseName];
  s.play(hidden.map(o=>o.animate({opacity:0})),{duration:0});
  const q=v.u[0]**2+2*v.u[1]**2;
  const delta=h=>v.r*h+q*h*h;
  const H=h=>[Q[0]+2*h,k*delta(h)];
  const D=h=>[P[0]+k*h*v.u[0],P[1]+k*h*v.u[1]];
  // Include both defining points for either sign of h. Q is an explicit vertex
  // so the secant remains anchored at the origin during native interpolation.
  const secantPoints=h=>{const slope=v.r+q*h,lo=Math.min(-.1,h),hi=Math.max(1,h);return [[Q[0]+2*lo,k*slope*lo],Q,[Q[0]+2*hi,k*slope*hi]];};
  const sectionPoints=(rate,quad)=>Array.from({length:91},(_,i)=>{const h=-.5+i/60;return [Q[0]+2*h,k*(rate*h+quad*h*h)];});
  const curve=s.path('actual-section',{points:sectionPoints(v.r,q),stroke:C.actual,strokeWidth:.025,opacity:.7});
  const actualTitle=label('actual-title',String.raw`f(p+hu)-f(p)`,[3.65,3.3],C.actual,.34);
  const sample=s.circle('field-sample',{position:D(.85),radius:.064,fill:C.actual,stroke:'none'});
  const sampleLabel=label('sample-label',String.raw`p+hu`,[-1.55,-1.5],C.actual,.29);
  const sampleLead=line('sample-leader',[[-2.04,-1.33],[-2.4,-1.05],D(.85)],C.actual,.012,.65);
  const actualPoint=s.circle('actual-point',{position:H(.85),radius:.06,fill:C.actual,stroke:'none'});
  const actualRise=arrow('actual-rise',[[H(.85)[0],0],H(.85)],C.actual,.032);
  const actualRun=arrow('actual-run',[Q,[H(.85)[0],0]],C.u,.03);
  const hValue=s.latex('h-value',{tex:String.raw`h=\animnum{h}`,numbers:{h:.85},numberFormat:{digits:1,decimals:3},position:[5.1,-.46],fontSize:.27,fill:C.u,stroke:'none'});
  const hLead=line('h-leader',[[H(.85)[0],-.1],[3.65,-.35],[4.05,-.35]],C.u,.012,.55);
  const deltaLabel=label('delta-label',String.raw`\Delta f`,[5.2,-1.45],C.actual,.3);
  const deltaLead=line('delta-leader',[[4.9,-1.25],[4.3,-.9],[H(.85)[0],H(.85)[1]/2]],C.actual,.012,.55);
  const secantName=label('secant-name',String.raw`\Delta f/h`,[5.2,1.98],C.rate,.31);
  const fixedDirection=label('fixed-direction',String.raw`u=(3,1)/\sqrt{10}`,[-4.1,2.35],C.u,.29);
  s.play([
    local.morphTo({kind:'line',points:secantPoints(.85)}),
    riseValue.countTo({r:v.r+q*.85}),
    riseLead.morphTo({kind:'line',points:[[4.7,1.4],[4.1,1.05],[3.25,k*(v.r+q*.85)]]})
  ],{duration:0});
  const shrink=(from,to,duration)=>{const n=Math.round(duration*10);for(let i=1;i<=n;i++){const h=from+(to-from)*i/n,E=H(h),slope=v.r+q*h;s.play([
    sample.moveTo(D(h)),sampleLead.morphTo({kind:'line',points:[[-2.04,-1.33],[-2.4,-1.05],D(h)]}),actualPoint.moveTo(E),
    actualRise.morphTo({kind:'arrow',points:[[E[0],0],E]}),actualRun.morphTo({kind:'arrow',points:[Q,[E[0],0]]}),
    hValue.countTo({h}),hLead.morphTo({kind:'line',points:[[E[0],-.1],[3.65,-.35],[4.05,-.35]]}),
    deltaLead.morphTo({kind:'line',points:[[4.9,-1.25],[4.3,-.9],[E[0],E[1]/2]]}),
    local.morphTo({kind:'line',points:secantPoints(h)}),riseValue.countTo({r:slope}),
    riseLead.morphTo({kind:'line',points:[[4.7,1.4],[4.1,1.05],[3.25,k*slope]]})
  ],{duration:duration/n,ease:'linear'});}};
  s.wait(4);shrink(.85,.55,3);s.wait(3);shrink(.55,.18,4);s.wait(3);shrink(.18,.025,4);s.wait(3);
  // Change which side approaches zero without displaying a quotient at h=0.
  const switchObjects=[hValue,secantName,riseValue,sample,actualPoint,actualRise,actualRun,hLead,deltaLead,sampleLead,deltaLabel,sampleLabel];
  const switchSide=label('switch-side',String.raw`h>0\;\longrightarrow\;h<0`,[-.5,1.98],C.ink,.29);
  s.play([...switchObjects.map(o=>o.fadeOut()),switchSide.fadeIn()],{duration:.5});
  shrink(.025,-.4,2);
  s.play([...switchObjects.map(o=>o.fadeIn()),switchSide.fadeOut()],{duration:.5});
  s.wait(2);shrink(-.4,-.025,3);s.wait(2);shrink(-.025,-.001,2);
  // 36–40: retain the limiting line; its unit-run rise belongs to the model.
  const early=[sample,sampleLabel,sampleLead,actualPoint,actualRise,actualRun,hValue,hLead,deltaLabel,deltaLead,secantName,actualTitle];
  s.play([...early.map(o=>o.fadeOut()),curve.fadeOut()],{duration:1});
  s.play([modelLabel.fadeIn(),zeroLabel.fadeIn(),runLabel.fadeIn(),runLead.fadeIn(),unitRun.fadeIn(),rise.fadeIn(),localPoint.fadeIn(),riseName.fadeIn(),local.morphTo({kind:'line',points:[[Q[0]-.2,-k*v.r*.1],Q,v.R]}),riseValue.countTo({r:v.r}),riseLead.morphTo({kind:'line',points:[[4.7,1.4],[4.1,1.05],v.R]})],{duration:1});
  s.wait(2);
  // 40–46: partial rates become the two components of the same fixed gradient.
  const elbow=[G[0],P[1]];
  const gx=arrow('gradient-x',[P,P],C.grad,.025),gy=arrow('gradient-y',[elbow,elbow],C.grad,.025);
  const gxLabel=label('partial-x',String.raw`f_x(p)=2`,[-1.5,-1.2],C.grad,.27);
  const gyLabel=label('partial-y',String.raw`f_y(p)=4`,[-.1,.6],C.grad,.27);
  const gxLead=line('partial-x-leader',[[-2.15,-1.05],[-2.95,-.55]],C.grad,.012,.5);
  const gyLead=line('partial-y-leader',[[-.85,.65],[-2.23,.8]],C.grad,.012,.5);
  s.play([gx.morphTo({kind:'arrow',points:[P,elbow]}),gy.morphTo({kind:'arrow',points:[elbow,G]})],{duration:2});
  s.play([gradient.fadeIn(),gradientLabel.fadeIn()],{duration:1});s.wait(3);
  s.play([gx,gy,gxLabel,gyLabel,gxLead,gyLead,curve,fixedDirection].map(o=>o.fadeOut()),{duration:.6});
  s.play([projection,drop,foot,projectionName,projectionValue,projectionLead].map(o=>o.fadeIn()),{duration:.8});s.wait(2.6);
  // 50–54: name the correspondence only after both signed lengths are present.
  const relation=label('directional-relation',String.raw`D_u f(p)=\nabla f(p)\cdot u`,[-.6,-2.5],C.ink,.28);
  s.play(relation.fadeIn(),{duration:1});s.wait(3);
  // 54–73: accepted operation, slower reading holds, then return to the tangent.
  turn(start,a+Math.PI/2,6);s.wait(3);turn(a+Math.PI/2,a+Math.PI,4);s.wait(3);turn(a+Math.PI,a+Math.PI/2,2);s.wait(1);
  // 73–78: zero first-order rate does not flatten the actual quadratic section.
  const tangent=at(a+Math.PI/2),ht=1,T=[Q[0]+2*ht,k*1.2*ht*ht];
  s.play([
    curve.morphTo({kind:'path',points:sectionPoints(0,1.2)}),
    sample.moveTo([P[0]+k*ht*tangent.u[0],P[1]+k*ht*tangent.u[1]]),
    actualPoint.moveTo(T),actualRise.morphTo({kind:'arrow',points:[[T[0],0],T]})
  ],{duration:0});
  const remainder=label('tangent-remainder',String.raw`f(p+hu)-3=\tfrac65h^2`,[4.6,-1.55],C.actual,.29);
  const remainderLead=line('remainder-leader',[[4.15,-1.26],[3.8,-.8],T],C.actual,.013,.65);
  s.play([curve.animate({opacity:.75}),sample.fadeIn(),actualPoint.fadeIn(),actualRise.fadeIn(),remainder.fadeIn(),remainderLead.fadeIn()],{duration:1});s.wait(4);
});
