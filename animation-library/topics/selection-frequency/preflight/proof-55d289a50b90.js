export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',A:'#47D7C8',a:'#FFAC66',quiet:'#A8B2C7'};
  const label=(id,tex,position,color=C.ink,size=.31)=>s.latex(id,{tex,position,fontSize:size,fill:color,stroke:'none',opacity:0});
  const line=(id,points,color=C.ink,width=.016)=>s.line(id,{points,stroke:color,strokeWidth:width,opacity:0});
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  const intro=[
    label('model',String.raw`\text{Haploid, asexual; no mutation or migration}`,[0,3.18],C.quiet,.25),
    label('initial-frequency',String.raw`p=\frac{4}{4+8}=\frac13`,[0,2.59],C.ink,.36),
    label('A-weight',String.raw`w_A=2`,[-4,1.96],C.A,.33),
    label('a-weight',String.raw`w_a=1`,[2,1.96],C.a,.33),
    label('weight-context',String.raw`\text{model weights}`,[-6.12,1.97],C.quiet,.20),
    label('unit-meaning',String.raw`\text{Weighted expected contribution units}`,[0,-2.10],C.quiet,.27)
  ];
  const parents=[];
  for(let i=0;i<12;i++){
    const allele=i<4?'A':'a',index=i<4?i+1:i-3,id=allele+index,x=-5.5+i;
    const mark=s.circle('parent-'+id,{position:[x,1.25],radius:.27,fill:'#080D18',stroke:C[allele],strokeWidth:.024,opacity:0});
    const glyph=label('parent-label-'+id,allele+'_{'+index+'}',[x,1.25],C[allele],.28);
    parents.push({id,allele,x,mark,glyph});intro.push(mark,glyph);
  }
  s.play(intro.map(o=>o.fadeIn()),{duration:.3});
  s.wait(1.2);
  const first=[],second=[];
  for(let i=0;i<parents.length;i++){
    const p=parents[i],count=p.allele==='A'?2:1;
    for(let k=0;k<count;k++){
      const slot=p.allele==='A'?2*i+k:8+i-4,target=-5.4+.72*slot,id=p.id+'-'+(k+1);
      const edge=[p.x,.98],initial=[p.x,.77];
      const connector=line('inherit-'+id,[edge,[initial[0],initial[1]+.15]],C[p.allele],.012);
      const unit=s.rectangle('unit-'+id,{position:initial,width:.30,height:.30,fill:C[p.allele],stroke:'none',opacity:0});
      (k===0?first:second).push({unit,connector,edge,initial,target,id});
    }
  }
  function descend(units,duration){
    const n=Math.round(duration*60);
    for(let j=1;j<=n;j++){
      const u=j/n,q=u*u*(3-2*u),a=[];
      for(const v of units){
        const pos=[v.initial[0]+(v.target-v.initial[0])*q,v.initial[1]+(-.75-v.initial[1])*q];
        a.push(v.unit.moveTo(pos),v.unit.animate({opacity:Math.min(1,u*7)}),v.connector.morphTo({kind:'line',points:[v.edge,[pos[0],pos[1]+.15]]}),v.connector.animate({opacity:.42*Math.min(1,u*7)}));
      }
      s.play(a,{duration:duration/n,ease:'linear'});
    }
  }
  descend(first,1.75);
  descend(second,1.25);
  s.wait(.6);
  const bracket=(id,l,r,y,c)=>line(id,[[l,y+.10],[l,y],[r,y],[r,y+.10]],c,.016);
  const Abar=bracket('A-subtotal',-5.55,-.21,-1.09,C.A),abar=bracket('a-subtotal',.21,5.55,-1.09,C.a);
  const Acount=label('A-contribution',String.raw`4\cdot2=8`,[-2.88,-1.43],C.A,.33),acount=label('a-contribution',String.raw`8\cdot1=8`,[2.88,-1.43],C.a,.33);
  s.play([Abar.fadeIn(),abar.fadeIn(),Acount.fadeIn(),acount.fadeIn()],{duration:.45});
  const all=bracket('complete-denominator',-5.62,5.62,-1.75,C.ink);
  const result=label('normalized-frequency',String.raw`p'=\frac{8}{8+8}=\frac12`,[0,-2.70],C.ink,.34);
  s.play([all.fadeIn(),result.fadeIn()],{duration:.45});
  s.wait(2);
});
