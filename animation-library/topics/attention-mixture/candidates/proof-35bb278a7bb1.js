export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',colors:['#47D7C8','#FFAC66','#C7A0FF'],grid:'#405875'};
  const xy=(x,y)=>[x-640,360-y], O=[350,460], M=[770,520], unit=90;
  const values=[[4,0],[1,3],[-2,1]], weights=[.5,.25,.25];
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],delta=(i,f=1)=>[unit*values[i][0]*f,-unit*values[i][1]*f];
  const tex=(id,t,p,size=29,color=C.ink,opacity=1)=>s.latex(id,{tex:t,position:xy(...p),fontSize:size,fill:color,stroke:'none',opacity});
  const line=(id,a,b,color,width=1,opacity=1)=>s.line(id,{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width,opacity});
  const arrow=(id,a,b,color,width=3.6)=>s.arrow(id,{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width});
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  s.wait(.1);
  const initial=[];
  for(let x=35;x<1280;x+=45)initial.push(line('grid-x-'+x,[x,45],[x,640],C.grid,.6,.17));
  for(let y=55;y<640;y+=45)initial.push(line('grid-y-'+y,[0,y],[1280,y],C.grid,.6,.17));
  const originals=[];
  for(let i=0;i<3;i++){
    const e=arrow('value-'+(i+1),O,plus(O,delta(i)),C.colors[i],3.5);originals.push(e);initial.push(e);
  }
  initial.push(tex('value-label-1','v_1=(4,0)',[720,375],27,C.colors[0]));
  initial.push(tex('value-label-2','v_2=(1,3)',[470,142],27,C.colors[1]));
  initial.push(tex('value-label-3','v_3=(-2,1)',[155,336],27,C.colors[2]));
  initial.push(tex('value-space',String.raw`\text{value space}`,[330,580],25));
  initial.push(tex('weight-assumption',String.raw`\text{weights already normalized}`,[943,125],25));
  initial.push(tex('weight-sum',String.raw`\frac12+\frac14+\frac14=1`,[943,180],34));
  initial.push(s.circle('original-origin',{position:xy(...O),radius:4,fill:C.ink,stroke:'none'}));
  s.play(initial.map(e=>e.fadeIn()),{duration:.5});s.wait(.7);
  // Copies share color and direction with retained originals. Only length changes.
  const copies=[],labels=[],offsets=[[0,34],[67,-15],[20,85]];
  const labelPoint=(i,origin,f)=>plus(plus(origin,delta(i,f*.5)),offsets[i]);
  for(let i=0;i<3;i++){
    copies.push(arrow('weighted-'+(i+1),O,plus(O,delta(i)),C.colors[i],5));
    labels.push(tex('weighted-label-'+(i+1),(i===0?'0.5':'0.25')+'v_'+(i+1),labelPoint(i,O,1),27,C.colors[i]));
  }
  s.play([...originals.map(e=>e.animate({opacity:.25})),...copies.map((e,i)=>e.morphTo({kind:'arrow',points:[xy(...O),xy(...plus(O,delta(i,weights[i])))]})),...labels.map((e,i)=>e.moveTo(xy(...labelPoint(i,O,weights[i]))))],{duration:1,ease:'smooth'});
  const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const violetStartMid=midpoint(O,plus(O,delta(2,weights[2])));
  const violetRoute=(p,right=170)=>[plus(p,[20,63]),plus(p,[right,67]),plus(p,[right,8]),p].map(q=>xy(...q));
  const violetLeader=s.line('violet-coefficient-leader',{points:violetRoute(violetStartMid),stroke:C.colors[2],strokeWidth:1.1,opacity:.65});
  const violetAnchor=s.circle('violet-coefficient-anchor',{position:xy(...violetStartMid),radius:2.2,fill:C.colors[2],stroke:'none'});
  s.wait(.5);
  // Addition order 1,3,2 separates the returning segment from the rising segment.
  const starts=[M,plus(plus(M,delta(0,weights[0])),delta(2,weights[2])),plus(M,delta(0,weights[0]))];
  const endpoint=plus(starts[1],delta(1,weights[1]));
  s.circle('mixture-origin',{position:xy(...M),radius:4,fill:C.ink,stroke:'none'});
  const violetEndMid=midpoint(starts[2],plus(starts[2],delta(2,weights[2])));
  s.play([...copies.map((e,i)=>e.morphTo({kind:'arrow',points:[xy(...starts[i]),xy(...plus(starts[i],delta(i,weights[i])))]})),...labels.map((e,i)=>e.moveTo(xy(...labelPoint(i,starts[i],weights[i])))),violetLeader.morphTo({kind:'line',points:violetRoute(violetEndMid,70)}),violetAnchor.moveTo(xy(...violetEndMid))],{duration:1.7,ease:'smooth'});
  const output=arrow('output',M,plus(M,[.001,-.001]),C.ink,4);
  const outputLabel=tex('output-label',String.raw`o=(1.75,1.00)`,[1058,365],30);
  s.play([output.morphTo({kind:'arrow',points:[xy(...M),xy(...endpoint)]}),outputLabel.fadeIn()],{duration:.7,ease:'smooth'});
  s.circle('mixture-endpoint',{position:xy(...endpoint),radius:4,fill:C.ink,stroke:'none'});
  s.wait(2.6);
});
