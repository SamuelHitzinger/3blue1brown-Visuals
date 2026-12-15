export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  const ink="#F0F2F8", defective="#FFAC66", sound="#47D7C8";
  const selected=[0,1,2,3,4,5,6,7,10,11,12,13,14,15,16,17,18];
  const pad=i=>String(i).padStart(3,"0");
  const position=i=>[-5.65+(i%10)*.43,1.8-Math.floor(i/10)*.43];
  const tex=(id,t,p,c=ink,size=.32)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,pts,c=ink,width=.018)=>s.line(id,{points:pts,stroke:c,strokeWidth:width});
  const originals=[],marks=[];
  for(let i=0;i<100;i++)originals.push(s.rectangle("part-"+pad(i),{
    position:position(i),width:.32,height:.32,fill:i<10?defective:sound,stroke:"none",strokeWidth:0
  }));
  tex("model-label","100\\text{ hypothetical parts}",[-3.7,2.91],ink,.34);
  tex("expected-label","\\text{expected frequencies}",[-3.7,2.54],ink,.27);
  const defectLabel=tex("defective-label","10\\text{ defective }(D)",[-3.7,2.16],defective,.29);
  const soundLabel=tex("sound-label","90\\text{ sound}",[-.62,-1.58],sound,.29);
  const modelNote=tex("model-qualification","\\text{Random samples fluctuate.}",[2.65,-1.6],ink,.3);
  s.wait(4);
  const populationBrace=line("population-bracket",[[-5.87,-2.28],[-5.87,-2.38],[-1.56,-2.38],[-1.56,-2.28]]);
  const prior=tex("prior","P(D)=10/100=10\\%",[-3.7,-2.7],ink,.3);
  s.play([populationBrace.fadeIn(),prior.fadeIn()],{duration:1});
  s.wait(6);
  s.play([...originals.slice(10).map(e=>e.animate({opacity:.24})),modelNote.fadeOut()],{duration:1});
  const positiveKey=tex("positive-key","\\text{white outline: test }+",[2.65,2.65],ink,.3);
  for(const i of selected.slice(0,8))marks.push(s.rectangle("positive-mark-"+pad(i),{
    position:position(i),width:.32,height:.32,fill:"none",stroke:ink,strokeWidth:.028
  }));
  s.play([positiveKey.fadeIn(),...marks.map(e=>e.fadeIn())],{duration:2});
  const sensitivity=tex("sensitivity","P(+\\mid D)=8/10=80\\%",[2.6,1.8],ink,.29);
  const sensitivityLeader=line("sensitivity-leader",[[-1.5,1.8],[.32,1.8]],ink,.015);
  s.play([sensitivity.fadeIn(),sensitivityLeader.fadeIn()],{duration:1});
  s.wait(8);
  s.play([sensitivityLeader.fadeOut(),defectLabel.fadeOut(),sensitivity.moveTo([2.6,2.16])],{duration:.35,ease:"smooth"});
  s.play([sensitivity.moveTo([-3.7,2.16]),...originals.slice(10).map(e=>e.animate({opacity:1}))],{duration:.65,ease:"smooth"});
  const soundMarks=[];
  for(const i of selected.slice(8)){
    const m=s.rectangle("positive-mark-"+pad(i),{position:position(i),width:.32,height:.32,fill:"none",stroke:ink,strokeWidth:.028});
    marks.push(m);soundMarks.push(m);
  }
  s.play(soundMarks.map(e=>e.fadeIn()),{duration:1});
  const falsePositive=tex("false-positive-rate","P(+\\mid\\mathrm{sound})=9/90=10\\%",[2.65,.65],ink,.29);
  const soundLeader=line("false-positive-leader",[[-1.55,1.37],[.02,1.37],[.02,.65],[.16,.65]],ink,.015);
  s.play([falsePositive.fadeIn(),soundLeader.fadeIn()],{duration:1});
  s.wait(8);
  s.play([falsePositive.fadeOut(),soundLeader.fadeOut(),soundLabel.fadeOut()],{duration:1});
  s.wait(3);
  // Accepted proof's rigid copy operation, with the original population retained.
  const copies=selected.map(i=>s.rectangle("positive-copy-"+pad(i),{
    position:position(i),width:.32,height:.32,fill:i<10?defective:sound,stroke:ink,strokeWidth:.028
  }));
  s.play([
    ...copies.map((e,j)=>{const p=position(selected[j]);return e.moveTo([p[0]+6.35,p[1]]);}),
    ...originals.map(e=>e.animate({opacity:.2})),...marks.map(e=>e.animate({opacity:.2})),
    prior.animate({opacity:.6}),populationBrace.animate({opacity:.6}),sensitivity.animate({opacity:.6})
  ],{duration:2,ease:"smooth"});
  const brace=line("positive-denominator-bracket",[[.43,1.05],[.43,.84],[4.4,.84],[4.4,1.05]]);
  const total=tex("positive-total","17\\text{ positives}",[2.42,.43],ink,.38);
  const countD=tex("selected-defective-count","8\\text{ defective}",[5.35,1.8],defective,.29);
  const countS=tex("selected-sound-count","9\\text{ sound}",[5.35,1.37],sound,.29);
  s.play([brace.fadeIn(),total.fadeIn(),countD.fadeIn(),countS.fadeIn()],{duration:.6});
  s.wait(3.4);
  const probability=tex("conditional-symbol","P(D\\mid +)=",[1.1,-.62],ink,.4);
  const numerator=tex("conditional-numerator","8",[2.7,-.34],defective,.4);
  const bar=line("conditional-fraction-bar",[[2.36,-.62],[3.04,-.62]],ink,.019);
  const denominator=tex("conditional-denominator","17",[2.7,-.94],ink,.4);
  const approximate=tex("conditional-approximation","\\approx47\\%",[4.28,-.62],ink,.4);
  s.play([probability.fadeIn(),numerator.fadeIn(),bar.fadeIn(),denominator.fadeIn(),approximate.fadeIn()],{duration:.6});
  s.wait(8.4);
  // The numerator is the orange subset; the denominator bracket still spans all 17.
  s.play(copies.slice(8).map(e=>e.animate({opacity:.48})),{duration:2});
  s.wait(6);
  s.play(copies.slice(8).map(e=>e.animate({opacity:1})),{duration:2});
  s.wait(9);
});
