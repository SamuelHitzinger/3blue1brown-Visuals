export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  const ink="#F0F2F8", teal="#47D7C8", blue="#7EA8FF", orange="#FFAC66", quiet="#4F5D72";
  const y0=-2, u=1.35, xs=[-5,-1,3];
  const tex=(id,t,p,c=ink,size=.43)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,p,c=ink,w=.035,opacity=1)=>s.line(id,{points:p,stroke:c,strokeWidth:w,opacity});
  const bars=[],dots=[],nums=[];
  xs.forEach((x,i)=>{
    line("zero"+i,[[x-.45,y0],[x+.45,y0]],quiet,.018);
    line("ruler"+i,[[x,y0],[x,y0+3.25*u]],quiet,.012);
    for(let j=0;j<=3;j++) {line("tick"+i+"-"+j,[[x-.1,y0+j*u],[x+.1,y0+j*u]],quiet,.012);tex("ticknum"+i+"-"+j,String(j),[x-.36,y0+j*u],quiet,.25);}
    const c=i===0?teal:blue;
    line("original"+i,[[x-.1,y0],[x-.1,y0+u]],c,.065,.25);
    bars.push(line("scalar"+i,[[x,y0],[x,y0+u]],c,.075));
    dots.push(s.circle("point"+i,{position:[x,y0+u],radius:.075,fill:c}));
    nums.push(s.latex("number"+i,{tex:"\\animnum{v}",numbers:{v:1},numberFormat:{decimals:1,digits:1},position:[x+.53,y0+u],fontSize:.4,fill:c}));
  });
  tex("weight","w",[-5,3.1],teal,.6);
  tex("preact","z=2w-1",[-1,3.1],ink,.47);
  tex("activation","a=\\max(0,z)",[3,3.1],ink,.47);
  s.arrow("edge-wz",{points:[[-4.25,.55],[-1.8,.55]],stroke:ink,strokeWidth:.02});
  s.arrow("edge-za",{points:[[-.25,.55],[2.2,.55]],stroke:ink,strokeWidth:.02});
  tex("fixed-x","x=2",[-3,1.0],ink,.36);
  tex("relu-active","z>0",[1,1.0],ink,.36);
  line("target",[[2.8,y0+3*u],[4.35,y0+3*u]],orange,.023);
  tex("targetlabel","t=3",[4.8,y0+3*u],orange,.4);
  const residual=line("residual",[[3.75,y0+u],[3.75,y0+3*u]],orange,.055);
  const resNum=s.latex("residual-number",{tex:"\\animnum{r}",numbers:{r:2},numberFormat:{decimals:1,digits:1},position:[4.3,y0+2*u],fontSize:.4,fill:orange});
  tex("residual-label","t-a",[5.05,y0+2*u],orange,.37);
  const dw=line("dw",[[-4.65,y0+u],[-4.65,y0+u]],teal,.06);
  const dz1=line("dz-copy1",[[-.65,y0+u],[-.65,y0+u]],teal,.06);
  const dz2=line("dz-copy2",[[-.5,y0+u],[-.5,y0+u]],teal,.06);
  s.wait(1);
  const ends=[1.4,1.8,1.8];
  s.play([
    ...bars.map((b,i)=>b.morphTo({kind:"line",points:[[xs[i],y0],[xs[i],y0+ends[i]*u]]})),
    ...dots.map((d,i)=>d.moveTo([xs[i],y0+ends[i]*u])),
    ...nums.map((n,i)=>n.countTo({v:ends[i]})),
    ...nums.map((n,i)=>n.moveTo([xs[i]+.53,y0+ends[i]*u])),
    dw.morphTo({kind:"line",points:[[-4.65,y0+u],[-4.65,y0+1.4*u]]}),
    dz1.morphTo({kind:"line",points:[[-.65,y0+u],[-.65,y0+1.4*u]]}),
    dz2.morphTo({kind:"line",points:[[-.5,y0+1.4*u],[-.5,y0+1.8*u]]}),
    residual.morphTo({kind:"line",points:[[3.75,y0+1.8*u],[3.75,y0+3*u]]}),
    resNum.countTo({r:1.2}),resNum.moveTo([4.3,y0+2.4*u])
  ],{duration:3,ease:"smooth"});
  const change=tex("change","\\Delta w=0.4",[-5,-2.7],teal,.4);
  const twice=tex("twice","\\Delta z=2\\Delta w",[-1,-2.7],teal,.4);
  const same=tex("same","\\Delta a=\\Delta z",[3,-2.7],blue,.4);
  s.play([change.fadeIn(),twice.fadeIn(),same.fadeIn()],{duration:.7});
  s.wait(2.3);
});
