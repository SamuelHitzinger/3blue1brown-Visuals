export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const xy=(x,y)=>[x-640,360-y],C=['#47D7C8','#FFAC66','#7EA8FF','#C7A0FF'];
  const ink='#F0F2F8',quiet='#71809A',centers=[130,385,640,895,1150];
  const tex=(id,t,x,y,size=27,color=ink)=>s.latex(id,{tex:t,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
  const line=(id,a,b,color=quiet,width=1.3)=>s.line(id,{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width});
  const all=Array.from({length:16},(_,mask)=>({mask,bits:[0,1,2,3].map(i=>(mask>>(3-i))&1)}));
  const counts=Array.from({length:5},(_,k)=>all.filter(a=>a.bits.reduce((n,b)=>n+b,0)===k).length);
  const locations=bits=>{
    let left=0,right=0;
    return bits.map(bit=>{const j=bit?left++:right++;return [bit?-132+72*Math.floor(j/2):60+72*Math.floor(j/2),j%2?24:-24];});
  };
  s.wait(.1);
  const model=[tex('model-name',String.raw`\text{Model: four distinguishable identities}`,640,80,30),tex('independence',String.raw`\text{independent choices}`,640,365,30)];
  const particles=[];
  for(let i=0;i<4;i++){
    const x=340+200*i;
    const body=s.circle('focal-'+i+'-particle',{position:xy(x,165),radius:24,fill:'#080D18',stroke:C[i],strokeWidth:1.7});
    const label=tex('focal-'+i+'-identity','ABCD'[i],x,165,34,C[i]);
    particles.push({body,label});
    model.push(tex('choice-'+i,String.raw`L\ \text{or}\ R`,x,245,29),tex('choice-probability-'+i,String.raw`\frac12\qquad\frac12`,x,300,28));
  }
  s.play([...model,...particles.flatMap(p=>[p.body,p.label])].map(e=>e.fadeIn()),{duration:.4});
  s.wait(4.5);
  model.push(tex('choice-product',String.raw`2\times2\times2\times2=16\ \text{assignments}`,640,445,31));
  s.wait(3);
  model.forEach(e=>s.remove(e));
  const cue=tex('enumerating',String.raw`\text{enumerating alternatives}`,640,62,23);
  const first=locations(all[0].bits);
  s.play(particles.flatMap((p,i)=>[p.body.moveTo(xy(640+first[i][0],138+first[i][1])),p.label.moveTo(xy(640+first[i][0],138+first[i][1]))]),{duration:1,ease:'smooth'});
  const focalBox=s.rectangle('focal-compartments',{position:xy(640,138),width:380,height:104,fill:'none',stroke:quiet,strokeWidth:1.3});
  const focalDivider=line('focal-divider',[640,86],[640,190]);
  const focalLeft=tex('focal-left','L',466,138,20),focalRight=tex('focal-right','R',654,138,20);
  const focal=[focalBox,focalDivider,focalLeft,focalRight,...particles.flatMap(p=>[p.body,p.label])];
  for(let k=0;k<5;k++)tex('class-label-'+k,'n_L='+k,centers[k],610,27);
  s.wait(1);
  const used=[0,0,0,0,0],records=[];
  all.forEach((a,index)=>{
    const positions=locations(a.bits),k=a.bits.reduce((n,b)=>n+b,0),row=used[k]++,target=[centers[k],545-64*row],stem='assignment-'+a.bits.join('');
    // The next alternative is established while the focal source is hidden.
    if(index>0){
      s.play(particles.flatMap((p,i)=>[p.body.moveTo(xy(640+positions[i][0],138+positions[i][1])),p.label.moveTo(xy(640+positions[i][0],138+positions[i][1]))]),{duration:0});
      s.play(focal.map(e=>e.animate({opacity:1})),{duration:0});
    }
    s.wait(1.1);
    s.play(focal.map(e=>e.animate({opacity:0})),{duration:0});
    // Local coordinates allow the actual assignment, including its split,
    // to shrink and travel as one rigid identity-preserving record.
    const box=s.rectangle(stem+'-compartments',{position:[0,0],width:380,height:104,fill:'none',stroke:quiet,strokeWidth:1.3});
    const divider=s.line(stem+'-divider',{points:[[0,-52],[0,52]],stroke:quiet,strokeWidth:1.3});
    const parts=[box,divider,s.latex(stem+'-left',{tex:'L',position:[-174,0],fontSize:20,fill:ink,stroke:'none'}),s.latex(stem+'-right',{tex:'R',position:[14,0],fontSize:20,fill:ink,stroke:'none'})];
    positions.forEach((p,i)=>{
      parts.push(s.circle(stem+'-'+i+'-particle',{position:[p[0],-p[1]],radius:24,fill:'#080D18',stroke:C[i],strokeWidth:1.7}));
      parts.push(s.latex(stem+'-'+i+'-identity',{tex:'ABCD'[i],position:[p[0],-p[1]],fontSize:34,fill:C[i],stroke:'none'}));
    });
    const group=s.group(stem,parts);
    s.play(group.moveTo(xy(640,138)),{duration:0});
    s.play(group.scaleTo(.52),{duration:.35,ease:'smooth'});
    s.play(group.moveTo(xy(target[0],138)),{duration:.4,ease:'smooth'});
    s.play(group.moveTo(xy(...target)),{duration:.65,ease:'smooth'});
    records.push({a,k,row,target,stem,box,group});
    s.wait(.5);
  });
  s.remove(cue);focal.forEach(e=>s.remove(e));
  const enumerationComplete=tex('enumeration-complete',String.raw`16\ \text{distinct assignments}`,640,63,27);
  for(let k=0;k<5;k++){
    const members=records.filter(r=>r.k===k),x=centers[k],top=545-64*(members.length-1)-31;
    line('class-bracket-top-'+k,[x+105,top],[x+114,top]);
    line('class-bracket-spine-'+k,[x+114,top],[x+114,576]);
    line('class-bracket-bottom-'+k,[x+105,576],[x+114,576]);
    for(const r of members){
      line('tally-'+r.stem,[x-114,r.target[1]-7],[x-114,r.target[1]+7],ink,1.7);
      s.play(r.box.animate({stroke:ink}),{duration:.15});
    }
    tex('multiplicity-'+k,String.raw`\Omega=`+counts[k],x,155,28);
    s.wait(1.8);
  }
  s.remove(enumerationComplete);
  const weight=tex('microstate-weight',String.raw`P(\text{each assignment})=\left(\frac12\right)^4=\frac1{16}`,640,96,30);
  s.wait(3);
  s.remove(weight);
  const pName=tex('counted-weight-name',String.raw`\text{counted weight}=`,550,88,30);
  const denominator=tex('fixed-denominator','16',740,104,25);
  const bar=line('probability-fraction-bar',[720,89],[760,89],ink,1.5);
  let numerator=tex('probability-numerator-0','0',740,73,25);
  const middle=records.filter(r=>r.k===2);
  middle.forEach((r,j)=>{
    // The visible arithmetic is the previous subtotal plus this one member.
    // Only after showing that contribution does the subtotal change.
    const addition=tex('incoming-weight-'+j,String.raw`+\frac1{16}`,835,89,27);
    s.play(r.box.animate({stroke:'#FFFFFF',strokeWidth:4.5}),{duration:.15});
    s.wait(.35);
    s.remove(addition);
    s.remove(numerator);numerator=tex('probability-numerator-'+(j+1),String(j+1),740,73,25);
    s.wait(.15);
    s.play(r.box.animate({stroke:ink,strokeWidth:1.3}),{duration:.15});
  });
  s.remove(pName);
  const fullClassName=tex('middle-probability-name',String.raw`P(n_L=2)=`,575,88,31);
  s.wait(2);
  [fullClassName,denominator,bar,numerator].forEach(e=>s.remove(e));
  tex('probability-rule',String.raw`\text{equally weighted assignments:}\quad P=\Omega/16`,640,63,27);
  for(let k=0;k<5;k++)tex('class-probability-'+k,String.raw`P=\frac{`+counts[k]+String.raw`}{16}`,centers[k],110,28);
  s.wait(7);
});
