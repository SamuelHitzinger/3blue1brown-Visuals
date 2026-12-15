export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',A:'#47D7C8',B:'#FFAC66',quiet:'#677B96'};
  const xy=(x,y)=>[x-640,360-y];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const objects=[];
  const tex=(id,t,x,y,z=25,c=C.ink)=>{const e=s.latex(id,{tex:t,position:xy(x,y),fontSize:z,fill:c,stroke:'none',opacity:0});objects.push(e);return e;};
  const line=(id,a,b,c=C.ink,w=2)=>{const e=s.line(id,{points:[xy(...a),xy(...b)],stroke:c,strokeWidth:w,opacity:0});objects.push(e);return e;};
  tex('model',String.raw`A\rightleftharpoons B\quad\text{closed, well-mixed first-order model}`,640,85,27);
  tex('tally-name',String.raw`\text{12 particles; schematic tally positions}`,386,133,22);
  const frozen=tex('snapshot-cue',String.raw`\text{Snapshot held for construction}`,380,171,24);
  tex('reference-name',String.raw`\text{Reference: }8A,\ 4B`,986,152,25);
  tex('rate-name',String.raw`\text{mean conversion rates}`,986,190,23);
  tex('forward-k',String.raw`A\to B:\quad k_A=0.5\,\mathrm{s}^{-1}`,974,247,28,C.A);
  tex('reverse-k',String.raw`B\to A:\quad k_B=1\,\mathrm{s}^{-1}`,974,422,28,C.B);
  const particle=[],segments=[],owners=[];
  for(let i=0;i<12;i++){
    const isA=i<8,j=isA?i:i-8,x=160+j*(isA?70:140),y=isA?237:412,L=isA?40:80,c=isA?C.A:C.B;
    const dot=s.circle('particle-'+i,{position:xy(x,y),radius:13,fill:c,stroke:C.ink,strokeWidth:1.2,opacity:0});objects.push(dot);particle.push(dot);
    owners.push(line('owner-'+i,[x,y+15],[x,y+35],c,1.2));
    const seg=line('contribution-'+i,[x-L/2,y+39],[x+L/2,y+39],c,7);segments.push({e:seg,x,y:y+39,L,targetX:140+j*L,targetY:isA?322:497});
  }
  const count=s.latex('current-count',{tex:String.raw`\text{Current tally: }\animnum{a}A+\animnum{b}B=12`,numbers:{a:8,b:4},numberFormat:{digits:1,decimals:0},position:xy(365,571),fontSize:27,fill:C.ink,stroke:'none',opacity:0});objects.push(count);
  s.play(objects.map(e=>e.fadeIn()),{duration:.4});
  s.wait(.9);
  s.play(owners.map(e=>e.fadeOut()),{duration:.2});
  s.play(segments.map(o=>o.e.moveTo(xy(o.targetX+o.L/2,o.targetY).map((v,i)=>v-xy(o.x,o.y)[i]))),{duration:1.7,ease:'smooth'});
  const eqA=tex('forward-total',String.raw`8\times0.5=4\,\mathrm{s}^{-1}`,946,322,30,C.A);
  const eqB=tex('reverse-total',String.raw`4\times1=4\,\mathrm{s}^{-1}`,946,497,30,C.B);
  const start=line('common-start',[140,306],[140,513],C.quiet,1.3),end=line('common-end',[460,306],[460,513],C.quiet,1.3);
  // Separators mark actual contributor endpoints, not extra contribution length.
  const joins=[];
  for(let j=1;j<8;j++)joins.push(line('join-A-'+j,[140+40*j,317],[140+40*j,327],C.ink,1));
  for(let j=1;j<4;j++)joins.push(line('join-B-'+j,[140+80*j,492],[140+80*j,502],C.ink,1));
  s.play([eqA.fadeIn(),eqB.fadeIn(),start.fadeIn(),end.fadeIn(),...joins.map(e=>e.fadeIn())],{duration:.3});
  s.wait(1.1);
  s.remove(frozen);
  // The historical length comparison is complete; retire its rails before events.
  s.remove(start);s.remove(end);
  const cue=tex('events-cue',String.raw`\text{Illustrative conversions; counts fluctuate}`,380,171,22);
  const caveat=tex('events-not-rate',String.raw`\text{Event timing is illustrative, not a rate measurement}`,869,585,20);
  s.play([cue.fadeIn(),caveat.fadeIn()],{duration:.25});
  s.wait(.2);
  const event=(i,color,a,b,wait)=>{
    s.play([particle[i].animate({fill:color}),count.countTo({a,b})],{duration:0});
    s.play(particle[i].animate({scale:1.45}),{duration:.12});
    s.play(particle[i].animate({scale:1}),{duration:.18});
    s.wait(wait);
  };
  event(0,C.B,7,5,.37);
  event(9,C.A,8,4,.51);
  event(10,C.A,9,3,.37);
  // Final teaching hold is explicitly marked; it does not model ceased conversion.
  s.remove(cue);
  const held=tex('inspection-cue',String.raw`\text{Current tally frozen for inspection}`,380,171,23);
  s.play(held.fadeIn(),{duration:.2});
  s.wait(.6);
});
