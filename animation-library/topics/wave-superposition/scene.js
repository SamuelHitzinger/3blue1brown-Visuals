export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',a:'#47D7C8',b:'#FFAC66',grid:'#405875'};
  const X=.8,A=1.5,W=1.4;
  const f=u=>A*Math.exp(-(u/W)*(u/W));
  const value=(d,x=X)=>[f(x-d),-f(x+d)];
  const points=(d,k)=>Array.from({length:61},(_,i)=>{
    const x=-6+i*.2,a=f(x-d),b=-f(x+d);
    return [x,k===0?a:k===1?b:a+b];
  });
  const line=(id,p,c,w=.012,o=1)=>s.line(id,{points:p,stroke:c,strokeWidth:w,opacity:o});
  const label=(id,tex,p,c=C.ink,fs=.29,o=1)=>s.latex(id,{tex,position:p,fontSize:fs,fill:c,stroke:'none',opacity:o});
  const arrow=(id,p,c,w=.04,o=1)=>s.arrow(id,{points:p,stroke:c,strokeWidth:w,opacity:o});
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  for(let x=-7;x<=7;x+=.5)line('grid-x-'+x,[[x,-4],[x,4]],C.grid,.008,Number.isInteger(x)?.32:.13);
  for(let y=-4;y<=4;y+=.5)line('grid-y-'+y,[[-7.2,y],[7.2,y]],C.grid,.008,Number.isInteger(y)?.32:.13);
  line('equilibrium',[[-6.5,0],[6.5,0]],C.ink,.012,.42);
  label('x-axis','x',[6.35,-.28]);
  label('ordinate','y/A',[-5.9,2.55],C.ink,.28);
  label('assumption',String.raw`\text{one linear, nondispersive medium}`,[-3.6,2.9],C.ink,.25);
  label('magnified',String.raw`\text{displacement magnified}`,[-4.4,2.48],C.ink,.22);
  const frozenTime=label('physical-time-hold',String.raw`\text{physical time frozen}`,[3.25,2.68],C.ink,.22,.7);
  const d0=-2.6,v=value(d0);
  const componentA=s.path('component-a',{points:points(d0,0),stroke:C.a,strokeWidth:.024,opacity:.47});
  const componentB=s.path('component-b',{points:points(d0,1),stroke:C.b,strokeWidth:.024,opacity:.47});
  const resultant=s.path('resultant',{points:points(d0,2),stroke:C.ink,strokeWidth:.043});
  const packetA=label('packet-a-label','y_1',[d0-1.15,1.84],C.a,.31);
  const packetB=label('packet-b-label','y_2',[-d0-1.15,-1.84],C.b,.31);
  const travelA=arrow('travel-a',[[d0-.45,2.12],[d0+.45,2.12]],C.a,.022,.65);
  const travelB=arrow('travel-b',[[-d0+.45,-2.12],[-d0-.45,-2.12]],C.b,.022,.65);
  const guide=line('material-guide',[[X,-2.55],[X,1.65]],C.ink,.014,0);
  const materialLabel=label('material-position',String.raw`x=0.8\ \text{fixed}`,[X,-2.62],C.ink,.27,0);
  const dot=s.circle('material-dot',{position:[X,v[0]+v[1]],radius:.065,fill:C.ink,stroke:'none'});
  let first,second,originalB,aLabel,aLead,bLead,sumLead;
  const samples=[];
  function movePackets(from,to,duration){
    const n=Math.round(duration*2);
    for(let i=1;i<=n;i++){
      const d=from+(to-from)*i/n,[a,b]=value(d),y=a+b;
      const actions=[
        componentA.morphTo({kind:'path',points:points(d,0)}),
        componentB.morphTo({kind:'path',points:points(d,1)}),
        resultant.morphTo({kind:'path',points:points(d,2)}),
        dot.moveTo([X,y]),
        packetA.moveTo([d-1.15,1.84]),packetB.moveTo([-d-1.15,-1.84]),
        travelA.morphTo({kind:'arrow',points:[[d-.45,2.12],[d+.45,2.12]]}),
        travelB.morphTo({kind:'arrow',points:[[-d+.45,-2.12],[-d-.45,-2.12]]})
      ];
      if(first)actions.push(
        first.morphTo({kind:'arrow',points:[[X,0],[X,a]]}),
        second.morphTo({kind:'arrow',points:[[X,a],[X,y]]}),
        originalB.morphTo({kind:'arrow',points:[[X,0],[X,b]]}),
        aLabel.moveTo([X-.73,a/2]),
        aLead.morphTo({kind:'line',points:[[X-.43,a/2],[X-.1,a/2]]}),
        bLead.morphTo({kind:'line',points:[[X+.12,a+b/2],[1.55,a+b/2],[1.98,-1.8]]}),
        sumLead.morphTo({kind:'line',points:[[2.55,1.8],[2.1,1.65],[X,y]]})
      );
      for(const sample of samples){
        const [u,w]=value(d,sample.x);
        actions.push(
          sample.first.morphTo({kind:'arrow',points:[[sample.x,0],[sample.x,u]]}),
          sample.second.morphTo({kind:'arrow',points:[[sample.x,u],[sample.x,u+w]]}),
          sample.original.morphTo({kind:'arrow',points:[[sample.x,0],[sample.x,w]]}),
          sample.dot.moveTo([sample.x,u+w])
        );
      }
      s.play(actions,{duration:duration/n,ease:'linear'});
    }
  }
  // 0–6: one material point is identified before either pulse moves.
  s.wait(2);
  s.play([guide.animate({opacity:.25}),materialLabel.fadeIn()],{duration:1});
  s.wait(3);
  // 6–14: both contributions translate in opposite directions in one medium.
  s.play(frozenTime.animate({opacity:0}),{duration:0});
  movePackets(-2.6,-.55,8);
  s.play(frozenTime.animate({opacity:.7}),{duration:0});
  const [a,b]=value(-.55);
  first=arrow('ordinate-a',[[X,0],[X,a]],C.a,.075,0);
  originalB=arrow('original-b',[[X,0],[X,b]],C.b,.022,.24);
  second=arrow('ordinate-b',[[X,0],[X,b]],C.b,.035,0);
  aLabel=label('a-label','y_1',[X-.73,a/2],C.a,.29,0);
  aLead=line('a-leader',[[X-.43,a/2],[X-.1,a/2]],C.a,.012,0);
  // Entire glyph stays below the full moving wave envelope.
  const bLabel=label('b-label','y_2',[2.25,-1.9],C.b,.29,0);
  bLead=line('b-leader',[[X+.12,b/2],[1.55,b/2],[1.98,-1.8]],C.b,.012,0);
  s.play([first.fadeIn(),aLabel.fadeIn(),aLead.animate({opacity:.8}),resultant.animate({opacity:.24})],{duration:1});
  s.wait(1);
  s.play([second.fadeIn(),bLabel.fadeIn(),bLead.animate({opacity:.65})],{duration:1});
  s.wait(1);
  // 18–21: a retained orange original makes the head-to-tail copy explicit.
  s.play([
    second.morphTo({kind:'arrow',points:[[X,a],[X,a+b]]}),
    bLead.morphTo({kind:'line',points:[[X+.12,a+b/2],[1.55,a+b/2],[1.98,-1.8]]})
  ],{duration:2,ease:'smooth'});
  s.wait(1);
  const resultLabel=label('sum-label',String.raw`y_1+y_2`,[3.2,2.05],C.ink,.34,0);
  sumLead=line('sum-leader',[[2.55,1.8],[2.1,1.65],[X,a+b]],C.ink,.012,0);
  s.play([resultLabel.fadeIn(),sumLead.animate({opacity:.52})],{duration:1});
  s.wait(3);
  // 25–29: repeat the identical operation at three additional fixed x positions.
  for(const [i,x] of [-1.8,-.8,1.8].entries()){
    const [u,w]=value(-.55,x);
    const p=arrow('sample-a-'+i,[[x,0],[x,u]],C.a,.046,0);
    const q=arrow('sample-b-'+i,[[x,0],[x,w]],C.b,.025,0);
    const original=arrow('sample-original-b-'+i,[[x,0],[x,w]],C.b,.018,.18);
    const point=s.circle('sample-dot-'+i,{position:[x,u+w],radius:.048,fill:C.ink,stroke:'none',opacity:0});
    samples.push({x,first:p,second:q,original,dot:point});
  }
  s.play(samples.flatMap(p=>[p.first.animate({opacity:.75}),p.second.animate({opacity:.8})]),{duration:1});
  s.play(samples.map(p=>{
    const [u,w]=value(-.55,p.x);
    return p.second.morphTo({kind:'arrow',points:[[p.x,u],[p.x,u+w]]});
  }),{duration:2,ease:'smooth'});
  s.play(samples.map(p=>p.dot.fadeIn()),{duration:1});
  // 29–33: the selected endpoints visibly lie on one continuous physical curve.
  s.play(resultant.animate({opacity:1}),{duration:1});
  s.wait(3);
  // 33–43: all four pointwise constructions continue through the encounter.
  s.play(frozenTime.animate({opacity:0}),{duration:0});
  movePackets(-.55,0,10);
  s.play(frozenTime.animate({opacity:.7}),{duration:0});
  const zero=label('cancel-zero','=0',[4.35,2.05],C.ink,.34,0);
  s.play(zero.fadeIn(),{duration:1});
  s.wait(5);
  // 49–61: the functions continue translating; the medium resumes displacement.
  s.remove(zero);
  s.play(frozenTime.animate({opacity:0}),{duration:0});
  movePackets(0,1.8,12);
  // 61–68: retain the earned construction with no replacement recap screen.
  s.play(frozenTime.animate({opacity:.7}),{duration:0});
  s.wait(7);
});
