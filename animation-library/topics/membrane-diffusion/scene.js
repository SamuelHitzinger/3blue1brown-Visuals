export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  const ink="#F0F2F8", blue="#7EA8FF", orange="#FFAC66", quiet="#4F5D72", note="#A6B1C5";
  let clock=0;
  const play=(actions,d,ease="smooth")=>{s.play(actions,{duration:d,ease});clock+=d;};
  const until=t=>{if(t>clock){s.wait(t-clock);clock=t;}};
  const tex=(id,t,p,c=ink,size=.34)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,p,c=quiet,w=.025,opacity=1)=>s.line(id,{points:p,stroke:c,strokeWidth:w,opacity});
  play(s.camera.animate({height:10}),0);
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
  const gate=line("gate",[[0,-.25],[0,.25]],orange,.10);
  const closed=tex("closed","\\text{closed}",[1.45,-.9],orange,.35);
  const poreLeader=line("pore-leader",[[1.0,-.7],[.12,-.25]],ink,.018);
  tex("equal-volume","\\text{equal volumes}",[0,4.4],note,.30);
  tex("left-name","\\text{neutral hydrophilic solute}",[-3.6,4.0],blue,.31);
  tex("right-name","\\text{neutral hydrophilic solute}",[3.6,4.0],blue,.31);
  const left=s.latex("count-left",{tex:"N_L=\\animnum{n}",numbers:{n:4},numberFormat:{decimals:0,digits:1},position:[-3.6,3.4],fontSize:.48,fill:blue});
  const right=s.latex("count-right",{tex:"N_R=\\animnum{n}",numbers:{n:2},numberFormat:{decimals:0,digits:1},position:[3.6,3.4],fontSize:.48,fill:blue});
  const pos=[[-2.8,.1],[-3.7,-1.4],[-5.1,1.3],[-3.2,1.7],[2.7,0],[4.5,1.35]];
  const dots=pos.map((p,i)=>s.circle("eligible-"+i,{position:p,radius:.16,fill:blue}));
  // Identity stays inside its particle, including every point of a pore crossing.
  const tags=pos.map((p,i)=>tex("identity-"+i,String.fromCharCode(97+i),p,"#080D18",.24));
  const excluded=s.circle("excluded-0",{position:[-2.3,-.7],radius:.43,fill:orange,opacity:.8});
  const exLabel=tex("excluded-label","\\text{excluded species}",[-3.7,-3.25],orange,.32);
  const exLeader=line("excluded-leader",[[-3.0,-3.05],[-2.3,-1.17]],orange,.018);
  tex("paths-note","\\text{Selected paths}",[3.6,-3.2],note,.30);
  tex("paths-qualification","\\text{not molecular simulation}",[3.6,-3.65],note,.30);
  let nl=4;
  const change=()=>play([left.countTo({n:nl}),right.countTo({n:6-nl})],0);
  const move=(i,p,d)=>{play([dots[i].moveTo(p),tags[i].moveTo(p)],d,"linear");pos[i]=p;};
  const multi=(targets,d)=>{
    play(targets.flatMap(([i,p])=>[dots[i].moveTo(p),tags[i].moveTo(p)]),d,"linear");
    targets.forEach(([i,p])=>pos[i]=p);
  };
  const cross=(i,toSide,end,d=3)=>{
    move(i,[-toSide*1.2,0],d*.25);
    move(i,[0,0],d*.25);
    nl+=toSide>0?-1:1;change();
    move(i,[toSide*1.2,0],d*.25);
    move(i,end,d*.25);
  };
  // Selected zigzags show ongoing molecular motion, without inventing physical time.
  until(1);
  multi([[0,[-2.3,.8]],[1,[-4.1,-1.15]],[2,[-4.75,1.05]],[3,[-3.4,1.8]],[4,[3.1,.35]],[5,[4.2,1.6]]],1);
  multi([[0,[-1.8,1.15]],[1,[-3.9,-1.6]],[2,[-5.1,.8]],[3,[-3.0,1.65]],[4,[2.7,.1]],[5,[4.6,1.45]]],1);
  move(0,[-.84,1.15],1);
  const barrier=tex("bilayer-barrier","\\text{bilayer blocks this solute}",[-3.9,2.35],ink,.32);
  const barrierLeader=line("barrier-leader",[[-2.1,2.15],[-.7,1.35]],ink,.018);
  move(0,[-1.8,.6],1);
  until(6);
  move(0,[-1.1,0],.5);
  move(0,[-.23,0],1);
  until(8.5);
  move(0,[-1.8,.1],1);
  until(10);
  play([gate.moveTo([0,.8]),gate.fadeOut(),closed.fadeOut(),barrier.fadeOut(),barrierLeader.fadeOut()],1);
  const opened=tex("open","\\text{open pore}",[1.5,-.9],ink,.34);
  play([opened.fadeIn(),poreLeader.morphTo({kind:"line",points:[[1.0,-.7],[.65,-.36]]})],.5);
  until(12);
  cross(0,1,[2,.55],3);
  cross(4,-1,[-2.0,.2],3);
  const both=tex("both-directions","\\text{either direction}",[2.9,-1.75],ink,.34);
  play(both.fadeIn(),.4);
  play([excluded.moveTo([-1.04,-.1]),exLeader.morphTo({kind:"line",points:[[-3.0,-3.05],[-1.04,-.57]]})],1);
  play([excluded.moveTo([-2.8,-1.7]),exLeader.morphTo({kind:"line",points:[[-3.0,-3.05],[-2.8,-2.17]]})],.8);
  const fit=tex("fit-schematic","\\text{Fit is schematic}",[3.9,-1.5],orange,.31);
  const chemistry=tex("chemical-selection","\\text{chemistry also selects}",[3.9,-1.95],orange,.31);
  const chemistryLeader=line("chemical-leader",[[2.15,-1.45],[.9,-.52]],orange,.017);
  play([fit.fadeIn(),chemistry.fadeIn(),chemistryLeader.fadeIn(),both.fadeOut(),opened.fadeOut(),poreLeader.fadeOut()],.5);
  until(23);
  play([fit.fadeOut(),chemistry.fadeOut(),chemistryLeader.fadeOut(),exLabel.fadeOut(),exLeader.fadeOut()],.5);
  // Keep all six physical particles fixed while displaying potential encounters.
  // Each k belongs to one particle before its contribution joins a compartment rate.
  until(24);
  const kMeaning=tex("k-meaning","\\text{same per-particle crossing rate }k",[3.8,-2.35],note,.29);
  const mixing=tex("well-mixed","\\text{well mixed; no pore crowding}",[-3.8,-2.5],note,.29);
  const routes=[],halos=[],ks=[];
  pos.forEach((p,i)=>{
    const side=p[0]<0?-1:1;
    routes.push(line("possible-route-"+i,[p,[side*1.4,.05],[side*.8,.05]],blue,.017,0));
    halos.push(s.circle("opportunity-halo-"+i,{position:p,radius:.32,fill:blue,opacity:0}));
    ks.push(tex("contribution-k-"+i,"k",[p[0]+.43,p[1]-.15],blue,.32));
    play([routes[i].animate({opacity:.32}),halos[i].animate({opacity:.16}),ks[i].fadeIn()],.4);
  });
  const rateLeft=s.latex("expected-left-rate",{tex:"\\animnum{n}k",numbers:{n:4},numberFormat:{decimals:0,digits:1},position:[-3.6,2.45],fontSize:.45,fill:blue,opacity:0});
  const rateRight=s.latex("expected-right-rate",{tex:"\\animnum{n}k",numbers:{n:2},numberFormat:{decimals:0,digits:1},position:[3.6,2.45],fontSize:.45,fill:blue,opacity:0});
  play(ks.map((k,i)=>k.moveTo([pos[i][0]<0?-3.6:3.6,2.45])),.8);
  play([...ks.map(k=>k.fadeOut()),rateLeft.animate({opacity:1}),rateRight.animate({opacity:1})],.4);
  const rateLabelL=tex("rate-label-left","\\text{mean crossings / time}",[-3.6,2.85],note,.27);
  const rateLabelR=tex("rate-label-right","\\text{mean crossings / time}",[3.6,2.85],note,.27);
  const netArrow=s.arrow("net-arrow",{points:[[-1.35,2.0],[1.35,2.0]],stroke:blue,strokeWidth:.045});
  const net=tex("expected-net","\\text{net mean: }2k",[2.3,1.45],blue,.34);
  const netLeader=line("net-label-leader",[[1.35,2.0],[1.9,1.7]],blue,.018);
  play([netArrow.fadeIn(),net.fadeIn(),netLeader.fadeIn()],.5);
  until(32.5);
  play([...routes,...halos,rateLeft,rateRight,rateLabelL,rateLabelR,netArrow,net,netLeader,kMeaning,mixing].map(h=>h.fadeOut()),.5);
  // A finite selected sample illustrates net movement; it is not evidence of a rate law.
  until(34);
  cross(1,1,[3.7,-.5],3);
  cross(0,-1,[-3.8,.7],3);
  cross(2,1,[4.8,1.25],3);
  until(43.5);
  multi([[0,[-4.3,.95]],[1,[3.3,-.6]],[2,[4.6,1.4]],[3,[-3.1,1.35]],[4,[-1.85,.1]],[5,[3.9,.95]]],1);
  // Three persistent particles now contribute on each side. Reuse the same rate anchors.
  play([rateLeft.countTo({n:3}),rateRight.countTo({n:3})],0);
  const balanced=tex("balanced-average","\\text{balanced on average}",[3.9,-1.85],ink,.34);
  const lr=s.arrow("counterflow-lr",{points:[[1.0,-.85],[3.0,-.85]],stroke:blue,strokeWidth:.025});
  const rl=s.arrow("counterflow-rl",{points:[[3.0,-1.25],[1.0,-1.25]],stroke:blue,strokeWidth:.025});
  play([rateLeft.animate({opacity:1}),rateRight.animate({opacity:1}),rateLabelL.animate({opacity:1}),rateLabelR.animate({opacity:1}),balanced.fadeIn(),lr.fadeIn(),rl.fadeIn()],.5);
  until(47);
  play([rateLeft,rateRight,rateLabelL,rateLabelR].map(h=>h.animate({opacity:0})),0);
  cross(4,1,[2.1,.35],3);
  cross(1,-1,[-2.0,-.25],3);
  // Counts briefly fluctuate during exchanges. Rate labels describe the equal-population model,
  // so hide them during crossings and restore only once the 3/3 inventory is back.
  play([rateLeft,rateRight,rateLabelL,rateLabelR].map(h=>h.animate({opacity:1})),.4);
  until(54);
  const passive=tex("passive","\\text{passive passage}",[-4.3,-2.5],ink,.34);
  const noATP=tex("no-atp","\\text{no ATP coupled to transport}",[-4.3,-3.0],note,.28);
  play([passive.fadeIn(),noATP.fadeIn()],.5);
  // Jitter continues at equal counts: equilibrium does not mean immobile particles.
  for(let j=0;j<9;j++){
    const d=j%2?1:-1;
    multi([[0,[-4.3+d*.22,.95+d*.18]],[1,[-2.0-d*.2,-.25+d*.15]],[2,[4.6+d*.2,1.4-d*.15]],[3,[-3.1-d*.22,1.35+d*.14]],[4,[2.1+d*.2,.35-d*.18]],[5,[3.9-d*.2,.95+d*.15]]],1);
  }
  until(64);
  // One further matched exchange leaves the final inventory equal, with visible counterflow.
  play([rateLeft,rateRight,rateLabelL,rateLabelR].map(h=>h.animate({opacity:0})),0);
  cross(1,1,[2.65,-.35],2);
  cross(4,-1,[-1.85,.2],2);
  play([rateLeft,rateRight,rateLabelL,rateLabelR].map(h=>h.animate({opacity:1})),.4);
  multi([[0,[-4.1,1.0]],[1,[2.4,-.45]],[2,[4.8,1.3]],[3,[-3.2,1.5]],[4,[-2.15,.35]],[5,[4.25,.9]]],1.2);
  multi([[0,[-4.4,.8]],[1,[2.75,-.25]],[2,[4.65,1.1]],[3,[-3.0,1.7]],[4,[-1.85,.5]],[5,[4.15,.65]]],1.2);
  until(72);
  s.keep(...dots,...tags,left,right);
});



