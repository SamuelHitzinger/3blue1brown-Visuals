export default scene({mode:"2d",end:"hold",background:"#080D18"},s=>{
  const ink="#F0F2F8", defective="#FFAC66", sound="#47D7C8";
  const selected=[0,1,2,3,4,5,6,7,10,11,12,13,14,15,16,17,18];
  const pad=i=>String(i).padStart(3,"0");
  const position=i=>[-5.65+(i%10)*.43,1.8-Math.floor(i/10)*.43];
  const tex=(id,t,p,c=ink,size=.32)=>s.latex(id,{tex:t,position:p,fontSize:size,fill:c});
  const line=(id,pts,c=ink,width=.018)=>s.line(id,{points:pts,stroke:c,strokeWidth:width});
  const originals=[];
  for(let i=0;i<100;i++)originals.push(s.rectangle("part-"+pad(i),{
    position:position(i),width:.32,height:.32,fill:i<10?defective:sound,
    stroke:selected.includes(i)?ink:"none",strokeWidth:selected.includes(i)?.028:0
  }));
  tex("model-label","100\\text{ hypothetical parts}",[-3.7,2.91],ink,.34);
  tex("expected-label","\\text{expected frequencies}",[-3.7,2.54],ink,.27);
  tex("defective-label","10\\text{ defective }(D)",[-3.7,2.16],defective,.29);
  tex("sound-label","90\\text{ sound}",[-3.7,-2.5],sound,.32);
  tex("positive-key","\\text{white outline: test }+",[2.65,2.65],ink,.3);
  s.wait(1);
  const copies=selected.map(i=>s.rectangle("positive-copy-"+pad(i),{
    position:position(i),width:.32,height:.32,fill:i<10?defective:sound,stroke:ink,strokeWidth:.028
  }));
  s.play([
    ...copies.map((e,j)=>{const p=position(selected[j]);return e.moveTo([p[0]+6.35,p[1]]);}),
    ...originals.map(e=>e.animate({opacity:.2}))
  ],{duration:2,ease:"smooth"});
  const brace=line("positive-denominator-bracket",[[.43,1.05],[.43,.84],[4.4,.84],[4.4,1.05]]);
  const total=tex("positive-total","17\\text{ positives}",[2.42,.43],ink,.38);
  const countD=tex("selected-defective-count","8\\text{ defective}",[5.35,1.8],defective,.29);
  const countS=tex("selected-sound-count","9\\text{ sound}",[5.35,1.37],sound,.29);
  s.play([brace.fadeIn(),total.fadeIn(),countD.fadeIn(),countS.fadeIn()],{duration:.6});
  s.wait(1.2);
  const probability=tex("conditional-symbol","P(D\\mid +)=",[1.1,-.62],ink,.4);
  const numerator=tex("conditional-numerator","8",[2.7,-.34],defective,.4);
  const bar=line("conditional-fraction-bar",[[2.36,-.62],[3.04,-.62]],ink,.019);
  const denominator=tex("conditional-denominator","17",[2.7,-.94],ink,.4);
  const approximate=tex("conditional-approximation","\\approx47\\%",[4.28,-.62],ink,.4);
  s.play([probability.fadeIn(),numerator.fadeIn(),bar.fadeIn(),denominator.fadeIn(),approximate.fadeIn()],{duration:.6});
  s.wait(2.6);
});
