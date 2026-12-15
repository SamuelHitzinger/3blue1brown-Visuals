// Original lesson. Native animlib only; no media textures or imported frames.
export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',first:'#47D7C8',second:'#FFAC66',result:'#7EA8FF',grid:'#405875'};
  s.play(s.camera.to2D({height:6,target:[1,.5,0]}),{duration:0});
  let clock=0;
  const play=(actions,duration)=>{s.play(actions,{duration,ease:'smooth'});clock+=duration;};
  const until=t=>{if(t>clock)s.wait(t-clock);clock=t;};
  const line=(id,a,b,color,width=.015,opacity=1)=>s.line(id,{points:[a,b],stroke:color,strokeWidth:width,opacity});
  const arrow=(id,a,b,color,opacity=1)=>s.arrow(id,{points:[a,b],stroke:color,strokeWidth:.042,opacity});
  const label=(id,tex,p,color=C.ink,fs=.32)=>s.latex(id,{tex,position:p,fontSize:fs,fill:color,stroke:'none'});
  for(let x=-6;x<=8;x+=.5)line('grid-x-'+x,[x,-4],[x,5],C.grid,.009,Number.isInteger(x)?.45:.18);
  for(let y=-4;y<=5;y+=.5)line('grid-y-'+y,[-6,y],[8,y],C.grid,.009,Number.isInteger(y)?.45:.18);
  line('axis-x',[-6,0],[8,0],C.ink,.012,.65);
  line('axis-y',[0,-4],[0,5],C.ink,.012,.65);
  label('origin','0',[-.16,-.22],C.ink,.22);
  const original=arrow('original-v',[0,0],[2,1],C.ink);
  const originalLabel=label('original-label',String.raw`v=(2,1)`,[1.6,1.65],C.ink,.28);
  play([original.fadeIn(),originalLabel.fadeIn()],1);
  until(5);
  const first=arrow('first-unit',[0,0],[1,0],C.first);
  const firstLabel=label('first-label',String.raw`e_1`,[.5,-.38],C.first);
  play([first.fadeIn(),firstLabel.fadeIn()],.75);
  until(8);
  const second=arrow('second-unit',[0,0],[1,0],C.first);
  play([second.moveTo([1,0]),firstLabel.fadeOut()],1.5);
  const twoFirst=label('two-first',String.raw`\animpart{coefficient}{2}\animpart{basis}{e_1}`,[1,-.38],C.first);
  play(twoFirst.fadeIn(),.5);
  until(11);
  const originalComponent=arrow('original-component',[2,0],[2,1],C.second);
  const originalComponentLabel=label('original-component-label',String.raw`e_2`,[2.55,.5],C.second);
  play([originalComponent.fadeIn(),originalComponentLabel.fadeIn()],.75);
  until(14);
  const decomposition=label('decomposition',String.raw`v=2e_1+e_2`,[1,-.95],C.ink,.36);
  play(decomposition.fadeIn(),.75);
  until(18);
  // Keep the original construction visible while inspecting a copied basis vector.
  const moving=arrow('moving-e2',[0,0],[0,1],C.second);
  play(moving.moveTo([2,0]),0);
  const movingLabel=label('moving-label',String.raw`\animpart{basis}{e_2}`,[2.8,.35],C.second);
  play([original.animate({opacity:.3}),originalComponent.animate({opacity:.18}),second.animate({opacity:.23}),twoFirst.fadeOut(),originalComponentLabel.fadeOut(),decomposition.fadeOut(),moving.moveTo([0,0]),movingLabel.moveTo([.8,.35])],2);
  // A fixes e1. Its image supplies the first column.
  const fixedLabel=label('fixed-label',String.raw`Ae_1=e_1`,[.7,-.38],C.first);
  const firstColumnTop=label('column-1-top','1',[-2.17,2.1],C.first,.34);
  const firstColumnBottom=label('column-1-bottom','0',[-2.17,1.7],C.first,.34);
  const firstColumnName=label('column-1-name',String.raw`Ae_1`,[-2.17,1.15],C.first,.26);
  play([fixedLabel.fadeIn(),firstColumnTop.fadeIn(),firstColumnBottom.fadeIn(),firstColumnName.fadeIn()],1);
  until(24);
  // A_t(x,y)=(x+t*y,y): the same orange identity becomes the second basis image.
  const originalBasisGhost=arrow('original-e2',[0,0],[0,1],C.second,.18);
  play([moving.morphTo({kind:'arrow',points:[[0,0],[1,1]]}),movingLabel.moveTo([1.05,.35]),movingLabel.morphTo({kind:'latex',tex:String.raw`\animpart{a}{A}\animpart{basis}{e_2}`,fontSize:.32},{map:{basis:'basis'}})],3);
  const secondColumnTop=label('column-2-top','1',[-1.6,2.1],C.second,.34);
  const secondColumnBottom=label('column-2-bottom','1',[-1.6,1.7],C.second,.34);
  const secondColumnName=label('column-2-name',String.raw`Ae_2`,[-1.6,1.15],C.second,.26);
  play([secondColumnTop.fadeIn(),secondColumnBottom.fadeIn(),secondColumnName.fadeIn()],1);
  until(30);
  const matrixA=label('matrix-a','A=',[-2.97,1.9],C.ink,.36);
  const leftBracket=s.path('matrix-left-bracket',{points:[[-2.45,2.35],[-2.56,2.35],[-2.56,1.45],[-2.45,1.45]],stroke:C.ink,strokeWidth:.016});
  const rightBracket=s.path('matrix-right-bracket',{points:[[-1.31,2.35],[-1.2,2.35],[-1.2,1.45],[-1.31,1.45]],stroke:C.ink,strokeWidth:.016});
  play([matrixA.fadeIn(),leftBracket.fadeIn(),rightBracket.fadeIn()],1);
  until(35);
  // The coefficient 2 stays attached to the same pair of teal unit steps.
  play([fixedLabel.fadeOut(),twoFirst.fadeIn(),twoFirst.morphTo({kind:'latex',tex:String.raw`\animpart{coefficient}{2}\animpart{a}{A}\animpart{basis}{e_1}`,fontSize:.32},{map:{coefficient:'coefficient',basis:'basis'}}),second.animate({opacity:1})],1.5);
  until(39);
  // Fixed annotation offset throughout head-to-tail translation (proof repair retained).
  play([moving.moveTo([2,0]),movingLabel.moveTo([3.05,.35])],3);
  until(43);
  const result=arrow('result',[0,0],[3,1],C.result);
  const resultLabel=label('result-label',String.raw`Av=(3,1)`,[3.7,1.35],C.result);
  play([result.fadeIn(),resultLabel.fadeIn()],1);
  until(47);
  const numerical=label('numerical-result',String.raw`Av=2(1,0)+(1,1)=(3,1)`,[1.6,-.95],C.ink,.32);
  play(numerical.fadeIn(),1);
  until(54);
  // The example stays intact; the general rule names the same linear combination.
  const general=label('general-rule',String.raw`A(xe_1+ye_2)=xAe_1+yAe_2`,[1.3,-1.65],C.ink,.3);
  play(general.fadeIn(),1);
  until(68);
});
