export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',colors:['#47D7C8','#FFAC66','#C7A0FF'],grid:'#405875'};
  const xy=(x,y)=>[x-640,360-y],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
  const K=[[Math.log(2),0],[0,1],[0,-1]],V=[[4,0],[1,3],[-2,1]],Q=[Math.sqrt(2),0],O=[300,360],small=[140,170],ku=140,su=60;
  const end=(origin,v,unit=ku)=>add(origin,[unit*v[0],-unit*v[1]]);
  const tex=(id,text,p,size=27,color=C.ink,opacity=1)=>s.latex(id,{tex:text,position:xy(...p),fontSize:size,fill:color,stroke:'none',opacity});
  const num=(id,text,numbers,p,size=28,color=C.ink)=>s.latex(id,{tex:text,numbers,numberFormat:{digits:1,decimals:2},position:xy(...p),fontSize:size,fill:color,stroke:'none'});
  const line=(id,points,color=C.ink,width=1.2,opacity=1)=>s.line(id,{points:points.map(p=>xy(...p)),stroke:color,strokeWidth:width,opacity});
  const arrow=(id,points,color=C.ink,width=3.5)=>s.arrow(id,{points:points.map(p=>xy(...p)),stroke:color,strokeWidth:width});
  const morph=(e,points,kind='line')=>e.morphTo({kind,points:points.map(p=>xy(...p))});
  const calculate=q=>{const raw=K.map(k=>q[0]*k[0]+q[1]*k[1]),scaled=raw.map(x=>x/Math.sqrt(2)),exp=scaled.map(Math.exp),z=exp.reduce((a,b)=>a+b,0),w=exp.map(x=>x/z);return{raw,scaled,exp,z,w,out:[0,1].map(j=>w.reduce((v,a,i)=>v+a*V[i][j],0))};};
  const d=calculate(Q),rows=[180,300,420],compactRows=[100,160,220],cols=[610,780,950,1120];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.1);
  for(let x=35;x<1280;x+=45)line('grid-x-'+x,[[x,45],[x,640]],C.grid,.6,.16);
  for(let y=55;y<640;y+=45)line('grid-y-'+y,[[0,y],[1280,y]],C.grid,.6,.16);
  const query=arrow('query',[O,end(O,Q)],C.ink,4),keys=K.map((k,i)=>arrow('key-'+(i+1),[O,end(O,k)],C.colors[i],3.4));
  const origin=s.circle('compatibility-origin',{position:xy(...O),radius:4,fill:C.ink,stroke:'none'});
  const keyLabels=[tex('key-label-1',String.raw`\animpart{k}{k_1}=(\ln2,0)`,[425,250],26,C.colors[0]),tex('key-label-2',String.raw`\animpart{k}{k_2}=(0,1)`,[245,185],26,C.colors[1]),tex('key-label-3',String.raw`\animpart{k}{k_3}=(0,-1)`,[235,535],26,C.colors[2])];
  const queryLabel=tex('query-label',String.raw`\animpart{q}{q}=(\sqrt2,0)`,[400,410],27);
  const spaceLabel=tex('compatibility-space',String.raw`\text{query/key space}`,[280,100],26);
  const rawHead=tex('raw-header',String.raw`q\cdot k_i`,[cols[0],125],28);
  const rowNames=rows.map((y,i)=>tex('row-key-'+(i+1),'k_'+(i+1),[530,y],27,C.colors[i]));
  s.play([query,origin,...keys,...keyLabels,queryLabel,spaceLabel,rawHead,...rowNames].map(e=>e.fadeIn()),{duration:.6});s.wait(3.3);
  // The first score is a signed projection length multiplied by the query norm.
  const projection=line('key1-projection',[[O[0],315],[end(O,K[0])[0],315]],C.colors[0],4);
  const projectionTicks=[line('projection-start-tick',[[O[0],309],[O[0],321]],C.colors[0]),line('projection-end-tick',[[end(O,K[0])[0],309],[end(O,K[0])[0],321]],C.colors[0])];
  const projectionLabel=tex('projection-length',String.raw`\ln2`,[345,282],27,C.colors[0]);
  const queryMeasure=line('query-norm-measure',[[300,470],[end(O,Q)[0],470]],C.ink,1.8);
  const queryNorm=tex('query-norm',String.raw`\|q\|=\sqrt2`,[399,510],26);
  const projectionName=tex('projection-name',String.raw`\text{signed projection onto }q`,[310,590],24);
  s.play([projection,projectionLabel,queryMeasure,queryNorm,projectionName,...projectionTicks].map(e=>e.fadeIn()),{duration:.5});s.wait(1.5);
  const raws=[],scaled=[],exps=[],weights=[],divisions=[],expLinks=[],ratios=[];
  const scoreCopy=line('score1-length-copy',[[300,315],[end(O,K[0])[0],315]],C.colors[0],4);
  raws[0]=num('raw-1',String.raw`\animnum{x}`,{x:d.raw[0]},[cols[0],rows[0]],29,C.colors[0]);
  const factorA=tex('score1-norm-factor',String.raw`\sqrt2`,[570,355],27),factorTimes=tex('score1-times',String.raw`\times`,[610,355],26),factorB=tex('score1-projection-factor',String.raw`\ln2`,[656,355],27,C.colors[0]);
  s.play([morph(scoreCopy,[[550,330],[550+ku*K[0][0],330]]),raws[0].fadeIn(),factorA.fadeIn(),factorTimes.fadeIn(),factorB.fadeIn()],{duration:1,ease:'smooth'});
  s.play(morph(scoreCopy,[[550,235],[550+ku*d.raw[0],235]]),{duration:1,ease:'smooth'});s.wait(2);
  for(const e of [projection,projectionLabel,queryMeasure,projectionName,...projectionTicks,scoreCopy,factorA,factorTimes,factorB])s.remove(e);
  const zeroFoot=s.circle('zero-projection-foot',{position:xy(...O),radius:6,fill:'none',stroke:C.ink,strokeWidth:1.5});
  const rightAngle2=line('perpendicular-key2',[[316,360],[316,344],[300,344]],C.colors[1],2);
  const zeroReason=tex('zero-projection-reason',String.raw`\text{perpendicular: projection }0`,[310,590],25);
  raws[1]=num('raw-2',String.raw`\animnum{x}`,{x:d.raw[1]},[cols[0],rows[1]],29,C.colors[1]);
  s.play([zeroFoot.fadeIn(),rightAngle2.fadeIn(),zeroReason.fadeIn(),raws[1].fadeIn()],{duration:1});s.wait(3);
  s.remove(rightAngle2);
  const rightAngle3=line('perpendicular-key3',[[316,360],[316,376],[300,376]],C.colors[2],2);
  raws[2]=num('raw-3',String.raw`\animnum{x}`,{x:d.raw[2]},[cols[0],rows[2]],29,C.colors[2]);
  s.play([rightAngle3.fadeIn(),raws[2].fadeIn()],{duration:1});s.wait(3);
  for(const e of [zeroFoot,rightAngle3,zeroReason])s.remove(e);
  const dimension=tex('key-dimension',String.raw`d_k=2`,[770,80],27);
  s.play(dimension.fadeIn(),{duration:.5});s.wait(1.5);
  const scaledHead=tex('scaled-header','s_i',[cols[1],125],28);
  for(let i=0;i<3;i++){
    scaled.push(num('scaled-'+(i+1),String.raw`\animnum{x}`,{x:d.scaled[i]},[cols[1],rows[i]],29,C.colors[i]));
    divisions.push(arrow('division-link-'+i,[[650,rows[i]],[733,rows[i]]],C.ink,1.2));
    divisions.push(tex('division-operation-'+i,String.raw`/\sqrt2`,[694,rows[i]+40],24));
  }
  s.play([scaledHead,...scaled,...divisions].map(e=>e.fadeIn()),{duration:3});s.wait(3);
  const expHead=tex('exp-header',String.raw`e^{s_i}`,[cols[2],125],28),bars=[];
  for(let i=0;i<3;i++){
    exps.push(num('exp-'+(i+1),String.raw`\animnum{x}`,{x:d.exp[i]},[cols[2],rows[i]],29,C.colors[i]));
    expLinks.push(arrow('exp-link-'+i,[[823,rows[i]],[899,rows[i]]],C.ink,1.2));
    bars.push(line('exp-bar-'+(i+1),[[890,rows[i]+30],[890+.001,rows[i]+30]],C.colors[i],7));
  }
  s.play([expHead.fadeIn(),...exps.map(e=>e.fadeIn()),...expLinks.map(e=>e.fadeIn()),...bars.map((e,i)=>morph(e,[[890,rows[i]+30],[890+55*d.exp[i],rows[i]+30]]))],{duration:3});s.wait(3);
  const barStarts=[650,650+55*d.exp[0],650+55*(d.exp[0]+d.exp[1])];
  const barTransit=[1000,1120,1185];
  s.play(bars.map((e,i)=>morph(e,[[barTransit[i],rows[i]+30],[barTransit[i]+55*d.exp[i],rows[i]+30]])),{duration:1,ease:'smooth'});
  s.play(bars.map((e,i)=>morph(e,[[barTransit[i],555],[barTransit[i]+55*d.exp[i],555]])),{duration:1,ease:'smooth'});
  s.play(bars.map((e,i)=>morph(e,[[barStarts[i],555],[barStarts[i]+55*d.exp[i],555]])),{duration:1,ease:'smooth'});
  const normalizer=num('normalizer',String.raw`Z=\sum_i e^{s_i}=\animnum{z}`,{z:d.z},[1060,555],27);
  const barLabels=d.exp.map((x,i)=>num('bar-value-'+(i+1),String.raw`\animnum{x}`,{x},[barStarts[i]+55*x/2,522],22,C.colors[i]));
  s.play([normalizer,...barLabels].map(e=>e.fadeIn()),{duration:.5});s.wait(1.5);
  const weightHead=tex('weight-header','w_i',[cols[3],125],28);
  for(let i=0;i<3;i++){
    weights.push(num('weight-'+(i+1),String.raw`\animnum{x}`,{x:d.w[i]},[cols[3],rows[i]],29,C.colors[i]));
    ratios.push(num('normalization-ratio-'+(i+1),String.raw`\animnum{n}/\animnum{z}`,{n:d.exp[i],z:d.z},[cols[3],rows[i]+42],22,C.colors[i]));
  }
  const normLinks=rows.map((y,i)=>arrow('normalization-link-'+i,[[996,y],[1067,y]],C.ink,1.2));
  const weightSum=tex('weight-sum',String.raw`w_1+w_2+w_3=1`,[790,610],25);
  s.play([weightHead,weightSum,...weights,...ratios,...normLinks].map(e=>e.fadeIn()),{duration:3});s.wait(3);
  // Keep the causal calculation while its world makes room for value geometry.
  for(const e of [...divisions,...expLinks,...normLinks,...ratios,...barLabels,dimension,queryNorm])s.remove(e);
  const qCompactTex=String.raw`\animpart{q}{q}`,keyCompactLabels=[String.raw`\animpart{k}{k_1}`,String.raw`\animpart{k}{k_2}`,String.raw`\animpart{k}{k_3}`],keyCompactPos=[[320,235],[105,106],[106,238]];
  s.play([queryLabel.morphTo({kind:'latex',tex:qCompactTex,fontSize:27},{map:{q:'q'}}),...keyLabels.map((e,i)=>e.morphTo({kind:'latex',tex:keyCompactLabels[i],fontSize:25},{map:{k:'k'}}))],{duration:1});
  const shift=[morph(query,[small,end(small,Q,su)],'arrow'),origin.moveTo(xy(...small)),queryLabel.moveTo(xy(...add(end(small,Q,su),[25,35]))),spaceLabel.moveTo(xy(210,62))];
  for(let i=0;i<3;i++)shift.push(morph(keys[i],[small,end(small,K[i],su)],'arrow'),keyLabels[i].moveTo(xy(...keyCompactPos[i])),rowNames[i].moveTo(xy(530,compactRows[i])),raws[i].moveTo(xy(cols[0],compactRows[i])),scaled[i].moveTo(xy(cols[1],compactRows[i])),exps[i].moveTo(xy(cols[2],compactRows[i])),weights[i].moveTo(xy(cols[3],compactRows[i])),morph(bars[i],[[barStarts[i],265],[barStarts[i]+55*d.exp[i],265]]));
  shift.push(rawHead.moveTo(xy(cols[0],62)),scaledHead.moveTo(xy(cols[1],62)),expHead.moveTo(xy(cols[2],62)),weightHead.moveTo(xy(cols[3],62)),normalizer.moveTo(xy(1055,275)),weightSum.moveTo(xy(790,310)));
  s.play(shift,{duration:2,ease:'smooth'});
  const qCoordinates=num('query-coordinates',String.raw`q=(\animnum{x},\animnum{y})`,{x:Q[0],y:Q[1]},[255,282],23);
  const commonScale=tex('common-scale',String.raw`/\sqrt2`,[696,62],22),expOperation=tex('exp-operation',String.raw`\exp`,[866,62],22),normalizeOperation=tex('normalize-operation',String.raw`/Z`,[1032,62],22);
  // These lower values occupy their own two-dimensional value space.
  const VO=[350,460],M=[770,520],vu=90,vdelta=(i,f=1)=>[vu*V[i][0]*f,-vu*V[i][1]*f],originals=[];
  for(let i=0;i<3;i++)originals.push(arrow('value-'+(i+1),[VO,add(VO,vdelta(i))],C.colors[i],3.5));
  const valueLabels=[tex('value-label-1','v_1=(4,0)',[720,375],27,C.colors[0]),tex('value-label-2','v_2=(1,3)',[417,143],27,C.colors[1]),tex('value-label-3','v_3=(-2,1)',[155,336],27,C.colors[2])];
  const valueOrigin=s.circle('original-origin',{position:xy(...VO),radius:4,fill:C.ink,stroke:'none'}),valueSpace=tex('value-space',String.raw`\text{value space}`,[330,580],25);
  s.play([[qCoordinates,commonScale,expOperation,normalizeOperation,valueOrigin,valueSpace,...originals,...valueLabels].map(e=>e.fadeIn()),keyLabels[0].moveTo(xy(196,235))].flat(),{duration:1});s.wait(3);
  const copies=[],copyLabels=[],offsets=[[0,65],[67,-15],[-15,40]],labelPoint=(i,origin,w)=>add(add(origin,vdelta(i,w*.5)),offsets[i]);
  for(let i=0;i<3;i++){
    copies.push(arrow('weighted-'+(i+1),[VO,add(VO,vdelta(i))],C.colors[i],5));
    copyLabels.push(num('weighted-label-'+(i+1),String.raw`\animnum{w}v_`+(i+1),{w:d.w[i]},labelPoint(i,VO,1),26,C.colors[i]));
  }
  s.play([...originals.map(e=>e.animate({opacity:.25})),...copies.map((e,i)=>morph(e,[VO,add(VO,vdelta(i,d.w[i]))],'arrow')),...copyLabels.map((e,i)=>e.moveTo(xy(...labelPoint(i,VO,d.w[i]))))],{duration:3,ease:'smooth'});s.wait(2);
  const chain=w=>{const starts=[M,add(add(M,vdelta(0,w[0])),vdelta(2,w[2])),add(M,vdelta(0,w[0]))];return{starts,ends:starts.map((p,i)=>add(p,vdelta(i,w[i])))};},a=chain(d.w);
  s.play([...copies.map((e,i)=>morph(e,[a.starts[i],a.ends[i]],'arrow')),...copyLabels.map((e,i)=>e.moveTo(xy(...labelPoint(i,a.starts[i],d.w[i]))))],{duration:3,ease:'smooth'});
  const mixtureOrigin=s.circle('mixture-origin',{position:xy(...M),radius:4,fill:C.ink,stroke:'none'});
  const output=arrow('output',[M,add(M,[.001,-.001])],C.ink,4),outLabel=num('output-label',String.raw`o=(\animnum{x},\animnum{y})`,{x:d.out[0],y:d.out[1]},[1100,365],29);
  s.play([morph(output,[M,a.ends[1]],'arrow'),outLabel.fadeIn()],{duration:1,ease:'smooth'});
  const outputDot=s.circle('mixture-endpoint',{position:xy(...a.ends[1]),radius:4,fill:C.ink,stroke:'none'});s.wait(4);
  // A fixed-norm turn changes actual dot products, not merely an angle label.
  const queryHold=tex('query-turn-note',String.raw`\|q\|=\sqrt2\quad\text{keys and values fixed}`,[535,610],24);
  const N=120;
  for(let j=1;j<=N;j++){
    const t=j/N,u=t*t*(3-2*t),theta=Math.PI/4*u,q=[Math.sqrt(2)*Math.cos(theta),Math.sqrt(2)*Math.sin(theta)],b=calculate(q),g=chain(b.w),prefix=[650,650+55*b.exp[0],650+55*(b.exp[0]+b.exp[1])];
    const actions=[morph(query,[small,end(small,q,su)],'arrow'),queryLabel.moveTo(xy(...add(end(small,q,su),[25,35]))),qCoordinates.countTo({x:q[0],y:q[1]}),normalizer.countTo({z:b.z}),morph(output,[M,g.ends[1]],'arrow'),outLabel.countTo({x:b.out[0],y:b.out[1]}),outputDot.moveTo(xy(...g.ends[1]))];
    for(let i=0;i<3;i++)actions.push(raws[i].countTo({x:b.raw[i]}),scaled[i].countTo({x:b.scaled[i]}),exps[i].countTo({x:b.exp[i]}),weights[i].countTo({x:b.w[i]}),morph(bars[i],[[prefix[i],265],[prefix[i]+55*b.exp[i],265]]),morph(copies[i],[g.starts[i],g.ends[i]],'arrow'),copyLabels[i].countTo({w:b.w[i]}),copyLabels[i].moveTo(xy(...labelPoint(i,g.starts[i],b.w[i]))));
    s.play(actions,{duration:6/N,ease:'linear'});
  }
  s.wait(6);
});
