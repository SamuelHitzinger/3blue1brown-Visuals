export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',a:'#47D7C8',b:'#FFAC66',grid:'#405875'};
  const X=.8,A=1.5,W=1.4;
  const f=u=>A*Math.exp(-(u/W)*(u/W));
  const value=d=>[f(X-d),-f(X+d)];
  const points=(d,k)=>Array.from({length:121},(_,i)=>{
    const x=-6+i*.1,a=f(x-d),b=-f(x+d);
    return [x,k===0?a:k===1?b:a+b];
  });
  const line=(id,p,c,w=.012,o=1)=>s.line(id,{points:p,stroke:c,strokeWidth:w,opacity:o});
  const label=(id,tex,p,c=C.ink,fs=.29)=>s.latex(id,{tex,position:p,fontSize:fs,fill:c,stroke:'none'});
  const arrow=(id,p,c,w=.04,o=1)=>s.arrow(id,{points:p,stroke:c,strokeWidth:w,opacity:o});
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  for(let x=-7;x<=7;x+=.5)line('grid-x-'+x,[[x,-4],[x,4]],C.grid,.008,Number.isInteger(x)?.32:.13);
  for(let y=-4;y<=4;y+=.5)line('grid-y-'+y,[[-7.2,y],[7.2,y]],C.grid,.008,Number.isInteger(y)?.32:.13);
  line('equilibrium',[[-6.5,0],[6.5,0]],C.ink,.012,.42);
  label('x-axis','x',[6.35,-.28]);
  label('ordinate','y/A',[-5.9,2.55],C.ink,.28);
  label('assumption',String.raw`\text{one linear medium}`,[-4.4,2.9],C.ink,.27);
  label('magnified',String.raw`\text{displacement magnified}`,[-4.4,2.48],C.ink,.22);
  const d0=-.55,v=value(d0);
  const componentA=s.path('component-a',{points:points(d0,0),stroke:C.a,strokeWidth:.024,opacity:.47});
  const componentB=s.path('component-b',{points:points(d0,1),stroke:C.b,strokeWidth:.024,opacity:.47});
  const resultant=s.path('resultant',{points:points(d0,2),stroke:C.ink,strokeWidth:.043});
  const packetA=label('packet-a-label','y_1',[d0-1.15,1.84],C.a,.31);
  const packetB=label('packet-b-label','y_2',[-d0-1.15,-1.84],C.b,.31);
  const travelA=arrow('travel-a',[[d0-.45,2.12],[d0+.45,2.12]],C.a,.022,.65);
  const travelB=arrow('travel-b',[[-d0+.45,-2.12],[-d0-.45,-2.12]],C.b,.022,.65);
  line('material-guide',[[X,-2.55],[X,1.65]],C.ink,.014,.25);
  label('material-position',String.raw`x=0.8\ \text{fixed}`,[X,-2.62],C.ink,.27);
  const originalB=arrow('original-b',[[X,0],[X,v[1]]],C.b,.022,.24);
  const first=arrow('ordinate-a',[[X,0],[X,v[0]]],C.a,.075);
  const second=arrow('ordinate-b',[[X,0],[X,v[1]]],C.b,.035);
  const aLabel=label('a-label','y_1',[X-.73,v[0]/2],C.a,.29);
  // Reserve the full glyph envelope below every contribution and resultant.
  const bLabel=label('b-label','y_2',[2.25,-1.9],C.b,.29);
  const aLead=line('a-leader',[[X-.43,v[0]/2],[X-.1,v[0]/2]],C.a,.012,.8);
  const bLead=line('b-leader',[[X+.12,v[1]/2],[1.55,v[1]/2],[1.98,-1.8]],C.b,.012,.65);
  const dot=s.circle('material-dot',{position:[X,v[0]+v[1]],radius:.065,fill:C.ink,stroke:'none'});
  const resultLabel=label('sum-label',String.raw`y_1+y_2`,[3.2,2.05],C.ink,.34);
  const sumLead=line('sum-leader',[[2.55,1.8],[2.1,1.65],[X,v[0]+v[1]]],C.ink,.012,.52);
  s.wait(.8);
  s.play([
    second.morphTo({kind:'arrow',points:[[X,v[0]],[X,v[0]+v[1]]]}),
    bLead.morphTo({kind:'line',points:[[X+.12,v[0]+v[1]/2],[1.55,v[0]+v[1]/2],[1.98,-1.8]]})
  ],{duration:.8,ease:'smooth'});
  s.wait(.4);
  function movePackets(from,to,duration){
    const n=Math.round(duration*20);
    for(let i=1;i<=n;i++){
      const d=from+(to-from)*i/n,[a,b]=value(d),y=a+b;
      s.play([
        componentA.morphTo({kind:'path',points:points(d,0)}),
        componentB.morphTo({kind:'path',points:points(d,1)}),
        resultant.morphTo({kind:'path',points:points(d,2)}),
        first.morphTo({kind:'arrow',points:[[X,0],[X,a]]}),
        second.morphTo({kind:'arrow',points:[[X,a],[X,y]]}),
        originalB.morphTo({kind:'arrow',points:[[X,0],[X,b]]}),
        aLabel.moveTo([X-.73,a/2]),
        aLead.morphTo({kind:'line',points:[[X-.43,a/2],[X-.1,a/2]]}),
        bLead.morphTo({kind:'line',points:[[X+.12,a+b/2],[1.55,a+b/2],[1.98,-1.8]]}),
        dot.moveTo([X,y]),
        sumLead.morphTo({kind:'line',points:[[2.55,1.8],[2.1,1.65],[X,y]]}),
        packetA.moveTo([d-1.15,1.84]),packetB.moveTo([-d-1.15,-1.84]),
        travelA.morphTo({kind:'arrow',points:[[d-.45,2.12],[d+.45,2.12]]}),
        travelB.morphTo({kind:'arrow',points:[[-d+.45,-2.12],[-d-.45,-2.12]]})
      ],{duration:duration/n,ease:'linear'});
    }
  }
  movePackets(-.55,0,1.2);
  const zero=label('cancel-zero','=0',[4.35,2.05],C.ink,.34);
  s.wait(1.2);
  s.remove(zero);
  movePackets(0,1.8,2);
  s.wait(1.6);
});
