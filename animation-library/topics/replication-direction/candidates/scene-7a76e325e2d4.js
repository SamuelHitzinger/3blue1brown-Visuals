export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const C={ink:'#F0F2F8',dna:'#47D7C8',rna:'#C7A0FF',active:'#FFAC66',quiet:'#73839D'};
  const xy=(x,y)=>[x-640,360-y],pp=p=>p.map(v=>xy(...v));
  const line=(id,p,color=C.ink,width=2,opacity=1)=>s.line(id,{points:pp(p),stroke:color,strokeWidth:width,opacity});
  const arrow=(id,p,color=C.ink)=>s.arrow(id,{points:pp(p),stroke:color,strokeWidth:2.3});
  const tex=(id,text,x,y,size=27,color=C.ink)=>s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
  const circle=(id,x,y,r,color)=>s.circle(id,{position:xy(x,y),radius:r,fill:'#080D18',stroke:color,strokeWidth:2});
  let holdIndex=0;
  const hold=duration=>{const h=tex('inspection-'+holdIndex++,String.raw`\text{inspection pause}`,245,593,21,C.quiet);s.wait(duration);s.remove(h);};
  const upper=f=>[[140,240],[f-100,240],[f,340],[1150,340]],lower=f=>[[140,480],[f-100,480],[f,360],[1150,360]];
  s.wait(.2);
  const top=line('template-upper',upper(690)),bottom=line('template-lower',lower(690));
  const t5=tex('template-upper-5',String.raw`5^{\prime}`,103,240,31),t3=tex('template-upper-3',String.raw`3^{\prime}`,1190,330,31);
  const b3=tex('template-lower-3',String.raw`3^{\prime}`,103,480,31),b5=tex('template-lower-5',String.raw`5^{\prime}`,1190,383,31);
  const upperName=tex('upper-name',String.raw`\text{template}`,207,205,25,C.quiet),lowerName=tex('lower-name',String.raw`\text{opposite template}`,280,519,25,C.quiet);
  const anti=tex('antiparallel',String.raw`\text{opposite }5^{\prime}\!/3^{\prime}\text{ orientations}`,370,345,29);
  const fork=circle('fork',690,350,15,C.ink),forkLead=line('fork-leader',[[690,375],[690,521]],C.quiet,1.2);
  const rungs=[];for(let x=710;x<=1130;x+=20)rungs.push({x,e:line('parent-pair-'+x,[[x,340],[x,360]],C.quiet,1.2)});
  s.play([top,bottom,t5,t3,b3,b5,upperName,lowerName,anti,fork,forkLead,...rungs.map(r=>r.e)].map(e=>e.fadeIn()),{duration:.5});
  hold(5);s.remove(anti);
  let forkX=690;
  const primer=(id,start,dir,y,labelY)=>{
    const end=start+dir*35;
    const p=line('primer-'+id,[[start,y],[end,y]],C.rna,6);
    const rna=tex('primer-name-'+id,String.raw`\text{RNA}`,start+dir*5,y+(dir<0?18:-17),17,C.rna);
    const five=tex('five-'+id,String.raw`5^{\prime}`,start+(dir<0?8:-25),labelY,dir<0?29:26,C.rna);
    const active=circle('active-'+id,end,y,7,C.active),three=tex('three-'+id,String.raw`3^{\prime}`,end,labelY,dir<0?30:26,C.active);
    const bond=line('primer-pair-'+id,[[start+dir*17.5,dir<0?244:476],[start+dir*17.5,dir<0?271:449]],C.quiet,1,.55);
    return {id,start,end,dir,y,labelY,active,three,units:0,objects:[p,rna,five,active,three,bond]};
  };
  // Backbone trajectories retain their original linear timing. Split only at
  // spatial lattice crossings so a fixed tick appears exactly when traversed.
  const grow=(items,nextFork,duration,extra=()=>[])=>{
    const f0=forkX,f1=nextFork===null?f0:nextFork,events=[];
    const moves=items.map(([frag,distance])=>{
      const old=frag.end,next=old+frag.dir*distance,k=frag.units++;
      const unit=line('added-'+frag.id+'-'+k,[[old,frag.y],[old,frag.y]],C.dna,5);
      for(let x=Math.ceil(Math.min(old,next)/20)*20;x<=Math.max(old,next)+1e-7;x+=20){
        const u=(x-old)/(next-old);if(u>1e-7&&u<=1+1e-7)events.push({u:Math.min(1,u),x,frag});
      }
      return {frag,old,next,unit};
    });
    const fractions=[...new Set([1,...events.map(e=>e.u)].map(v=>Math.round(v*1e10)/1e10))].sort((a,b)=>a-b);
    let previous=0;
    for(const u of fractions){
      const actions=[];
      for(const m of moves){const end=m.old+(m.next-m.old)*u;m.frag.end=end;actions.push(m.unit.morphTo({kind:'line',points:pp([[m.old,m.frag.y],[end,m.frag.y]])}),m.frag.active.moveTo(xy(end,m.frag.y)),m.frag.three.moveTo(xy(end,m.frag.labelY)));}
      if(nextFork!==null){const f=f0+(f1-f0)*u;actions.push(top.morphTo({kind:'line',points:pp(upper(f))}),bottom.morphTo({kind:'line',points:pp(lower(f))}),fork.moveTo(xy(f,350)),forkLead.morphTo({kind:'line',points:pp([[f,375],[f,521]])}));for(const r of rungs)if(r.x>f0&&r.x<=f1)actions.push(r.e.animate({opacity:1-u}));}
      actions.push(...extra(u));
      s.play(actions,{duration:duration*(u-previous),ease:'linear'});
      for(const e of events.filter(e=>Math.abs(e.u-u)<1e-8)){
        const by=e.frag.dir<0?[273,283]:[437,447],py=e.frag.dir<0?[244,268]:[452,476];
        line('base-'+e.frag.id+'-'+e.x,[[e.x,by[0]],[e.x,by[1]]],C.dna,2);
        line('pair-'+e.frag.id+'-'+e.x,[[e.x,py[0]],[e.x,py[1]]],C.quiet,1,.55);
      }
      previous=u;
    }
    forkX=f1;
  };
  const A=primer('A',505,-1,285,327);
  const startNote=tex('start-note',String.raw`\text{RNA supplies a }3^{\prime}\text{ end}`,350,388,27,C.rna);
  s.play(A.objects.map(e=>e.fadeIn()),{duration:.5});hold(3);s.remove(startNote);
  const addNote=tex('addition-note',String.raw`\text{add at }3^{\prime}`,236,327,28,C.active);
  const addLeader=line('addition-leader',[[315,319],[470,285]],C.active,1.2);
  grow([[A,30]],null,1.2,()=>[addLeader.morphTo({kind:'line',points:pp([[315,319],[A.end,285]])})]);hold(3);
  s.remove(addLeader);s.remove(addNote);
  arrow('reading-arrow',[[550,167],[300,167]]);tex('reading-name',String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,425,119,28);
  arrow('synthesis-arrow-A',[[498,368],[343,368]],C.dna);const aDirection=tex('synthesis-name-A',String.raw`5^{\prime}\!\to3^{\prime}`,414,407,25,C.dna);
  tex('synthesis-name',String.raw`\text{DNA synthesis}`,231,367,25,C.dna);const aBadge=tex('fragment-A','A',488,407,25,C.dna);
  grow([[A,20]],null,1.2);hold(4);
  s.play([aDirection.fadeOut(),aBadge.fadeOut()],{duration:0});
  const L=primer('L',175,1,435,395);
  s.play(L.objects.map(e=>e.fadeIn()),{duration:.5});hold(3);
  for(let k=0;k<17;k++)grow([[L,20]],null,3.6/17);
  arrow('reading-arrow-lower',[[340,550],[730,550]]);tex('reading-name-lower',String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,530,595,25);
  hold(4);
  const forkArrow=arrow('fork-motion',[[850,550],[1070,550]]),forkName=tex('fork-name',String.raw`\text{fork opens}`,980,590,28);
  s.play([forkArrow.fadeIn(),forkName.fadeIn()],{duration:.5});
  for(let k=0;k<7;k++)grow([[A,20],[L,220/7]],690+(k+1)*220/7,1.2);
  hold(3);
  const exposed=line('new-template-bracket',[[595,222],[595,214],[804,214],[804,222]],C.ink,1.1);
  const exposedName=tex('new-template-name',String.raw`\text{newly exposed}`,701,188,25);
  hold(3);s.remove(exposed);s.remove(exposedName);
  const B=primer('B',775,-1,285,327);
  const newStart=tex('new-start',String.raw`\text{new RNA start}`,765,205,25,C.rna);
  s.play(B.objects.map(e=>e.animate({opacity:0})),{duration:0});
  grow([[L,40]],950,.8,u=>B.objects.map(e=>e.animate({opacity:u})));
  hold(3);s.remove(newStart);
  arrow('synthesis-arrow-B',[[768,368],[613,368]],C.dna);const bDirection=tex('synthesis-name-B',String.raw`5^{\prime}\!\to3^{\prime}`,684,407,25,C.dna);const bBadge=tex('fragment-B','B',758,407,25,C.dna);
  s.play([bDirection.fadeOut(),bBadge.fadeOut()],{duration:0});
  for(let k=0;k<19;k++)grow([[B,10],[L,120/19]],950+(k+1)*120/19,.4);
  s.remove(upperName);s.remove(lowerName);
  const lagging=tex('lagging-name',String.raw`\text{lagging fragments}`,293,205,27,C.dna),leading=tex('leading-name',String.raw`\text{leading strand}`,280,519,27,C.dna);
  s.play([lagging.fadeIn(),leading.fadeIn(),aDirection.fadeIn(),aBadge.fadeIn(),bDirection.fadeIn(),bBadge.fadeIn()],{duration:.5});
  hold(7);
});





