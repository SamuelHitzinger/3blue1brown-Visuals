export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const C={ink:'#F0F2F8',dna:'#47D7C8',rna:'#C7A0FF',active:'#FFAC66',quiet:'#73839D'};
  const xy=(x,y)=>[x-640,360-y];
  const pp=p=>p.map(v=>xy(...v));
  const all=[];
  const line=(id,p,color=C.ink,width=2,opacity=1)=>{const e=s.line(id,{points:pp(p),stroke:color,strokeWidth:width,opacity});all.push(e);return e;};
  const arrow=(id,p,color=C.ink)=>{const e=s.arrow(id,{points:pp(p),stroke:color,strokeWidth:2.3});all.push(e);return e;};
  const tex=(id,text,x,y,size=27,color=C.ink)=>{const e=s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});all.push(e);return e;};
  const circle=(id,x,y,r,color)=>{const e=s.circle(id,{position:xy(x,y),radius:r,fill:'#080D18',stroke:color,strokeWidth:2});all.push(e);return e;};
  const upper=f=>[[140,240],[f-100,240],[f,340],[1150,340]];
  const lower=f=>[[140,480],[f-100,480],[f,360],[1150,360]];
  s.wait(.2);
  const top=line('template-upper',upper(890)),bottom=line('template-lower',lower(890));
  tex('template-upper-5',String.raw`5^{\prime}`,103,240,31);tex('template-upper-3',String.raw`3^{\prime}`,1190,330,31);
  tex('template-lower-3',String.raw`3^{\prime}`,103,480,31);tex('template-lower-5',String.raw`5^{\prime}`,1190,383,31);
  tex('upper-name',String.raw`\text{template}`,207,205,25,C.quiet);
  tex('lower-name',String.raw`\text{opposite template}`,280,519,25,C.quiet);
  arrow('reading-arrow',[[750,167],[300,167]]);
  tex('reading-name',String.raw`\text{template read }3^{\prime}\!\to5^{\prime}`,525,119,28);
  const fork=circle('fork',890,350,15,C.ink);
  const forkLead=line('fork-leader',[[890,375],[890,521]],C.quiet,1.2);
  arrow('fork-motion',[[890,550],[1070,550]]);
  tex('fork-name',String.raw`\text{fork opens}`,980,590,28);
  const rungs=[];for(let x=910;x<=1130;x+=20)rungs.push({x,e:line('parent-pair-'+x,[[x,340],[x,360]],C.quiet,1.2)});
  const fragments=[];
  for(const [id,start,end] of [['A',505,440],['B',775,710]]){
    const join=start-35;
    line('primer-'+id,[[start,285],[join,285]],C.rna,6);
    line('dna-seed-'+id,[[join,285],[end,285]],C.dna,5);
    tex('primer-name-'+id,String.raw`\text{RNA}`,start-17.5,267,17,C.rna);
    tex('five-'+id,String.raw`5^{\prime}`,start+8,327,29,C.rna);
    const active=circle('active-'+id,end,285,7,C.active);
    const three=tex('three-'+id,String.raw`3^{\prime}`,end,327,30,C.active);
    tex('fragment-'+id,id,start-17,407,25,C.dna);
    arrow('synthesis-arrow-'+id,[[start-7,368],[start-162,368]],C.dna);
    tex('synthesis-name-'+id,String.raw`5^{\prime}\!\to3^{\prime}`,start-91,407,25,C.dna);
    fragments.push({id,start,end,active,three});
  }
  tex('synthesis-name',String.raw`\text{DNA synthesis}`,231,367,25,C.dna);
  const hold=tex('inspection-hold',String.raw`\text{inspection pause}`,255,586,23,C.quiet);
  s.play(all.map(e=>e.fadeIn()),{duration:.5});
  s.wait(.7);s.remove(hold);
  for(let j=0;j<16;j++){
    const frag=fragments[j<8?0:1],k=j%8,old=frag.end-20*k,next=old-20,newFork=890+(j+1)*180/16;
    const unit=line('added-'+frag.id+'-'+k,[[old,285],[old,285]],C.dna,5);
    const base=line('base-'+frag.id+'-'+k,[[old,273],[old,283]],C.dna,2);
    const pair=line('pair-'+frag.id+'-'+k,[[old,244],[old,268]],C.quiet,1,.55);
    const anim=[unit.morphTo({kind:'line',points:pp([[old,285],[next,285]])}),base.moveTo([-20,0]),pair.moveTo([-20,0]),frag.active.moveTo(xy(next,285)),frag.three.moveTo(xy(next,327)),top.morphTo({kind:'line',points:pp(upper(newFork))}),bottom.morphTo({kind:'line',points:pp(lower(newFork))}),fork.moveTo(xy(newFork,350)),forkLead.morphTo({kind:'line',points:pp([[newFork,375],[newFork,521]])})];
    for(const r of rungs)if(r.x>890+j*180/16&&r.x<=newFork)anim.push(r.e.fadeOut());
    s.play(anim,{duration:.3,ease:'linear'});
  }
  tex('inspection-result',String.raw`\text{inspection pause}`,255,586,23,C.quiet);
  s.wait(1.4);
});
