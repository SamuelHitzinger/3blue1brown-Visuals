// Original authored scene; all geometry, glyphs and animation use animlib main.
const M={"0":{"left":-0.211,"right":0.21,"baseline":-0.322},"1":{"left":-0.167,"right":0.177,"baseline":-0.333},"2":{"left":-0.2,"right":0.199,"baseline":-0.333},"-1":{"left":-0.555,"right":0.566,"baseline":-0.292},"-2":{"left":-0.555,"right":0.588,"baseline":-0.292},"x":{"left":-0.251,"right":0.236,"baseline":-0.2155},"y":{"left":-0.224,"right":0.251,"baseline":-0.1185},"u":{"left":-0.265,"right":0.265,"baseline":-0.2155},"=":{"left":-0.333,"right":0.333,"baseline":-0.2505},"+":{"left":-0.333,"right":0.333,"baseline":-0.2505},"-":{"left":-0.305,"right":0.305,"baseline":-0.2505},"\\sin x":{"left":-0.95035,"right":0.93335,"baseline":-0.329},"\\sin":{"left":-0.581,"right":0.6,"baseline":-0.329},"\\frac{\\pi}{2}":{"left":-0.385,"right":0.385,"baseline":-0.2105},"-\\frac{\\pi}{2}":{"left":-0.81,"right":0.774,"baseline":-0.2105},"\\pi":{"left":-0.266,"right":0.288,"baseline":-0.21},"\\frac{3\\pi}{2}":{"left":-0.635,"right":0.635,"baseline":-0.3275},"2\\pi":{"left":-0.485,"right":0.538,"baseline":-0.3275},"\\times 2":{"left":-0.492,"right":0.588,"baseline":-0.333},"2y":{"left":-0.445,"right":0.501,"baseline":-0.2305},"x=u+\\frac{\\pi}{2}":{"left":-2.32,"right":2.235,"baseline":-0.2105},"u=x-\\frac{\\pi}{2}":{"left":-2.334,"right":2.235,"baseline":-0.2105},"(":{"left":-0.1005,"right":0.1385,"baseline":-0.25},")":{"left":-0.1395,"right":0.0995,"baseline":-0.25},"\\sin u":{"left":-0.95035,"right":0.96235,"baseline":-0.329},"\\text{same height}":{"left":-2.539,"right":2.516,"baseline":-0.244}};
export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
 const C={white:'#F0F2F8',teal:'#47D7C8',orange:'#FFAC66',blue:'#7EA8FF',grid:'#405875',minor:'#35445C'};
 const O=[280,380],XS=150,YS=110,U=Math.PI/3,H=Math.PI/2;
 const xy=(x,y)=>[(x-640)/90,(360-y)/90];
 const point=(u,a=1,h=0)=>[O[0]+XS*(u+h),O[1]-YS*a*Math.sin(u)];
 const q=t=>t*t*t*(10-15*t+6*t*t);let clock=0;
 const hold=f=>{s.wait((f-clock)/30);clock=f;};
 function anim(f,fn){const n=f-clock;for(let j=1;j<=n;j++)s.play(fn(q(j/n),j/n),{duration:1/30,ease:'linear'});clock=f;}
 function line(id,a,b,c=C.white,w=2,opacity=1){return s.line(id,{points:[xy(...a),xy(...b)],stroke:c,strokeWidth:w/90,opacity});}
 function dot(id,p,c,r=5){return s.circle(id,{position:xy(...p),radius:r/90,fill:c,stroke:C.white,strokeWidth:1.2/90});}
 function F(id,tex,x,baseline,em=30,c=C.white,opacity=1){const m=M[tex],p=xy(x-m.left*em,baseline+m.baseline*em),h=s.latex(id,{tex,position:p,fontSize:em/90,fill:c,stroke:'none',opacity});return {h,p,w:(m.right-m.left)*em};}
 function curve(id,a=1,h=0,c=C.white,opacity=1){const ps=[];for(let u=-4;u<=7;u+=.045)ps.push(xy(...point(u,a,h)));return s.path(id,{points:ps,stroke:c,strokeWidth:3/90,fill:'none',opacity});}
 const wavePoints=(a=1,h=0)=>{const ps=[];for(let u=-4;u<=7;u+=.045)ps.push(xy(...point(u,a,h)));return ps;};
 // The Cartesian world fills the frame. Tick coordinates and grid agree.
 for(let k=-8;k<25;k++){const x=O[0]+k*XS*Math.PI/10;if(x>=0&&x<=1280)line('gx'+k,[x,0],[x,720],k%5?C.minor:C.grid,k%5?.7:1.05,k%5?.24:.7);}
 for(let k=-20;k<21;k++){const y=O[1]-k*YS/5;if(y>=0&&y<=720)line('gy'+k,[0,y],[1280,y],k%5?C.minor:C.grid,k%5?.7:1.05,k%5?.24:.7);}
 line('x-axis',[0,O[1]],[1280,O[1]],C.white,1.35,.7);line('y-axis',[O[0],0],[O[0],720],C.white,1.35,.7);
 const xlabels=[[-1,String.raw`-\frac{\pi}{2}`],[0,'0'],[1,String.raw`\frac{\pi}{2}`],[2,String.raw`\pi`],[3,String.raw`\frac{3\pi}{2}`],[4,String.raw`2\pi`]];
 for(const [k,tex]of xlabels)F('xtick'+k,tex,O[0]+k*XS*Math.PI/2-12,O[1]+36,25);
 for(const k of[-2,-1,1,2])F('ytick'+k,String(k),O[0]-32,O[1]-k*YS+8,24);
 F('axis-x','x',1248,371,28);F('axis-y','y',294,32,28);
 const original=curve('original-sine',1,0,C.white,.8);
 const curveLabel=F('original-label',String.raw`\sin x`,70,540,34);
 const p=point(U),base=[p[0],O[1]],dy=YS*Math.sin(U);
 const originalOrd=line('original-ordinate',base,p,C.teal,3.5);
 const originalPoint=dot('original-point',p,C.white,5.2);
 const foot=dot('fixed-input',base,C.white,3);
 const xlabel=F('selected-input','x',p[0]-7,423,28);
 const lowerY=F('lower-y','y',p[0]+15,O[1]-dy/2+7,31,C.teal);
 hold(39);
 // A copied height is stacked on the original; the endpoint follows that copy.
 const upperOrd=line('copied-ordinate',base,p,C.teal,3.5);
 const upperPoint=dot('copied-point',p,C.teal,6);
 const upperY=F('copied-y','y',p[0]+15,O[1]-dy/2+7,31,C.teal,0);
 anim(96,e=>[upperOrd.moveTo([0,dy/90*e]),upperPoint.moveTo(xy(p[0],p[1]-dy*e)),upperY.h.animate({position:[upperY.p[0],upperY.p[1]+dy/90*e],opacity:Math.max(0,Math.min(1,(e-.3)/.25))})]);
 hold(120);
 const total=line('double-height',[p[0]-29,O[1]],[p[0]-29,O[1]-2*dy],C.teal,1.6,0);
 const cap1=line('double-cap-bottom',[p[0]-34,O[1]],[p[0]-24,O[1]],C.teal,1.6,0);
 const cap2=line('double-cap-top',[p[0]-34,O[1]-2*dy],[p[0]-24,O[1]-2*dy],C.teal,1.6,0);
 const twoY=F('double-y','2y',p[0]-77,O[1]-dy+9,32,C.teal,0);
 const factor=F('factor','2',p[0]+31,O[1]-2*dy-14,37,C.teal,0);
 const sinTerm=F('sin-term',String.raw`\sin x`,p[0]+56,O[1]-2*dy-14,37,C.white,0);
 anim(144,e=>[total.animate({opacity:e}),cap1.animate({opacity:e}),cap2.animate({opacity:e}),twoY.h.animate({opacity:e}),factor.h.animate({opacity:e}),sinTerm.h.animate({opacity:e})]);
 hold(210);
 // Propagate precisely the same ordinate map through positive and negative y.
 const samples=[-Math.PI/2,Math.PI/6,Math.PI/2,5*Math.PI/6,7*Math.PI/6,3*Math.PI/2,11*Math.PI/6];
 const probes=samples.map((u,i)=>({u,source:dot('source-sample'+i,point(u),C.white,3.6),copy:dot('doubled-sample'+i,point(u),C.teal,4.2),guide:line('sample-guide'+i,[point(u)[0],O[1]],point(u),C.teal,1.3,.45)}));
 const stretched=curve('stretched-sine',1,0,C.teal,.1);
 anim(279,e=>[
   stretched.morphTo({kind:'path',points:wavePoints(1+e),closed:false}),stretched.animate({opacity:.1+.85*e}),
   original.animate({opacity:.8-.5*e}),
   ...[total,cap1,cap2,twoY.h,lowerY.h,upperY.h].map(h=>h.animate({opacity:Math.max(0,1-3*e)})),
   factor.h.moveTo([factor.p[0],factor.p[1]+60/90*e]),sinTerm.h.moveTo([sinTerm.p[0],sinTerm.p[1]+60/90*e]),
   ...probes.flatMap(({u,copy,guide})=>[copy.moveTo(xy(...point(u,1+e))),guide.morphTo({kind:'line',points:[xy(point(u)[0],O[1]),xy(...point(u,1+e))]})])
 ]);
 hold(333);
 // Clear temporary measuring marks, retaining the chosen point and both curves.
 anim(360,e=>[
   ...probes.flatMap(({source,copy,guide})=>[source.animate({opacity:1-e}),copy.animate({opacity:1-e}),guide.animate({opacity:.45*(1-e)})]),
   curveLabel.h.animate({opacity:1-.65*e}),originalPoint.animate({opacity:1-.65*e})
 ]);
 anim(375,e=>[factor.h.animate({opacity:1-e}),sinTerm.h.animate({opacity:1-e}),xlabel.h.animate({opacity:1-e})]);
 const oldU=F('old-input-u','u',p[0]-8,423,28,C.white,0);
 const newX=F('new-input-x','x',p[0]-7,423,28,C.white,0);
 const selectedTop=point(U,2);
 const movingCurve=curve('shifted-sine',2,0,C.blue,0);
 const movingOrd=line('moving-height',base,selectedTop,C.blue,3.3,0);
 const movingPoint=dot('shifted-point',selectedTop,C.blue,6);
 const movingFoot=dot('shifted-input-point',base,C.blue,3.7);
 s.play([movingPoint.animate({opacity:0}),movingFoot.animate({opacity:0})],{duration:0});
 // Local expression has stable 2, sin and parenthesis anchors for later substitution.
 const fx=p[0]+32,fb=selectedTop[1]-70,em=37;
 const expressionLeader=line('expression-leader',[selectedTop[0]+6,selectedTop[1]-6],[fx+8,fb+12],C.white,1.1,0);
 const f2=F('final-factor','2',fx,fb,em,C.teal,0);
 const fsin=F('final-sin',String.raw`\sin`,fx+25,fb,em,C.white,0);
 const fl=F('final-left-paren','(',fx+79,fb,em,C.white,0);
 const fu=F('final-old-argument','u',fx+96,fb,em,C.white,0);
 const fr=F('final-right-paren',')',fx+121,fb,em,C.white,0);
 const moving=s.group('coherent-shift',[movingCurve,movingOrd,movingPoint,movingFoot,newX.h,f2.h,fsin.h,fl.h,fu.h,fr.h,expressionLeader]);
 anim(405,e=>[
   oldU.h.animate({opacity:e}),movingCurve.animate({opacity:.95*e}),movingOrd.animate({opacity:e}),movingPoint.animate({opacity:e}),movingFoot.animate({opacity:e}),
   ...[f2.h,fsin.h,fl.h,fu.h,fr.h].map(h=>h.animate({opacity:e})),
   expressionLeader.animate({opacity:.5*e}),
   stretched.animate({opacity:.95-.65*e}),originalOrd.animate({opacity:1-.55*e}),upperOrd.animate({opacity:1-.55*e}),upperPoint.animate({opacity:1-.4*e})
 ]);
 const dimY=456,shift=XS*H;
 const shiftLine=line('phase-distance',[p[0],dimY],[p[0],dimY],C.orange,2,0);
 const shiftTail=line('phase-tail',[p[0],dimY-6],[p[0],dimY+6],C.orange,1.5,0);
 const shiftHead=s.path('phase-head',{points:[xy(p[0],dimY),xy(p[0]-12,dimY-5.5),xy(p[0]-12,dimY+5.5)],closed:true,fill:C.orange,stroke:'none',opacity:0});
 const distance=F('phase-distance-label',String.raw`\frac{\pi}{2}`,p[0]-8,500,33,C.orange,0);
 const heightGuide=line('same-height-guide',selectedTop,selectedTop,C.white,1.1,0);
 anim(501,e=>[
   moving.moveTo([shift*e/90,0]),newX.h.animate({opacity:Math.max(0,Math.min(1,(e-.4)/.2))}),
   shiftLine.morphTo({kind:'line',points:[xy(p[0],dimY),xy(p[0]+shift*e-8,dimY)]}),shiftLine.animate({opacity:e}),shiftTail.animate({opacity:e}),
   shiftHead.animate({position:[shift*e/90,0],opacity:e}),distance.h.moveTo([distance.p[0]+shift*e/180,distance.p[1]]),
   heightGuide.morphTo({kind:'line',points:[xy(...selectedTop),xy(selectedTop[0]+shift*e,selectedTop[1])]}),heightGuide.animate({opacity:.42*e})
 ]);
 anim(519,e=>[distance.h.animate({opacity:e})]);
 hold(558);
 // The forward coordinate relation is attached to the measured horizontal interval.
 const eqY=550,eqX=470,eqEm=33;
 const relation=[F('relation-x','x',eqX,eqY,eqEm,C.white,0),F('relation-equals','=',eqX+31,eqY,eqEm,C.white,0),F('relation-u','u',eqX+66,eqY,eqEm,C.white,0),F('relation-plus','+',eqX+96,eqY,eqEm,C.orange,0),F('relation-phase',String.raw`\frac{\pi}{2}`,eqX+131,eqY,eqEm,C.orange,0)];
 anim(582,e=>relation.map(f=>f.h.animate({opacity:e})));
 hold(618);
 // Copy the relation to isolate the old input. The forward relation remains visible.
 const invY=618;
 const inverse=[F('inverse-u','u',eqX,invY,eqEm,C.white,0),F('inverse-equals','=',eqX+31,invY,eqEm,C.white,0),F('inverse-x','x',eqX+66,invY,eqEm,C.white,0),F('inverse-minus','-',eqX+96,invY,eqEm,C.orange,0),F('inverse-phase',String.raw`\frac{\pi}{2}`,eqX+131,invY,eqEm,C.orange,0)];
 // Each glyph starts at its corresponding source, then separates into the inverse row.
 const from=[relation[2].p,relation[1].p,relation[0].p,relation[3].p,relation[4].p];
 s.play(inverse.map((f,i)=>f.h.animate({position:from[i],opacity:0})),{duration:0});
 anim(654,e=>inverse.map((f,i)=>{
   const a=from[i],b=f.p;
   // The exchanged x and u take distinct paths instead of crossing as glyphs.
   const control=i===0?[b[0],a[1]]:i===2?[a[0],b[1]]:[(a[0]+b[0])/2,(a[1]+b[1])/2];
   const position=[0,1].map(k=>(1-e)*(1-e)*a[k]+2*(1-e)*e*control[k]+e*e*b[k]);
   return f.h.animate({position,opacity:e});
 }));
 hold(693);
 // Substitute u=x-pi/2 into the local expression while 2, sin and '(' stay fixed.
 const argX=fx+96+shift;
 const targetX=F('substitution-x','x',argX,fb,em,C.white,0);
 const targetMinus=F('substitution-minus','-',argX+31,fb,em,C.orange,0);
 const targetPhase=F('substitution-phase',String.raw`\frac{\pi}{2}`,argX+64,fb,em,C.orange,0);
 const substitutions=[targetX,targetMinus,targetPhase];
 const origins=[inverse[2].p,inverse[3].p,inverse[4].p];
 s.play(substitutions.map((f,i)=>f.h.animate({position:origins[i],opacity:0})),{duration:0});
 anim(744,e=>[
   fu.h.animate({opacity:Math.max(0,1-e*3)}),
   fr.h.moveTo([fr.p[0]+83/90*e,fr.p[1]]),
   ...substitutions.map((f,i)=>f.h.animate({position:[origins[i][0]+(f.p[0]-origins[i][0])*e,origins[i][1]+(f.p[1]-origins[i][1])*e],opacity:Math.min(1,e*3)}))
 ]);
 hold(780);
 // Hold the earned geometry and its equation. No reset and no summary card.
 anim(810,e=>[...relation.map(f=>f.h.animate({opacity:1-.65*e})),original.animate({opacity:.3-.12*e}),curveLabel.h.animate({opacity:.35-.1*e})]);
 hold(900);
});


