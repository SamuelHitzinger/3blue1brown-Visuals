export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
 const C={ink:'#F0F2F8',coarse:'#FFAC66',fine:'#47D7C8',exact:'#7EA8FF',local:'#C7A0FF',grid:'#405875'};
 const xy=(x,y)=>[x-640,360-y],m0=q=>[260+1180*q[0],520-480*(q[1]-1)],m1=q=>[220+590*q[0],550-240*(q[1]-1)];
 let map=m0,queue=[],registry=[],fineObjects=[];
 const pt=q=>xy(...map(q)),push=(e,a=1)=>{queue.push(e.animate({opacity:a}));return e;};
 const line=(id,points,c=C.ink,w=1.3,a=1)=>push(s.line(id,{points,stroke:c,strokeWidth:w,opacity:0}),a);
 const tex=(id,text,x,y,size=27,c=C.ink)=>push(s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:c,stroke:'none',opacity:0}));
 const worldLine=(id,data,c=C.ink,w=1.3,a=1)=>{const e=line(id,data.map(pt),c,w,a);registry.push({e,type:'line',data});return e;};
 const dot=(id,q,c=C.ink,r=5)=>{const e=push(s.circle(id,{position:pt(q),radius:r,fill:c,stroke:'none',opacity:0}));registry.push({e,type:'circle',data:q});return e;};
 const show=d=>{s.play(queue,{duration:d,ease:'smooth'});queue=[];};
 const hide=(...es)=>queue.push(...es.flat().map(e=>e.fadeOut()));
 const drawLine=(e,data)=>e.morphTo({kind:'line',points:data.map(pt)});
 const O=[0,1],M=[.25,1.25],A=[.5,1.5],F=[.5,1.5625],T=[.75,1.953125],B=[1,2.25],G=[1,2.44140625],H=[1,Math.exp(1)],EH=[.5,Math.exp(.5)],R=[1,1.5*Math.exp(.5)];
 const scaffold=[],axisLabels=[];
 s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.1);
 for(let x=112.5;x<1280;x+=147.5)line('grid-x-'+x,[xy(x,65),xy(x,630)],C.grid,.65,.13);
 for(let y=40;y<640;y+=120)line('grid-y-'+y,[xy(20,y),xy(1260,y)],C.grid,.65,.13);
 const axis=line('y-axis',[xy(260,70),xy(260,562)],C.ink,1.2,.55);
 for(const y of [1,1.25,1.5,1.75]){
  const py=m0([0,y])[1];const tick=line('y-tick-'+y,[xy(254,py),xy(266,py)],C.ink,1.2,.7);const label=tex('y-value-'+y,String(y),215,py,23);axisLabels.push({y,tick,label});
 }
 const yName=tex('y-name','y',235,85,27),model=tex('model',String.raw`y'=y,\qquad y(0)=1`,520,105,31);
 const interval=line('interval',[xy(260,590),xy(850,590)],C.ink,1.2,.6),xLabels=[];
 for(const x of [0,.25,.5]){const px=m0([x,1])[0],tick=line('x-tick-'+x,[xy(px,582),xy(px,598)],C.ink,1.2,.7),label=tex('x-value-'+x,String(x),px,619,24);xLabels.push({x,tick,label});}
 const xName=tex('x-name','x',897,594,27),sharedHalf=line('shared-half-guide',[xy(850,186),xy(850,574)],C.ink,1,.2);
 const origin=dot('initial-point',O,C.ink,6);show(.7);s.wait(2.2);
 // 3–8: run, rise, then the Euler diagonal. Target labels name construction choices.
 const run=worldLine('coarse-run',[O,O],C.coarse,1.8,.8),h=tex('coarse-h',String.raw`\text{choose }h=0.5`,555,551,27,C.coarse);
 queue.push(drawLine(run,[O,[.5,1]]));show(1.5);s.wait(1.5);
 const rise=worldLine('coarse-rise',[[.5,1],[.5,1]],C.coarse,1.8,.8),coarseMid=dot('coarse-midpoint',[.5,1],C.coarse,5.5),riseText=tex('coarse-rise-text',String.raw`0.5\times1`,990,450,27,C.coarse);
 queue.push(drawLine(rise,[[.5,1],A]),coarseMid.moveTo(pt(A)));show(1.5);
 registry.find(r=>r.e===coarseMid).data=A;
 const coarseFirst=worldLine('coarse-first',[O,O],C.coarse,4.2);queue.push(drawLine(coarseFirst,[O,A]));show(.5);registry.find(r=>r.e===coarseFirst).data=[O,A];
 const coarseHalfLeader=line('coarse-half-leader',[pt(A),xy(925,339),xy(942,339)],C.coarse,1.2),coarseHalfValue=tex('coarse-half-value','1.5',991,339,29,C.coarse);
 const arithmetic=tex('coarse-arithmetic',String.raw`1+0.5\times1=1.5`,1000,401,27,C.coarse),rule=tex('step-rule',String.raw`y_{n+1}=y_n+h\,y_n`,1000,500,27);
 show(.5);s.wait(3.5);
 // 12–21: the short steps retain their approximate-point identities.
 const first=worldLine('fine-first',[O,O],C.fine,4.2),mid=dot('fine-midpoint',O,C.fine,5.5),run1=worldLine('first-run',[O,O],C.fine,1.5,.75),rise1=worldLine('first-rise',[O,O],C.fine,1.5,.75);
 const h1=tex('first-h',String.raw`h=0.25`,407.5,550,26,C.fine),r1=tex('first-rise-text',String.raw`0.25\times1`,648,479,26,C.fine);
 queue.push(coarseFirst.animate({opacity:.4}),drawLine(first,[O,M]),mid.moveTo(pt(M)),drawLine(run1,[O,[.25,1]]),drawLine(rise1,[[.25,1],M]));hide(run,rise,h,riseText,arithmetic,rule);show(2);
 registry.find(r=>r.e===first).data=[O,M];registry.find(r=>r.e===mid).data=M;fineObjects.push(first,mid);
 const midLeader=line('midpoint-leader',[pt(M),xy(494,363)],C.fine,1.2),midText=tex('midpoint-value',String.raw`y_1=1.25`,421,342,27,C.fine);
 const slope1=tex('second-slope',String.raw`f(0.25,1.25)=1.25`,653,244,27,C.fine);show(.5);s.wait(3.5);
 const second=worldLine('fine-second',[M,M],C.fine,4.2),fineHalf=dot('fine-half-point',M,C.fine,5.5),run2=worldLine('second-run',[M,M],C.fine,1.5,.75),rise2=worldLine('second-rise',[M,M],C.fine,1.5,.75);
 const h2=tex('second-h',String.raw`h=0.25`,702.5,431,26,C.fine),r2=tex('second-rise-text',String.raw`0.25\times1.25`,1005,402,26,C.fine);
 queue.push(drawLine(second,[M,F]),fineHalf.moveTo(pt(F)),drawLine(run2,[M,[.5,1.25]]),drawLine(rise2,[[.5,1.25],F]));hide(run1,rise1,r1);show(3);
 registry.find(r=>r.e===second).data=[M,F];registry.find(r=>r.e===fineHalf).data=F;fineObjects.push(second,fineHalf);
 const fineHalfLeader=line('fine-half-leader',[pt(F),xy(925,282),xy(940,282)],C.fine,1.2),fineHalfValue=tex('fine-half-value','1.5625',1008,282,29,C.fine);
 hide(run2,rise2,h1,h2,r2,slope1,midText,midLeader);show(.7);s.wait(2.3);
 const exactHalf=worldLine('exact-half',Array.from({length:81},(_,i)=>{const x=.5*i/80;return[x,Math.exp(x)];}),C.exact,2.8),exactHalfDot=dot('exact-half-point',EH,C.exact,5);
 const exactHalfLeader=line('exact-half-leader',[pt(EH),xy(925,167),xy(943,167)],C.exact,1.2),exactHalfValue=tex('exact-half-value',String.raw`e^{0.5}\approx1.6487`,1062,167,27,C.exact);
 const gapHalf=[];for(const [id,ps] of [['bar',[[883,m0(EH)[1]],[883,m0(F)[1]]]],['top',[[876,m0(EH)[1]],[890,m0(EH)[1]]]],['bottom',[[876,m0(F)[1]],[890,m0(F)[1]]]]])gapHalf.push(line('half-gap-'+id,ps.map(p=>xy(...p)),C.ink,1.5));
 gapHalf.push(tex('half-gap-positive',String.raw`\Delta>0`,992,(m0(EH)[1]+m0(F)[1])/2,27));show(1);s.wait(4);
 // 29–32: expand the same construction; persistent coordinates move together.
 hide(coarseHalfLeader,coarseHalfValue,fineHalfLeader,fineHalfValue,exactHalfLeader,exactHalfValue,gapHalf);show(.5);
 // Reframe only the persistent mathematical construction, with one shared map.
 const reframe=[{e:origin,type:'circle',data:O},{e:coarseMid,type:'circle',data:A},{e:coarseFirst,type:'line',data:[O,A]},{e:first,type:'line',data:[O,M]},{e:mid,type:'circle',data:M},{e:second,type:'line',data:[M,F]},{e:fineHalf,type:'circle',data:F},{e:exactHalf,type:'line',data:Array.from({length:81},(_,i)=>{const x=.5*i/80;return[x,Math.exp(x)];})},{e:exactHalfDot,type:'circle',data:EH}];
 for(const r of reframe)queue.push(r.type==='circle'?r.e.moveTo(xy(...m1(r.data))):r.e.morphTo({kind:'line',points:r.data.map(q=>xy(...m1(q)))}));
 queue.push(axis.morphTo({kind:'line',points:[xy(220,70),xy(220,584)]}),yName.moveTo(xy(194,85)),interval.morphTo({kind:'line',points:[xy(220,590),xy(810,590)]}),xName.moveTo(xy(855,594)),sharedHalf.morphTo({kind:'line',points:[xy(515,399),xy(515,574)]}));
 for(const {y,tick,label} of axisLabels){const py=m1([0,y])[1];queue.push(tick.morphTo({kind:'line',points:[xy(214,py),xy(226,py)]}),label.moveTo(xy(175,py)));}
 for(const {x,tick,label} of xLabels){const px=m1([x,1])[0];queue.push(tick.morphTo({kind:'line',points:[xy(px,582),xy(px,598)]}),label.moveTo(xy(px,619)));}
 show(2.5);map=m1;
 for(const y of [2,2.5]){const py=m1([0,y])[1];line('y-tick-'+y,[xy(214,py),xy(226,py)],C.ink,1.2,.7);tex('y-value-'+y,String(y),175,py,23);}
 for(const x of [.75,1]){const px=m1([x,1])[0];line('x-tick-'+x,[xy(px,582),xy(px,598)],C.ink,1.2,.7);tex('x-value-'+x,String(x),px,619,24);}
 const exactRest=worldLine('exact-rest',Array.from({length:81},(_,i)=>{const x=.5+.5*i/80;return[x,Math.exp(x)];}),C.exact,2.8),exactEnd=dot('exact-end',H,C.exact,5);
 line('shared-one-guide',[xy(810,119),xy(810,574)],C.ink,1,.2);
 const exactLeader=line('exact-end-leader',[pt(H),xy(925,100),xy(945,100)],C.exact,1.2),exactValue=tex('exact-end-value',String.raw`e\approx2.7183`,1050,100,27,C.exact);show(.7);s.wait(1.3);
 // 34–40: second coarse step uses its own new slope, 1.5.
 const coarseSecond=worldLine('coarse-second',[A,A],C.coarse,4.2),coarseEnd=dot('coarse-end',A,C.coarse,5.5),cr=worldLine('coarse-second-run',[A,A],C.coarse,1.5,.75),cv=worldLine('coarse-second-rise',[A,A],C.coarse,1.5,.75);
 const ch=tex('coarse-second-h',String.raw`h=0.5`,662.5,462,26,C.coarse),cs=tex('coarse-second-slope',String.raw`\text{slope}=1.5`,575,230,27,C.coarse),cy=tex('coarse-second-rise-text',String.raw`0.5\times1.5`,1000,427,26,C.coarse);
 queue.push(coarseFirst.animate({opacity:1}),drawLine(coarseSecond,[A,B]),coarseEnd.moveTo(pt(B)),drawLine(cr,[A,[1,1.5]]),drawLine(cv,[[1,1.5],B]));show(3);
 const coarseLeader=line('coarse-end-leader',[pt(B),xy(925,340),xy(945,340)],C.coarse,1.2),coarseValue=tex('coarse-end-value','2.25',1030,340,29,C.coarse);hide(cr,cv,ch,cs,cy);show(.6);s.wait(2.4);
 // 40–47: fine steps three and four recalculate at every approximate point.
 const third=worldLine('fine-third',[F,F],C.fine,4.2),thirdPoint=dot('fine-third-point',F,C.fine,5.5),tr=worldLine('third-run',[F,F],C.fine,1.5,.75),tv=worldLine('third-rise',[F,F],C.fine,1.5,.75);
 const th=tex('third-h',String.raw`h=0.25`,588.75,449,26,C.fine),ts=tex('third-slope',String.raw`\text{slope}=1.5625`,557,240,26,C.fine),ty=tex('third-rise-text',String.raw`0.25\times1.5625`,1010,420,26,C.fine);
 queue.push(drawLine(third,[F,T]),thirdPoint.moveTo(pt(T)),drawLine(tr,[F,[.75,F[1]]]),drawLine(tv,[[.75,F[1]],T]));show(2);fineObjects.push(third,thirdPoint);
 const thirdLeader=line('third-point-leader',[pt(T),xy(570,303)],C.fine,1.2),thirdValue=tex('third-point-value',String.raw`y_3=1.953125`,457,294,26,C.fine),fourthSlope=tex('fourth-slope',String.raw`\text{slope}=1.953125`,613,169,26,C.fine);hide(ts);show(.5);s.wait(1.5);
 const fourth=worldLine('fine-fourth',[T,T],C.fine,4.2),fineEnd=dot('fine-end',T,C.fine,5.5),fr=worldLine('fourth-run',[T,T],C.fine,1.5,.75),fv=worldLine('fourth-rise',[T,T],C.fine,1.5,.75);
 const fh=tex('fourth-h',String.raw`h=0.25`,736.25,353,26,C.fine),fy=tex('fourth-rise-text',String.raw`0.25\times1.953125`,1010,400,26,C.fine);
 queue.push(drawLine(fourth,[T,G]),fineEnd.moveTo(pt(G)),drawLine(fr,[T,[1,T[1]]]),drawLine(fv,[[1,T[1]],G]));hide(tr,tv,th,ty);show(3);fineObjects.push(fourth);
 const fineLeader=line('fine-end-leader',[pt(G),xy(910,267),xy(925,267)],C.fine,1.2),fineValue=tex('fine-end-value','y_4=2.44140625',1074,267,27,C.fine);hide(fr,fv,fh,fy,thirdLeader,thirdValue,fourthSlope);show(.6);s.wait(2.4);
 const bracket=(id,lo,hi,color)=>{const top=m1(hi)[1],bottom=m1(lo)[1];return[line(id+'-bar',[xy(850,top),xy(850,bottom)],color,1.5),line(id+'-top',[xy(843,top),xy(857,top)],color,1.5),line(id+'-bottom',[xy(843,bottom),xy(857,bottom)],color,1.5)];};
 const fineGap=bracket('fine-global-gap',G,H,C.ink),fineErrorName=tex('fine-global-name',String.raw`\text{accumulated error}`,1048,164,24),fineError=tex('fine-global-value',String.raw`e-y_4\approx0.2769`,1048,207,27);show(.6);s.wait(3.4);
 // 54–63: local exact restart from the *approximate* coarse anchor.
 hide(fineGap,fineErrorName,fineError,fineLeader,fineValue,fineEnd,model);queue.push(...fineObjects.map(e=>e.animate({opacity:.16})),exactHalf.animate({opacity:.6}),exactRest.animate({opacity:.6}));show(.4);
 const restartFormula=tex('restart-formula',String.raw`z(x)=1.5e^{x-0.5}`,520,105,30,C.local),restartAnchorLeader=line('restart-anchor-leader',[pt(A),xy(460,383)],C.local,1.2),restartAnchorValue=tex('restart-anchor-value',String.raw`z(0.5)=1.5`,376,359,26,C.local);
 show(.6);s.wait(1);
 const restartDot=dot('restart-end',A,C.local,5),restartPieces=[];show(0);
 for(let i=1;i<=30;i++){
  const a=.5+(i-1)/60,b=.5+i/60,qa=[a,1.5*Math.exp(a-.5)],qb=[b,1.5*Math.exp(b-.5)];
  const piece=worldLine('restart-piece-'+i,[qa,qa],C.local,2.8);restartPieces.push(piece);queue.push(drawLine(piece,[qa,qb]),restartDot.moveTo(pt(qb)));show(.1);
 }
 const localLeader=line('restart-end-leader',[pt(R),xy(925,175),xy(945,175)],C.local,1.2),localValue=tex('restart-end-value',String.raw`1.5e^{0.5}\approx2.4731`,1060,175,25,C.local),localGap=bracket('local-gap',B,R,C.local);
 const localName=tex('local-error-name',String.raw`\text{local step error}`,1048,218,24,C.local),localError=tex('local-error-value',String.raw`\delta\approx0.2231`,1048,258,27,C.local);show(.6);s.wait(3.4);
 // 63–70: original exact reference makes accumulated error a different quantity.
 hide(localLeader,localValue,localGap,localName,localError,restartAnchorLeader,restartAnchorValue,restartFormula);queue.push(...restartPieces.map(e=>e.animate({opacity:.3})),restartDot.animate({opacity:.3}));show(.6);
 const coarseGap=bracket('coarse-global-gap',B,H,C.ink),coarseErrorName=tex('coarse-global-name',String.raw`\text{accumulated error}`,1048,181,24),coarseError=tex('coarse-global-value',String.raw`e-2.25\approx0.4683`,1048,231,27);queue.push(model.fadeIn(),exactHalf.animate({opacity:1}),exactRest.animate({opacity:1}));show(.7);s.wait(.7);s.wait(5);
 // 70–76: return to the same fixed-x comparison with the finer path.
 hide(coarseGap,coarseErrorName,coarseError,restartPieces,restartDot);show(.6);
 queue.push(...fineObjects.map(e=>e.animate({opacity:1})),fineEnd.fadeIn(),fineLeader.fadeIn(),fineValue.fadeIn(),...fineGap.map(e=>e.fadeIn()),fineErrorName.fadeIn(),fineError.fadeIn());show(.8);s.wait(.6);s.wait(4);
});
