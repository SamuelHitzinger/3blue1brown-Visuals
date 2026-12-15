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
  s.wait(.55);
  s.play([substrate.moveTo([2,0]),sGlyph.moveTo([2,0]),sLabel.moveTo([3.4,-.72])],{duration:1.05,ease:'smooth'});
  s.wait(.55);
  // The waiting substrate does not contact or eject the inhibitor.
  s.play([inhibitor.moveTo([1.05,0]),iGlyph.moveTo([1.05,0]),iLabel.moveTo([2.15,.8])],{duration:.3,ease:'smooth'});
  s.play([inhibitor.moveTo([1.05,1.7]),iGlyph.moveTo([1.05,1.7]),iLabel.moveTo([2.15,2.5])],{duration:.4,ease:'smooth'});
  s.play([inhibitor.moveTo([2.75,1.7]),iGlyph.moveTo([2.75,1.7]),iLabel.moveTo([3.85,2.5])],{duration:.3,ease:'smooth'});
  s.wait(.45);
  s.play([substrate.moveTo([.15,0]),sGlyph.moveTo([.15,0]),sLabel.moveTo([1.55,-.72])],{duration:.8,ease:'smooth'});
  s.wait(.65);
  // Generic substrate-to-product event; no structural chemistry is asserted.
  s.remove(sGlyph);s.remove(sLabel);
  const pGlyph=text('product-glyph','P',[.15,0],C.substrate,.25);
  const pLabel=text('product-label','product',[1.55,-.72],C.substrate,.29);
  s.play(substrate.morphTo({kind:'circle',radius:.24}),{duration:.35,ease:'smooth'});
  s.play([substrate.moveTo([4.4,-.45]),pGlyph.moveTo([4.4,-.45]),pLabel.moveTo([5.8,-1.17])],{duration:1,ease:'smooth'});
  s.wait(1.6);
});
