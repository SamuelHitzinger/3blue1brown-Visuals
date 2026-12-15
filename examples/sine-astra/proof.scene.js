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
 function curve(id,a=1,h=0,c=C.white,opacity=1){const ps=[];for(let u=-5;u<=10;u+=.022)ps.push(xy(...point(u,a,h)));return s.path(id,{points:ps,stroke:c,strokeWidth:3/90,fill:'none',opacity});}
 const wavePoints=(a=1,h=0)=>{const ps=[];for(let u=-5;u<=10;u+=.022)ps.push(xy(...point(u,a,h)));return ps;};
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
});

