export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const xy=(x,y)=>[x-640,360-y];
  const C=['#47D7C8','#FFAC66','#7EA8FF','#C7A0FF'];
  const ink='#F0F2F8',quiet='#71809A';
  const tex=(id,t,x,y,size=26,color=ink)=>s.latex(id,{tex:t,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
  const line=(id,a,b)=>s.line(id,{points:[xy(...a),xy(...b)],stroke:quiet,strokeWidth:1.3});
  // These are independent alternatives. Bit 1 means the identity is in L.
  const all=Array.from({length:16},(_,mask)=>({mask,bits:[0,1,2,3].map(i=>(mask>>(3-i))&1)}));
  const middle=all.filter(a=>a.bits.reduce((n,b)=>n+b,0)===2);
  s.wait(0.1);
  const headings=[
    tex('enumeration-label',String.raw`\text{classifying assignments}`,300,85,27),
    tex('same-class-label',String.raw`\text{same macrostate}`,900,85,27),
    tex('class-counts',String.raw`n_L=2,\quad n_R=2`,900,125,28),
    tex('source-left','L',190,160,25),tex('source-right','R',410,160,25),
    tex('class-left','L',790,160,25),tex('class-right','R',1010,160,25)
  ];
  const rows=middle.map((a,j)=>{
    const cy=215+65*j,stem='assignment-'+a.bits.join('');
    const parts=[
      s.rectangle(stem+'-compartments',{position:xy(300,cy),width:400,height:52,fill:'none',stroke:quiet,strokeWidth:1.3}),
      line(stem+'-divider',[300,cy-26],[300,cy+26])
    ];
    let left=0,right=0;
    a.bits.forEach((bit,i)=>{
      const x=bit?160+60*left++:380+60*right++;
      parts.push(s.circle(stem+'-'+i+'-particle',{position:xy(x,cy),radius:18,fill:'#080D18',stroke:C[i],strokeWidth:1.7}));
      parts.push(tex(stem+'-'+i+'-identity','ABCD'[i],x,cy,25,C[i]));
    });
    return {a,cy,stem,parts};
  });
  s.play([...headings,...rows.flatMap(r=>r.parts)].map(e=>e.fadeIn()),{duration:0.3});
  s.wait(0.8);
  let bracket=[];
  rows.forEach((r,j)=>{
    // Coherent rigid translation preserves all four identities and the split.
    s.play(r.parts.map(e=>e.animate({viewportOffset:[600/1280,0]})),{duration:0.65,ease:'smooth'});
    bracket.forEach(e=>s.remove(e));
    const bottom=r.cy+29;
    bracket=[line('class-bracket-top-'+j,[1120,186],[1140,186]),line('class-bracket-spine-'+j,[1140,186],[1140,bottom]),line('class-bracket-bottom-'+j,[1120,bottom],[1140,bottom])];
    s.wait(0.15);
  });
  tex('multiplicity',String.raw`\Omega(n_L=2)=6`,900,601,32);
  s.wait(2);
});
