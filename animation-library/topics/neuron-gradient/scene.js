export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  // The full construction stays inside the live player's transport-safe region.
  s.play(s.camera.animate({height:9.6,target:[.2,-.15,0]}),{duration:0});
  const ink="#F0F2F8",teal="#47D7C8",blue="#7EA8FF",orange="#FFAC66",quiet="#4F5D72";
  const y0=-2,u=1.35,xs=[-5,-1,3],bars=[],dots=[],nums=[];
  let clock=0;
  const play=(a,d,ease="smooth")=>{s.play(a,{duration:d,ease});clock+=d;};
  const until=t=>{if(t>clock)s.wait(t-clock);clock=t;};
  const tex=(id,t,p,c=ink,size=.43)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,p,c=ink,w=.035,opacity=1)=>s.line(id,{points:p,stroke:c,strokeWidth:w,opacity});
  const scalar=(i,v)=>{
    const x=xs[i],c=i===0?teal:blue,all=[];
    all.push(line("zero"+i,[[x-.45,y0],[x+.45,y0]],quiet,.018),line("ruler"+i,[[x,y0],[x,y0+3.25*u]],quiet,.012));
    for(let j=0;j<=3;j++){all.push(line("tick"+i+"-"+j,[[x-.1,y0+j*u],[x+.1,y0+j*u]],quiet,.012),tex("ticknum"+i+"-"+j,String(j),[x-.36,y0+j*u],quiet,.25));}
    bars[i]=line("scalar"+i,[[x,y0],[x,y0+v*u]],c,.075);
    dots[i]=s.circle("point"+i,{position:[x,y0+v*u],radius:.075,fill:c});
    nums[i]=s.latex("number"+i,{tex:"\\animnum{v}",numbers:{v},numberFormat:{decimals:1,digits:1},position:[x-.95,y0+v*u],fontSize:.4,fill:c});
    all.push(bars[i],dots[i],nums[i]);return all;
  };
  const setScalar=(i,v)=>[bars[i].morphTo({kind:"line",points:[[xs[i],y0],[xs[i],y0+v*u]]}),dots[i].moveTo([xs[i],y0+v*u]),nums[i].countTo({v}),nums[i].moveTo([xs[i]-.95,y0+v*u])];
  const wlabel=tex("weight","w",[-5,3.1],teal,.6);
  play([wlabel,...scalar(0,1)].map(o=>o.fadeIn()),1);until(3);
  const zlabel=tex("preact","\\animpart{term}{2w}",[-1,3.1],ink,.47);
  const edge1=s.arrow("edge-wz",{points:[[-4.25,1.35],[-1.8,1.35]],stroke:ink,strokeWidth:.02});
  const xLabel=tex("fixed-x","x=2",[-3,1.85],ink,.36);
  play([zlabel,edge1,xLabel,...scalar(1,2)].map(o=>o.fadeIn()),1.2);
  const copy1=line("unit-copy1",[[-4.82,y0],[-4.82,y0+u]],teal,.055);
  const copy2=line("unit-copy2",[[-4.62,y0],[-4.62,y0+u]],teal,.055);
  play([copy1.morphTo({kind:"line",points:[[-.65,y0],[-.65,y0+u]]}),copy2.morphTo({kind:"line",points:[[-.5,y0+u],[-.5,y0+2*u]]})],1.8);until(6.5);
  const bias=tex("bias","b=-1",[-2.3,-1.25],ink,.36);
  const biasArrow=s.arrow("bias-arrow",{points:[[-.15,y0+2*u],[-.15,y0+u]],stroke:ink,strokeWidth:.025});
  play([...setScalar(1,1),zlabel.morphTo({kind:"latex",tex:"z=\\animpart{term}{2w}-1",fontSize:.47},{map:{term:"term"}}),bias.fadeIn(),biasArrow.fadeIn(),copy1.fadeOut(),copy2.fadeOut()],1.5);until(9);
  play([bias.fadeOut(),biasArrow.fadeOut()],.5);
  const alabel=tex("activation","a=\\max(0,z)",[3,3.1],ink,.47);
  const edge2=s.arrow("edge-za",{points:[[-.25,1.35],[2.2,1.35]],stroke:ink,strokeWidth:.02});
  const active=tex("relu-active","z>0",[1,1.85],ink,.36);
  play([alabel,edge2,active,...scalar(2,1)].map(o=>o.fadeIn()),1);
  const passed=line("passed-value",[[-1,y0],[-1,y0+u]],blue,.065);
  play(passed.moveTo([4,0]),1.2);play(passed.fadeOut(),.3);until(12.5);
  const target=line("target",[[2.8,y0+3*u],[4.35,y0+3*u]],orange,.023);
  const targetLabel=tex("targetlabel","t=3",[4.8,y0+3*u],orange,.4);
  const residual=line("residual",[[3.75,y0+u],[3.75,y0+3*u]],orange,.055);
  const resNum=s.latex("residual-number",{tex:"t-a=\\animnum{r}",numbers:{r:2},numberFormat:{decimals:1,digits:1},position:[5.2,y0+2*u],fontSize:.4,fill:orange});
  play([target,targetLabel,residual,resNum].map(o=>o.fadeIn()),1);until(15);
  const p=[4,-3.45],side=2*u;
  const sqPoints=r=>[[p[0],p[1]],[p[0]+r*u,p[1]],[p[0]+r*u,p[1]+r*u],[p[0],p[1]+r*u]];
  const triPoints=r=>[[p[0],p[1]],[p[0]+r*u,p[1]],[p[0],p[1]+r*u]];
  const sideV=line("square-side-v",[[3.75,y0+u],[3.75,y0+3*u]],orange,.035);
  const sideH=line("square-side-h",[[3.75,y0+u],[3.75,y0+3*u]],orange,.035);
  play([sideV.morphTo({kind:"line",points:[[p[0],p[1]],[p[0],p[1]+side]]}),sideH.morphTo({kind:"line",points:[[p[0],p[1]],[p[0]+side,p[1]]]})],2);until(18);
  const square=s.path("loss-square",{points:sqPoints(2),closed:true,stroke:orange,strokeWidth:.025,fill:"#080D18"});
  const half=s.path("loss-half",{points:triPoints(2),closed:true,stroke:orange,strokeWidth:.015,fill:orange,opacity:.17});
  const lossFormula=tex("loss-definition","L=\\tfrac12(a-t)^2",[5.35,-1.15],orange,.32);
  const lossNum=s.latex("loss-number",{tex:"L=\\animnum{v}",numbers:{v:2},numberFormat:{decimals:2,digits:1},position:[p[0]+2*u+.95,p[1]+u],fontSize:.32,fill:orange});
  play([square.fadeIn(),sideV.fadeOut(),sideH.fadeOut()],1);play([half.animate({opacity:.17}),lossFormula.fadeIn(),lossNum.fadeIn()],1);until(23);
  // A local perturbation is distinct from the later optimizer step.
  const perturbLabel=tex("local-test","\\delta w=0.1",[-5,-2.7],teal,.38);
  const dw=line("dw",[[-4.65,y0+u],[-4.65,y0+u]],teal,.06);
  const dz1=line("dz-copy1",[[-.65,y0+u],[-.65,y0+u]],teal,.06);
  const dz2=line("dz-copy2",[[-.5,y0+u],[-.5,y0+u]],teal,.06);
  xs.forEach((x,i)=>line("original"+i,[[x-.1,y0],[x-.1,y0+u]],i===0?teal:blue,.065,.25));
  play([perturbLabel.fadeIn(),lossFormula.fadeOut()],.5);until(25);
  const update=(from,to,duration)=>{
    const count=90;
    for(let k=1;k<=count;k++){
      const q=k/count,e=q*q*(3-2*q),w=from+(to-from)*e,a=2*w-1,r=3-a,dwValue=w-1;
      play([
        ...setScalar(0,w),...setScalar(1,a),...setScalar(2,a),
        dw.morphTo({kind:"line",points:[[-4.65,y0+u],[-4.65,y0+(1+dwValue)*u]]}),
        dz1.morphTo({kind:"line",points:[[-.65,y0+u],[-.65,y0+(1+dwValue)*u]]}),
        dz2.morphTo({kind:"line",points:[[-.5,y0+(1+dwValue)*u],[-.5,y0+(1+2*dwValue)*u]]}),
        residual.morphTo({kind:"line",points:[[3.75,y0+a*u],[3.75,y0+3*u]]}),resNum.countTo({r}),resNum.moveTo([5.2,y0+(a+3)*u/2]),
        square.morphTo({kind:"path",points:sqPoints(r),closed:true}),half.morphTo({kind:"path",points:triPoints(r),closed:true}),
        lossNum.countTo({v:r*r/2}),lossNum.moveTo([p[0]+r*u+.95,p[1]+r*u/2])
      ],duration/count,"linear");
    }
  };
  update(1,1.1,3);
  const double=tex("double-change","\\delta z=2\\delta w",[-1,-2.7],teal,.38);
  const same=tex("same-change","\\delta a=\\delta z",[2.65,-2.7],blue,.32);
  play([double.fadeIn(),same.fadeIn()],.5);until(30);update(1.1,1,2);
  play([perturbLabel.fadeOut(),double.fadeOut(),same.fadeOut()],.5);
  const signed=tex("signed-residual","a-t=-2",[5.15,-.12],orange,.35);
  play(signed.fadeIn(),.5);until(34);
  const dl=tex("dL-da","\\frac{\\partial L}{\\partial a}=a-t=-2",[5.15,-.12],orange,.34);
  play([signed.fadeOut(),dl.fadeIn()],.8);until(36);
  const reluDerivative=tex("da-dz","\\frac{\\partial a}{\\partial z}=1",[1,.65],blue,.36);
  play([edge2.animate({stroke:blue}),reluDerivative.fadeIn()],.8);until(39);
  const weightDerivative=tex("dz-dw","\\frac{\\partial z}{\\partial w}=2",[-3,.65],teal,.36);
  play([edge1.animate({stroke:teal}),weightDerivative.fadeIn()],.8);until(43);
  const chain=tex("chain-rule","\\frac{\\partial L}{\\partial w}=\\frac{\\partial L}{\\partial a}\\frac{\\partial a}{\\partial z}\\frac{\\partial z}{\\partial w}",[-2,-2.8],ink,.39);
  play(chain.fadeIn(),.8);until(45.5);
  const product=tex("chain-product","=(-2)\\cdot1\\cdot2=-4",[-2,-3.4],orange,.39);
  play(product.fadeIn(),.6);until(49);
  play([chain.fadeOut(),product.fadeOut(),dl.fadeOut(),reluDerivative.fadeOut(),weightDerivative.fadeOut()],.6);
  const step=tex("gradient-step","w_{\\rm new}=w-\\eta\\frac{\\partial L}{\\partial w}",[-3.15,-2.85],ink,.39);
  const eta=tex("learning-rate","\\eta=0.1",[-5,-3.4],ink,.34);
  const correction=tex("weight-correction","1-0.1(-4)=1.4",[-1.6,-3.4],teal,.37);
  play([step.fadeIn(),eta.fadeIn(),correction.fadeIn()],.7);until(52);
  update(1,1.4,6);until(60);
  const delta=tex("final-delta","\\Delta w=0.4",[-5,-2.55],teal,.32);
  const gain=tex("final-gain","\\Delta z=\\Delta a=0.8",[-1,-2.55],blue,.32);
  play([step.fadeOut(),eta.fadeOut(),correction.fadeOut(),delta.fadeIn(),gain.fadeIn()],.7);until(68);
});
