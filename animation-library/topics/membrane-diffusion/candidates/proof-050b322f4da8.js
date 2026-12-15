export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  s.play(s.camera.animate({height:10}),{duration:0});
  const ink="#F0F2F8", blue="#7EA8FF", orange="#FFAC66", quiet="#4F5D72";
  const tex=(id,t,p,c=ink,size=.34)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,p,c=quiet,w=.025)=>s.line(id,{points:p,stroke:c,strokeWidth:w});
  for(let j=0;j<20;j++){
    const y=-3.8+j*.4;
    if(Math.abs(y)<.68)continue;
    for(const side of [-1,1]){
      s.circle("head"+side+"-"+j,{position:[side*.56,y],radius:.11,fill:quiet});
      line("tail"+side+"-"+j,[[side*.48,y],[side*.1,y+.05]],quiet,.03);
      line("tail2"+side+"-"+j,[[side*.48,y-.05],[side*.1,y-.10]],quiet,.03);
    }
  }
  line("pore-upper",[[-.94,.52],[-.52,.30],[.52,.30],[.94,.52]],ink,.10);
  line("pore-lower",[[-.94,-.52],[-.52,-.30],[.52,-.30],[.94,-.52]],ink,.10);
  tex("pore-label","\\text{selective pore}",[1.65,-.95],ink,.32);
  line("pore-leader",[[1.2,-.75],[.7,-.36]],ink,.015);
  tex("equal-volume","\\text{equal volumes}",[0,4.25],quiet,.30);
  tex("left-name","\\text{selected solute}",[-3.6,3.50],blue,.34);
  tex("right-name","\\text{selected solute}",[3.6,3.50],blue,.34);
  const left=s.latex("count-left",{tex:"N_L=\\animnum{n}",numbers:{n:4},numberFormat:{decimals:0,digits:1},position:[-3.6,2.9],fontSize:.48,fill:blue});
  const right=s.latex("count-right",{tex:"N_R=\\animnum{n}",numbers:{n:2},numberFormat:{decimals:0,digits:1},position:[3.6,2.9],fontSize:.48,fill:blue});
  const positions=[[-2.8,0],[-3.7,-1.7],[-5.1,1.6],[-3.2,1.9],[2.7,0],[4.5,1.65]];
  const dots=positions.map((p,i)=>s.circle("eligible-"+i,{position:p,radius:.14,fill:blue}));
  const tags=[tex("identity-a","a",[-2.8,.4],ink,.27),tex("identity-b","b",[-3.7,-1.3],ink,.27),tex("identity-c","c",[2.7,.4],ink,.27)];
  const excluded=s.circle("excluded-0",{position:[-2.3,-.65],radius:.43,fill:orange,opacity:.8});
  const exLabel=tex("excluded-label","\\text{excluded species}",[-3.7,-2.65],orange,.32);
  const exLeader=line("excluded-leader",[[-3.0,-2.45],[-2.3,-1.12]],orange,.018);
  tex("paths-note","\\text{Selected paths}",[3.6,-3.2],"#A6B1C5",.30);
  tex("paths-qualification","\\text{not molecular simulation}",[3.6,-3.65],"#A6B1C5",.30);
  const change=(l,r)=>s.play([left.countTo({n:l}),right.countTo({n:r})],{duration:0});
  const move=(i,p,d,tag)=>s.play([dots[i].moveTo(p),...(tag===undefined?[]:[tags[tag].moveTo([p[0],p[1]+.4])])],{duration:d,ease:"linear"});
  s.wait(.7);
  move(0,[0,0],.8,0); change(3,3); move(0,[2,.3],.8,0);
  move(4,[0,0],.65,2); change(4,2); move(4,[-1.9,0],.65,2);
  s.play([dots[1].moveTo([-1.6,0]),tags[1].moveTo([-1.6,.4]),excluded.moveTo([-1.04,-.1]),exLeader.morphTo({kind:"line",points:[[-3.0,-2.45],[-1.04,-.57]]})],{duration:.7,ease:"smooth"});
  s.play([excluded.moveTo([-2.3,-.9]),exLeader.morphTo({kind:"line",points:[[-3.0,-2.45],[-2.3,-1.37]]})],{duration:.4,ease:"smooth"});
  move(1,[0,0],.6,1); change(3,3); move(1,[3.15,-.15],.9,1);
  const both=tex("both-directions","\\text{passage in both directions}",[2.8,-2.2],ink,.35);
  s.play(both.fadeIn(),{duration:.4});
  s.wait(.9);
});


