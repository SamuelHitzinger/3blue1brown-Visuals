// Full continuous lesson: accepted native SN2 geometry with deliberate instructional holds.
// A frozen transition-state inspection is explicitly marked; animation time is not molecular time.
export default scene({mode:'3d',end:'hold',orbit:false,background:'#080D18'},s=>{
  const col={ink:'#F0F2F8',muted:'#8D97AA',nu:'#47D7C8',lg:'#FFAC66',methyl:'#7EA8FF',ethyl:'#C7A0FF'};
  const C=[0,0,0],L=2.55;
  s.play(s.camera.animate({yaw:-.52,pitch:.16,distance:18,height:8.5,target:[0,.2,0],perspective:1}),{duration:0});
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const mul=(a,k)=>a.map(x=>x*k);
  const len=a=>Math.hypot(...a);
  const unit=a=>mul(a,1/len(a));
  function sphere(id,p,r,color,opacity=1){return s.sphere(id,{position:p,radius:r,fill:color,stroke:'none',opacity});}
  function label(id,tex,p,size,color,offset=[0,0,.6],opacity=1){return s.latex(id,{tex,position:p,fontSize:size,fill:color,stroke:'none',billboard:true,billboardOffset:offset,opacity});}
  function screen(id,tex,x,y,size,color,opacity=1){return s.latex(id,{tex,position:[x-640,360-y,0],space:'screen',fontSize:size,fill:color,stroke:'none',opacity});}
  function bondPoints(p,r){const u=unit(p);return[mul(u,.42),add(p,mul(u,-r))];}
  function bond(id,p,r,color,opacity=1,width=.085){return s.line3D(id,{points:bondPoints(p,r),stroke:color,strokeWidth:width,opacity});}
  function retained(q,i){const x=.85*(2*q-1),rad=Math.sqrt(L*L-x*x),a=[90,210,330][i]*Math.PI/180;return[x,rad*Math.sin(a),rad*Math.cos(a)];}
  const names=['hydrogen','methyl-group','ethyl-group'];
  const colors=[col.ink,col.methyl,col.ethyl];
  const radii=[.22,.31,.31];
  const words=['\\mathrm{H}','\\text{methyl group}','\\text{ethyl group}'];
  const offsets=[[0,.57,.4],[-.15,-.62,.4],[.15,-.62,.4]];
  sphere('carbon',C,.42,'#A8B0C2');
  label('carbon-label','\\mathrm{C}',C,.31,'#111827',[0,0,.45]);
  const groups=[],labels=[],bonds=[],initialHandles=[];
  for(let i=0;i<3;i++){
    const p=retained(0,i);
    initialHandles.push(sphere('initial-'+names[i],p,radii[i]*.72,col.muted,0));
    initialHandles.push(bond('initial-bond-'+i,p,radii[i],col.muted,0,.038));
    groups.push(sphere(names[i],p,radii[i],colors[i]));
    labels.push(label(names[i]+'-label',words[i],p,i===0?.35:.31,colors[i],offsets[i]));
    bonds.push(bond('retained-bond-'+i,p,radii[i],colors[i]));
  }
  const nu=sphere('nucleophile',[-5.25,0,0],.37,col.nu,0);
  const nuLabel=label('nucleophile-label','\\mathrm{Nu}',[-5.25,0,0],.42,col.nu,[0,-.75,.45],0);
  const lg=sphere('leaving-group',[2.55,0,0],.37,col.lg);
  const lgLabel=label('leaving-group-label','\\text{leaving group}',[2.55,0,0],.31,col.lg,[.25,.76,.45]);
  // Six round segments meet at full bonding and separate for partial bonds.
  // The order proxy is explanatory, not a quantum bond-order calculation.
  function segments(x,order){
    const sign=x<0?-1:1,a=sign*.42,b=x-sign*.37,step=(b-a)/6;
    return Array.from({length:6},(_,i)=>{const gap=(1-order)*.52;return[[a+step*(i+gap/2),0,0],[a+step*(i+1-gap/2),0,0]];});
  }
  function projectedScreen(p){
    const cy=Math.cos(.52),sy=Math.sin(.52),cp=Math.cos(-.16),sp=Math.sin(-.16);
    const x=p[0]*cy+p[2]*sy,z=-p[0]*sy+p[2]*cy,y=p[1]-.2;
    const yy=y*cp-z*sp,zz=y*sp+z*cp,scale=720/8.5/(1-zz/18);
    return[x*scale,yy*scale,0];
  }
  const nuSeg=segments(-5.25,0).map((points,i)=>s.line3D('nu-bond-'+i,{points,stroke:col.nu,strokeWidth:.075,opacity:0}));
  const lgSeg=segments(2.55,1).map((points,i)=>s.line3D('lg-bond-'+i,{points,stroke:col.lg,strokeWidth:.075,opacity:1}));
  const pathway=screen('pathway-note','\\text{one concerted }S_{\\mathrm N}2\\text{ pathway}',270,115,26,col.ink);
  const backside=screen('backside-label','\\text{backside approach}',260,235,27,col.nu,0);
  const initialNote=screen('initial-note','\\text{faint bonds: initial arrangement}',340,577,21,col.muted,0);
  const ts=screen('transition-label','\\text{transition state}',994,177,27,col.ink,0);
  const tsDetail=screen('transition-detail','\\text{partial bonds; no intermediate}',981,215,21,col.muted,0);
  const tsLeader=s.line('transition-leader',{space:'screen',points:[[282,78],[205,45],[130,25]],stroke:col.muted,strokeWidth:1.2,opacity:0});
  const inversion=screen('inversion-label','\\text{inversion}',1090,495,34,col.ink,0);
  const same=screen('same-groups-note','\\text{same three retained groups}',1090,535,21,col.muted,0);

  const opposite=screen('opposite-side-note','\\text{opposite the leaving group}',260,274,21,col.muted,0);
  const frozen=screen('frozen-instant-note','\\text{frozen instant for inspection}',989,249,20,col.muted,0);
  s.wait(4);
  s.play([nu.fadeIn(),nuLabel.fadeIn()],{duration:2,ease:'smooth'});
  s.play([backside.fadeIn(),opposite.fadeIn()],{duration:2,ease:'smooth'});
  s.play([nu.moveTo([-3.55,0,0]),nuLabel.moveTo([-3.55,0,0])],{duration:8,ease:'smooth'});
  s.wait(4);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.17:.24})),initialNote.fadeIn()],{duration:2,ease:'smooth'});
  s.wait(4);
  function exchange(q,duration){
    const np=[-3.55+q,0,0],lp=[2.55+2.7*q,0,0];
    const a=[nu.moveTo(np),nuLabel.moveTo(np),lg.moveTo(lp),lgLabel.moveTo(lp)];
    for(let i=0;i<3;i++){const p=retained(q,i);a.push(groups[i].moveTo(p),labels[i].moveTo(p),bonds[i].morphTo({kind:'line',points:bondPoints(p,radii[i])}));}
    for(const [handles,x,order] of [[nuSeg,np[0],q],[lgSeg,lp[0],1-q]]){
      const points=segments(x,order);
      handles.forEach((h,i)=>a.push(h.morphTo({kind:'line',points:points[i]}),h.animate({opacity:order})));
    }
    const tsOpacity=Math.min(1,Math.max(0,(q-.2)/.2),Math.max(0,(.8-q)/.2));
    const activeSegment=segments(lp[0],1-q)[2];
    const leaderTarget=projectedScreen(mul(add(activeSegment[0],activeSegment[1]),.5));
    a.push(tsLeader.morphTo({kind:'line',points:[[282,78],[205,45],leaderTarget]}));
    a.push(backside.animate({opacity:Math.max(0,1-q*5)}),opposite.animate({opacity:Math.max(0,1-q*5)}));
    a.push(ts.animate({opacity:tsOpacity}),tsDetail.animate({opacity:tsOpacity}),tsLeader.animate({opacity:tsOpacity}));
    a.push(inversion.animate({opacity:Math.min(1,Math.max(0,(q-.85)/.15))}),same.animate({opacity:Math.min(1,Math.max(0,(q-.85)/.15))}));
    s.play(a,{duration,ease:'linear'});
  }
  for(let k=1;k<=40;k++){const u=k/40;exchange(.5*u*u*(3-2*u),.25);}
  // 36–42 s explicitly freezes the transition state for reading, not a stable intermediate.
  s.play(frozen.fadeIn(),{duration:.4,ease:'smooth'});
  s.wait(5.2);
  s.play(frozen.fadeOut(),{duration:.4,ease:'smooth'});
  for(let k=1;k<=40;k++){const u=k/40;exchange(.5+.5*u*u*(3-2*u),.25);}
  s.wait(4);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.3:.42})),initialNote.animate({fill:col.ink})],{duration:2,ease:'smooth'});
  s.wait(2);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.17:.24})),initialNote.animate({fill:col.muted})],{duration:2,ease:'smooth'});
  s.wait(6);
});
