export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',enzyme:'#91A5BF',substrate:'#47D7C8',inhibitor:'#FFAC66',quiet:'#A4AFBE'};
  const text=(id,words,p,color=C.ink,size=.28)=>s.latex(id,{tex:'\\text{'+words+'}',position:p,fontSize:size,fill:color,stroke:'none'});
  const line=(id,points,color=C.ink,width=.018,opacity=1)=>s.line(id,{points,stroke:color,strokeWidth:width,opacity});
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  text('model-scope','classical same-site model',[-3.45,2.98],C.ink,.29);
  text('event-scope','selected events; time is illustrative',[-3.45,2.55],C.quiet,.23);
  text('shape-scope','shapes mark identity, not chemical recognition',[-3.1,-2.63],C.quiet,.22);
  const shell=[];
  for(let i=0;i<=80;i++){const a=(20+320*i/80)*Math.PI/180;shell.push([-1.8+2.65*Math.cos(a),1.85*Math.sin(a)]);}
  shell.push([0,-.633],[-.25,0],[0,.633]);
  s.path('enzyme',{points:shell,closed:true,fill:'#142233',stroke:C.enzyme,strokeWidth:.035});
  text('enzyme-label','enzyme',[-2.35,0],C.enzyme,.42);
  text('site-label','one active site',[-2.2,-.88],C.ink,.28);
  line('site-leader',[[-1.27,-.75],[-.65,-.55],[-.22,-.3]],C.ink,.013,.65);
  const inhibitor=s.path('inhibitor',{position:[.15,0],points:[[0,.35],[.38,0],[0,-.35],[-.38,0]],closed:true,fill:'#593926',stroke:C.inhibitor,strokeWidth:.032});
  const iGlyph=text('inhibitor-glyph','I',[.15,0],C.inhibitor,.26);
  const iLabel=text('inhibitor-label','inhibitor',[1.25,.8],C.inhibitor,.29);
  const substrate=s.circle('substrate-product',{position:[4.4,0],radius:.31,fill:'#12433F',stroke:C.substrate,strokeWidth:.032});
  const sGlyph=text('substrate-glyph','S',[4.4,0],C.substrate,.27);
  const sLabel=text('substrate-label','substrate',[5.8,-.72],C.substrate,.29);
  s.wait(3);
  s.play([substrate.moveTo([2,0]),sGlyph.moveTo([2,0]),sLabel.moveTo([3.4,-.72])],{duration:2,ease:'smooth'});
  s.wait(3);
  // The waiting substrate does not contact or eject the inhibitor.
  s.play([inhibitor.moveTo([1.05,0]),iGlyph.moveTo([1.05,0]),iLabel.moveTo([2.15,.8])],{duration:.6,ease:'smooth'});
  s.play([inhibitor.moveTo([1.05,1.7]),iGlyph.moveTo([1.05,1.7]),iLabel.moveTo([2.15,2.5])],{duration:.8,ease:'smooth'});
  s.play([inhibitor.moveTo([2.75,1.7]),iGlyph.moveTo([2.75,1.7]),iLabel.moveTo([3.85,2.5])],{duration:.6,ease:'smooth'});
  s.wait(2);
  s.play([substrate.moveTo([.15,0]),sGlyph.moveTo([.15,0]),sLabel.moveTo([1.55,-.72])],{duration:2,ease:'smooth'});
  s.wait(2);
  // Generic substrate-to-product event; no structural chemistry is asserted.
  s.remove(sGlyph);s.remove(sLabel);
  const pGlyph=text('product-glyph','P',[.15,0],C.substrate,.25);
  const pLabel=text('product-label','product',[1.55,-.72],C.substrate,.29);
  s.play(substrate.morphTo({kind:'circle',radius:.24}),{duration:1,ease:'smooth'});
  s.play([substrate.moveTo([4.4,-.45]),pGlyph.moveTo([4.4,-.45]),pLabel.moveTo([5.8,-1.17])],{duration:2,ease:'smooth'});
  s.wait(3); // 22: retain the product as the availability comparison starts.
  s.remove(pLabel);s.remove(iLabel);
  s.play([substrate.moveTo([5.4,-2.2]),pGlyph.moveTo([5.4,-2.2])],{duration:2,ease:'smooth'});
  text('inhibitor-condition','fixed free inhibitor concentration',[3.7,2.98],C.inhibitor,.24);
  text('reservoir-scope','same reservoir; binding chemistry fixed',[3.7,2.56],C.quiet,.22);
  text('rate-scope','these events do not measure a rate',[3.7,-2.82],C.quiet,.21);
  const low=text('low-availability','lower substrate',[4.5,1.94],C.substrate,.25);
  // Molecules are representative identities from a fixed bath, not a finite-box simulation.
  function token(n,p,opacity=1){
    return {body:s.circle('substrate-product-'+n,{position:p,radius:.31,fill:'#12433F',stroke:C.substrate,strokeWidth:.032,opacity}),
      glyph:s.latex('substrate-glyph-'+n,{tex:'\\mathrm{S}_{'+n+'}',position:p,fontSize:.24,fill:C.substrate,stroke:'none',opacity})};
  }
  function moveToken(token,p,duration){s.play([token.body.moveTo(p),token.glyph.moveTo(p)],{duration,ease:'smooth'});}
  function moveI(p,duration){s.play([inhibitor.moveTo(p),iGlyph.moveTo(p)],{duration,ease:'smooth'});}
  function returnI(duration){moveI([1.05,1.7],duration*.3);moveI([1.05,0],duration*.4);moveI([.15,0],duration*.3);}
  function releaseI(duration){moveI([1.05,0],duration*.3);moveI([1.05,1.7],duration*.4);moveI([2.75,1.7],duration*.3);}
  function convert(token,n){
    s.remove(token.glyph);
    token.glyph=s.latex('product-glyph-'+n,{tex:'\\mathrm{P}_{'+n+'}',position:[.15,0],fontSize:.21,fill:C.substrate,stroke:'none'});
    s.play(token.body.morphTo({kind:'circle',radius:.24}),{duration:1,ease:'smooth'});
  }
  // Alternative encounter links, not trajectories or weighted probabilities.
  const option=(id,points,color,opacity=.52)=>s.line(id,{points,stroke:color,strokeWidth:.018,opacity});
  const iOptionPoints=[[2.36,1.7],[1.05,1.7],[.7,.65],[.15,0]];
  const b=token(2,[4.4,0]);
  const lowOptions=[option('low-option-I',iOptionPoints,C.inhibitor),option('low-option-S2',[[4.05,0],[.15,0]],C.substrate)];
  const lowChoice=text('low-choice','encounter alternatives',[-2.3,.94],C.ink,.26);
  const lowMeaning=text('low-choice-scope','paths are not probabilities',[-2.3,.54],C.quiet,.22);
  s.wait(3); // 24–27: one S candidate and I lead to the same open site.
  for(const path of lowOptions)s.remove(path);s.remove(lowChoice);s.remove(lowMeaning);
  returnI(3); // 27–30: the selected next binder is I.
  s.remove(low);
  text('high-availability','higher substrate',[4.5,1.94],C.substrate,.25);
  const c=token(3,[4,.85],0),d=token(4,[5.4,.85],0),e=token(5,[5.4,-.35],0);
  s.play([c.body.fadeIn(),c.glyph.fadeIn(),d.body.fadeIn(),d.glyph.fadeIn(),e.body.fadeIn(),e.glyph.fadeIn()],{duration:3});
  const noEject=text('no-ejection','adding S does not eject I',[-2.3,.82],C.ink,.26);
  s.play([b.body.moveTo([2,0]),b.glyph.moveTo([2,0]),c.body.moveTo([2.8,.9]),c.glyph.moveTo([2.8,.9]),d.body.moveTo([4,.9]),d.glyph.moveTo([4,.9]),e.body.moveTo([4,-.4]),e.glyph.moveTo([4,-.4])],{duration:3,ease:'smooth'});
  s.wait(4); // 40: I has stayed bound while more S arrived.
  s.remove(noEject);
  releaseI(2);
  const opportunities=text('opportunities','encounter alternatives',[-2.3,.94],C.ink,.26);
  const openCondition=text('open-condition','paths are not probabilities',[-2.3,.54],C.quiet,.22);
  const highOptions=[option('high-option-I',iOptionPoints,C.inhibitor),option('high-option-S2',[[1.65,0],[.15,0]],C.substrate)];
  const extraPaths=[[[2.45,.9],[1.6,.85],[.85,.35],[.15,0]],[[3.75,.66],[3.45,.5],[1.4,.5],[.15,0]],[[3.65,-.4],[2,-.6],[.85,-.42],[.15,0]]];
  // Add one visible link per added S identity; retain the unchanged orange link.
  for(let j=0;j<3;j++){const path=option('high-option-S'+(j+3),extraPaths[j],C.substrate,0);highOptions.push(path);s.play(path.animate({opacity:.52}),{duration:.5,ease:'smooth'});}
  s.wait(1.5); // 45: more candidates, same site and same I option.
  for(const path of highOptions)s.remove(path);s.remove(opportunities);s.remove(openCondition);
  moveToken(b,[.15,0],2);
  s.wait(2);
  convert(b,2); // 49–50
  moveToken(b,[1.4,-.6],1);
  moveToken(b,[4.8,-1.6],1);
  s.wait(2); // 54
  returnI(2);
  const stillI=text('inhibitor-can-rebind','I can still bind',[-2.3,.82],C.inhibitor,.28);
  s.wait(4); // 60: higher S never guarantees who binds next.
  s.remove(stillI);
  releaseI(2);
  moveToken(c,[2,0],1);
  moveToken(c,[.15,0],1);
  convert(c,3);
  moveToken(c,[1.4,-.6],1);
  moveToken(c,[3.65,-2.05],1); // 67
  text('average-scope','average behavior',[-2.3,.95],C.ink,.25);
  text('average-consequence','less inhibition at higher S',[-2.3,.54],C.substrate,.25);
  s.wait(5);
});
