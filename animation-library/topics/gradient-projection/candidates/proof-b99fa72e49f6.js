export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',grad:'#C7A0FF',u:'#47D7C8',rate:'#FFAC66',grid:'#405875'};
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
  arrow('gradient',[P,G],C.grad,.075);
  label('gradient-label',String.raw`\nabla f(p)=(2,4)`,[-1.65,2.75],C.grad,.31);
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
  label('projection-name',String.raw`\text{signed projection}`,[-.5,1.98],C.rate,.23);
  const projectionValue=s.latex('projection-value',{tex:String.raw`\animnum{r}`,numbers:{r:v.r},numberFormat:{digits:1,decimals:2},position:[-.5,1.55],fontSize:.34,fill:C.rate,stroke:'none'});
  const projectionLead=line('projection-leader',[[-.95,1.4],[-1.35,1.05],v.F],C.rate,.012,.6);
  label('local-model',String.raw`\text{local linear change}`, [3.65,3.3],C.ink,.31);
  line('h-axis',[[.75,0],[3.7,0]],C.ink,.014,.42);
  line('local-height-axis',[[1.25,-2.94],[1.25,2.94]],C.ink,.012,.24);
  label('local-zero','0',[.93,-.25],C.ink,.23);
  label('h-label','h',[4.3,.2],C.ink,.27);
  label('run-label',String.raw`h=1`,[4.45,-.46],C.u,.27);
  line('run-leader',[[3.25,-.12],[3.65,-.35],[4.05,-.35]],C.u,.012,.55);
  arrow('unit-run',[Q,[3.25,0]],C.u,.028);
  const local=line('local-line',[[Q[0]-.2,-k*v.r*.1],v.R],C.ink,.035);
  const rise=arrow('local-rise',[[3.25,0],v.R],C.rate,.055);
  const localPoint=s.circle('local-end',{position:v.R,radius:.048,fill:C.rate,stroke:'none'});
  s.circle('local-origin',{position:Q,radius:.048,fill:C.ink,stroke:'none'});
  label('rise-name',String.raw`\text{signed rise}`, [5.2,1.98],C.rate,.24);
  const riseValue=s.latex('rise-value',{tex:String.raw`\animnum{r}`,numbers:{r:v.r},numberFormat:{digits:1,decimals:2},position:[5.2,1.55],fontSize:.34,fill:C.rate,stroke:'none'});
  const riseLead=line('rise-leader',[[4.7,1.4],[4.1,1.05],v.R],C.rate,.012,.6);
  const turn=(from,to,duration)=>{const n=Math.round(duration*60);for(let i=1;i<=n;i++){const t=from+(to-from)*i/n,b=at(t);s.play([
    unit.rotateTo([0,0,t]),axis.morphTo({kind:'line',points:support(b)}),
    projection.morphTo({kind:'arrow',points:[P,b.F]}),drop.morphTo({kind:'line',points:[G,b.F]}),foot.moveTo(b.F),
    uLeader.morphTo({kind:'line',points:[[-5.3,1.05],[-4.9,.9],b.U]}),projectionLead.morphTo({kind:'line',points:[[-.95,1.4],[-1.35,1.05],b.F]}),
    local.morphTo({kind:'line',points:[[Q[0]-.2,-k*b.r*.1],b.R]}),rise.morphTo({kind:'arrow',points:[[3.25,0],b.R]}),localPoint.moveTo(b.R),
    riseLead.morphTo({kind:'line',points:[[4.7,1.4],[4.1,1.05],b.R]}),projectionValue.countTo({r:b.r}),riseValue.countTo({r:b.r})
  ],{duration:duration/n,ease:'linear'});}};
  s.wait(1);turn(start,a+Math.PI/2,2.5);s.wait(1);turn(a+Math.PI/2,a+Math.PI,1.8);s.wait(1.5);
});
