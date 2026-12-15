// Native animlib scene. All graphics are authored geometry and generated glyphs.
const M={"0":[-0.211,-0.344,0.21,0.344,-0.322],"1":[-0.167,-0.333,0.177,0.333,-0.333],"2":[-0.2,-0.333,0.199,0.333,-0.333],"3":[-0.208,-0.3435,0.207,0.3435,-0.3215],"-2\\pi":[-0.84,-0.303,0.927,0.374,-0.292],"-3\\pi/2":[-1.34,-0.5,1.373,0.5,-0.25],"-\\pi":[-0.59,-0.2615,0.677,0.1805,-0.2505],"-\\pi/2":[-1.09,-0.5,1.123,0.5,-0.25],"\\pi/2":[-0.766,-0.5,0.734,0.5,-0.25],"\\pi":[-0.266,-0.221,0.288,0.221,-0.21],"3\\pi/2":[-0.993,-0.5,0.984,0.5,-0.25],"2\\pi":[-0.485,-0.3385,0.538,0.3385,-0.3275],"y=\\sin x":[-1.8740999999999999,-0.437,1.8451,0.437,-0.232],"\\sin x":[-0.95035,-0.34,0.93335,0.34,-0.329],"(x,\\sin x)":[-1.78665,-0.5,1.7856500000000002,0.5,-0.25],"\\times":[-0.242,-0.241,0.241,0.241,-0.25],"y=":[-0.7519,-0.394,0.7169,0.253,-0.189],"(-1)":[-0.934,-0.5,0.933,0.5,-0.25],"2\\sin x":[-1.26665,-0.34,1.26665,0.34,-0.329],"-2\\sin x":[-1.62165,-0.3045,1.65565,0.3755,-0.2935],"-3":[-0.555,-0.3135,0.596,0.3735,-0.2915],"-2":[-0.555,-0.292,0.588,0.374,-0.292],"-1":[-0.555,-0.292,0.566,0.374,-0.292],"x":[-0.251,-0.2265,0.236,0.2265,-0.2155],"-":[-0.305,-0.0205,0.305,0.0195,-0.2505],"(":[-0.1005,-0.5,0.1385,0.5,-0.25],")":[-0.1395,-0.5,0.0995,0.5,-0.25]};
const FULL=false;
export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
 const C={w:'#F0F2F8',g:'#405875',minor:'#35445C',a:'#47D7C8',b:'#7EA8FF',v:'#C7A0FF'};
 const p=(x,y)=>[(x-640)/90,(360-y)/90],q=t=>t*t*t*(10-15*t+6*t*t);
 let f=0,n=0;const id=t=>t+'-'+n++;
 function hold(k){s.wait((k-f)/30);f=k;}
 function go(k,fn){const len=k-f;for(let j=1;j<=len;j++)s.play(fn(q(j/len),j/len),{duration:1/30,ease:'linear'});f=k;}
 function ln(name,a,b,c=C.w,w=1.5,o=1){return s.line(id(name),{points:[a,b],stroke:c,strokeWidth:w/90,opacity:o});}
 function L(tex,x,baseline,size=30,c=C.w){const m=M[tex],pos=p(x-m[0]*size,baseline+m[4]*size);const h=s.latex(id('math'),{tex,fontSize:size/90,position:pos,fill:c,stroke:'none'});return {h,pos,width:(m[2]-m[0])*size};}
 function dot(name,pos,c,r=5){return s.circle(id(name),{position:pos,radius:r/90,fill:c,stroke:C.w,strokeWidth:1/90});}
 function curve(A,w=4){const vertices=[],triangles=[];for(let j=0;j<=160;j++){const x=-8+16*j/160,y=A*Math.sin(x),v=A*Math.cos(x),norm=Math.hypot(1,v),nx=-v/norm*w/180,ny=1/norm*w/180;vertices.push([x+nx,y+ny],[x-nx,y-ny]);if(j<160){const i=j*2;triangles.push([i,i+1,i+2],[i+1,i+3,i+2]);}}return{kind:'mesh',vertices:vertices.map(v=>v.map(a=>Math.round(a*1e6)/1e6)),triangles};}
 function wave(name,A,color,opacity=1){const{kind,...g}=curve(A);return s.mesh(name,{...g,fill:color,stroke:'none',opacity});}
 for(let j=-36;j<=36;j++){const x=640+j*18;if(x>=0&&x<=1280&&j%5)ln('minor-x',p(x,0),p(x,720),C.minor,.8,.24);}
 for(let j=-20;j<=20;j++){const y=360+j*18;if(j%5)ln('minor-y',p(0,y),p(1280,y),C.minor,.8,.24);}
 for(let j=-7;j<=7;j++)if(j)ln('major-x',[j,4],[j,-4],C.g,1.05,.9);
 for(let j=-3;j<=4;j++)if(j)ln('major-y',[-8,j],[8,j],C.g,1.05,.9);
 ln('axis-x',[-8,0],[8,0],C.w,1.5,.75);ln('axis-y',[0,-4],[0,4],C.w,1.5,.75);
 for(let j=-3;j<=3;j++)if(j)L(String(j),610,360-j*90+8,25);
 const ticks=[[-2,String.raw`-2\pi`],[-1.5,String.raw`-3\pi/2`],[-1,String.raw`-\pi`],[-.5,String.raw`-\pi/2`],[.5,String.raw`\pi/2`],[1,String.raw`\pi`],[1.5,String.raw`3\pi/2`],[2,String.raw`2\pi`]];
 for(const [t,tex]of ticks){const x=640+90*Math.PI*t;L(tex,x-10-(M[tex][2]-M[tex][0])*25,391,25);}
 L('0',619,389,25);L('x',1240,347,30);
 const original=wave('original-sine',1,C.w);
 const sinLabel=L(String.raw`y=\sin x`,291,507,34);
 const leader=ln('original-label-leader',p(430,496),[-Math.PI/2,-1],C.w,1.2,.65);
 const X=Math.PI/2,base=[X,0],start=[X,1],end=[X,2];
 const sourceDot=dot('source-point',start,C.a);
 const horizontal=ln('x-component',[0,0],base,C.w,2,.75);
 const ordinate=ln('source-ordinate',base,start,C.a,3.2);
 const yLabel=L(String.raw`\sin x`,797,324,32,C.a);
 const pointLabel=L(String.raw`(x,\sin x)`,800,257,30);
 const multiply=L(String.raw`\times`,1160,80,58);const two=L('2',1210,80,58,C.b);
 hold(60);
 s.remove(pointLabel.h);
 const copy=ln('ordinate-copy',base,start,C.b,3.4);
 const copyLabel=L(String.raw`\sin x`,797,324,32,C.b);
 s.play(copyLabel.h.animate({opacity:0}),{duration:0});
 const targetDot=dot('doubled-point',start,C.b);
 go(120,e=>[copy.moveTo([0,e]),copyLabel.h.moveTo([copyLabel.pos[0]+.8*Math.sin(Math.PI*e),copyLabel.pos[1]+e]),copyLabel.h.animate({opacity:Math.max(0,Math.min(1,(e-.4)/.3))}),targetDot.moveTo([X,1+e])]);
 const bracket=s.path('double-height-bracket',{points:[p(839,180),p(849,180),p(849,360),p(839,360)],stroke:C.b,strokeWidth:1.6/90,fill:'none'});
 s.play(bracket.animate({opacity:0}),{duration:0});
 const total=L(String.raw`\sin x`,879,281,32,C.b);s.play(total.h.animate({opacity:0}),{duration:0});
 const flying=L('2',1210,80,58,C.b);
 const target=L('2',858,281,32,C.b);s.remove(target.h);
 go(156,e=>[bracket.animate({opacity:e}),total.h.animate({opacity:e}),copyLabel.h.animate({opacity:1-e}),flying.h.moveTo([two.pos[0]+(target.pos[0]-two.pos[0])*e,two.pos[1]+(target.pos[1]-two.pos[1])*e+Math.sin(Math.PI*e)*.25]),flying.h.scaleTo(1+(32/58-1)*e)]);
 s.remove(copyLabel.h);hold(240);
 if(!FULL)return;
 s.play([bracket.animate({opacity:0}),total.h.animate({opacity:0}),flying.h.animate({opacity:0})],{duration:0});
 // Apply the already demonstrated ordinate-copy operation to more points.
 const doubled=wave('doubled-sine',1,C.b,1);
 const probes=[];
 for(const x of [-5.8,-4.3,-2.1,-.7,.7,2.5,4.1,5.5]){
  const y=Math.sin(x),a=dot('sample-original',[x,y],C.w,3.5),b=dot('sample-doubled',[x,y],C.b,4.5);
  const segment=ln('sample-ordinate',[x,y],[x,y],C.b,1.5,.7);
  probes.push({x,y,a,b,segment});
 }
 s.play(original.animate({opacity:.35}),{duration:0});
 go(330,e=>[doubled.morphTo(curve(1+e)),
  ...probes.flatMap(o=>[o.b.moveTo([o.x,o.y*(1+e)]),o.segment.morphTo({kind:'line',points:[[o.x,o.y],[o.x,o.y*(1+e)]]})])]);
 const doubleNameA=L(String.raw`y=`,65,132,34),doubleNameB=L('2',116,132,34,C.b),doubleNameC=L(String.raw`\sin x`,137,132,34);
 const doubleLeader=ln('double-curve-name',p(197,142),[-3*Math.PI/2,2],C.b,1.2,.7);
 hold(390);
 const neg=L(String.raw`(-1)`,1122,80,50,C.v);s.play(neg.h.animate({opacity:0}),{duration:0});
 go(405,e=>[multiply.h.moveTo([multiply.pos[0]-85/90*e,multiply.pos[1]]),two.h.animate({opacity:1-e}),neg.h.animate({opacity:e}),
  ...probes.flatMap(o=>[o.a.animate({opacity:1-e}),o.b.animate({opacity:1-e}),o.segment.animate({opacity:.7*(1-e)})])]);
 s.remove(bracket);s.remove(total.h);s.remove(flying.h);s.remove(two.h);
 for(const o of probes){s.remove(o.a);s.remove(o.b);s.remove(o.segment);}
 // Negate one doubled ordinate first, preserving its original endpoint.
 const positive=ln('retained-positive-ordinate',base,end,C.b,2.2,.7);
 const reflectedPoint=dot('reflected-point',end,C.v);
 const reflectedOrdinate=s.arrow('reflected-ordinate',{points:[base,end],stroke:C.v,strokeWidth:3.4/90});
 const positiveLabel=L(String.raw`2\sin x`,800,166,32,C.b);
 hold(435);
 go(495,e=>[reflectedPoint.moveTo([X,2-4*e]),reflectedOrdinate.morphTo({kind:'arrow',points:[base,[X,2-4*e]]}),
  ordinate.animate({opacity:1-.75*e}),copy.animate({opacity:1-.75*e}),yLabel.h.animate({opacity:1-.75*e})]);
 const opposite=L(String.raw`-2\sin x`,800,584,32,C.v);
 const dashed=ln('reflection-connector',p(783,553),p(802,566),C.v,1.1,.8);
 const distance=s.path('negative-height-bracket',{points:[p(843,360),p(854,360),p(854,540),p(843,540)],stroke:C.v,strokeWidth:1.5/90,fill:'none',opacity:.65});
 hold(555);
 // Every ordinate now follows the same signed multiplication, including negatives.
 const reflected=wave('reflected-sine',2,C.v,1);
 const pairs=[];
 for(const x of [-5.8,-4.3,-2.1,-.7,.7,2.5,4.1,5.5]){
  const y=2*Math.sin(x),a=dot('before-sign',[x,y],C.b,3.5),b=dot('after-sign',[x,y],C.v,4.5);
  const seg=ln('sign-ordinate',[x,0],[x,y],C.v,1.5,.4);pairs.push({x,y,a,b,seg});
 }
 s.play(doubled.animate({opacity:.35}),{duration:0});
 go(645,e=>[reflected.morphTo(curve(2-4*e)),
  ...pairs.flatMap(o=>[o.b.moveTo([o.x,o.y*(1-2*e)]),o.seg.morphTo({kind:'line',points:[[o.x,0],[o.x,o.y*(1-2*e)]]})])]);
 hold(705);
 // The negative factor becomes the sign of the curve's local expression.
 const resultA=L(String.raw`y=`,65,622,34),resultB=L('2',141,622,34,C.b),resultC=L(String.raw`\sin x`,163,622,34);
 const resultLeader=ln('result-curve-name',p(209,595),[-3*Math.PI/2,-2],C.v,1.2,.7);
 const minus=L('-',1158,80,50,C.v),minusGoal=L('-',119,622,34,C.v);s.remove(minusGoal.h);
 s.play([resultA.h.animate({opacity:0}),resultB.h.animate({opacity:0}),resultC.h.animate({opacity:0}),resultLeader.animate({opacity:0}),minus.h.animate({opacity:0})],{duration:0});
 go(750,e=>[minus.h.animate({opacity:e}),minus.h.moveTo([minus.pos[0]+(minusGoal.pos[0]-minus.pos[0])*e,minus.pos[1]+(minusGoal.pos[1]-minus.pos[1])*e]),minus.h.scaleTo(1+(34/50-1)*e)]);
 // Reveal the complete expression only after its minus sign has arrived.
 s.play([resultA.h.animate({opacity:1}),resultB.h.animate({opacity:1}),resultC.h.animate({opacity:1}),resultLeader.animate({opacity:.7})],{duration:0});
 go(795,e=>[...pairs.flatMap(o=>[o.a.animate({opacity:1-e}),o.b.animate({opacity:1-e}),o.seg.animate({opacity:.4*(1-e)})]),
  positive.animate({opacity:.7-.3*e}),horizontal.animate({opacity:.75-.35*e})]);
 for(const o of pairs){s.remove(o.a);s.remove(o.b);s.remove(o.seg);}
 hold(900);
});
