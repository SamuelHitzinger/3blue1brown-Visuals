export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',A:'#47D7C8',a:'#FFAC66',quiet:'#A8B2C7'};
  let time=0;
  const play=(actions,duration,ease='smooth')=>{s.play(actions,{duration,ease});time+=duration;};
  const until=t=>{if(t<time-1e-6)throw new Error('Schedule overrun '+t);s.wait(Math.max(0,t-time));time=t;};
  const label=(id,tex,position,color=C.ink,size=.31,opacity=0)=>s.latex(id,{tex,position,fontSize:size,fill:color,stroke:'none',opacity});
  const line=(id,points,color=C.ink,width=.016,opacity=0)=>s.line(id,{points,stroke:color,strokeWidth:width,opacity});
  const bracket=(id,l,r,y,color=C.ink)=>line(id,[[l,y+.1],[l,y],[r,y],[r,y+.1]],color);
  const show=(objects,d=.6)=>play(objects.map(o=>o.fadeIn()),d);
  const hide=(objects,d=.4)=>play(objects.map(o=>o.fadeOut()),d);
  function setHidden(changes){play(changes.flatMap(({object,tex,size=.30,position})=>[object.morphTo({kind:'latex',tex,fontSize:size},{map:{}}),...(position?[object.moveTo(position)]:[])]),0);}
  function replace(changes,duration=1){hide(changes.map(c=>c.object),duration/2);setHidden(changes);show(changes.map(c=>c.object),duration/2);}
  play(s.camera.to2D({height:8,target:[0,0,0]}),0);
  const model=label('model',String.raw`\text{Haploid, asexual; no mutation or migration}`,[0,3.18],C.quiet,.25);
  const initial=label('initial-frequency',String.raw`p=\frac{4}{4+8}=\frac13`,[0,2.59],C.ink,.36);
  const Aweight=label('A-weight','w_A=2',[-4,1.96],C.A,.33),aweight=label('a-weight','w_a=1',[2,1.96],C.a,.33);
  const weightContext=label('weight-context',String.raw`\text{chosen model}`,[-6.1,1.97],C.quiet,.20);
  const environment=label('environment-context',String.raw`\text{Weights depend on the environment}`,[0,.65],C.quiet,.27);
  const unitMeaning=label('unit-meaning',String.raw`\text{Weighted expected contribution units}`,[0,-2.04],C.quiet,.26);
  const realization=label('expectation-not-census',String.raw`\text{Expected mass, not an exact offspring census}`,[0,-2.72],C.quiet,.26);
  const parents=[];
  for(let i=0;i<12;i++){
    const allele=i<4?'A':'a',index=i<4?i+1:i-3,id=allele+index,x=-5.5+i;
    const mark=s.circle('parent-'+id,{position:[x,1.25],radius:.27,fill:'#080D18',stroke:C[allele],strokeWidth:.024,opacity:0});
    const glyph=label('parent-label-'+id,allele+'_{'+index+'}',[x,1.25],C[allele],.28);
    parents.push({id,allele,x,mark,glyph});
  }
  show([model,...parents.flatMap(p=>[p.mark,p.glyph])]);until(5);
  const parentA=bracket('parent-A-count',-5.8,-2.2,.77,C.A),parenta=bracket('parent-a-count',-1.8,5.8,.77,C.a);
  const parentCountA=label('parent-A-number','4',[-4,.4],C.A,.33),parentCounta=label('parent-a-number','8',[2,.4],C.a,.33);
  show([initial,parentA,parenta,parentCountA,parentCounta]);until(11.5);
  hide([parentA,parenta,parentCountA,parentCounta],.5);
  show([Aweight,aweight,weightContext,environment,unitMeaning,realization]);until(19.5);
  hide([environment,realization],.5);
  const first=[],second=[];
  for(let i=0;i<parents.length;i++){
    const p=parents[i],count=p.allele==='A'?2:1;
    for(let k=0;k<count;k++){
      const slot=p.allele==='A'?2*i+k:8+i-4,target=-5.4+.72*slot,id=p.id+'-'+(k+1),edge=[p.x,.98],origin=[p.x,.77];
      const connector=line('inherit-'+id,[edge,[origin[0],origin[1]+.13]],C[p.allele],.012);
      const unit=s.rectangle('unit-'+id,{position:origin,width:.26,height:.26,fill:C[p.allele],stroke:'none',opacity:0});
      (k===0?first:second).push({unit,connector,edge,origin,target,id,parent:p});
    }
  }
  function descend(units,duration,reverse=false){
    const n=Math.round(duration*24);
    for(let j=1;j<=n;j++){
      const u=j/n,q=u*u*(3-2*u),phase=reverse?1-q:q,a=[];
      for(const v of units){const pos=[v.origin[0]+(v.target-v.origin[0])*phase,v.origin[1]+(-.75-v.origin[1])*phase],opacity=reverse?Math.min(1,(1-u)*7):Math.min(1,u*7);
        a.push(v.unit.moveTo(pos),v.unit.animate({opacity}),v.connector.morphTo({kind:'line',points:[v.edge,[pos[0],pos[1]+.13]]}),v.connector.animate({opacity:.42*opacity}));}
      play(a,duration/n,'linear');
    }
  }
  descend(first,3.5);descend(second,3.5);until(28);
  const Abar=bracket('A-subtotal',-5.55,-.21,-1.09,C.A),abar=bracket('a-subtotal',.21,5.55,-1.09,C.a);
  function expression(prefix,center,color,firstText,weightText,resultText){
    return {factor:label(prefix+'-factor',firstText,[center-.9,-1.43],color,.30),multiply:label(prefix+'-multiply',String.raw`\cdot`,[center-.1,-1.43],color,.30),weight:label(prefix+'-weight',weightText,[center+.44,-1.43],color,.30),equals:label(prefix+'-equals','=',[center+.90,-1.43],color,.30),result:label(prefix+'-result',resultText,[center+1.45,-1.43],color,.30)};
  }
  const A=expression('A-contribution',-3.25,C.A,'4','2','8'),a=expression('a-contribution',2.35,C.a,'8','1','8');
  show([Abar,abar,...Object.values(A),...Object.values(a)]);until(35);
  const complete=bracket('complete-denominator',-5.62,5.62,-1.75);
  const prefix=label('normalized-prefix',String.raw`p'=`,[-2.88,-2.61],C.ink,.34);
  const fractionBar=line('normalization-bar',[[-2.15,-2.61],[2.15,-2.61]],C.ink,.018);
  const numerator=label('normalized-numerator','8',[0,-2.33],C.A,.30);
  const denominatorA=label('normalized-denominator-A','8',[-.48,-2.90],C.A,.30),plus=label('normalized-plus','+',[0,-2.90],C.ink,.30),denominatora=label('normalized-denominator-a','8',[.48,-2.90],C.a,.30);
  const caseValue=label('normalized-case-value',String.raw`=\frac12`,[3.05,-2.61],C.ink,.34);
  show([complete,prefix,fractionBar,numerator,denominatorA,plus,denominatora,caseValue]);until(43);
  // Shared unit conversion: all sixteen marks are unchanged; both mass labels rescale together.
  const rescaled=[{object:A.factor,tex:'4/12'},{object:A.result,tex:'2/3'},{object:a.factor,tex:'8/12'},{object:a.result,tex:'2/3'},{object:numerator,tex:'2/3'},{object:denominatorA,tex:'2/3',position:[-.6,-2.90]},{object:denominatora,tex:'2/3',position:[.6,-2.90]},{object:unitMeaning,tex:String.raw`\text{Now each square is }1/12\text{ of the original total}`,size:.25}];
  replace(rescaled,1.2);until(51);
  const complement=label('complement-frequency',String.raw`1-p=8/12`,[4.1,2.59],C.a,.27);
  hide([A.equals,A.result,a.equals,a.result,caseValue],.4);
  const symbolic=[{object:A.factor,tex:'p'},{object:A.weight,tex:'w_A'},{object:a.factor,tex:'(1-p)'},{object:a.weight,tex:'w_a'},{object:numerator,tex:String.raw`p\,w_A`},{object:denominatorA,tex:String.raw`p\,w_A`,position:[-.85,-2.90]},{object:denominatora,tex:'(1-p)w_a',position:[1.15,-2.90]}];
  replace(symbolic,1.2);show([complement],.4);until(61);
  // Counterfactual expectation calculation; parent identities and genotypes stay unchanged.
  hide([...Object.values(A),...Object.values(a)],.4);
  replace([{object:Aweight,tex:'w_A=1',size:.33},{object:unitMeaning,tex:String.raw`\text{Equal weights: recalculate expected units}`,size:.26}],1);
  until(65);descend(second,4,true);
  for(const v of second){s.remove(v.unit);s.remove(v.connector);}
  const steps=96;
  for(let j=1;j<=steps;j++){
    const u=j/steps,q=u*u*(3-2*u),actions=[];
    for(const v of first){const pos=[v.target+(v.parent.x-v.target)*q,-.75];actions.push(v.unit.moveTo(pos),v.connector.morphTo({kind:'line',points:[v.edge,[pos[0],pos[1]+.13]]}));}
    actions.push(Abar.morphTo({kind:'line',points:[[-5.55-.15*q,-.99],[-5.55-.15*q,-1.09],[-.21-2.09*q,-1.09],[-.21-2.09*q,-.99]]}),abar.morphTo({kind:'line',points:[[.21-1.91*q,-.99],[.21-1.91*q,-1.09],[5.55+.15*q,-1.09],[5.55+.15*q,-.99]]}),complete.morphTo({kind:'line',points:[[-5.62-.13*q,-1.65],[-5.62-.13*q,-1.75],[5.62+.13*q,-1.75],[5.62+.13*q,-1.65]]}));
    play(actions,4/steps,'linear');
  }
  // Settled equal-weight control: 4+8 expected units from the same 12 parents.
  const setControl=(e,c,firstText,resultText)=>[{object:e.factor,tex:firstText,position:[c-.8,-1.43]},{object:e.multiply,tex:String.raw`\cdot`,position:[c-.3,-1.43]},{object:e.weight,tex:'1',position:[c,-1.43]},{object:e.equals,tex:'=',position:[c+.4,-1.43]},{object:e.result,tex:resultText,position:[c+.8,-1.43]}];
  setHidden([...setControl(A,-4,'4','4'),...setControl(a,2,'8','8')]);
  show([...Object.values(A),...Object.values(a)],.4);
  replace([{object:numerator,tex:'4'},{object:denominatorA,tex:'4',position:[-.48,-2.90]},{object:denominatora,tex:'8',position:[.48,-2.90]},{object:unitMeaning,tex:String.raw`\text{One expected unit per parent}`,size:.26}],.8);
  setHidden([{object:caseValue,tex:String.raw`=\frac13`,size:.34}]);show([caseValue],.4);until(77);
  replace([{object:numerator,tex:'p'},{object:denominatorA,tex:'p',position:[-.48,-2.90]},{object:denominatora,tex:'(1-p)',position:[.75,-2.90]},{object:caseValue,tex:'=p',size:.34}],1);until(82);
});
